// The MCP tools don't make WPA2/WPA3-Enterprise Wi-Fi codes, which hold one
// person's own sign-in (identity and password): OpenAI's plugin directory
// rejected QRdx 0.1.8 on 16 Dec 2026 because qr_payload_wifi and design_qr
// asked for them (guideline 4.2b–c). No tool describes the enterprise fields,
// and qr_payload_wifi, design_qr, generate_qr_code and list_options refuse or
// leave them out (app/api/mcp/enterprise-wifi.ts). The editor's encoder still
// makes them (tests/encoders/wifi-security-modes.test.ts). Called in-process
// with JSON-RPC requests, as tests/api/mcp.test.ts does.
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  isEnterpriseWifiPayload,
  refusedEnterpriseWifi,
} from "@/app/api/mcp/enterprise-wifi";
import { contentInputSchema } from "@/lib/qr-design/content";

vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  fixedWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 120,
      remaining: 119,
      reset: Date.now() + 30_000,
      pending: Promise.resolve(),
    }),
  }),
}));
vi.mock("@/lib/shared", () => ({ logError: () => {} }));

const route = await import("@/app/api/mcp/route");

let rpcId = 0;
async function rpc(method: string, params: Record<string, unknown> = {}) {
  const response = await route.POST(
    new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
    }),
  );
  const text = await response.text();
  const json = response.headers.get("content-type")?.includes("event-stream")
    ? text
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("")
    : text;
  return JSON.parse(json) as Record<string, any>;
}

const call = async (name: string, args: Record<string, unknown>) =>
  (await rpc("tools/call", { name, arguments: args })).result as {
    isError?: boolean;
    content: { type: string; text?: string }[];
  };

const textOf = (result: Awaited<ReturnType<typeof call>>) =>
  result.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n");

const ENTERPRISE_PAYLOAD =
  "WIFI:T:WPA2-EAP;S:Campus;E:PEAP;PH2:MSCHAPV2;I:ana@example.edu;P:s3cret;;";
const ENTERPRISE_WORDS =
  /WPA2-EAP|eapMethod|phase2|anonymousIdentity|"identity"|\bEAP\b/;

describe("isEnterpriseWifiPayload", () => {
  it("finds enterprise networks by their type or their EAP fields", () => {
    for (const payload of [
      ENTERPRISE_PAYLOAD,
      "wifi:t:wpa2-eap;s:Lab;i:bo;p:pw;;",
      "  WIFI:S:Lab;T:WPA3-EAP;P:pw;;",
      "WIFI:T:WPA;S:Lab;I:bo;P:pw;;",
      "WIFI:S:Lab;E:TTLS;P:pw;;",
    ]) {
      expect(isEnterpriseWifiPayload(payload), payload).toBe(true);
    }
  });

  it("leaves shared-password and open networks, and other text, alone", () => {
    for (const payload of [
      "WIFI:T:WPA;S:Cafe;P:sunshine123;;",
      "WIFI:T:SAE;S:Home;P:abc;;",
      "WIFI:T:nopass;S:Guest;H:true;;",
      // An escaped semicolon is part of the value, not a new field.
      "WIFI:T:WPA;S:Odd\\;I:name;P:sunshine123;;",
      "https://example.com/?T=WPA2-EAP",
      "I: am not Wi-Fi",
    ]) {
      expect(isEnterpriseWifiPayload(payload), payload).toBe(false);
    }
  });
});

describe("refusedEnterpriseWifi", () => {
  it("refuses Wi-Fi content with enterprise security or fields", () => {
    expect(
      refusedEnterpriseWifi({ type: "wifi", encryption: "WPA2-EAP" }),
    ).toMatch(/Enterprise/);
    expect(
      refusedEnterpriseWifi({
        type: "wifi",
        encryption: "WPA",
        identity: "bo",
      }),
    ).toMatch(/Enterprise/);
    expect(
      refusedEnterpriseWifi({ type: "wifi", encryption: "WPA", identity: "" }),
    ).toBeNull();
    expect(refusedEnterpriseWifi({ type: "text", text: "hi" })).toBeNull();
  });
});

describe("the MCP tools", () => {
  it("describe no enterprise Wi-Fi field, while the editor's schema keeps them", async () => {
    const tools = (await rpc("tools/list")).result.tools as {
      name: string;
      inputSchema: unknown;
    }[];
    for (const tool of tools) {
      expect(JSON.stringify(tool.inputSchema), tool.name).not.toMatch(
        ENTERPRISE_WORDS,
      );
    }
    const designQr = tools.find((tool) => tool.name === "design_qr");
    expect(JSON.stringify(designQr?.inputSchema)).toContain('"ssid"');
    expect(JSON.stringify(z.toJSONSchema(contentInputSchema))).toMatch(
      /anonymousIdentity/,
    );
  });

  it("qr_payload_wifi refuses an enterprise network and builds a WPA one", async () => {
    const refused = await call("qr_payload_wifi", {
      ssid: "Campus",
      password: "s3cret",
      security: "WPA2-EAP",
      identity: "ana@example.edu",
    });
    expect(refused.isError).toBe(true);
    expect(textOf(refused)).toMatch(/Enterprise/);
    expect(textOf(refused)).not.toContain("ana@example.edu");

    const built = await call("qr_payload_wifi", {
      ssid: "Cafe",
      password: "sunshine123",
    });
    expect(built.isError).toBeFalsy();
    expect(textOf(built)).toBe("WIFI:T:WPA;S:Cafe;P:sunshine123;;");
  });

  it("design_qr refuses enterprise Wi-Fi as Wi-Fi content and as text", async () => {
    for (const content of [
      {
        type: "wifi",
        ssid: "Campus",
        password: "s3cret",
        encryption: "WPA2-EAP",
        identity: "ana@example.edu",
      },
      { type: "text", text: ENTERPRISE_PAYLOAD },
    ]) {
      const result = await call("design_qr", { content });
      expect(result.isError, content.type).toBe(true);
      expect(textOf(result)).toMatch(/Enterprise/);
    }
  });

  it("design_qr still designs a shared-password network", async () => {
    const result = await call("design_qr", {
      content: {
        type: "wifi",
        ssid: "Cafe Guest",
        password: "sunshine123",
        encryption: "WPA",
      },
    });
    expect(result.isError).toBeFalsy();
  });

  it("generate_qr_code refuses an enterprise network's payload", async () => {
    const result = await call("generate_qr_code", {
      data: ENTERPRISE_PAYLOAD,
    });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/Enterprise/);

    const shared = await call("generate_qr_code", {
      data: "WIFI:T:WPA;S:Cafe;P:sunshine123;;",
    });
    expect(shared.isError).toBeFalsy();
  });

  it("list_options lists Wi-Fi without its enterprise fields", async () => {
    const options = JSON.parse(textOf(await call("list_options", {}))) as {
      contentTypes: {
        type: string;
        fields: { name: string; values?: string[] }[];
      }[];
    };
    const wifi = options.contentTypes.find((entry) => entry.type === "wifi");
    expect(wifi?.fields.map((field) => field.name)).toEqual([
      "ssid",
      "password",
      "encryption",
      "hidden",
    ]);
    expect(
      wifi?.fields.find((field) => field.name === "encryption")?.values,
    ).toEqual(["WPA", "WEP", "nopass", "SAE"]);
  });
});

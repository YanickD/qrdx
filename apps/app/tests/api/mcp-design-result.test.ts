// What design_qr's RESULT says about a call, with the tool's definition left
// exactly as it is (the tool directories review the definitions: a changed
// name, description or input schema means a new review):
// - options the call sent that design_qr doesn't have are named (`ignored`,
//   and the first words of the answer) with the option meant, instead of
//   being dropped without a word;
// - playground_url opens the editor with a web address filled in (after the
//   `#`, as every playground link carries one), and says "content" is left
//   out for any other content.
// Called in-process with JSON-RPC requests, like tests/api/mcp.test.ts.
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { designQr, playgroundLink } from "@/app/api/mcp/design";
import { parsePlaygroundParams } from "@/lib/playground-links";
import { decodeStyleParam } from "@/lib/playground-style";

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
async function post(body: unknown) {
  const response = await route.POST(
    new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify(body),
    }),
  );
  const text = await response.text();
  // Streamable HTTP may answer with JSON or with an SSE stream of messages.
  if (!response.headers.get("content-type")?.includes("event-stream")) {
    return JSON.parse(text) as unknown;
  }
  const messages = text
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => JSON.parse(line.slice(5).trim()) as unknown);
  return messages.length === 1 ? messages[0] : messages;
}

const message = (method: string, params: Record<string, unknown>) => ({
  jsonrpc: "2.0",
  id: ++rpcId,
  method,
  params,
});

interface Answer {
  id: number;
  result: {
    isError?: boolean;
    content: { type: string; text: string }[];
    tools?: Record<string, unknown>[];
  };
}

const design = async (args: Record<string, unknown>) => {
  const answer = (await post(
    message("tools/call", { name: "design_qr", arguments: args }),
  )) as Answer;
  const [summary, json] = answer.result.content;
  return {
    result: answer.result,
    summary: summary?.text ?? "",
    design: answer.result.isError
      ? null
      : (JSON.parse(json?.text ?? "{}") as Record<string, any>),
  };
};

const URL_CONTENT = { type: "url", url: "https://example.com/menu?table=4" };

describe("design_qr's definition", () => {
  // The definition since enterprise Wi-Fi left the MCP tools (17 Dec 2026),
  // after OpenAI's directory rejected 0.1.8 for it. When this fails, a tool
  // directory listing in review has to be resubmitted: change the hash only
  // when that is meant.
  it("is byte for byte what the tool directories reviewed", async () => {
    const answer = (await post(message("tools/list", {}))) as Answer;
    const tool = answer.result.tools?.find(
      (entry) => entry.name === "design_qr",
    );
    expect(tool).toBeDefined();
    expect(
      createHash("sha256").update(JSON.stringify(tool)).digest("hex"),
    ).toBe("2bfc53b016e141b363895045f0237cf46885a69c2e577d2b5c5935a3599d4f8c");
  });
});

describe("design_qr names the options it ignored", () => {
  it("says which style keys changed nothing, and the key that was meant", async () => {
    // The names list_options uses as headings, and the image API's logoIcon.
    const { summary, design: made } = await design({
      content: URL_CONTENT,
      style: {
        fgColor: "#14532D",
        eyes: "rounded",
        eyeCentres: "circle",
        logoIcon: "link",
      },
      include_svg: false,
    });
    expect(made?.ignored).toEqual([
      { key: "style.eyes", use: "style.cornerEyePattern" },
      { key: "style.eyeCentres", use: "style.cornerEyeDotPattern" },
      { key: "style.logoIcon", use: "style.logo" },
    ]);
    expect(summary).toMatch(
      /^Ignored: style\.eyes \(use style\.cornerEyePattern\), style\.eyeCentres \(use style\.cornerEyeDotPattern\), style\.logoIcon \(use style\.logo\)\. They aren't options of this tool, so they changed nothing; list_options lists the accepted ones\. Scan score /,
    );
    // And they did change nothing: the code has the default eyes and no logo.
    expect(made?.style.cornerEyePattern).toBe("square");
    expect(made?.style.logo).toBe("none");
    expect(made?.style.fgColor).toBe("#14532D");
  });

  it("names keys beside style, in a frame and unknown ones without a guess", async () => {
    const { design: made } = await design({
      content: URL_CONTENT,
      bodyPattern: "rounded",
      logoFileId: "abc",
      style: {
        frame: { style: "banner-bottom", label: "Scan me" },
        sparkle: true,
      },
      include_svg: false,
    });
    expect(made?.ignored).toEqual([
      { key: "bodyPattern", use: "style.bodyPattern" },
      { key: "logoFileId", use: "logo_file_id" },
      { key: "style.frame.label", use: "style.frame.text" },
      { key: "style.sparkle" },
    ]);
  });

  it("says nothing when every option is one of its own", async () => {
    const { summary, design: made } = await design({
      content: URL_CONTENT,
      style: {
        fgColor: "#14532D",
        cornerEyePattern: "rounded",
        cornerEyeDotPattern: "circle",
        logo: "link",
        frame: { style: "banner-bottom", text: "Scan me" },
        eyeColors: { topLeft: { outer: "#14532D" } },
        gradients: { body: { type: "linear", from: "#14532D", to: "#166534" } },
      },
      include_svg: false,
    });
    expect(made?.ignored).toEqual([]);
    expect(summary).toMatch(/^Scan score /);
    expect(made?.style.cornerEyePattern).toBe("rounded");
  });

  it("adds the ignored keys to a refusal, where a misnamed field may be the cause", async () => {
    const { result, summary } = await design({
      content: {
        type: "wifi",
        wifiName: "Cafe Guest",
        password: "sunshine123",
        encryption: "WPA",
      },
    });
    expect(result.isError).toBe(true);
    expect(summary).toMatch(
      /^The wifi content isn't valid: ssid: .+\. Ignored: content\.wifiName\. It isn't an option of this tool/,
    );
  });

  it("matches each call of a batch with its own arguments", async () => {
    const first = message("tools/call", {
      name: "design_qr",
      arguments: {
        content: URL_CONTENT,
        style: { eyes: "rounded" },
        include_svg: false,
      },
    });
    const second = message("tools/call", {
      name: "design_qr",
      arguments: {
        content: URL_CONTENT,
        style: { bg: "#ffffff" },
        include_svg: false,
      },
    });
    const answers = (await post([first, second])) as Answer[];
    const ignoredOf = (id: number) =>
      JSON.parse(
        answers.find((answer) => answer.id === id)?.result.content[1]?.text ??
          "{}",
      ).ignored;
    expect(ignoredOf(first.id)).toEqual([
      { key: "style.eyes", use: "style.cornerEyePattern" },
    ]);
    expect(ignoredOf(second.id)).toEqual([
      { key: "style.bg", use: "style.bgColor" },
    ]);
  });

  it("reports nothing when the arguments as sent aren't at hand", async () => {
    // Called outside the route (no request body to compare with)
    const result = await designQr({
      content: URL_CONTENT,
      size: 256,
      include_svg: false,
    } as never);
    expect(result.ok && result.design.ignored).toEqual([]);
  });
});

describe("design_qr's playground_url", () => {
  it("opens the editor with a web address filled in and the design's style", async () => {
    const { summary, design: made } = await design({
      content: URL_CONTENT,
      style: { fgColor: "#14532D", bodyPattern: "rounded" },
      include_svg: false,
    });
    expect(made?.playground_url).toBe(made?.playgroundUrl);
    const link = new URL(made?.playground_url);
    expect(link.pathname).toBe("/playground");
    // The address is after the `#`: no server sees it.
    expect(link.search).not.toContain("example.com");
    expect(link.searchParams.get("ref")).toBe("mcp");
    // What the editor reads from this link (lib/playground-links.ts)
    const params = parsePlaygroundParams(link.search, link.hash);
    expect(params.type).toBe("url");
    expect(params.url).toBe("https://example.com/menu?table=4");
    const linked = decodeStyleParam(params.style as string)?.styles.fgColor;
    expect(String(linked).toLowerCase()).toBe("#14532d");
    expect(made?.playgroundLeftOut).toEqual([]);
    expect(summary).toContain("Open it in the playground: ");
  });

  it("leaves other content out and says so", async () => {
    const { summary, design: made } = await design({
      content: {
        type: "wifi",
        ssid: "Cafe Guest",
        password: "sunshine123",
        encryption: "WPA",
      },
      style: { logo: "wifi" },
      include_svg: false,
    });
    const link = new URL(made?.playground_url);
    expect(link.hash).toBe("");
    expect(made?.playground_url).not.toContain("sunshine123");
    expect(made?.playground_url).not.toContain("Cafe");
    expect(made?.playgroundLeftOut).toEqual(["content", "logo"]);
    expect(summary).toContain(
      "Open its style in the playground (the link carries the look, not the content: type that in there): ",
    );
  });

  it("leaves out a web address no playground link may carry", () => {
    const styles = { fgColor: "#14532D", bgColor: "#FFFFFF" };
    const withPassword = playgroundLink(
      styles,
      undefined,
      "https://user:secret@example.com/",
    );
    expect(withPassword.url).toContain("/playground?style=1.");
    expect(withPassword.url).not.toContain("secret");
    expect(withPassword.leftOut).toEqual(["content"]);
    // Without content to carry (generate_qr_code's editor link): as before.
    const styleOnly = playgroundLink(styles);
    expect(new URL(styleOnly.url as string).hash).toBe("");
    expect(styleOnly.leftOut).toEqual([]);
  });
});

// The MCP tool check_code_health (app/api/mcp/codes.ts), called directly:
// it's held off the tool list (app/api/mcp/held.ts) while the MCP listing
// is in review, so the server's own tests don't reach it. The report itself
// is tested in tests/health/api.test.ts.

import { describe, expect, it, vi } from "vitest";
import type { HealthApiReport } from "@/lib/health/api";

const state = vi.hoisted(() => ({
  caller: null as unknown,
  scopes: [] as unknown[],
}));

vi.mock("@/app/api/v1/codes/_lib/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  optionalBearerCaller: async () => state.caller,
}));

const issue = (n: number) => ({
  codeId: `c${n}`,
  title: n === 1 ? null : `Code ${n}`,
  shortLink: `https://qrdx.dev/q/c${n}`,
  type: "destination" as const,
  reason: "not-found" as const,
  severity: "critical" as const,
  message: "The destination page doesn't exist (404).",
  detail: { status: 404 },
  scans30d: 20 - n,
  fix: {
    action: "edit-destination" as const,
    label: "Edit destination",
    url: `https://qrdx.dev/dashboard/acme/codes/c${n}`,
  },
});

const REPORT: HealthApiReport = {
  generatedAt: "2026-12-21T10:00:00.000Z",
  summary: {
    codes: 14,
    healthy: 2,
    healthyShare: 0.1428,
    issues: { critical: 12, warning: 0, review: 0 },
    paused: 0,
    destinations: {
      available: true,
      checked: 12,
      unchecked: 0,
      lastCheckedAt: "2026-12-21T09:00:00.000Z",
    },
  },
  total: 12,
  issues: Array.from({ length: 12 }, (_, i) => issue(i + 1)),
  paused: [],
  url: "https://qrdx.dev/dashboard/acme/health",
};

vi.mock("@/lib/health/api", () => ({
  healthReportForApi: async (scope: unknown) => {
    state.scopes.push(scope);
    return REPORT;
  },
}));

const { checkCodeHealthTool } = await import("@/app/api/mcp/codes");
const { CHECK_CODE_HEALTH_LISTED } = await import("@/app/api/mcp/held");
const { SIGN_IN_MCP_TOOLS } = await import("@/app/api/mcp/auth");

const ctx = () =>
  ({
    http: { req: new Request("http://localhost:3000/api/mcp") },
  }) as unknown as Parameters<typeof checkCodeHealthTool>[1];

describe("check_code_health", () => {
  it("is held off the tool list and the sign-in tools", () => {
    expect(CHECK_CODE_HEALTH_LISTED).toBe(false);
    expect(SIGN_IN_MCP_TOOLS).not.toContain("check_code_health");
  });

  it("asks the person to sign in when the request has no caller", async () => {
    state.caller = null;
    const result = await checkCodeHealthTool({ limit: 25 }, ctx());
    expect(result.isError).toBe(true);
    expect(state.scopes).toEqual([]);
  });

  it("names the summary and the first 10 issues, then the whole report", async () => {
    state.caller = { scope: { organizationId: "ws_1" } };
    const result = await checkCodeHealthTool({ limit: 25 }, ctx());
    expect(result.isError).toBeFalsy();
    expect(state.scopes).toEqual([{ organizationId: "ws_1" }]);
    const [first, second] = result.content as { text: string }[];
    const lines = first.text.split("\n");
    expect(lines[0]).toBe(
      "2 of 14 live codes have no issues (14%): 12 critical, 0 warning, 0 review.",
    );
    expect(lines[1]).toBe(
      "Destinations last checked 2026-12-21T09:00:00.000Z.",
    );
    const issueLines = lines.filter((line) => line.startsWith("- ["));
    expect(issueLines).toHaveLength(10);
    // A code without a title is named by its short link.
    expect(issueLines[0]).toBe(
      "- [critical] https://qrdx.dev/q/c1 (https://qrdx.dev/q/c1): The destination page doesn't exist (404). Edit destination: https://qrdx.dev/dashboard/acme/codes/c1",
    );
    expect(lines.at(-1)).toBe(
      "2 more in the JSON below and at https://qrdx.dev/dashboard/acme/health",
    );
    expect(JSON.parse(second.text)).toEqual(REPORT);
  });
});

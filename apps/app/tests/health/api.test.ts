// GET /v1/health and the MCP tool check_code_health over one workspace's
// report: the real checks (lib/health/checks.ts) over codes kept in memory,
// with the database loader, the API key check and the quota replaced. The
// route reads codes:read ("read" access), filters by type and severity,
// cuts to `limit`, writes English sentences and full dashboard links, and
// never requests a destination.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildHealthReport, type HealthContext } from "@/lib/health/checks";
import type { HealthReportCode, WorkspaceHealth } from "@/lib/health/report";

const NOW = new Date("2026-12-21T12:00:00.000Z");
const DAY = 86_400_000;

const state = vi.hoisted(() => ({
  access: [] as string[],
  denied: false,
}));

vi.mock("@/app/api/v1/codes/_lib/api", async () => {
  const { HttpError } = await import("@/lib/error-response");
  return {
    NO_STORE: { "Cache-Control": "no-store" },
    resolveApiScope: async (_req: unknown, access: string) => {
      state.access.push(access);
      if (state.denied) {
        throw new HttpError(403, "INSUFFICIENT_SCOPE", "Needs codes:read.");
      }
      return { userId: "u1", organizationId: "org1", role: "viewer" };
    },
  };
});
vi.mock("@/lib/api-quota", () => ({
  withApiQuotaHeaders: <T>(handler: T) => handler,
}));
vi.mock("@/lib/analytics/usage", () => ({
  withApiUsage: <T>(_group: string, handler: T) => handler,
}));
vi.mock("@/lib/workspaces", () => ({ workspaceSlug: async () => "acme" }));
vi.mock("@/lib/health/report", () => ({
  loadWorkspaceHealth: async (): Promise<WorkspaceHealth> => workspace(),
}));

function code(
  id: string,
  over: Partial<HealthReportCode> = {},
): HealthReportCode {
  return {
    id,
    title: id,
    slug: id,
    kind: "redirect",
    destinationUrl: `https://${id}.example.org/`,
    domainId: null,
    pageId: null,
    startsAt: null,
    expiresAt: null,
    scanLimit: null,
    scanCount: 0,
    pausedAt: null,
    shortLink: `https://qrdx.dev/${id}`,
    folderId: null,
    tagIds: [],
    domain: null,
    ...over,
  };
}

/** One workspace with a 404, an expired code people still scan, a healthy code and a paused one. */
function workspace(): WorkspaceHealth {
  const codes = [
    code("menu"),
    code("poster", { expiresAt: new Date(NOW.getTime() - 2 * DAY) }),
    code("fine"),
    code("held", { pausedAt: new Date(NOW.getTime() - DAY) }),
  ];
  const ctx: HealthContext = {
    now: NOW,
    pages: new Map(),
    domains: new Map(),
    destinations: new Map([
      [
        "https://menu.example.org/",
        {
          httpStatus: 404,
          errorKind: null,
          finalHost: "menu.example.org",
          checkedAt: new Date(NOW.getTime() - 3 * 3_600_000),
          failures: 1,
        },
      ],
      [
        "https://fine.example.org/",
        {
          httpStatus: 200,
          errorKind: null,
          finalHost: "fine.example.org",
          checkedAt: new Date(NOW.getTime() - 3_600_000),
          failures: 0,
        },
      ],
    ]),
    scans: new Map([
      ["menu", { last7: 4, last30: 40, prior28: 36 }],
      ["poster", { last7: 9, last30: 90, prior28: 81 }],
      ["fine", { last7: 2, last30: 20, prior28: 18 }],
    ]),
  };
  return {
    report: buildHealthReport(codes, ctx),
    folders: [],
    tags: [],
    generatedAt: NOW.toISOString(),
  };
}

const get = async (query = "") => {
  const { GET } = await import("@/app/api/v1/health/route");
  return GET(new NextRequest(`http://localhost/api/v1/health${query}`));
};

beforeEach(() => {
  state.access = [];
  state.denied = false;
});

describe("GET /v1/health", () => {
  it("answers the ranked issues with English sentences and dashboard links", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(state.access).toEqual(["read"]);
    const { data } = await response.json();
    expect(data.summary).toMatchObject({
      codes: 3,
      healthy: 1,
      paused: 1,
      issues: { critical: 2, warning: 0, review: 0 },
      destinations: { available: true, checked: 2, unchecked: 1 },
    });
    expect(data.total).toBe(2);
    // Both critical: the more scanned first.
    expect(
      data.issues.map((issue: { codeId: string }) => issue.codeId),
    ).toEqual(["poster", "menu"]);
    expect(data.issues[0]).toMatchObject({
      type: "schedule",
      reason: "expired",
      severity: "critical",
      message: "Ended 2 days ago, but people still scan it.",
      scans30d: 90,
      fix: {
        action: "edit-schedule",
        label: "Edit schedule",
        url: "http://localhost:3000/dashboard/acme/codes/poster#schedule",
      },
    });
    expect(data.issues[1]).toMatchObject({
      reason: "not-found",
      message: "The destination page doesn't exist (404).",
      detail: { status: 404, host: "menu.example.org" },
      fix: { url: "http://localhost:3000/dashboard/acme/codes/menu" },
    });
    expect(data.paused).toEqual([
      {
        codeId: "held",
        title: "held",
        shortLink: "https://qrdx.dev/held",
        scans30d: 0,
      },
    ]);
    expect(data.url).toBe("http://localhost:3000/dashboard/acme/health");
    // Stored checks only: the route never requests a destination.
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("filters by type and severity and cuts to limit", async () => {
    const byType = await (await get("?type=destination")).json();
    expect(byType.data.issues.map((i: { codeId: string }) => i.codeId)).toEqual(
      ["menu"],
    );
    expect(byType.data.total).toBe(1);

    const none = await (await get("?severity=review")).json();
    expect(none.data.issues).toEqual([]);
    expect(none.data.total).toBe(0);

    const cut = await (await get("?limit=1")).json();
    expect(cut.data.issues).toHaveLength(1);
    expect(cut.data.total).toBe(2);
  });

  it("refuses an unknown type or a limit over 500", async () => {
    expect((await get("?type=everything")).status).toBe(400);
    expect((await get("?limit=501")).status).toBe(400);
  });

  it("passes the API key check's refusal through", async () => {
    state.denied = true;
    const response = await get();
    expect(response.status).toBe(403);
  });
});

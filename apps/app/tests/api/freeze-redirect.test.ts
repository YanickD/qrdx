// A code frozen over a Free limit (lib/freeze) at its short link,
// /q/<slug>: it redirects and records its scans exactly as any other code
// (owner decision, 13 Dec 2026: "dont freeze the scan counts"), so its count
// and last scan keep moving and a scan limit its owner saved still ends it.
// Only editing it is frozen, and reading its analytics needs an upgrade
// (tests/lib/analytics-lock.test.ts). Runs the real pipeline against
// in-memory tables, like short-links.test.ts.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => ({
  afterQueue: [] as (() => unknown)[],
}));

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    state.afterQueue.push(task);
  },
}));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 120,
      remaining: 119,
      reset: Date.now() + 10_000,
      pending: Promise.resolve(),
    }),
  }),
}));
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("@/lib/events/emit", () => ({
  emitScanRecorded: async () => {},
}));

const route = await import("@/app/q/[slug]/route");

const NOW = new Date("2026-12-20T12:00:00Z");
const PHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

function seedCode(overrides: Record<string, unknown> = {}) {
  fakeDb.seed("qrCode", [
    {
      id: "code_1",
      userId: "u_alice",
      organizationId: null,
      slug: "Menu123",
      slugScope: "",
      kind: "redirect",
      destinationUrl: "https://cafe.example/menu",
      domainId: null,
      isActive: true,
      archivedAt: null,
      deletedAt: null,
      scanCount: 0,
      lastScannedAt: null,
      passwordHash: null,
      startsAt: null,
      expiresAt: null,
      scanLimit: null,
      pausedAt: null,
      fallbackUrl: null,
      routing: null,
      utm: null,
      pixels: null,
      frozenAt: null,
      title: "Menu",
      updatedAt: new Date("2026-10-01T00:00:00Z"),
      ...overrides,
    },
  ]);
}

async function visit(slug: string, method: "GET" | "HEAD" = "GET") {
  const request = new NextRequest(
    new URL(`/q/${slug}`, "http://localhost:3000"),
    {
      method,
      headers: { "user-agent": PHONE, "x-real-ip": "203.0.113.7" },
    },
  );
  const handler = method === "HEAD" ? route.HEAD : route.GET;
  const response = await handler(request, {
    params: Promise.resolve({ slug }),
  });
  for (const task of state.afterQueue.splice(0)) await task();
  return response;
}

const scansRecorded = () => fakeDb.rows("qrScan").length;
const row = () =>
  fakeDb.find("qrCode", { id: "code_1" }) as {
    scanCount: number;
    lastScannedAt: Date | null;
    frozenAt: Date | null;
  };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.afterQueue = [];
});

afterEach(() => {
  vi.useRealTimers();
});

const FROZEN_AT = new Date("2026-12-18T00:00:00Z");

describe("a frozen code at its short link", () => {
  it("redirects to its destination, uncached, and records the scan", async () => {
    seedCode({ frozenAt: FROZEN_AT });
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://cafe.example/menu");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(scansRecorded()).toBe(1);
  });

  it("keeps its scan count and last scan moving, and stays frozen", async () => {
    seedCode({ frozenAt: FROZEN_AT, scanCount: 41 });
    await visit("Menu123");
    expect(row().scanCount).toBe(42);
    expect(row().lastScannedAt).toEqual(NOW);
    vi.setSystemTime(new Date(NOW.getTime() + 60 * 60 * 1000));
    await visit("Menu123");
    expect(row().scanCount).toBe(43);
    expect(row().lastScannedAt).toEqual(new Date(NOW.getTime() + 3_600_000));
    expect(scansRecorded()).toBe(2);
    // A scan isn't an edit: the freeze is the rule's to lift, not a scan's.
    expect(row().frozenAt).toEqual(FROZEN_AT);
  });

  it("still ends at a scan limit its owner saved, like any code", async () => {
    seedCode({
      frozenAt: FROZEN_AT,
      scanCount: 1,
      scanLimit: 2,
      fallbackUrl: "https://cafe.example/ended",
    });
    const counted = await visit("Menu123");
    expect(counted.headers.get("location")).toBe("https://cafe.example/menu");
    expect(row().scanCount).toBe(2);
    const ended = await visit("Menu123");
    expect(ended.status).toBe(302);
    expect(ended.headers.get("location")).toBe("https://cafe.example/ended");
  });

  it("records the same scan a code that isn't frozen records", async () => {
    seedCode();
    await visit("Menu123");
    const kept = fakeDb.rows("qrScan")[0] as Record<string, unknown>;
    fakeDb.resetAll();
    state.afterQueue = [];
    seedCode({ frozenAt: FROZEN_AT });
    await visit("Menu123");
    const frozen = fakeDb.rows("qrScan")[0] as Record<string, unknown>;
    const { id: _kept, ...keptScan } = kept;
    const { id: _frozen, ...frozenScan } = frozen;
    expect(frozenScan).toEqual(keptScan);
  });

  it("a frozen hosted-page code opens its page and records the scan", async () => {
    seedCode({ kind: "page", pageId: "page_1", frozenAt: NOW });
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/p/Menu123");
    expect(scansRecorded()).toBe(1);
  });
});

describe("the redirect never reads the freeze", () => {
  it("redirects and records even when the column doesn't exist (the SQL not applied)", async () => {
    seedCode({ frozenAt: FROZEN_AT });
    fakeDb.missingColumn("qrCode", "frozenAt");
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://cafe.example/menu");
    expect(scansRecorded()).toBe(1);
  });
});

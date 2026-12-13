// Ready-made AI art (lib/ready-art): a design's short link is reserved for
// everyone but the code that claimed it; a claim is race-safe (of two
// people, exactly one gets it), counts against the plan's allowance (Free 1
// in total, Pro and Business a calendar month), undoes itself when the code
// can't be made, and never puts a claimed design back in the gallery. The
// real codes service runs against in-memory tables; Web Risk, webhooks and
// the audit log are stubbed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: () => {},
}));
vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock(
  "@repo/database/schema",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  fixedWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 30,
      remaining: 29,
      reset: 0,
      pending: Promise.resolve(),
    }),
  }),
}));
const plans = vi.hoisted(() => new Map<string, "free" | "pro" | "business">());
vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getPlanForScope: async (scope: { organizationId: string }) =>
    plans.get(scope.organizationId) ?? "free",
  getPaidPlanForScope: async (scope: { organizationId: string }) =>
    plans.get(scope.organizationId) ?? "free",
}));
vi.mock("@/app/(app)/dashboard/domains/_lib/domains", () => ({
  getDomainRefs: async () => new Map(),
  assertBindableDomains: async () => {},
}));
vi.mock("@/app/(app)/dashboard/themes/_lib/queries", () => ({
  getDefaultThemeStyle: async () => null,
}));
vi.mock("@/lib/safety/web-risk", () => ({
  lookupWebRisk: async () => ({ status: "safe" }),
}));
vi.mock("@/lib/events/emit", () => ({
  emitCodesCreated: () => {},
  emitCodeUpdated: () => {},
}));
vi.mock("@/ee/audit-log/record", () => ({ recordAuditEvent: () => {} }));

const { fakeDb } = await import("../support/fake-db");
const { createCodes } = await import(
  "@/app/(app)/dashboard/codes/_lib/qr-codes"
);
const { findTakenSlugs } = await import("@/lib/slug-claims");
const { claimReadyArt, getReadyArtAllowance } = await import(
  "@/lib/ready-art/server"
);
const shared = await import("@/lib/ready-art/shared");

const NOW = new Date("2026-12-13T12:00:00Z");
const scopeOf = (user: string, workspace: string, role = "owner") =>
  ({ userId: user, organizationId: workspace, role }) as never;
const image = {
  key: "ready-art/x/a.webp",
  width: 1024,
  height: 1024,
  bytes: 1,
};

function design(id: string, slug: string, patch: Record<string, unknown> = {}) {
  return {
    id,
    slug,
    status: "available",
    title: `Design ${id}`,
    description: "A test picture.",
    presetId: "coral-reef",
    category: "nature",
    mode: "code",
    prompt: null,
    subjectTags: [],
    useCases: [],
    colors: [],
    colorNames: [],
    images: { full: image, display: image, thumb: image },
    scanScore: 90,
    blend: "none",
    claimedByUserId: null,
    claimedByOrganizationId: null,
    claimedCodeId: null,
    claimedPlan: null,
    claimedAt: null,
    createdAt: NOW,
    ...patch,
  };
}
const designRow = (id: string) =>
  (fakeDb.rows("readyArtDesign") as Record<string, unknown>[]).find(
    (row) => row.id === id,
  );
const codes = () => fakeDb.rows("qrCode") as Record<string, unknown>[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  plans.clear();
  fakeDb.defaults("qrCode", () => ({
    slugScope: "",
    contentType: "url",
    style: null,
    title: null,
    domainId: null,
    isActive: true,
    archivedAt: null,
    deletedAt: null,
    scanCount: 0,
    kind: "redirect",
    pageId: null,
    folderId: null,
    frozenAt: null,
    webRiskRecheckAt: null,
  }));
  // The real unique indexes (packages/database/schema.ts).
  fakeDb.unique("qrCode", "slugScope", "slug");
  fakeDb.unique("qrCode", "domainId", "slug");
  fakeDb.unique("readyArtDesign", "slug");
  fakeDb.seed("readyArtDesign", [
    design("d1", "Rsv0001"),
    design("d2", "Rsv0002"),
    design("d3", "Rsv0003"),
  ]);
});
afterEach(() => vi.useRealTimers());

describe("reserved short links", () => {
  it("are taken in the shared namespace, claimed or not, but free on a custom domain", async () => {
    expect([...(await findTakenSlugs(["Rsv0001", "Other12"], null))]).toEqual([
      "Rsv0001",
    ]);
    expect((await findTakenSlugs(["Rsv0001"], "domain_1")).size).toBe(0);
  });

  it("can't be chosen as a back-half, even on Pro", async () => {
    plans.set("ws_pro", "pro");
    await expect(
      createCodes(scopeOf("u_pro", "ws_pro"), [
        { destinationUrl: "https://example.com", slug: "Rsv0001" } as never,
      ]),
    ).rejects.toMatchObject({ code: "SLUG_TAKEN" });
  });

  it("stay free for the code that claimed the design", async () => {
    const { codeId } = await claimReadyArt(
      scopeOf("u_a", "ws_a"),
      { slug: "Rsv0001" },
      NOW,
    );
    expect(
      (await findTakenSlugs(["Rsv0001"], null, { exceptCodeId: codeId })).size,
    ).toBe(0);
    expect((await findTakenSlugs(["Rsv0001"], null)).has("Rsv0001")).toBe(true);
  });
});

describe("claiming", () => {
  it("makes a dynamic code with the design's slug in the workspace", async () => {
    const { codeId, slug } = await claimReadyArt(
      scopeOf("u_a", "ws_a"),
      { slug: "Rsv0001", destinationUrl: "https://example.com/menu" },
      NOW,
    );
    const code = codes().find((row) => row.id === codeId);
    expect(code).toMatchObject({
      slug: "Rsv0001",
      slugScope: "",
      organizationId: "ws_a",
      destinationUrl: "https://example.com/menu",
      createdVia: "ready-art",
    });
    expect(slug).toBe("Rsv0001");
    expect(designRow("d1")).toMatchObject({
      status: "claimed",
      claimedByUserId: "u_a",
      claimedByOrganizationId: "ws_a",
      claimedCodeId: codeId,
      claimedPlan: "free",
    });
  });

  it("points the code at the design's page when no destination is given", async () => {
    const { codeId } = await claimReadyArt(
      scopeOf("u_a", "ws_a"),
      { slug: "Rsv0001" },
      NOW,
    );
    expect(
      String(codes().find((row) => row.id === codeId)?.destinationUrl),
    ).toMatch(/\/ai\/art\/gallery\/Rsv0001$/);
  });

  it("gives a design to exactly one of two people claiming it at once", async () => {
    plans.set("ws_a", "pro");
    plans.set("ws_b", "pro");
    const results = await Promise.allSettled([
      claimReadyArt(scopeOf("u_a", "ws_a"), { slug: "Rsv0002" }, NOW),
      claimReadyArt(scopeOf("u_b", "ws_b"), { slug: "Rsv0002" }, NOW),
    ]);
    const won = results.filter((r) => r.status === "fulfilled");
    const lost = results.filter((r) => r.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect((lost[0] as PromiseRejectedResult).reason).toMatchObject({
      code: "READY_ART_TAKEN",
    });
    expect(codes().filter((row) => row.slug === "Rsv0002")).toHaveLength(1);
  });

  it("refuses a role that can't make codes, and leaves the design available", async () => {
    await expect(
      claimReadyArt(scopeOf("u_v", "ws_a", "viewer"), { slug: "Rsv0001" }, NOW),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(designRow("d1")?.status).toBe("available");
  });

  it("puts the design back when the workspace has no room for another dynamic code", async () => {
    fakeDb.seed(
      "qrCode",
      Array.from({ length: 10 }, (_, i) => ({
        id: `full_${i}`,
        userId: "u_a",
        organizationId: "ws_a",
        slug: `Full00${i}`,
        destinationUrl: "https://example.com",
        createdAt: NOW,
        updatedAt: NOW,
      })),
    );
    await expect(
      claimReadyArt(scopeOf("u_a", "ws_a"), { slug: "Rsv0001" }, NOW),
    ).rejects.toMatchObject({ code: "LIMIT_REACHED" });
    expect(designRow("d1")).toMatchObject({
      status: "available",
      claimedByUserId: null,
      claimedCodeId: null,
    });
  });
});

describe("the allowance", () => {
  it("gives Free one design in total, across the person's workspaces", async () => {
    await claimReadyArt(scopeOf("u_a", "ws_a"), { slug: "Rsv0001" }, NOW);
    expect(
      await getReadyArtAllowance(
        { userId: "u_a", organizationId: "ws_a2" },
        NOW,
      ),
    ).toMatchObject({
      plan: "free",
      limit: 1,
      used: 1,
      remaining: 0,
      per: "total",
    });
    await expect(
      claimReadyArt(scopeOf("u_a", "ws_a2"), { slug: "Rsv0002" }, NOW),
    ).rejects.toMatchObject({ status: 402, code: "READY_ART_ALLOWANCE_USED" });
    expect(designRow("d2")?.status).toBe("available");
  });

  it("counts Pro's claims in the workspace since the first of the month (UTC)", async () => {
    plans.set("ws_p", "pro");
    fakeDb.seed("readyArtDesign", [
      design("old", "Old0001", {
        status: "claimed",
        claimedByUserId: "u_p",
        claimedByOrganizationId: "ws_p",
        claimedAt: new Date("2026-11-30T23:59:00Z"),
        claimedPlan: "pro",
      }),
      ...Array.from({ length: 4 }, (_, i) =>
        design(`m${i}`, `Mon000${i}`, {
          status: "claimed",
          claimedByUserId: "u_other",
          claimedByOrganizationId: "ws_p",
          claimedAt: new Date("2026-12-02T10:00:00Z"),
          claimedPlan: "pro",
        }),
      ),
    ]);
    const allowance = await getReadyArtAllowance(
      { userId: "u_p", organizationId: "ws_p" },
      NOW,
    );
    expect(allowance).toMatchObject({
      limit: 5,
      used: 4,
      remaining: 1,
      per: "month",
    });
    expect(allowance.resetsAt).toBe("2027-01-01T00:00:00.000Z");
    await claimReadyArt(scopeOf("u_p", "ws_p"), { slug: "Rsv0001" }, NOW);
    await expect(
      claimReadyArt(scopeOf("u_p", "ws_p"), { slug: "Rsv0002" }, NOW),
    ).rejects.toMatchObject({ code: "READY_ART_ALLOWANCE_USED" });
  });

  it("can't be passed by claims made at the same time", async () => {
    const results = await Promise.allSettled([
      claimReadyArt(scopeOf("u_a", "ws_a"), { slug: "Rsv0001" }, NOW),
      claimReadyArt(scopeOf("u_a", "ws_a"), { slug: "Rsv0002" }, NOW),
      claimReadyArt(scopeOf("u_a", "ws_a"), { slug: "Rsv0003" }, NOW),
    ]);
    expect(
      results.filter((r) => r.status === "fulfilled").length,
    ).toBeLessThanOrEqual(1);
    expect(
      (fakeDb.rows("readyArtDesign") as { status: string }[]).filter(
        (row) => row.status === "claimed",
      ).length,
    ).toBeLessThanOrEqual(1);
  });
});

describe("a claimed design", () => {
  it("never goes back to the gallery, and its link stays reserved, after its code is deleted", async () => {
    const { codeId } = await claimReadyArt(
      scopeOf("u_a", "ws_a"),
      { slug: "Rsv0001" },
      NOW,
    );
    // Deleted for good (the trash emptied), the account gone with it.
    codes().splice(
      codes().findIndex((row) => row.id === codeId),
      1,
    );
    expect(designRow("d1")?.status).toBe("claimed");
    expect((await findTakenSlugs(["Rsv0001"], null)).has("Rsv0001")).toBe(true);
    plans.set("ws_b", "pro");
    await expect(
      claimReadyArt(scopeOf("u_b", "ws_b"), { slug: "Rsv0001" }, NOW),
    ).rejects.toMatchObject({ code: "READY_ART_TAKEN" });
  });
});

describe("shared helpers", () => {
  it("names colours", () => {
    expect(shared.colorName("#0b0b0b")).toBe("black");
    expect(shared.colorName("#f7f7f5")).toBe("white");
    expect(shared.colorName("#8a8a8a")).toBe("grey");
    expect(shared.colorName("#d62828")).toBe("red");
    expect(shared.colorName("#1d4ed8")).toBe("blue");
    expect(shared.colorName("#6b3e1f")).toBe("brown");
    expect(shared.colorName("#f4a261")).toBe("orange");
    expect(shared.colorName("#2a9d8f")).toBe("teal");
    expect(shared.colorName("not a colour")).toBeNull();
    expect(shared.colorNames(["#d62828", "#c1121f", "#1d4ed8"])).toEqual([
      "red",
      "blue",
    ]);
  });

  it("reads the gallery's filters and drops anything unknown", () => {
    expect(
      shared.parseReadyArtFilters({
        q: "  lighthouse ",
        category: "nature",
        style: "Bad Style!",
        use: "menu",
        color: "magenta",
        page: "2",
      }),
    ).toEqual({ q: "lighthouse", category: "nature", use: "menu", page: 2 });
    expect(shared.readyArtGalleryHref({ q: "fox", page: 1 })).toBe(
      "/ai/art/gallery?q=fox",
    );
  });

  it("counts Free's allowance in total and paid plans by calendar month", () => {
    expect(shared.readyArtWindow("free", NOW)).toEqual({
      per: "total",
      start: null,
      resetsAt: null,
    });
    expect(shared.readyArtWindow("business", NOW).start?.toISOString()).toBe(
      "2026-12-01T00:00:00.000Z",
    );
    expect(shared.readyArtAllowance("business", 25, NOW)).toMatchObject({
      limit: 20,
      remaining: 0,
    });
  });
});

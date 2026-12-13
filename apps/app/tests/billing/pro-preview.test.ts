// The Pro preview (owner decision, 29 Nov 2026): a free, no-card, 14-day
// taste of Pro, once per person, for people who never had a subscription
// (lib/pro-preview.ts). Since 13 Dec 2026 no new one starts: POST
// /api/pro-preview refuses, and "Try Pro free" starts Pro's free trial
// through Polar's checkout (tests/billing/trial-checkout.test.ts), for
// the same people, by this file's eligibility reads. The previews already
// running keep working: their own plan counts as Pro for limits and
// features, in the app (lib/plans.ts getPlan and the workspace plans built
// on it) and in packages/auth (seats, more workspaces: plan.ts bestPlanOf);
// AI art stays at Free's allowance (lib/ai/art.ts reads the paid plan
// only); a paid plan always wins; and when it ends it simply stops
// counting. A Pro trial's subscription ("trialing") grants Pro the same
// way, with AI art at Free's allowance too.
//
// The database is the in-memory fake (tests/support/fake-db.ts); whether
// this deployment sells Pro is faked; nothing connects anywhere.
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => {
  // lib/pricing.ts and packages/auth/plan.ts read the Business products when
  // they load; any other product counts as Pro.
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID = "prod_business_m";
  return {
    sellsPro: true,
    /** The signed-in user (null: signed out) */
    userId: null as string | null,
    tracked: [] as { event: string; props: unknown }[],
  };
});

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
vi.mock("@/lib/checkout-availability", () => ({
  getCheckoutOpen: () => ({ pro: state.sellsPro, business: state.sellsPro }),
}));
vi.mock("@/lib/analytics/server", () => ({
  trackServer: (event: string, props: unknown) => {
    state.tracked.push({ event, props });
  },
  trackServerAfter: () => {},
  userEventOptions: async () => ({}),
}));
vi.mock("@/lib/shared", async (importOriginal) => {
  const { UnauthorizedError } = await import("@/types/errors");
  return {
    ...(await importOriginal<typeof import("@/lib/shared")>()),
    getCurrentUserId: async () => {
      if (!state.userId) throw new UnauthorizedError();
      return state.userId;
    },
  };
});

const { fakeDb } = await import("../support/fake-db");
const preview = await import("@/lib/pro-preview");
const plans = await import("@/lib/plans");
const authPlan = await import("../../../../packages/auth/plan");
const { getArtCredits } = await import("@/lib/ai/art");
const { AI_ART_PER_MONTH } = await import("@/lib/plan-allowances");
const { POST } = await import("@/app/api/pro-preview/route");

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-11-29T12:00:00Z");

fakeDb.unique("proPreview", "userId");

function seedPreview(userId: string, endsAt: Date, startedAt?: Date) {
  fakeDb.seed("proPreview", [
    {
      userId,
      startedAt: startedAt ?? new Date(endsAt.getTime() - 14 * DAY),
      endsAt,
      source: "limit_dialog",
    },
  ]);
}

function seedSubscription(
  userId: string,
  status: string,
  productId = "prod_pro_m",
) {
  fakeDb.seed("subscription", [
    {
      id: `sub_${userId}_${status}`,
      userId,
      status,
      productId,
      pastDueSince: null,
      createdAt: new Date("2026-10-01T00:00:00Z"),
    },
  ]);
}

function seedMember(userId: string, organizationId: string, role: string) {
  fakeDb.seed("member", [
    { id: `m_${userId}_${organizationId}`, userId, organizationId, role },
  ]);
}

beforeEach(() => {
  fakeDb.reset();
  state.sellsPro = true;
  state.userId = null;
  state.tracked = [];
});

describe("who may start one", () => {
  it("someone who never had a subscription or a preview", async () => {
    const got = await preview.getProPreviewState("u_new", NOW);
    expect(got).toEqual({ status: "eligible" });
    expect(preview.summarizeProPreview(got)).toEqual({
      eligible: true,
      endsAt: null,
    });
  });

  it.each(["active", "canceled", "past_due", "incomplete"])(
    "not someone who had a subscription (%s)",
    async (status) => {
      seedSubscription("u_paid", status);
      const got = await preview.getProPreviewState("u_paid", NOW);
      expect(got).toEqual({ status: "subscribed" });
      expect(preview.summarizeProPreview(got).eligible).toBe(false);
    },
  );

  it("not someone whose preview is running, and says when it ends", async () => {
    const endsAt = new Date(NOW.getTime() + 3 * DAY);
    seedPreview("u_on", endsAt);
    const got = await preview.getProPreviewState("u_on", NOW);
    expect(got.status).toBe("active");
    expect(preview.summarizeProPreview(got)).toEqual({
      eligible: false,
      endsAt: endsAt.toISOString(),
    });
  });

  it("not someone who already used theirs", async () => {
    seedPreview("u_used", new Date(NOW.getTime() - DAY));
    const got = await preview.getProPreviewState("u_used", NOW);
    expect(got.status).toBe("ended");
    expect(preview.summarizeProPreview(got)).toEqual({
      eligible: false,
      endsAt: null,
    });
  });

  it("nobody where this deployment doesn't sell Pro", async () => {
    state.sellsPro = false;
    expect(await preview.getProPreviewState("u_new", NOW)).toEqual({
      status: "unavailable",
    });
  });

  it("nobody before the table exists, without failing", async () => {
    fakeDb.missing("proPreview");
    expect(await preview.getProPreviewState("u_new", NOW)).toEqual({
      status: "unavailable",
    });
  });
});

describe("POST /api/pro-preview: no new previews", () => {
  // The route reads nothing of the request: every caller gets the same
  // answer, signed in or out, from any page.
  const post = async () => {
    const response = POST();
    return { status: response.status, body: await response.json() };
  };

  it("refuses an eligible, signed-in person with 503 unavailable and writes nothing", async () => {
    state.userId = "u_new";
    expect((await preview.getProPreviewState("u_new", NOW)).status).toBe(
      "eligible",
    );
    const { status, body } = await post();
    expect(status).toBe(503);
    expect(body).toMatchObject({ ok: false, code: "UNAVAILABLE" });
    expect(fakeDb.rows("proPreview")).toEqual([]);
    expect(state.tracked).toEqual([]);
  });

  it("leaves a running preview alone", async () => {
    const endsAt = new Date(Date.now() + 5 * DAY);
    seedPreview("u_on", endsAt);
    state.userId = "u_on";
    expect((await post()).status).toBe(503);
    expect(fakeDb.rows("proPreview")).toEqual([
      expect.objectContaining({ userId: "u_on", endsAt }),
    ]);
    expect(await plans.getPlan("u_on")).toBe("pro");
  });
});

describe("the plan while it runs", () => {
  const running = () => seedPreview("u_on", new Date(Date.now() + 5 * DAY));

  it("an active preview counts as Pro; the paid plan stays Free", async () => {
    running();
    expect(await plans.getPlan("u_on")).toBe("pro");
    expect(await plans.getPaidPlan("u_on")).toBe("free");
    expect(
      await plans.getPlanForScope({ userId: "u_on", organizationId: null }),
    ).toBe("pro");
    expect(
      await plans.getPaidPlanForScope({ userId: "u_on", organizationId: null }),
    ).toBe("free");
  });

  it("an expired preview counts for nothing", async () => {
    seedPreview("u_used", new Date(Date.now() - 60 * 1000));
    expect(await plans.getPlan("u_used")).toBe("free");
  });

  it("a paid plan always wins", async () => {
    running();
    seedSubscription("u_on", "active", "prod_business_m");
    expect(await plans.getPlan("u_on")).toBe("business");
    expect(await plans.getPaidPlan("u_on")).toBe("business");
  });

  it("lifts the workspaces they own or pay for, not ones they're a member of", async () => {
    running();
    seedMember("u_on", "org_own", "owner");
    seedMember("u_on", "org_billing", "billing");
    seedMember("u_on", "org_other", "member");
    seedMember("u_owner", "org_other", "owner");
    expect(await plans.getOwnerPlanForOrganization("org_own")).toBe("pro");
    expect(await plans.getOwnerPlanForOrganization("org_billing")).toBe("pro");
    expect(await plans.getOwnerPlanForOrganization("org_other")).toBe("free");
    expect(await plans.getPaidOwnerPlanForOrganization("org_own")).toBe("free");
    expect(
      await plans.getPaidPlanForScope({
        userId: "u_on",
        organizationId: "org_own",
      }),
    ).toBe("free");
  });

  it("AI art stays at Free's allowance", async () => {
    running();
    seedMember("u_on", "org_own", "owner");
    for (const organizationId of [null, "org_own"]) {
      const credits = await getArtCredits({ userId: "u_on", organizationId });
      expect(credits).toMatchObject({
        plan: "free",
        limit: AI_ART_PER_MONTH.free,
      });
    }
    // A real Pro subscription does lift it.
    seedSubscription("u_on", "active");
    expect(
      await getArtCredits({ userId: "u_on", organizationId: null }),
    ).toMatchObject({ plan: "pro", limit: AI_ART_PER_MONTH.pro });
  });

  it("packages/auth counts it: more workspaces and Pro's seats", async () => {
    running();
    seedMember("u_on", "org_own", "owner");
    expect((await authPlan.userPlanLimits("u_on")).teams).toBe(true);
    expect(await authPlan.workspacePlanTier("org_own")).toBe("pro");
    expect((await authPlan.workspacePlanLimits("org_own")).teamMembers).toBe(3);
  });

  it("packages/auth: an expired preview is Free, a paid plan wins", async () => {
    seedPreview("u_used", new Date(Date.now() - 60 * 1000));
    seedMember("u_used", "org_used", "owner");
    expect((await authPlan.userPlanLimits("u_used")).teams).toBe(false);
    expect(await authPlan.workspacePlanTier("org_used")).toBe("free");

    running();
    seedSubscription("u_on", "active", "prod_business_m");
    seedMember("u_on", "org_own", "owner");
    expect(await authPlan.workspacePlanTier("org_own")).toBe("business");
  });

  it("before the table exists, plans stay what they were", async () => {
    fakeDb.missing("proPreview");
    expect(await plans.getPlan("u_new")).toBe("free");
    expect((await authPlan.userPlanLimits("u_new")).teams).toBe(false);
  });
});

describe("a Pro trial (Polar's trialing)", () => {
  it("grants Pro and bills as Pro; AI follows Free's allowance", async () => {
    seedSubscription("u_trial", "trialing");
    seedMember("u_trial", "org_trial", "owner");
    expect(await plans.getPlan("u_trial")).toBe("pro");
    expect(await plans.getPaidPlan("u_trial")).toBe("pro");
    expect(await plans.getOwnerPlanForOrganization("org_trial")).toBe("pro");
    expect(await plans.getAiPlan("u_trial")).toBe("free");
    for (const organizationId of [null, "org_trial"]) {
      expect(
        await plans.getPaidPlanForScope({ userId: "u_trial", organizationId }),
      ).toBe("free");
    }
    expect(await authPlan.workspacePlanTier("org_trial")).toBe("pro");
  });

  it("AI art stays at Free's allowance until the trial is paid", async () => {
    seedSubscription("u_trial", "trialing");
    seedMember("u_trial", "org_trial", "owner");
    for (const organizationId of [null, "org_trial"]) {
      expect(
        await getArtCredits({ userId: "u_trial", organizationId }),
      ).toMatchObject({ plan: "free", limit: AI_ART_PER_MONTH.free });
    }
  });

  it("once Polar charges it (active), AI art is Pro's", async () => {
    seedSubscription("u_paid", "active");
    expect(await plans.getAiPlan("u_paid")).toBe("pro");
    expect(
      await getArtCredits({ userId: "u_paid", organizationId: null }),
    ).toMatchObject({ plan: "pro", limit: AI_ART_PER_MONTH.pro });
  });
});

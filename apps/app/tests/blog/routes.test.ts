// The blog's routes (app/api/blog/*) on in-memory tables: off without the
// blog, writes from this origin only and as JSON, sign-in and a usable name
// before writing, posts checked against the site's feed (fetched with the
// zone key, kept, and fetched again for an unknown slug), reads that never
// carry an email or a user id, views counted once and never for bots, and
// the reply email: who gets it, who's skipped, one an hour per thread, and
// its one-click unsubscribe.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => ({
  blog: true,
  userId: null as string | null,
  posts: [
    { slug: "post", title: "How big should a QR code be?", date: "2026-12-01" },
  ],
  postsStatus: 200,
  fetches: [] as { url: string; key: string | null }[],
  after: [] as (() => unknown)[],
  sent: [] as Record<string, unknown>[],
  limited: new Set<string>(),
  used: new Map<string, number>(),
  env: {
    SITE_ORIGIN: "http://site.test",
    SITE_ZONE_KEY: "zone-key-zone-key-zone-key-zone-key",
    EMAIL_FROM: "QRdx <hello@qrdx.test>",
  } as Record<string, string | undefined>,
}));

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@/env", () => ({ env: state.env }));
vi.mock("@/lib/site-zone-on", () => ({ siteServes: () => state.blog }));
vi.mock("@/lib/community/viewer", () => ({
  viewerId: async () => state.userId,
}));
vi.mock("@/lib/safety/limits", () => ({
  safetyLimits: () => ({ youngAccountDays: 7 }),
}));
vi.mock("@/lib/log-error", () => ({
  logError: () => {},
  errorSummary: () => ({ name: "Error" }),
}));
vi.mock("@repo/rate-limit", () => ({
  // Reply emails allow one per person and thread; the rest are over their
  // limit only when a test says so (by the key's first part).
  createRateLimiter: ({ prefix }: { prefix?: string } = {}) => ({
    limit: async (key: string) => {
      const full = `${prefix ?? ""}:${key}`;
      const used = (state.used.get(full) ?? 0) + 1;
      state.used.set(full, used);
      const once = prefix === "qrdx:blog-reply-email";
      return {
        success: once
          ? used === 1
          : !state.limited.has(key.replace(/:.*$/, "")),
        reset: Date.now() + 60_000,
      };
    },
  }),
  slidingWindow: () => ({}),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => state.after.push(task),
}));
vi.mock("@/lib/email/send", () => ({
  sendEmail: async (options: Record<string, unknown>) => {
    state.sent.push(options);
    return { sent: true };
  },
}));
vi.mock("@/lib/i18n/email", async () => {
  const { createTranslator } = await import("use-intl/core");
  const messages = (await import("@/messages/en.json")).default;
  return {
    emailIntl: async () => ({
      locale: "en",
      t: createTranslator({ locale: "en", messages, namespace: "emails" }),
    }),
  };
});

const listRoute = await import("@/app/api/blog/posts/[slug]/comments/route");
const viewRoute = await import("@/app/api/blog/posts/[slug]/view/route");
const commentRoute = await import("@/app/api/blog/comments/[id]/route");
const reportRoute = await import("@/app/api/blog/comments/[id]/report/route");
const statsRoute = await import("@/app/api/blog/stats/route");
const { forgetBlogPosts } = await import("@/lib/blog/posts");
const { forgetDaySalt } = await import("@/lib/blog/views");
const { verifyBlogRepliesToken } = await import("@/lib/events/unsubscribe");

const ORIGIN = "https://qrdx.test";
const BROWSER =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131 Safari/537.36";

function request(
  method: string,
  path: string,
  {
    body,
    origin = ORIGIN,
    ua = BROWSER,
    type = "application/json",
  }: {
    body?: unknown;
    origin?: string | null;
    ua?: string;
    type?: string | null;
  } = {},
) {
  const headers = new Headers({
    host: "qrdx.test",
    "user-agent": ua,
    "x-real-ip": "203.0.113.9",
  });
  if (origin) headers.set("origin", origin);
  if (body !== undefined && type) headers.set("content-type", type);
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const slug = (value = "post") => ({ params: Promise.resolve({ slug: value }) });
const id = (value: string) => ({ params: Promise.resolve({ id: value }) });

async function post(text: string, replyTo?: string) {
  const response = await listRoute.POST(
    request("POST", "/api/blog/posts/post/comments", {
      body: { text, replyTo },
    }),
    slug(),
  );
  return { status: response.status, body: await response.json() };
}

function person(id: string, fields: Record<string, unknown> = {}) {
  return {
    id,
    name: `${id[0]?.toUpperCase()}${id.slice(1)} Lee`,
    // Not a reserved test domain: no email ever goes to those.
    email: `${id}@mail.qrdx-tests.dev`,
    emailVerified: true,
    banned: false,
    banExpires: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    locale: "en",
    settings: null,
    ...fields,
  };
}

beforeEach(() => {
  fakeDb.resetAll();
  forgetBlogPosts();
  forgetDaySalt();
  Object.assign(state, {
    blog: true,
    userId: null,
    postsStatus: 200,
    fetches: [],
    after: [],
    sent: [],
    limited: new Set(),
    used: new Map(),
  });
  fakeDb.unique("blogCommentReport", "commentId", "reporterUserId");
  fakeDb.unique("blogViewSalt", "day");
  fakeDb.unique("blogViewSeen", "day", "postSlug", "visitorHash");
  fakeDb.unique("blogPostViewDay", "postSlug", "day");
  fakeDb.defaults("blogComment", () => ({
    editedAt: null,
    deletedAt: null,
    moderatedAt: null,
  }));
  fakeDb.seed("user", [
    person("ana"),
    person("ben"),
    person("cat", { settings: { blogReplyEmails: false } }),
    person("jdoe1987", { name: "jdoe1987" }),
  ]);
  vi.stubGlobal("fetch", async (url: URL | string, init?: RequestInit) => {
    state.fetches.push({
      url: String(url),
      key: new Headers(init?.headers).get("x-qrdx-site-key"),
    });
    // The site's feed, as apps/site's /blog/rss.xml writes it.
    const items = state.posts
      .map(
        (post) =>
          `<item><title>${post.title.replace(/&/g, "&amp;")}</title><link>https://qrdx.dev/blog/${post.slug}</link><pubDate>${new Date(post.date).toUTCString()}</pubDate></item>`,
      )
      .join("");
    return new Response(
      `<rss version="2.0"><channel>${items}</channel></rss>`,
      {
        status: state.postsStatus,
      },
    );
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("the gate", () => {
  it("answers 404 everywhere without the blog", async () => {
    state.blog = false;
    expect((await statsRoute.GET()).status).toBe(404);
    expect(
      (
        await listRoute.GET(
          request("GET", "/api/blog/posts/post/comments"),
          slug(),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await viewRoute.POST(
          request("POST", "/api/blog/posts/post/view"),
          slug(),
        )
      ).status,
    ).toBe(404);
  });

  it("refuses writes from another origin, without an Origin, or not as JSON", async () => {
    state.userId = "ana";
    for (const origin of ["https://evil.test", null]) {
      const response = await listRoute.POST(
        request("POST", "/x", { body: { text: "hi" }, origin }),
        slug(),
      );
      expect(response.status).toBe(403);
      expect((await response.json()).code).toBe("CROSS_ORIGIN");
    }
    const form = await listRoute.POST(
      request("POST", "/x", { body: { text: "hi" }, type: "text/plain" }),
      slug(),
    );
    expect(form.status).toBe(415);
    expect(fakeDb.rows("blogComment")).toEqual([]);
  });
});

describe("comments", () => {
  it("needs a session and a usable name", async () => {
    expect((await post("hi")).body.code).toBe("SIGN_IN");
    state.userId = "jdoe1987";
    const named = await post("hi");
    expect(named).toMatchObject({
      status: 403,
      body: { code: "NAME_REQUIRED" },
    });
  });

  it("checks the post against the site's list, with the zone key", async () => {
    state.userId = "ana";
    const missing = await listRoute.POST(
      request("POST", "/x", { body: { text: "hi" } }),
      slug("not-a-post"),
    );
    expect(missing.status).toBe(404);
    expect(state.fetches[0]).toEqual({
      url: "http://site.test/blog/rss.xml",
      key: "zone-key-zone-key-zone-key-zone-key",
    });
    expect((await post("hi")).status).toBe(201);
    expect(state.fetches).toHaveLength(1);
  });

  it("answers 503 when the site's list can't be read", async () => {
    state.userId = "ana";
    state.postsStatus = 500;
    expect((await post("hi")).body.code).toBe("UNAVAILABLE");
  });

  it("lists threads with the reader, never an email or a user id", async () => {
    state.userId = "ana";
    const top = await post("First");
    state.userId = "ben";
    await post("Reply", top.body.comment.id);
    state.userId = "jdoe1987";
    const response = await listRoute.GET(
      request("GET", "/api/blog/posts/post/comments"),
      slug(),
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body.viewer).toEqual({
      signedIn: true,
      name: null,
      needsName: true,
      canComment: false,
      reason: "NAME_REQUIRED",
      canLink: true,
    });
    expect(body.count).toBe(2);
    expect(body.threads[0].replies[0].body).toBe("Reply");
    const text = JSON.stringify(body);
    expect(text).not.toMatch(/qrdx-tests|"ana"|"ben"|jdoe1987/);
  });

  it("edits and deletes one's own comment, and reports another's", async () => {
    state.userId = "ana";
    const top = (await post("Frist")).body.comment;
    const edited = await commentRoute.PATCH(
      request("PATCH", "/x", { body: { text: "First" } }),
      id(top.id),
    );
    expect((await edited.json()).comment.body).toBe("First");
    state.userId = "ben";
    const report = await reportRoute.POST(
      request("POST", "/x", { body: { reason: "spam" } }),
      id(top.id),
    );
    expect(report.status).toBe(200);
    const notMine = await commentRoute.DELETE(
      request("DELETE", "/x"),
      id(top.id),
    );
    expect(notMine.status).toBe(403);
    state.userId = "ana";
    const gone = await commentRoute.DELETE(request("DELETE", "/x"), id(top.id));
    expect(await gone.json()).toEqual({ ok: true, state: "deleted" });
  });

  it("answers 429 over the limits", async () => {
    state.userId = "ana";
    state.limited.add("blog-comment");
    const limited = await post("hi");
    expect(limited).toMatchObject({
      status: 429,
      body: { code: "RATE_LIMITED" },
    });
  });
});

describe("reply emails", () => {
  it("emails the answered author and the thread's starter, skipping the replier and anyone who turned them off", async () => {
    state.userId = "ana";
    const top = (await post("Top")).body.comment;
    state.userId = "cat";
    const catReply = (await post("Cat here", top.id)).body.comment;
    state.userId = "ben";
    await post("Ben answers Cat", catReply.id);
    for (const task of state.after.splice(0)) await task();
    const to = state.sent.map((mail) => mail.to);
    // Cat's reply emails Ana. Ben's answer to Cat: Cat turned these emails
    // off, and Ana, who started the thread, already had this hour's.
    expect(to).toEqual(["ana@mail.qrdx-tests.dev"]);
    const mail = state.sent[0] as {
      subject: string;
      unsubscribeUrl: string;
      idempotencyKey: string;
    };
    expect(mail.subject).toBe("Cat replied to your comment");
    expect(mail.idempotencyKey).toMatch(/^blog-reply:/);
    const token = new URL(mail.unsubscribeUrl).searchParams.get("token") ?? "";
    expect(verifyBlogRepliesToken(token)).toBe("ana");
  });

  it("sends at most one per person and thread an hour, and none to a reserved address", async () => {
    state.userId = "ana";
    const top = (await post("Top")).body.comment;
    state.userId = "ben";
    await post("One", top.id);
    for (const task of state.after.splice(0)) await task();
    await post("Two", top.id);
    for (const task of state.after.splice(0)) await task();
    expect(state.sent).toHaveLength(1);
    const ana = fakeDb.find("user", { id: "ana" });
    if (ana) ana.email = "ana@example.com";
    state.used.clear();
    await post("Three", top.id);
    for (const task of state.after.splice(0)) await task();
    expect(state.sent).toHaveLength(1);
  });
});

describe("views and counts", () => {
  it("counts a visitor once and never a bot, and answers the post's counts", async () => {
    const view = async (ua = BROWSER) =>
      (await viewRoute.POST(request("POST", "/x", { ua }), slug())).json();
    expect(await view()).toMatchObject({
      counted: true,
      views: 1,
      comments: 0,
    });
    expect(await view()).toMatchObject({ counted: false, views: 1 });
    expect(
      await view("Googlebot/2.1 (+http://www.google.com/bot.html)"),
    ).toMatchObject({
      counted: false,
      views: 1,
    });
    const stats = await statsRoute.GET();
    expect(stats.headers.get("cache-control")).toContain("s-maxage=60");
    expect(await stats.json()).toEqual({
      ok: true,
      posts: { post: { views: 1, comments: 0 } },
    });
  });

  it("refuses a view from another origin", async () => {
    const response = await viewRoute.POST(
      request("POST", "/x", { origin: "https://evil.test" }),
      slug(),
    );
    expect(response.status).toBe(403);
    expect(fakeDb.rows("blogPostViewDay")).toEqual([]);
  });
});

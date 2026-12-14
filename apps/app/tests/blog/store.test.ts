// Blog comments and views against in-memory tables (tests/support/fake-db):
// who may write, posting and replying (one level deep), duplicates, the edit
// window, deleting, reports holding a comment at the third account, the
// counts, and views counted once per visitor per post per day under a salt
// that's made once a day and deleted with its dedupe rows.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@/lib/safety/limits", () => ({
  safetyLimits: () => ({ youngAccountDays: 7 }),
}));

const {
  createComment,
  deleteComment,
  editComment,
  listThreads,
  loadViewer,
  reportComment,
  writeRefusal,
} = await import("@/lib/blog/comments");
const {
  blogVisitorHash,
  countView,
  daySalt,
  forgetDaySalt,
  postCounts,
  pruneBlogViews,
  utcDay,
} = await import("@/lib/blog/views");

const NOW = new Date("2026-12-14T12:00:00Z");
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const OLD = new Date("2026-01-01T00:00:00Z");

function person(id: string, fields: Record<string, unknown> = {}) {
  return {
    id,
    name: `${id[0]?.toUpperCase()}${id.slice(1)} Lee`,
    email: `${id}@example.com`,
    emailVerified: true,
    banned: false,
    banExpires: null,
    createdAt: OLD,
    ...fields,
  };
}

async function viewer(id: string) {
  const loaded = await loadViewer(id, NOW);
  if (!loaded) throw new Error(`no viewer ${id}`);
  return loaded;
}

beforeEach(() => {
  fakeDb.resetAll();
  forgetDaySalt();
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
    person("cat"),
    person("dan"),
    person("jdoe1987", { name: "jdoe1987" }),
    person("new", { createdAt: later(-60) }),
    person("banned", { banned: true }),
    person("unverified", { emailVerified: false }),
  ]);
  fakeDb.seed("communityProfile", [
    {
      id: "p_dan",
      kind: "person",
      status: "active",
      userId: "dan",
      handle: "dan_makes",
    },
  ]);
});

describe("who may write", () => {
  it("needs a verified, unbanned account with a usable name", async () => {
    expect(writeRefusal(null)?.code).toBe("SIGN_IN");
    expect(writeRefusal(await viewer("banned"))?.code).toBe("BANNED");
    expect(writeRefusal(await viewer("unverified"))?.code).toBe("UNVERIFIED");
    expect(writeRefusal(await viewer("jdoe1987"))?.code).toBe("NAME_REQUIRED");
    expect(writeRefusal(await viewer("ana"))).toBeNull();
  });

  it("signs with the handle, else the first name", async () => {
    expect((await viewer("dan")).author).toEqual({
      name: "@dan_makes",
      handle: "dan_makes",
    });
    expect((await viewer("ana")).author).toEqual({ name: "Ana", handle: null });
  });
});

describe("comments", () => {
  it("posts, replies one level deep, and lists what a reader sees", async () => {
    const top = await createComment({
      slug: "post",
      viewer: await viewer("ana"),
      text: "  Great post  ",
      now: NOW,
    });
    expect(top).toMatchObject({
      body: "Great post",
      state: "published",
      mine: true,
    });
    const reply = await createComment({
      slug: "post",
      viewer: await viewer("ben"),
      text: "Agreed",
      replyTo: top.id,
      now: later(1),
    });
    const nested = await createComment({
      slug: "post",
      viewer: await viewer("cat"),
      text: "Me too",
      replyTo: reply.id,
      now: later(2),
    });
    expect(nested.replyingTo).toBe("Ben");
    expect(fakeDb.find("blogComment", { id: nested.id })).toMatchObject({
      parentId: top.id,
      replyToId: reply.id,
    });

    const { threads } = await listThreads("post", null, { now: later(3) });
    expect(threads).toHaveLength(1);
    expect(threads[0]?.replies.map((r) => r.body)).toEqual([
      "Agreed",
      "Me too",
    ]);
    expect(JSON.stringify(threads)).not.toMatch(/example\.com|"ana"|"ben"/);
  });

  it("refuses a reply on another post and a duplicate", async () => {
    const top = await createComment({
      slug: "post",
      viewer: await viewer("ana"),
      text: "Hello",
      now: NOW,
    });
    await expect(
      createComment({
        slug: "other",
        viewer: await viewer("ben"),
        text: "Hi",
        replyTo: top.id,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      createComment({
        slug: "post",
        viewer: await viewer("ana"),
        text: "Hello",
        now: later(5),
      }),
    ).rejects.toMatchObject({ code: "DUPLICATE", status: 409 });
    await expect(
      createComment({
        slug: "post",
        viewer: await viewer("ana"),
        text: "Hello",
        now: later(11),
      }),
    ).resolves.toMatchObject({ body: "Hello" });
  });

  it("keeps links from new accounts out", async () => {
    await expect(
      createComment({
        slug: "post",
        viewer: await viewer("new"),
        text: "see https://spam.example",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "NO_LINKS_YET", status: 400 });
  });

  it("edits within 15 minutes, only one's own", async () => {
    const ana = await viewer("ana");
    const top = await createComment({
      slug: "post",
      viewer: ana,
      text: "Frist",
      now: NOW,
    });
    await expect(
      editComment({
        id: top.id,
        viewer: await viewer("ben"),
        text: "x",
        now: later(1),
      }),
    ).rejects.toMatchObject({ code: "NOT_YOURS", status: 403 });
    const edited = await editComment({
      id: top.id,
      viewer: ana,
      text: "First",
      now: later(14),
    });
    expect(edited.body).toBe("First");
    expect(edited.editedAt).toBe(later(14).toISOString());
    await expect(
      editComment({ id: top.id, viewer: ana, text: "Late", now: later(16) }),
    ).rejects.toMatchObject({ code: "EDIT_WINDOW_OVER" });
  });

  it("deletes at any time, erasing the text, with a placeholder while replies hang off it", async () => {
    const ana = await viewer("ana");
    const top = await createComment({
      slug: "post",
      viewer: ana,
      text: "Mine",
      now: NOW,
    });
    await createComment({
      slug: "post",
      viewer: await viewer("ben"),
      text: "Reply",
      replyTo: top.id,
      now: later(1),
    });
    await deleteComment({ id: top.id, viewer: ana, now: later(600) });
    expect(fakeDb.find("blogComment", { id: top.id })).toMatchObject({
      status: "deleted",
      body: "",
    });
    const { threads } = await listThreads("post", null, { now: later(601) });
    expect(threads[0]).toMatchObject({
      state: "deleted",
      body: "",
      author: null,
    });
    expect(threads[0]?.replies).toHaveLength(1);
    await expect(
      deleteComment({ id: top.id, viewer: ana, now: later(602) }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("holds a comment at the third report from a different account", async () => {
    const top = await createComment({
      slug: "post",
      viewer: await viewer("ana"),
      text: "Buy now",
      now: NOW,
    });
    await expect(
      reportComment({
        id: top.id,
        viewer: await viewer("ana"),
        reason: "spam",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "OWN_COMMENT" });
    for (const id of ["ben", "ben", "cat"]) {
      expect(
        await reportComment({
          id: top.id,
          viewer: await viewer(id),
          reason: "spam",
          now: NOW,
        }),
      ).toEqual({ held: false });
    }
    expect(fakeDb.rows("blogCommentReport")).toHaveLength(2);
    expect(
      await reportComment({
        id: top.id,
        viewer: await viewer("dan"),
        reason: "spam",
        now: NOW,
      }),
    ).toEqual({ held: true });
    expect(fakeDb.find("blogComment", { id: top.id })?.status).toBe("held");

    expect((await listThreads("post", "ben", { now: NOW })).threads).toEqual(
      [],
    );
    const own = await listThreads("post", "ana", { now: NOW });
    expect(own.threads[0]).toMatchObject({
      state: "held",
      body: "Buy now",
      mine: true,
    });
  });

  it("counts live comments, not held ones or a banned author's", async () => {
    await createComment({
      slug: "post",
      viewer: await viewer("ana"),
      text: "One",
      now: NOW,
    });
    await createComment({
      slug: "post",
      viewer: await viewer("ben"),
      text: "Two",
      now: NOW,
    });
    const ben = fakeDb.find("user", { id: "ben" });
    if (ben) ben.banned = true;
    expect((await postCounts("post", NOW)).get("post")?.comments).toBe(1);
  });
});

describe("views", () => {
  it("counts a visitor once per post per day", async () => {
    const day = utcDay(NOW);
    const salt = await daySalt(day);
    const hash = blogVisitorHash(salt, "203.0.113.9", "Mozilla/5.0");
    expect(await countView("post", day, hash)).toBe(true);
    expect(await countView("post", day, hash)).toBe(false);
    expect(await countView("other", day, hash)).toBe(true);
    const other = blogVisitorHash(salt, "203.0.113.10", "Mozilla/5.0");
    expect(await countView("post", day, other)).toBe(true);
    expect((await postCounts(undefined, NOW)).get("post")?.views).toBe(2);
  });

  it("makes one salt a day, and a new day's deletes the old ones", async () => {
    const day = utcDay(NOW);
    const salt = await daySalt(day);
    forgetDaySalt();
    expect(await daySalt(day)).toBe(salt);
    await countView("post", day, blogVisitorHash(salt, "ip", "ua"));
    forgetDaySalt();
    const next = await daySalt(day + 1);
    expect(next).not.toBe(salt);
    expect(fakeDb.rows("blogViewSalt").map((r) => r.day)).toEqual([day + 1]);
    expect(fakeDb.rows("blogViewSeen")).toEqual([]);
    expect((await postCounts("post", NOW)).get("post")?.views).toBe(1);
    expect(await pruneBlogViews(day + 2)).toEqual({ salts: 1, seen: 0 });
  });

  it("answers nothing, not an error, before the tables exist", async () => {
    fakeDb.missing("blogPostViewDay", "blogComment");
    expect((await postCounts(undefined, NOW)).size).toBe(0);
    fakeDb.missing("blogViewSalt", "blogViewSeen");
    expect(await pruneBlogViews(1)).toEqual({ salts: 0, seen: 0 });
  });
});

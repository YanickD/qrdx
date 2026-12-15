// A post's comments as one reader sees them (lib/blog/threads.ts): order,
// placeholders for deleted and removed comments that have replies, a held
// comment shown to its author only, "replying to" names, and who can edit.
import { describe, expect, it } from "vitest";
import { buildThreads, type CommentRow, liveCount } from "@/lib/blog/threads";

const NOW = new Date("2026-12-14T12:00:00Z");
const minutesAgo = (minutes: number) =>
  new Date(NOW.getTime() - minutes * 60_000);

function row(id: string, fields: Partial<CommentRow> = {}): CommentRow {
  const userId = fields.userId === undefined ? `u_${id}` : fields.userId;
  return {
    id,
    parentId: null,
    replyToId: null,
    userId,
    body: `text of ${id}`,
    status: "published",
    createdAt: minutesAgo(60),
    editedAt: null,
    author: userId ? { name: `Name ${id}`, handle: null } : null,
    authorBanned: false,
    ...fields,
  };
}

describe("buildThreads", () => {
  it("puts threads newest first and replies oldest first", () => {
    const tops = [
      row("old", { createdAt: minutesAgo(90) }),
      row("new", { createdAt: minutesAgo(10) }),
    ];
    const replies = [
      row("r2", {
        parentId: "old",
        replyToId: "old",
        createdAt: minutesAgo(5),
      }),
      row("r1", {
        parentId: "old",
        replyToId: "old",
        createdAt: minutesAgo(50),
      }),
    ];
    const threads = buildThreads(tops, replies, null, NOW);
    expect(threads.map((t) => t.id)).toEqual(["new", "old"]);
    expect(threads[1]?.replies.map((r) => r.id)).toEqual(["r1", "r2"]);
  });

  it("names whom a reply to a reply answers", () => {
    const threads = buildThreads(
      [row("top")],
      [
        row("r1", {
          parentId: "top",
          replyToId: "top",
          createdAt: minutesAgo(30),
        }),
        row("r2", {
          parentId: "top",
          replyToId: "r1",
          createdAt: minutesAgo(20),
        }),
      ],
      null,
      NOW,
    );
    expect(threads[0]?.replies.map((r) => r.replyingTo)).toEqual([
      null,
      "Name r1",
    ]);
  });

  it("keeps a placeholder for a deleted or removed comment with replies", () => {
    const reply = (parent: string) =>
      row(`r_${parent}`, { parentId: parent, replyToId: parent });
    const threads = buildThreads(
      [
        row("deleted", { status: "deleted", body: "" }),
        row("removed", { status: "removed", body: "" }),
        row("gone", { userId: null }),
        row("lonely", { status: "deleted", body: "" }),
      ],
      [reply("deleted"), reply("removed"), reply("gone")],
      null,
      NOW,
    );
    const states = Object.fromEntries(threads.map((t) => [t.id, t.state]));
    expect(states).toEqual({
      deleted: "deleted",
      removed: "removed",
      gone: "deleted",
    });
    for (const thread of threads) {
      expect(thread.body).toBe("");
      expect(thread.author).toBeNull();
    }
  });

  it("drops replies that aren't live, and the name of whom they answered", () => {
    const threads = buildThreads(
      [row("top")],
      [
        row("r1", { parentId: "top", replyToId: "top", status: "deleted" }),
        row("r2", {
          parentId: "top",
          replyToId: "r1",
          createdAt: minutesAgo(1),
        }),
      ],
      null,
      NOW,
    );
    expect(threads[0]?.replies.map((r) => [r.id, r.replyingTo])).toEqual([
      ["r2", null],
    ]);
  });

  it("shows a held comment to its author only, and a banned author's to no one", () => {
    const tops = [
      row("held", { status: "held", userId: "u_me" }),
      row("banned", { authorBanned: true }),
    ];
    expect(buildThreads(tops, [], "u_other", NOW)).toEqual([]);
    const mine = buildThreads(tops, [], "u_me", NOW);
    expect(mine.map((t) => [t.id, t.state, t.mine])).toEqual([
      ["held", "held", true],
    ]);
    expect(mine[0]?.editableUntil).toBeNull();
  });

  it("lets the author edit for 15 minutes", () => {
    const threads = buildThreads(
      [
        row("fresh", { userId: "u_me", createdAt: minutesAgo(5) }),
        row("stale", { userId: "u_me", createdAt: minutesAgo(20) }),
      ],
      [],
      "u_me",
      NOW,
    );
    const fresh = threads.find((t) => t.id === "fresh");
    expect(fresh?.editableUntil).toBe(minutesAgo(-10).toISOString());
    expect(threads.find((t) => t.id === "stale")?.editableUntil).toBeNull();
    expect(
      buildThreads(
        [row("fresh", { createdAt: minutesAgo(5) })],
        [],
        null,
        NOW,
      )[0]?.mine,
    ).toBe(false);
  });

  it("counts live comments only", () => {
    expect(
      liveCount([
        row("a"),
        row("b", { status: "held" }),
        row("c", { authorBanned: true }),
        row("d", { userId: null }),
      ]),
    ).toBe(1);
  });
});

// A post's comments as one reader sees them, from the stored rows. Pure.
//
// - Live comments (published, by an account that exists and isn't banned)
//   show to everyone.
// - Their author also sees their own held or hidden comments, marked so.
// - A top comment that isn't live stays as a placeholder ("Comment deleted"
//   by its author or with the account; "Comment removed" by a moderator, by
//   reports or with a ban) while live replies hang off it; otherwise it goes.
// - A reply that isn't live goes, and replies that answered it no longer
//   say whom they answer.
// Threads come newest first; replies oldest first inside a thread.
import { type CommentAuthor, EDIT_WINDOW_MS, withinEditWindow } from "./rules";

export interface CommentRow {
  id: string;
  parentId: string | null;
  replyToId: string | null;
  userId: string | null;
  body: string;
  status: string;
  createdAt: Date;
  editedAt: Date | null;
  /** Null when the account is gone or has no usable name */
  author: CommentAuthor | null;
  /** The author's ban is in force */
  authorBanned: boolean;
}

/**
 * "published", the author's own "held" (by reports) or "hidden" (by a
 * moderator), or a placeholder: "deleted" or "removed".
 */
export type CommentState =
  | "published"
  | "held"
  | "hidden"
  | "deleted"
  | "removed";

export interface CommentView {
  id: string;
  author: CommentAuthor | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
  state: CommentState;
  /** The reader wrote it */
  mine: boolean;
  /** Until when its author can edit it (only for them) */
  editableUntil: string | null;
  /** Whom a reply to a reply answers */
  replyingTo: string | null;
}

export interface ThreadView extends CommentView {
  replies: CommentView[];
}

/** Published by an account that's still here, named and not banned. */
export const isLive = (row: CommentRow) =>
  row.status === "published" &&
  row.userId !== null &&
  row.author !== null &&
  !row.authorBanned;

/** The live comments among `rows` (what a post's count says). */
export const liveCount = (rows: readonly CommentRow[]) =>
  rows.filter(isLive).length;

function ownHiddenState(
  row: CommentRow,
  viewerId: string | null,
): "held" | "hidden" | null {
  if (!viewerId || row.userId !== viewerId || row.authorBanned) return null;
  if (row.status === "held") return "held";
  if (row.status === "hidden") return "hidden";
  return null;
}

function view(
  row: CommentRow,
  state: CommentState,
  viewerId: string | null,
  now: Date,
  replyingTo: string | null = null,
): CommentView {
  const placeholder = state === "deleted" || state === "removed";
  const mine = !placeholder && viewerId !== null && row.userId === viewerId;
  const editable =
    mine && state === "published" && withinEditWindow(row.createdAt, now);
  return {
    id: row.id,
    author: placeholder ? null : row.author,
    body: placeholder ? "" : row.body,
    createdAt: row.createdAt.toISOString(),
    editedAt: placeholder ? null : (row.editedAt?.toISOString() ?? null),
    state,
    mine,
    editableUntil: editable
      ? new Date(row.createdAt.getTime() + EDIT_WINDOW_MS).toISOString()
      : null,
    replyingTo,
  };
}

/** Why a comment that isn't live left: its author, or moderation. */
function placeholderState(row: CommentRow): "deleted" | "removed" {
  return row.status === "deleted" || row.userId === null
    ? "deleted"
    : "removed";
}

const newestFirst = (a: CommentRow, b: CommentRow) =>
  b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1);
const oldestFirst = (a: CommentRow, b: CommentRow) => -newestFirst(a, b);

/**
 * The threads `viewerId` sees, from the top comments of a page and every
 * reply under them.
 */
export function buildThreads(
  tops: readonly CommentRow[],
  replies: readonly CommentRow[],
  viewerId: string | null,
  now: Date,
): ThreadView[] {
  const byParent = new Map<string, CommentRow[]>();
  for (const reply of replies) {
    if (!reply.parentId) continue;
    const list = byParent.get(reply.parentId) ?? [];
    list.push(reply);
    byParent.set(reply.parentId, list);
  }
  const byId = new Map(
    [...tops, ...replies].map((row) => [row.id, row] as const),
  );

  const threads: ThreadView[] = [];
  for (const top of [...tops].sort(newestFirst)) {
    const shownReplies: CommentView[] = [];
    for (const reply of (byParent.get(top.id) ?? []).sort(oldestFirst)) {
      const own = ownHiddenState(reply, viewerId);
      if (!(isLive(reply) || own)) continue;
      const answered =
        reply.replyToId && reply.replyToId !== top.id
          ? byId.get(reply.replyToId)
          : undefined;
      const replyingTo =
        answered && isLive(answered) ? (answered.author?.name ?? null) : null;
      shownReplies.push(
        view(reply, own ?? "published", viewerId, now, replyingTo),
      );
    }
    const own = ownHiddenState(top, viewerId);
    let state: CommentState;
    if (isLive(top)) state = "published";
    else if (own) state = own;
    else if (shownReplies.length > 0) state = placeholderState(top);
    else continue;
    threads.push({ ...view(top, state, viewerId, now), replies: shownReplies });
  }
  return threads;
}

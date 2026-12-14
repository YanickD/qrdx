import "server-only";

import {
  blogComment,
  blogCommentReport,
  communityProfile,
  database as db,
  user,
} from "@repo/database";
import cuid from "cuid";
import {
  and,
  countDistinct,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  ne,
  or,
  type SQL,
} from "drizzle-orm";
import { HttpError } from "@/lib/http-error";
import { safetyLimits } from "@/lib/safety/limits";
import {
  type CommentAuthor,
  type CommentTextProblem,
  cleanCommentText,
  commentAuthor,
  commentTextProblem,
  HOLD_AFTER_REPORTS,
  type ReportReason,
  replyPlacement,
  THREADS_PER_PAGE,
  withinEditWindow,
} from "./rules";
import {
  buildThreads,
  type CommentRow,
  type CommentView,
  isLive,
  type ThreadView,
} from "./threads";

// Blog comments: who may write, and the reads and writes behind
// app/api/blog/*. Post-moderation, as in the community: a comment shows at
// once, and moderators hide or remove it afterwards (the console's
// /blog-comments). Three reports from different accounts hold it until a
// moderator looks.

const DUPLICATE_WINDOW_MS = 10 * 60_000;
const DAY_MS = 86_400_000;

/** A ban in force: `banned` until `banExpires` (none: for good). */
const banInForce = (
  row: { banned: boolean | null; banExpires: Date | null },
  now: Date,
) => Boolean(row.banned) && (!row.banExpires || row.banExpires > now);

/** The account's handle, when they claimed one on an active profile. */
const ownProfile = and(
  eq(communityProfile.userId, user.id),
  eq(communityProfile.kind, "person"),
  eq(communityProfile.status, "active"),
) as SQL;

const TEXT_ERRORS: Record<CommentTextProblem, string> = {
  EMPTY: "Write something first.",
  TOO_LONG: "Comments can be up to 2,000 characters.",
  TOO_MANY_LINKS: "A comment can have up to 2 links.",
  NO_LINKS_YET: "New accounts can't post links for their first 7 days.",
  EMAIL_ADDRESS: "Leave email addresses out of comments.",
};

export interface Viewer {
  id: string;
  /** How their comments are signed; null until they have a usable name */
  author: CommentAuthor | null;
  emailVerified: boolean;
  banned: boolean;
  /** Younger than the safety rules' young-account window: no links yet */
  young: boolean;
}

/** The signed-in reader as comments need them, or null (account gone). */
export async function loadViewer(
  userId: string,
  now: Date = new Date(),
): Promise<Viewer | null> {
  const [row] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      banned: user.banned,
      banExpires: user.banExpires,
      createdAt: user.createdAt,
      handle: communityProfile.handle,
    })
    .from(user)
    .leftJoin(communityProfile, ownProfile)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) return null;
  const youngMs = safetyLimits().youngAccountDays * DAY_MS;
  return {
    id: row.id,
    author: commentAuthor(row),
    emailVerified: Boolean(row.emailVerified),
    banned: banInForce(row, now),
    young: now.getTime() - row.createdAt.getTime() < youngMs,
  };
}

/** What stops `viewer` from writing, as an HttpError, or null. */
export function writeRefusal(viewer: Viewer | null): HttpError | null {
  if (!viewer) return new HttpError(401, "SIGN_IN", "Sign in to comment.");
  if (viewer.banned) {
    return new HttpError(403, "BANNED", "Your account can't comment.");
  }
  if (!viewer.emailVerified) {
    return new HttpError(
      403,
      "UNVERIFIED",
      "Confirm your email address to comment.",
    );
  }
  if (!viewer.author) {
    return new HttpError(
      403,
      "NAME_REQUIRED",
      "Add your name before you comment.",
    );
  }
  return null;
}

function cleanOrRefuse(raw: string, viewer: Viewer): string {
  const text = cleanCommentText(raw);
  const problem = commentTextProblem(text, { canLink: !viewer.young });
  if (problem) throw new HttpError(400, problem, TEXT_ERRORS[problem]);
  return text;
}

const notFound = () =>
  new HttpError(404, "NOT_FOUND", "That comment isn't there any more.");

/** Rows with their authors, as lib/blog/threads.ts reads them. */
async function commentRows(where: SQL, now: Date): Promise<CommentRow[]> {
  const rows = await db
    .select({
      id: blogComment.id,
      parentId: blogComment.parentId,
      replyToId: blogComment.replyToId,
      userId: blogComment.userId,
      body: blogComment.body,
      status: blogComment.status,
      createdAt: blogComment.createdAt,
      editedAt: blogComment.editedAt,
      name: user.name,
      email: user.email,
      banned: user.banned,
      banExpires: user.banExpires,
      handle: communityProfile.handle,
    })
    .from(blogComment)
    .leftJoin(user, eq(user.id, blogComment.userId))
    .leftJoin(communityProfile, ownProfile)
    .where(where);
  return rows.map((row) => ({
    id: row.id,
    parentId: row.parentId,
    replyToId: row.replyToId,
    userId: row.name === null ? null : row.userId,
    body: row.body,
    status: row.status,
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    author:
      row.name === null
        ? null
        : commentAuthor({
            handle: row.handle,
            name: row.name,
            email: row.email,
          }),
    authorBanned: banInForce(row, now),
  }));
}

/** A cursor: the last top comment's time and id ("<ms>.<id>"). */
function parseCursor(cursor: string | null): { at: Date; id: string } | null {
  const match = /^(\d{1,15})\.([A-Za-z0-9_-]{1,64})$/.exec(cursor ?? "");
  return match ? { at: new Date(Number(match[1])), id: match[2] } : null;
}

/**
 * One page of a post's threads as `viewerId` sees them (newest first), and
 * the cursor of the next page.
 */
export async function listThreads(
  slug: string,
  viewerId: string | null,
  {
    cursor = null,
    now = new Date(),
  }: { cursor?: string | null; now?: Date } = {},
): Promise<{ threads: ThreadView[]; nextCursor: string | null }> {
  const after = parseCursor(cursor);
  const tops = await db
    .select({ id: blogComment.id, createdAt: blogComment.createdAt })
    .from(blogComment)
    .where(
      and(
        eq(blogComment.postSlug, slug),
        isNull(blogComment.parentId),
        after
          ? or(
              lt(blogComment.createdAt, after.at),
              and(
                eq(blogComment.createdAt, after.at),
                lt(blogComment.id, after.id),
              ),
            )
          : undefined,
      ),
    )
    .orderBy(desc(blogComment.createdAt), desc(blogComment.id))
    .limit(THREADS_PER_PAGE + 1);
  const page = tops.slice(0, THREADS_PER_PAGE);
  if (page.length === 0) return { threads: [], nextCursor: null };
  const ids = page.map((top) => top.id);
  const [topRows, replyRows] = await Promise.all([
    commentRows(inArray(blogComment.id, ids), now),
    commentRows(inArray(blogComment.parentId, ids), now),
  ]);
  const last = page.at(-1);
  return {
    threads: buildThreads(topRows, replyRows, viewerId, now),
    nextCursor:
      tops.length > THREADS_PER_PAGE && last
        ? `${last.createdAt.getTime()}.${last.id}`
        : null,
  };
}

/** One comment as `viewer` sees it, after a write. */
async function viewOf(
  id: string,
  viewerId: string,
  now: Date,
): Promise<CommentView> {
  const [row] = await commentRows(eq(blogComment.id, id), now);
  if (!row) throw notFound();
  if (!row.parentId) {
    const [thread] = buildThreads([row], [], viewerId, now);
    if (!thread) throw notFound();
    const { replies: _, ...comment } = thread;
    return comment;
  }
  // A reply: built inside its thread, so it says whom it answers.
  const parents = await commentRows(eq(blogComment.id, row.parentId), now);
  const answered =
    row.replyToId && row.replyToId !== row.parentId
      ? await commentRows(eq(blogComment.id, row.replyToId), now)
      : [];
  const [thread] = buildThreads(parents, [row, ...answered], viewerId, now);
  const reply = thread?.replies.find((reply) => reply.id === id);
  if (!reply) throw notFound();
  return reply;
}

/**
 * Posts a comment, or a reply when `replyTo` names a live comment of the
 * same post. `viewer` has passed writeRefusal.
 */
export async function createComment({
  slug,
  viewer,
  text: raw,
  replyTo,
  now = new Date(),
}: {
  slug: string;
  viewer: Viewer;
  text: string;
  replyTo?: string | null;
  now?: Date;
}): Promise<CommentView> {
  const text = cleanOrRefuse(raw, viewer);
  let placement: { parentId: string | null; replyToId: string | null } = {
    parentId: null,
    replyToId: null,
  };
  if (replyTo) {
    const [target] = await commentRows(
      and(eq(blogComment.id, replyTo), eq(blogComment.postSlug, slug)) as SQL,
      now,
    );
    if (!(target && isLive(target))) throw notFound();
    placement = replyPlacement(target);
  }
  const [repeat] = await db
    .select({ id: blogComment.id })
    .from(blogComment)
    .where(
      and(
        eq(blogComment.userId, viewer.id),
        eq(blogComment.postSlug, slug),
        eq(blogComment.body, text),
        ne(blogComment.status, "deleted"),
        gt(
          blogComment.createdAt,
          new Date(now.getTime() - DUPLICATE_WINDOW_MS),
        ),
      ),
    )
    .limit(1);
  if (repeat) throw new HttpError(409, "DUPLICATE", "You just posted that.");
  const id = cuid();
  await db.insert(blogComment).values({
    id,
    postSlug: slug,
    parentId: placement.parentId,
    replyToId: placement.replyToId,
    userId: viewer.id,
    body: text,
    status: "published",
    createdAt: now,
    updatedAt: now,
  });
  return viewOf(id, viewer.id, now);
}

/** The comment `id` if `viewer` wrote it (else a 404 or 403). */
async function ownComment(id: string, viewer: Viewer) {
  const [row] = await db
    .select({
      id: blogComment.id,
      userId: blogComment.userId,
      status: blogComment.status,
      createdAt: blogComment.createdAt,
    })
    .from(blogComment)
    .where(eq(blogComment.id, id))
    .limit(1);
  if (!row || row.status === "deleted" || row.status === "removed") {
    throw notFound();
  }
  if (row.userId !== viewer.id) {
    throw new HttpError(
      403,
      "NOT_YOURS",
      "You can only change your own comments.",
    );
  }
  return row;
}

/** Edits a published comment within 15 minutes of posting it. */
export async function editComment({
  id,
  viewer,
  text: raw,
  now = new Date(),
}: {
  id: string;
  viewer: Viewer;
  text: string;
  now?: Date;
}): Promise<CommentView> {
  const row = await ownComment(id, viewer);
  if (row.status !== "published" || !withinEditWindow(row.createdAt, now)) {
    throw new HttpError(
      403,
      "EDIT_WINDOW_OVER",
      "Comments can be edited for 15 minutes after posting.",
    );
  }
  const text = cleanOrRefuse(raw, viewer);
  await db
    .update(blogComment)
    .set({ body: text, editedAt: now, updatedAt: now })
    .where(eq(blogComment.id, id));
  return viewOf(id, viewer.id, now);
}

/**
 * Deletes a comment at any time: its text is erased, and the thread keeps
 * "Comment deleted" while replies hang off it.
 */
export async function deleteComment({
  id,
  viewer,
  now = new Date(),
}: {
  id: string;
  viewer: Viewer;
  now?: Date;
}): Promise<void> {
  await ownComment(id, viewer);
  await db
    .update(blogComment)
    .set({ status: "deleted", body: "", deletedAt: now, updatedAt: now })
    .where(eq(blogComment.id, id));
}

/**
 * Reports someone else's live comment, once per person (a repeat is
 * accepted and not counted again). The third open report from a different
 * account holds the comment until a moderator looks. True when it's held.
 */
export async function reportComment({
  id,
  viewer,
  reason,
  details,
  now = new Date(),
}: {
  id: string;
  viewer: Viewer;
  reason: ReportReason;
  details?: string | null;
  now?: Date;
}): Promise<{ held: boolean }> {
  const [target] = await commentRows(eq(blogComment.id, id), now);
  if (!(target && isLive(target))) throw notFound();
  if (target.userId === viewer.id) {
    throw new HttpError(
      403,
      "OWN_COMMENT",
      "You can't report your own comment.",
    );
  }
  const made = await db
    .insert(blogCommentReport)
    .values({
      id: cuid(),
      commentId: id,
      reporterUserId: viewer.id,
      reason,
      details: details ? cleanCommentText(details) || null : null,
      status: "open",
      createdAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: blogCommentReport.id });
  if (made.length === 0) return { held: false };
  const [open] = await db
    .select({ reporters: countDistinct(blogCommentReport.reporterUserId) })
    .from(blogCommentReport)
    .where(
      and(
        eq(blogCommentReport.commentId, id),
        eq(blogCommentReport.status, "open"),
      ),
    );
  if (Number(open?.reporters ?? 0) < HOLD_AFTER_REPORTS) return { held: false };
  const held = await db
    .update(blogComment)
    .set({ status: "held", updatedAt: now })
    .where(and(eq(blogComment.id, id), eq(blogComment.status, "published")))
    .returning({ id: blogComment.id });
  return { held: held.length > 0 };
}

/** Comments with their authors, by id (the reply email reads a reply's thread). */
export async function commentsByIds(ids: string[], now: Date = new Date()) {
  if (ids.length === 0) return [];
  return commentRows(inArray(blogComment.id, ids), now);
}

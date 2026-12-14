// The rules of blog comments (qrdx.dev/blog, the marketing site's pages; the
// site reaches app/api/blog/* on the same origin): how long a comment can be,
// what it may carry, how long it can be edited, and what the people in a
// thread are called. Pure, so the routes, the console and the tests share it.
import { hasEmailAddress } from "@/lib/community/text";
import { greetingName } from "@/lib/email/greeting";

/** Longest comment, in characters (code points). */
export const COMMENT_MAX_CHARS = 2000;

/** Links one comment may carry. */
export const COMMENT_MAX_LINKS = 2;

/** How long after posting its author can edit a comment. */
export const EDIT_WINDOW_MS = 15 * 60_000;

/** Reports from different accounts that hold a comment for review. */
export const HOLD_AFTER_REPORTS = 3;

/** Threads per page of a post's comments. */
export const THREADS_PER_PAGE = 30;

/** Longest name shown for an author. */
const NAME_MAX_CHARS = 40;

/** Why a comment can be reported, as the report form lists them. */
export const REPORT_REASONS = [
  "spam",
  "harassment",
  "sexual-or-violent",
  "personal-information",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Longest "something else" detail on a report. */
export const REPORT_DETAILS_MAX_CHARS = 500;

// Links the blog turns into anchors: http(s) addresses and www. names. The
// site's renderer (apps/site components/blog/comments/linkify.ts in the
// cloud repo) uses the same pattern, so what counts is what's linked.
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;

// Controls (all but tab, newline and carriage return), and the format
// characters that reorder or hide text (bidi embeddings, overrides and
// isolates, zero-width space, word joiner, byte-order mark: Unicode's Cf).
// Zero-width (non-)joiners and emoji tag characters stay: emoji sequences,
// subdivision flags and several scripts need them. Written as code points,
// never as the characters themselves.
// biome-ignore lint/suspicious/noControlCharactersInRegex: removing them is the point
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const FORMAT = /\p{Cf}/gu;
const isKeptFormat = (char: string) => {
  const code = char.codePointAt(0) ?? 0;
  return (
    code === 0x200c || code === 0x200d || (code >= 0xe0020 && code <= 0xe007f)
  );
};

/** `text` without the format characters that reorder or hide it. */
const stripInvisible = (text: string) =>
  text.replace(FORMAT, (char) => (isKeptFormat(char) ? char : ""));

/** Characters as people count them (code points, so an emoji is one). */
export const charCount = (text: string) => Array.from(text).length;

/**
 * A comment as stored: NFC, no controls or invisible characters, tabs as
 * spaces, no spaces at line ends, at most one empty line in a row, trimmed.
 * Line breaks stay.
 */
export function cleanCommentText(raw: string): string {
  return stripInvisible(raw.normalize("NFC"))
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(CONTROL, "")
    .split("\n")
    .map((line) => line.replace(/ {2,}/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const countLinks = (text: string) => text.match(LINK)?.length ?? 0;

export type CommentTextProblem =
  | "EMPTY"
  | "TOO_LONG"
  | "TOO_MANY_LINKS"
  | "NO_LINKS_YET"
  | "EMAIL_ADDRESS";

/**
 * Why a cleaned comment can't be posted, or null. `canLink` is false for
 * accounts younger than the safety rules' young-account window.
 */
export function commentTextProblem(
  text: string,
  { canLink }: { canLink: boolean },
): CommentTextProblem | null {
  if (text.length === 0) return "EMPTY";
  if (charCount(text) > COMMENT_MAX_CHARS) return "TOO_LONG";
  const links = countLinks(text);
  if (links > 0 && !canLink) return "NO_LINKS_YET";
  if (links > COMMENT_MAX_LINKS) return "TOO_MANY_LINKS";
  if (hasEmailAddress(text)) return "EMAIL_ADDRESS";
  return null;
}

export interface CommentAuthor {
  /** "@ana" for a handle, else a first name */
  name: string;
  /** The community handle, when the name is one */
  handle: string | null;
}

/**
 * What a comment shows for its author: their community handle when they
 * claimed one, else their first name. Null when neither is usable: no
 * handle and a name that is empty, the address's local part, or looks like
 * a handle (lib/email/greeting.ts). Never the address or any part of it.
 */
export function commentAuthor({
  handle,
  name,
  email,
}: {
  handle: string | null;
  name: string | null;
  email: string | null;
}): CommentAuthor | null {
  if (handle) return { name: `@${handle}`, handle };
  const greeting = greetingName(stripInvisible(name ?? ""), email ?? "");
  if (greeting.fallback) return null;
  return {
    name: Array.from(greeting.name).slice(0, NAME_MAX_CHARS).join(""),
    handle: null,
  };
}

/** Whether a comment posted at `createdAt` can still be edited at `now`. */
export const withinEditWindow = (createdAt: Date, now: Date) =>
  now.getTime() - createdAt.getTime() <= EDIT_WINDOW_MS;

/**
 * Where a reply goes, one level deep: a reply to a top comment starts or
 * joins its thread; a reply to a reply joins the same thread and keeps who
 * it answers.
 */
export function replyPlacement(target: {
  id: string;
  parentId: string | null;
}): { parentId: string; replyToId: string } {
  return { parentId: target.parentId ?? target.id, replyToId: target.id };
}

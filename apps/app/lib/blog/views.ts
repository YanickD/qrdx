import "server-only";

import { createHash, randomBytes } from "node:crypto";
import {
  blogComment,
  blogPostViewDay,
  blogViewSalt,
  blogViewSeen,
  database as db,
  user,
} from "@repo/database";
import { and, count, eq, isNotNull, lt, sql, sum } from "drizzle-orm";
import { isMissingSchemaError } from "@/lib/community/tables";
import { authorNotBanned } from "@/lib/community/visibility";

// Blog views: one per visitor per post per UTC day, counted on the server.
// A visitor is a hash of their IP address and user agent under a random salt
// made for the day (blog_view_salt), so no cookie is set and nothing is
// stored in the browser. Once the day is over its salt and its dedupe rows
// (blog_view_seen) are deleted, so nobody, QRdx included, can tell whether
// two days' views came from one person. Only the daily totals
// (blog_post_view_day) stay.

const DAY_MS = 86_400_000;

/** Days since 1970-01-01, UTC. */
export const utcDay = (at: Date) => Math.floor(at.getTime() / DAY_MS);

/** The visitor's hash for the day (`salt` is that day's). */
export function blogVisitorHash(salt: string, ip: string, ua: string): string {
  return createHash("sha256").update(`${salt}\n${ip}\n${ua}`).digest("hex");
}

/** A rate-limit key for an IP address that never holds the address. */
export function blogIpKey(salt: string, ip: string): string {
  return createHash("sha256").update(`${salt}\nip\n${ip}`).digest("hex");
}

let kept: { day: number; salt: string } | null = null;

/** Deletes the salts and dedupe rows of days before `day`. */
export async function pruneBlogViews(day: number): Promise<{
  salts: number;
  seen: number;
}> {
  try {
    const salts = await db
      .delete(blogViewSalt)
      .where(lt(blogViewSalt.day, day))
      .returning({ day: blogViewSalt.day });
    const seen = await db
      .delete(blogViewSeen)
      .where(lt(blogViewSeen.day, day))
      .returning({ day: blogViewSeen.day });
    return { salts: salts.length, seen: seen.length };
  } catch (error) {
    if (isMissingSchemaError(error)) return { salts: 0, seen: 0 };
    throw error;
  }
}

/**
 * The salt of `day`, made by whichever instance counts the day's first view
 * (the others read it back). Making it also deletes earlier days' salts and
 * dedupe rows, so they don't wait for the daily cron.
 */
export async function daySalt(day: number): Promise<string> {
  if (kept?.day === day) return kept.salt;
  const made = await db
    .insert(blogViewSalt)
    .values({ day, salt: randomBytes(32).toString("hex") })
    .onConflictDoNothing()
    .returning({ salt: blogViewSalt.salt });
  let salt = made[0]?.salt;
  if (salt) {
    await pruneBlogViews(day);
  } else {
    const [row] = await db
      .select({ salt: blogViewSalt.salt })
      .from(blogViewSalt)
      .where(eq(blogViewSalt.day, day))
      .limit(1);
    salt = row?.salt;
  }
  if (!salt) throw new Error(`No blog view salt for day ${day}`);
  kept = { day, salt };
  return salt;
}

/** Tests: forget the salt this instance keeps. */
export function forgetDaySalt(): void {
  kept = null;
}

/**
 * Counts a view of `slug` by `visitorHash` on `day` unless that visitor was
 * already counted there today. True when it counted.
 */
export async function countView(
  slug: string,
  day: number,
  visitorHash: string,
): Promise<boolean> {
  const seen = await db
    .insert(blogViewSeen)
    .values({ day, postSlug: slug, visitorHash })
    .onConflictDoNothing()
    .returning({ day: blogViewSeen.day });
  if (seen.length === 0) return false;
  await db
    .insert(blogPostViewDay)
    .values({ postSlug: slug, day, views: 1 })
    .onConflictDoUpdate({
      target: [blogPostViewDay.postSlug, blogPostViewDay.day],
      set: { views: sql`${blogPostViewDay.views} + 1` },
    });
  return true;
}

export interface PostCounts {
  views: number;
  comments: number;
}

/**
 * Views and comments per post (only `slug`'s when given). Comments count
 * when they're published by an account that's still here and not banned
 * (lib/blog/threads.ts isLive; an author without a usable name can't post).
 */
export async function postCounts(
  slug?: string,
  now: Date = new Date(),
): Promise<Map<string, PostCounts>> {
  const counts = new Map<string, PostCounts>();
  const entry = (key: string) => {
    let value = counts.get(key);
    if (!value) {
      value = { views: 0, comments: 0 };
      counts.set(key, value);
    }
    return value;
  };
  try {
    const [views, comments] = await Promise.all([
      db
        .select({
          slug: blogPostViewDay.postSlug,
          views: sum(blogPostViewDay.views),
        })
        .from(blogPostViewDay)
        .where(slug ? eq(blogPostViewDay.postSlug, slug) : undefined)
        .groupBy(blogPostViewDay.postSlug),
      db
        .select({ slug: blogComment.postSlug, comments: count() })
        .from(blogComment)
        .innerJoin(user, eq(user.id, blogComment.userId))
        .where(
          and(
            eq(blogComment.status, "published"),
            isNotNull(blogComment.userId),
            authorNotBanned(now),
            slug ? eq(blogComment.postSlug, slug) : undefined,
          ),
        )
        .groupBy(blogComment.postSlug),
    ]);
    for (const row of views) entry(row.slug).views = Number(row.views ?? 0);
    for (const row of comments) {
      entry(row.slug).comments = Number(row.comments);
    }
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
  }
  return counts;
}

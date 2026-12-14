import "server-only";

import { database as db, user } from "@repo/database";
import { baseUrl } from "@repo/email/origin";
import { isReservedEmailAddress } from "@repo/email/reserved-address";
import {
  BlogReplyEmail,
  blogReplySubject,
} from "@repo/email/templates/blog-reply";
import { DEFAULT_LOCALE, isLocale } from "@repo/i18n/config";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { inArray } from "drizzle-orm";
import { env } from "@/env";
import { blogRepliesUnsubscribeUrl } from "@/lib/events/unsubscribe";
import { emailIntl } from "@/lib/i18n/email";
import { commentsByIds } from "./comments";
import { blogPost } from "./posts";
import { wantsBlogReplyEmails } from "./reply-settings";
import { isLive } from "./threads";

// Tells people when someone replies on the blog: the author of the comment
// a reply answers, and the person who started its thread. Runs after the
// reply is saved (the route's after()), never throws, and skips the replier
// themselves, accounts that are gone, banned or unverified, reserved test
// addresses, and anyone who turned these emails off. At most one email per
// person and thread an hour: the email links to the thread, where later
// replies are.

const EXCERPT_CHARS = 280;

// Per person and thread; Resend's idempotency key covers retries of one reply.
const threadLimiter = createRateLimiter({
  limiter: slidingWindow(1, "1 h"),
  prefix: "qrdx:blog-reply-email",
});

const excerpt = (text: string) => {
  const chars = Array.from(text);
  return chars.length > EXCERPT_CHARS
    ? `${chars
        .slice(0, EXCERPT_CHARS - 1)
        .join("")
        .trimEnd()}…`
    : text;
};

export type ReplyEmailOutcome =
  | "sent"
  | "not_sent"
  | "skipped"
  | "rate_limited"
  | "failed";

/** Emails the people a reply concerns; what happened to each, by user id. */
export async function sendReplyEmails(
  replyId: string,
  slug: string,
  {
    send,
    now = new Date(),
  }: {
    /** lib/email/send.ts sendEmail (tests pass a fake) */
    send: typeof import("@/lib/email/send")["sendEmail"];
    now?: Date;
  },
): Promise<Record<string, ReplyEmailOutcome>> {
  const outcomes: Record<string, ReplyEmailOutcome> = {};
  if (!env.EMAIL_FROM) return outcomes;
  try {
    const [reply] = await commentsByIds([replyId], now);
    if (!(reply?.parentId && reply.author && isLive(reply))) return outcomes;
    const targetIds = [
      ...new Set([reply.replyToId, reply.parentId].filter(Boolean)),
    ] as string[];
    const targets = await commentsByIds(targetIds, now);
    const recipientIds = [
      ...new Set(
        targets
          .map((target) => target.userId)
          .filter((id): id is string => Boolean(id) && id !== reply.userId),
      ),
    ];
    if (recipientIds.length === 0) return outcomes;
    const post = await blogPost(slug);
    if (!post) return outcomes;
    const people = await db
      .select({
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
        banned: user.banned,
        banExpires: user.banExpires,
        locale: user.locale,
        settings: user.settings,
      })
      .from(user)
      .where(inArray(user.id, recipientIds));
    const replyUrl = new URL(
      `/blog/${slug}#comment-${reply.id}`,
      baseUrl,
    ).toString();

    for (const person of people) {
      const banned =
        person.banned && (!person.banExpires || person.banExpires > now);
      if (
        banned ||
        !person.emailVerified ||
        isReservedEmailAddress(person.email) ||
        !wantsBlogReplyEmails(person.settings)
      ) {
        outcomes[person.id] = "skipped";
        continue;
      }
      try {
        const { success } = await threadLimiter.limit(
          `${person.id}:${reply.parentId}`,
        );
        if (!success) {
          outcomes[person.id] = "rate_limited";
          continue;
        }
        const intl = await emailIntl(
          isLocale(person.locale) ? person.locale : DEFAULT_LOCALE,
        );
        const unsubscribeUrl = blogRepliesUnsubscribeUrl(person.id);
        const result = await send({
          to: person.email,
          subject: blogReplySubject(intl, reply.author.name),
          react: (
            <BlogReplyEmail
              excerpt={excerpt(reply.body)}
              intl={intl}
              postTitle={post.title}
              recipient={person.email}
              replierName={reply.author.name}
              replyUrl={replyUrl}
              unsubscribeUrl={unsubscribeUrl}
            />
          ),
          unsubscribeUrl,
          idempotencyKey: `blog-reply:${reply.id}:${person.id}`,
          tags: [{ name: "kind", value: "blog-reply" }],
        });
        outcomes[person.id] = result.sent ? "sent" : "not_sent";
      } catch (error) {
        outcomes[person.id] = "failed";
        console.error(
          JSON.stringify({
            event: "blog.reply_email_failed",
            error:
              error instanceof Error ? error.message.slice(0, 200) : "error",
          }),
        );
      }
    }
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "blog.reply_emails_failed",
        error: error instanceof Error ? error.message.slice(0, 200) : "error",
      }),
    );
  }
  return outcomes;
}

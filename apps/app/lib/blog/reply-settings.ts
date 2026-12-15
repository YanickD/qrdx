import "server-only";

import { database as db, type UserSettings, user } from "@repo/database";
import { eq } from "drizzle-orm";

// Whether someone gets an email when people reply to their blog comments
// (lib/blog/reply-email.tsx): `user.settings.blogReplyEmails`, on unless
// false. Turned off by the link in each email or Settings > Notifications.

export const wantsBlogReplyEmails = (settings: UserSettings | null) =>
  settings?.blogReplyEmails !== false;

export async function blogReplyEmailsSetting(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ settings: user.settings })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return wantsBlogReplyEmails(row?.settings ?? null);
}

/** Turns the emails on or off, keeping the person's other settings. */
export async function setBlogReplyEmails(
  userId: string,
  on: boolean,
): Promise<void> {
  const [row] = await db
    .select({ settings: user.settings })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) return;
  const settings: UserSettings = {
    ...(row.settings ?? { keyboardShortcuts: true }),
    blogReplyEmails: on,
  };
  await db
    .update(user)
    .set({ settings, updatedAt: new Date() })
    .where(eq(user.id, userId));
}

import "server-only";

import { database as db } from "@repo/database";
import { user as userTable } from "@repo/database/schema";
import { eq } from "drizzle-orm";
import { storedList } from "@/lib/spotlights";

/** The spotlights the account has seen (user.settings.spotlightsSeen). */
export async function getSpotlightsSeen(userId: string): Promise<string[]> {
  const [row] = await db
    .select({ settings: userTable.settings })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1);
  return storedList(row?.settings?.spotlightsSeen);
}

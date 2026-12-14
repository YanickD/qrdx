"use server";

import { auth } from "@repo/auth/server";
import { database as db } from "@repo/database";
import { user as userTable } from "@repo/database/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { settingsWithValue } from "@/lib/settings-list";
import { logError } from "@/lib/shared";
import {
  readTwoStepPrompt,
  shownRecord,
  snoozedRecord,
} from "@/lib/two-step-prompt";

/**
 * The two-step prompt showed ("shown") or was put away with Not now, Escape
 * or its close button ("snoozed"): user.settings.twoStepPrompt remembers
 * it, so it waits a day, or 30 days after Not now (lib/two-step-prompt.ts).
 */
export async function noteTwoStepPrompt(
  kind: unknown,
): Promise<{ ok: boolean }> {
  if (kind !== "shown" && kind !== "snoozed") return { ok: false };
  const session = await auth.api.getSession({ headers: await headers() });
  const userId = session?.user?.id;
  if (!userId) return { ok: false };
  try {
    const [row] = await db
      .select({ settings: userTable.settings })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);
    const record = readTwoStepPrompt(row?.settings?.twoStepPrompt);
    const now = new Date();
    await db
      .update(userTable)
      .set({
        settings: settingsWithValue(
          "twoStepPrompt",
          kind === "shown"
            ? shownRecord(record, now)
            : snoozedRecord(record, now),
        ),
      })
      .where(eq(userTable.id, userId));
    return { ok: true };
  } catch (error) {
    logError(error as Error, { action: "twoStepPrompt.note", kind });
    return { ok: false };
  }
}

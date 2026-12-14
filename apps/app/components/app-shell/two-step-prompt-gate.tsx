import { auth } from "@repo/auth/server";
import { database as db } from "@repo/database";
import { user as userTable } from "@repo/database/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { passkeysWorkHere } from "@/lib/account/two-factor-server";
import { logError } from "@/lib/shared";
import { readTwoStepPrompt, twoStepPromptDue } from "@/lib/two-step-prompt";
import { listWorkspaces } from "@/lib/workspaces";
import { TwoStepPrompt } from "./two-step-prompt";

/**
 * The two-step prompt when it's due (lib/two-step-prompt.ts): two-step
 * verification off, no workspace of theirs requiring it, the account past
 * its first day, not snoozed and not shown in the last day. Streamed into
 * the app shell, so no page waits on it; if the check fails, nothing shows.
 */
export async function TwoStepPromptGate() {
  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({ headers: requestHeaders });
    const userId = session?.user?.id;
    if (!userId) return null;
    const [[row], workspaces] = await Promise.all([
      db
        .select({
          on: userTable.twoFactorEnabled,
          createdAt: userTable.createdAt,
          settings: userTable.settings,
        })
        .from(userTable)
        .where(eq(userTable.id, userId))
        .limit(1),
      listWorkspaces(userId),
    ]);
    if (!row) return null;
    const due = twoStepPromptDue({
      now: new Date(),
      twoFactorOn: row.on === true,
      accountCreatedAt: row.createdAt,
      workspaceRequires: workspaces.some((item) => item.twoFactorRequired),
      record: readTwoStepPrompt(row.settings?.twoStepPrompt),
    });
    return due ? (
      <TwoStepPrompt passkeys={passkeysWorkHere(requestHeaders)} />
    ) : null;
  } catch (error) {
    logError(error as Error, { action: "twoStepPrompt.gate" });
    return null;
  }
}

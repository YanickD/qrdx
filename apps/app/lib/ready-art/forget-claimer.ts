import "server-only";

import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { database as db, readyArtDesign } from "@repo/database";
import { eq } from "drizzle-orm";
import { isMissingSchemaError } from "@/lib/community/tables";

/**
 * When an account is deleted, the ready-made designs it claimed stay claimed,
 * so their short links are never given to anyone else, but they no longer
 * name the account, nor its own workspace when that is deleted too (the
 * privacy policy deletes what's linked to an account with it). Nothing to do
 * before the table exists.
 */
export async function forgetReadyArtClaimer(
  userId: string,
  { ownWorkspaceGoes }: { ownWorkspaceGoes: boolean },
): Promise<void> {
  try {
    await db
      .update(readyArtDesign)
      .set({ claimedByUserId: null })
      .where(eq(readyArtDesign.claimedByUserId, userId));
    if (ownWorkspaceGoes) {
      await db
        .update(readyArtDesign)
        .set({ claimedByOrganizationId: null })
        .where(
          eq(readyArtDesign.claimedByOrganizationId, ownWorkspaceId(userId)),
        );
    }
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
  }
}

import "server-only";

import { database as db, member, qrCode } from "@repo/database";
import { and, count, eq, isNull, like, or } from "drizzle-orm";
import { dynamicCodeLimit } from "@/lib/code-limit";
import { holdsPlanRole } from "@/lib/permissions";
import { getOwnerPlanForOrganization } from "@/lib/plans";

// "The wall": a workspace's dynamic-code limit, reached. It is the one
// place the free, no-card Pro preview starts (owner decision, 17 Dec 2026;
// lib/pro-preview.ts), so POST /api/pro-preview asks here whether the
// person pressing really is there, whatever the page said.

/**
 * The workspaces whose plan `userId`'s own plan sets: those where they are
 * an owner or a billing member (PLAN_ROLES, lib/permissions.ts), their own
 * workspace among them. A preview lifts exactly these (lib/plans.ts
 * getOwnerPlanForOrganization).
 */
async function workspacesPaidBy(userId: string): Promise<string[]> {
  const rows = await db
    .select({ organizationId: member.organizationId, role: member.role })
    .from(member)
    .where(
      and(
        eq(member.userId, userId),
        or(like(member.role, "%owner%"), like(member.role, "%billing%")),
      ),
    );
  return [
    ...new Set(
      rows
        .filter((row) => holdsPlanRole(row.role))
        .map((row) => row.organizationId),
    ),
  ];
}

/**
 * Codes that use a plan slot in a workspace: not archived and not in the
 * trash, as creating a code counts them (countUnarchived,
 * app/(app)/dashboard/codes/_lib/qr-codes.ts).
 */
async function activeCodes(organizationId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(qrCode)
    .where(
      and(
        eq(qrCode.organizationId, organizationId),
        isNull(qrCode.archivedAt),
        isNull(qrCode.deletedAt),
      ),
    );
  return row?.total ?? 0;
}

/**
 * Whether `userId` is at a dynamic-code limit their plan would lift: one of
 * the workspaces they own or pay for is on a plan that caps dynamic codes
 * (Free) and has as many active codes as its limit allows, or more. The
 * limit is the one creating a code checks (lib/code-limit.ts: the plan's
 * number plus what invites added), so the answer is true exactly where
 * making one more code is refused.
 */
export async function isAtDynamicCodeWall(userId: string): Promise<boolean> {
  for (const organizationId of await workspacesPaidBy(userId)) {
    const plan = await getOwnerPlanForOrganization(organizationId);
    const { limit } = await dynamicCodeLimit({ userId, organizationId }, plan);
    if (!Number.isFinite(limit)) continue;
    if ((await activeCodes(organizationId)) >= limit) return true;
  }
  return false;
}

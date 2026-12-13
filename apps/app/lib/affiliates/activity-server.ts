import "server-only";

import { affiliateReferral, database as db } from "@repo/database";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { activityStart, fillWeeks } from "./activity";

/**
 * Sign-ups through one affiliate's link per week, oldest first, for the
 * Activity chart in Settings → Affiliate program (lib/affiliates/activity.ts
 * has the weeks).
 */
export async function loadSignUpWeeks(
  affiliateId: string,
  now = new Date(),
): Promise<{ date: string; count: number }[]> {
  const week = sql<string>`to_char(date_trunc('week', ${affiliateReferral.createdAt}), 'YYYY-MM-DD')`;
  const rows = await db
    .select({ week, count: count() })
    .from(affiliateReferral)
    .where(
      and(
        eq(affiliateReferral.affiliateId, affiliateId),
        gte(affiliateReferral.createdAt, activityStart(now)),
      ),
    )
    .groupBy(week);
  return fillWeeks(
    rows.map((row) => ({ week: row.week, count: Number(row.count) })),
    now,
  );
}

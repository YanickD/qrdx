// An affiliate's sign-ups week by week (Settings → Affiliate program's
// Activity chart). Visits to the link are a running count without dates
// (affiliate.click_count: no cookie, nothing stored per visit), so only
// sign-ups, which each have a referral row with its date, can be drawn over
// time. Pure, so the weeks can be tested without a database; the query is
// activity-server.ts.

const DAY_MS = 24 * 60 * 60 * 1000;

/** Weeks the chart covers, the current one last. */
export const ACTIVITY_WEEKS = 12;

/** Monday 00:00 UTC of the week `date` falls in (Postgres' date_trunc('week')). */
export function startOfUtcWeek(date: Date): Date {
  const day = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const sinceMonday = (day.getUTCDay() + 6) % 7;
  return new Date(day.getTime() - sinceMonday * DAY_MS);
}

/** The first day the chart covers: Monday of the oldest week. */
export function activityStart(now: Date, weeks = ACTIVITY_WEEKS): Date {
  return new Date(startOfUtcWeek(now).getTime() - (weeks - 1) * 7 * DAY_MS);
}

/**
 * One point per week ("2026-12-07": its Monday), oldest first, with 0 for
 * a week without sign-ups. `counted` holds the weeks the database grouped.
 */
export function fillWeeks(
  counted: readonly { week: string; count: number }[],
  now: Date,
  weeks = ACTIVITY_WEEKS,
): { date: string; count: number }[] {
  const byWeek = new Map(counted.map((row) => [row.week, row.count]));
  const first = activityStart(now, weeks).getTime();
  return Array.from({ length: weeks }, (_, index) => {
    const date = new Date(first + index * 7 * DAY_MS)
      .toISOString()
      .slice(0, 10);
    return { date, count: byWeek.get(date) ?? 0 };
  });
}

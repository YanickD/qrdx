// How far back each plan's scan analytics reach, in days. Infinity is the
// whole history. lib/plans.ts reads these as `analyticsRetentionDays`; they
// live in this light, client-safe module so copy can quote them too: the
// upgrade dialog, the analytics pages and `{facts.freeScanHistoryMonths}` in
// MDX (lib/product-facts.ts).
//
// It's only a limit on how far back analytics can be read. Scans themselves
// are kept as long as their code exists: nothing deletes them or rolls them
// up by age or plan (lib/plans.ts, `rawScanRetentionDays`), so a workspace
// that upgrades sees its older scans again.

import type { Plan } from "./pricing";

/** Free's history, in calendar months: the number copy shows ("6 months"). */
export const FREE_SCAN_HISTORY_MONTHS = 6;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The most days `months` calendar months in a row can have (6 → 184, 12 →
 * 366), so a history counted in days never reaches less far back than the
 * same number of calendar months does, whichever month it starts in. Every
 * start month of a leap year and the three years after it covers every case.
 */
export function longestMonthsInDays(months: number): number {
  let longest = 0;
  for (let start = 0; start < 48; start += 1) {
    const days =
      (Date.UTC(2024, start + months, 1) - Date.UTC(2024, start, 1)) / DAY_MS;
    longest = Math.max(longest, days);
  }
  return longest;
}

export const SCAN_HISTORY_DAYS: Readonly<Record<Plan, number>> = {
  free: longestMonthsInDays(FREE_SCAN_HISTORY_MONTHS),
  pro: Number.POSITIVE_INFINITY,
  business: Number.POSITIVE_INFINITY,
};

/**
 * Whole calendar months of history, for copy that says "6 months": null when
 * `days` isn't the longest run of a whole number of months (or is unlimited).
 */
export function scanHistoryMonths(days: number): number | null {
  if (!Number.isFinite(days) || days <= 0) return null;
  for (let months = 1; months <= 120; months += 1) {
    const longest = longestMonthsInDays(months);
    if (longest === days) return months;
    if (longest > days) return null;
  }
  return null;
}

/** "6 months", "90 days", "3 years" or "unlimited", as English copy writes it. */
export function scanHistoryLabel(days: number): string {
  if (!Number.isFinite(days)) return "unlimited";
  const months = scanHistoryMonths(days);
  if (months !== null) return `${months} month${months === 1 ? "" : "s"}`;
  if (days % 365 === 0) {
    const years = days / 365;
    return `${years} year${years === 1 ? "" : "s"}`;
  }
  return `${days} day${days === 1 ? "" : "s"}`;
}

// Free's window is a whole number of months: copy writes it in months, so a
// value that isn't fails here rather than reading "5.9 months".
if (scanHistoryMonths(SCAN_HISTORY_DAYS.free) !== FREE_SCAN_HISTORY_MONTHS) {
  throw new Error(
    "SCAN_HISTORY_DAYS.free must be FREE_SCAN_HISTORY_MONTHS calendar months: copy writes it in months (lib/scan-history.ts).",
  );
}

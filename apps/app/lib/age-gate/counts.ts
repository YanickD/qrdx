import "server-only";

import { ageGateDaily, database as db } from "@repo/database";
import cuid from "cuid";
import { and, eq, gte, lte, sql } from "drizzle-orm";

// The age gate's counts (age_gate_daily): per code per UTC day, how many
// recorded scans were shown the screen, and how many passed or declined it
// (under age, or the owner's "leave" button). Only numbers: no IP, user
// agent, birth date or answer is ever written. Bots never reach the counting
// (lib/scans.ts isRecordableVisit). Counting never stops a visitor: it runs
// after the response, and a database without the table (the SQL not applied
// yet) skips it quietly.

export type AgeGateCount = "shown" | "passed" | "declined";

export interface AgeGateTotals {
  shown: number;
  passed: number;
  declined: number;
}

/** Postgres's undefined_table (42P01) or undefined_column (42703). */
function isNotSetUp(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (code === "42P01" || code === "42703") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

let missingWarned = false;

function quietly(error: unknown, action: string): void {
  if (isNotSetUp(error)) {
    if (!missingWarned) {
      missingWarned = true;
      console.warn(
        "Age gate: age_gate_daily doesn't exist yet (update the database schema). Its counts are skipped until it does.",
      );
    }
    return;
  }
  console.error(`Age gate ${action} failed:`, error);
}

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/** Adds one to a code's count for the day (UTC) of `now`. Never throws. */
export async function countAgeGate(
  codeId: string,
  count: AgeGateCount,
  now: Date = new Date(),
): Promise<void> {
  try {
    await db
      .insert(ageGateDaily)
      .values({
        id: cuid(),
        qrCodeId: codeId,
        day: dayOf(now),
        shown: count === "shown" ? 1 : 0,
        passed: count === "passed" ? 1 : 0,
        declined: count === "declined" ? 1 : 0,
      })
      .onConflictDoUpdate({
        target: [ageGateDaily.qrCodeId, ageGateDaily.day],
        set: { [count]: sql`${ageGateDaily[count]} + 1` },
      });
  } catch (error) {
    quietly(error, "count");
  }
}

/**
 * A code's totals for the UTC days from `from` to `to` (inclusive); zeros
 * when it has none or the table doesn't exist yet.
 */
export async function ageGateTotals(
  codeId: string,
  { from, to }: { from: Date; to: Date },
): Promise<AgeGateTotals> {
  const totals: AgeGateTotals = { shown: 0, passed: 0, declined: 0 };
  try {
    const rows = await db
      .select({
        shown: ageGateDaily.shown,
        passed: ageGateDaily.passed,
        declined: ageGateDaily.declined,
      })
      .from(ageGateDaily)
      .where(
        and(
          eq(ageGateDaily.qrCodeId, codeId),
          gte(ageGateDaily.day, dayOf(from)),
          lte(ageGateDaily.day, dayOf(to)),
        ),
      );
    for (const row of rows) {
      totals.shown += row.shown;
      totals.passed += row.passed;
      totals.declined += row.declined;
    }
  } catch (error) {
    quietly(error, "totals");
  }
  return totals;
}

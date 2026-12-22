import "server-only";

import { qrCode } from "@repo/database";

/**
 * Columns /q/<slug> loads for the redirect pipeline (lifecycle → routing).
 * Add a column here when lifecycle.ts or routing.ts needs it.
 */
export const redirectCodeColumns = {
  id: qrCode.id,
  slug: qrCode.slug,
  kind: qrCode.kind,
  destinationUrl: qrCode.destinationUrl,
  domainId: qrCode.domainId,
  isActive: qrCode.isActive,
  archivedAt: qrCode.archivedAt,
  deletedAt: qrCode.deletedAt,
  scanCount: qrCode.scanCount,
  passwordHash: qrCode.passwordHash,
  startsAt: qrCode.startsAt,
  expiresAt: qrCode.expiresAt,
  scanLimit: qrCode.scanLimit,
  pausedAt: qrCode.pausedAt,
  fallbackUrl: qrCode.fallbackUrl,
  routing: qrCode.routing,
  utm: qrCode.utm,
  pixels: qrCode.pixels,
  // The owner's plan, read only when the code asks for precise location
  // (lib/scan-location/server.ts canAskPreciseLocation).
  userId: qrCode.userId,
  organizationId: qrCode.organizationId,
};

// `ageGate` (lib/age-gate) isn't among the columns either: callers that run
// the pipeline add it to the same query with `withAgeGateColumn`, which
// leaves it out again when the column doesn't exist yet (the SQL not
// applied), so scans then go through as if no code had a gate.
// `linkPreview` isn't among the columns: only link-preview bots need it, so
// they read it in a query of their own (lib/link-preview/server.ts), and no
// scan depends on the column existing.
// `frozenAt` isn't among the columns: a code frozen over a Free limit
// (lib/freeze) redirects and records its scans like any other, so the paths
// a visitor hits never read it. Optional here, so a row built without it is
// simply not frozen.
export type RedirectCode = Pick<
  typeof qrCode.$inferSelect,
  keyof typeof redirectCodeColumns
> & { frozenAt?: Date | null; ageGate?: unknown };

const AGE_GATE_COLUMN = { ageGate: qrCode.ageGate };

/** Postgres's undefined_column (42703), however deeply the driver wraps it. */
function isMissingColumn(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if ((current as { code?: unknown }).code === "42703") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

let missingWarned = false;

/**
 * Runs a code lookup with qr_code.age_gate among its columns (`run` spreads
 * the column it's given into its select), so a gated code needs no query of
 * its own. Where the column doesn't exist yet (Postgres 42703), the lookup
 * runs once more without it: the code then has no gate.
 */
export async function withAgeGateColumn<T>(
  run: (column: typeof AGE_GATE_COLUMN) => Promise<T>,
): Promise<T> {
  try {
    return await run(AGE_GATE_COLUMN);
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    if (!missingWarned) {
      missingWarned = true;
      console.warn(
        "Age gate: qr_code.age_gate doesn't exist yet (update the database schema). Codes open without a gate until it does.",
      );
    }
    // Typed as the column, but empty: rows come back without `ageGate`.
    return run({} as typeof AGE_GATE_COLUMN);
  }
}

export type Awaitable<T> = T | Promise<T>;

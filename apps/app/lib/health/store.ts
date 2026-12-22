import "server-only";

import { createHash } from "node:crypto";
import { codeHealthCheck, database as db } from "@repo/database";
import cuid from "cuid";
import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import { isMissingTableError } from "@/lib/path-alias-missing";
import type { DestinationCheck } from "./checks";
import type { DestinationErrorKind, DestinationOutcome } from "./destination";

// Reads and writes of code_health_check (packages/database/schema.ts). Every
// one tolerates the table not existing yet (build/code-health-schema.sql
// goes to production before the code, but staging may run first): reads
// answer null, writes do nothing.

/** A destination is checked again after this long. */
export const RECHECK_AFTER_MS = 20 * 60 * 60 * 1000;
/** Rows nobody re-checked for this long (destination changed, code gone) are deleted. */
const PRUNE_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

let warned = false;
function missingTable(error: unknown): boolean {
  if (!isMissingTableError(error)) return false;
  if (!warned) {
    warned = true;
    console.warn(
      JSON.stringify({
        event: "health.table_missing",
        table: "code_health_check",
      }),
    );
  }
  return true;
}

/** The row key of a workspace (or of codes made before workspaces). */
export function healthScopeKey(scope: {
  organizationId: string | null;
  userId: string;
}): string {
  return scope.organizationId
    ? `org:${scope.organizationId}`
    : `user:${scope.userId}`;
}

/** sha256 hex of the URL, the same as Postgres's encode(sha256(convert_to(url, 'UTF8')), 'hex'). */
export function urlHash(url: string): string {
  return createHash("sha256").update(url, "utf8").digest("hex");
}

/** A workspace's last checks by URL; null when the table doesn't exist yet. */
export async function loadDestinationChecks(
  scopeKey: string,
): Promise<Map<string, DestinationCheck> | null> {
  try {
    const rows = await db
      .select({
        url: codeHealthCheck.url,
        httpStatus: codeHealthCheck.httpStatus,
        errorKind: codeHealthCheck.errorKind,
        finalHost: codeHealthCheck.finalHost,
        checkedAt: codeHealthCheck.checkedAt,
        failures: codeHealthCheck.failures,
      })
      .from(codeHealthCheck)
      .where(
        and(
          eq(codeHealthCheck.scopeKey, scopeKey),
          isNotNull(codeHealthCheck.checkedAt),
        ),
      );
    return new Map(
      rows.map((row) => [
        row.url,
        {
          httpStatus: row.httpStatus,
          errorKind: row.errorKind as DestinationErrorKind | null,
          finalHost: row.finalHost,
          checkedAt: row.checkedAt as Date,
          failures: row.failures,
        },
      ]),
    );
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
}

export interface DueDestination {
  scopeKey: string;
  organizationId: string | null;
  userId: string | null;
  url: string;
  requested: boolean;
}

/**
 * Distinct destinations of live redirect codes (not archived, trashed,
 * turned off or paused) that are due: asked for by Check now, never
 * checked, or checked more than RECHECK_AFTER_MS ago. Requested first, then
 * never checked, then the oldest.
 */
export async function pickDueDestinations({
  limit,
  scopeKey,
  now = new Date(),
}: {
  limit: number;
  scopeKey?: string;
  now?: Date;
}): Promise<DueDestination[]> {
  const stale = new Date(now.getTime() - RECHECK_AFTER_MS);
  const scopeFilter = scopeKey ? sql`and k.scope_key = ${scopeKey}` : sql``;
  try {
    const result = await db.execute(sql`
      select scope_key, organization_id, user_id, url, requested
      from (
        select distinct on (k.scope_key, k.url)
          k.scope_key, k.organization_id, k.user_id, k.url,
          h.requested_at is not null as requested, h.checked_at
        from (
          select
            case when c.organization_id is not null
              then 'org:' || c.organization_id else 'user:' || c.user_id end as scope_key,
            c.organization_id,
            case when c.organization_id is null then c.user_id end as user_id,
            c.destination_url as url
          from qr_code c
          where c.kind = 'redirect' and c.is_active
            and c.archived_at is null and c.deleted_at is null
            and c.paused_at is null
            and c.destination_url ~* '^https?://'
        ) k
        left join code_health_check h
          on h.scope_key = k.scope_key
          and h.url_hash = encode(sha256(convert_to(k.url, 'UTF8')), 'hex')
        where (h.id is null or h.checked_at is null
          or h.checked_at < ${stale} or h.requested_at is not null)
          ${scopeFilter}
        order by k.scope_key, k.url
      ) due
      order by requested desc, checked_at asc nulls first
      limit ${limit}
    `);
    const rows = (result as { rows?: Record<string, unknown>[] }).rows ?? [];
    return rows.map((row) => ({
      scopeKey: String(row.scope_key),
      organizationId: (row.organization_id as string | null) ?? null,
      userId: (row.user_id as string | null) ?? null,
      url: String(row.url),
      requested: Boolean(row.requested),
    }));
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

/** A check that found a problem: what counts toward "failed again". */
export function isFailedOutcome(outcome: DestinationOutcome): boolean {
  if (outcome.errorKind && outcome.errorKind !== "unsupported-scheme") {
    return true;
  }
  return outcome.httpStatus !== null && outcome.httpStatus >= 400;
}

/** Stores one check: failures count up while it keeps failing, back to 0 when it works. */
export async function saveDestinationCheck(
  due: DueDestination,
  outcome: DestinationOutcome,
  now: Date = new Date(),
): Promise<void> {
  const failed = isFailedOutcome(outcome);
  const values = {
    httpStatus: outcome.httpStatus,
    errorKind: outcome.errorKind,
    finalHost: outcome.finalHost,
    hops: outcome.hops,
    checkedAt: now,
    requestedAt: null,
  };
  try {
    await db
      .insert(codeHealthCheck)
      .values({
        id: cuid(),
        scopeKey: due.scopeKey,
        organizationId: due.organizationId,
        userId: due.userId,
        urlHash: urlHash(due.url),
        url: due.url,
        ...values,
        failures: failed ? 1 : 0,
        lastOkAt: failed ? null : now,
      })
      .onConflictDoUpdate({
        target: [codeHealthCheck.scopeKey, codeHealthCheck.urlHash],
        set: {
          ...values,
          failures: failed ? sql`${codeHealthCheck.failures} + 1` : 0,
          lastOkAt: failed ? sql`${codeHealthCheck.lastOkAt}` : now,
        },
      });
  } catch (error) {
    if (missingTable(error)) return;
    throw error;
  }
}

/** Check now: marks every destination the workspace already has as asked for. */
export async function requestDestinationChecks(
  scopeKey: string,
  now: Date = new Date(),
): Promise<void> {
  try {
    await db
      .update(codeHealthCheck)
      .set({ requestedAt: now })
      .where(eq(codeHealthCheck.scopeKey, scopeKey));
  } catch (error) {
    if (missingTable(error)) return;
    throw error;
  }
}

/** Deletes rows not checked for 14 days. */
export async function pruneDestinationChecks(
  now: Date = new Date(),
): Promise<number> {
  try {
    const deleted = await db
      .delete(codeHealthCheck)
      .where(
        lt(codeHealthCheck.checkedAt, new Date(now.getTime() - PRUNE_AFTER_MS)),
      )
      .returning({ id: codeHealthCheck.id });
    return deleted.length;
  } catch (error) {
    if (missingTable(error)) return 0;
    throw error;
  }
}

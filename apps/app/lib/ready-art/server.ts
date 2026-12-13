import "server-only";

import { database as db, readyArtDesign } from "@repo/database";
import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  isNull,
  lt,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { createCodesBatch } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { HttpError } from "@/lib/error-response";
import { baseUrl } from "@/lib/metadata";
import { assertCan } from "@/lib/permissions-server";
import { getPaidPlanForScope } from "@/lib/plans";
import { readyArtImageUrl } from "@/lib/ready-art/images";
import {
  READY_ART_PAGE_SIZE,
  READY_ART_RELATED,
  type ReadyArtAllowance,
  type ReadyArtFilters,
  type ReadyArtView,
  readyArtAllowance,
  readyArtHref,
  readyArtWindow,
} from "@/lib/ready-art/shared";
import type { ActiveScope } from "@/lib/scope";
import { shortLinkUrl } from "@/lib/short-links";

// The gallery's reads and the claim. A claim takes the design out of the
// gallery for good (status "claimed", never "available" again) and makes its
// short link a normal dynamic code in the workspace: createCodesBatch checks
// the role, the dynamic code limit and the destination as for any code.

export type ReadyArtRow = typeof readyArtDesign.$inferSelect;

/** A claim that never got its code (a crash between the two writes) may be retried after this. */
const STALE_CLAIM_MS = 10 * 60 * 1000;

export function toReadyArtView(row: ReadyArtRow): ReadyArtView {
  return {
    id: row.id,
    slug: row.slug,
    status: row.status,
    title: row.title,
    description: row.description,
    presetId: row.presetId,
    category: row.category,
    mode: row.mode,
    subjectTags: row.subjectTags,
    useCases: row.useCases,
    colors: row.colors,
    colorNames: row.colorNames,
    scanScore: row.scanScore,
    shortLink: shortLinkUrl(row.slug),
    // Every public picture carries the Preview tag (it doesn't scan), so
    // it's shown whatever the design's state; the clean file is the claimer's.
    images:
      row.status !== "retired"
        ? {
            display: {
              url: readyArtImageUrl(row, "display"),
              width: row.images.display.width,
              height: row.images.display.height,
            },
            thumb: {
              url: readyArtImageUrl(row, "thumb"),
              width: row.images.thumb.width,
              height: row.images.thumb.height,
            },
          }
        : null,
    createdAt: row.createdAt.toISOString(),
  };
}

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

function filterWhere(filters: ReadyArtFilters): SQL {
  const parts: SQL[] = [eq(readyArtDesign.status, "available")];
  if (filters.category)
    parts.push(eq(readyArtDesign.category, filters.category));
  if (filters.style) parts.push(eq(readyArtDesign.presetId, filters.style));
  if (filters.use) {
    parts.push(
      sql`${readyArtDesign.useCases} @> ${JSON.stringify([filters.use])}::jsonb`,
    );
  }
  if (filters.color) {
    parts.push(
      sql`${readyArtDesign.colorNames} @> ${JSON.stringify([filters.color])}::jsonb`,
    );
  }
  if (filters.q) {
    const like = `%${escapeLike(filters.q)}%`;
    parts.push(
      or(
        ilike(readyArtDesign.title, like),
        ilike(readyArtDesign.description, like),
        ilike(readyArtDesign.presetId, like),
      ) as SQL,
    );
  }
  return and(...parts) as SQL;
}

/** One page of available designs, newest first. */
export async function listReadyArt(filters: ReadyArtFilters): Promise<{
  designs: ReadyArtView[];
  total: number;
  page: number;
  pages: number;
}> {
  const where = filterWhere(filters);
  const page = filters.page ?? 1;
  const [rows, [totals]] = await Promise.all([
    db
      .select()
      .from(readyArtDesign)
      .where(where)
      .orderBy(desc(readyArtDesign.createdAt), desc(readyArtDesign.id))
      .limit(READY_ART_PAGE_SIZE)
      .offset((page - 1) * READY_ART_PAGE_SIZE),
    db.select({ total: count() }).from(readyArtDesign).where(where),
  ]);
  const total = totals?.total ?? 0;
  return {
    designs: rows.map(toReadyArtView),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / READY_ART_PAGE_SIZE)),
  };
}

/** How many available designs each category and style has (the filters). */
export async function readyArtFacets(): Promise<{
  categories: Map<string, number>;
  styles: Map<string, number>;
  total: number;
}> {
  const rows = await db
    .select({
      category: readyArtDesign.category,
      style: readyArtDesign.presetId,
      n: count(),
    })
    .from(readyArtDesign)
    .where(eq(readyArtDesign.status, "available"))
    .groupBy(readyArtDesign.category, readyArtDesign.presetId);
  const categories = new Map<string, number>();
  const styles = new Map<string, number>();
  let total = 0;
  for (const { category, style, n } of rows) {
    categories.set(category, (categories.get(category) ?? 0) + n);
    styles.set(style, (styles.get(style) ?? 0) + n);
    total += n;
  }
  return { categories, styles, total };
}

/** A design by its slug, in any state (retired ones are a 404 to the pages). */
export async function getReadyArt(slug: string): Promise<ReadyArtRow | null> {
  const [row] = await db
    .select()
    .from(readyArtDesign)
    .where(eq(readyArtDesign.slug, slug))
    .limit(1);
  return row ?? null;
}

/** Available designs in the same style, then the same category. */
export async function relatedReadyArt(
  design: ReadyArtRow,
): Promise<ReadyArtView[]> {
  const rows = await db
    .select()
    .from(readyArtDesign)
    .where(
      and(
        eq(readyArtDesign.status, "available"),
        ne(readyArtDesign.id, design.id),
        or(
          eq(readyArtDesign.presetId, design.presetId),
          eq(readyArtDesign.category, design.category),
        ),
      ),
    )
    .orderBy(desc(readyArtDesign.createdAt))
    .limit(READY_ART_RELATED * 3);
  const same = rows.filter((row) => row.presetId === design.presetId);
  const rest = rows.filter((row) => row.presetId !== design.presetId);
  return [...same, ...rest].slice(0, READY_ART_RELATED).map(toReadyArtView);
}

// ── Allowance ──────────────────────────────────────────────────────────────

/**
 * The claims that count against the scope's plan: on Free the person's
 * claims made on Free, ever; on Pro and Business the workspace's claims this
 * calendar month (UTC). The plan is the paid one (getPaidPlanForScope), as
 * for AI art: a Pro preview or trial keeps Free's allowance, since a claimed
 * design never goes back.
 */
export async function getReadyArtAllowance(
  scope: Pick<ActiveScope, "userId" | "organizationId">,
  now = new Date(),
): Promise<ReadyArtAllowance> {
  const plan = await getPaidPlanForScope(scope);
  const { start } = readyArtWindow(plan, now);
  const counted: SQL[] = [eq(readyArtDesign.status, "claimed")];
  if (plan === "free") {
    counted.push(
      eq(readyArtDesign.claimedByUserId, scope.userId),
      eq(readyArtDesign.claimedPlan, "free"),
    );
  } else {
    counted.push(
      eq(readyArtDesign.claimedByOrganizationId, scope.organizationId),
    );
    if (start) counted.push(gte(readyArtDesign.claimedAt, start));
  }
  const [row] = await db
    .select({ used: count() })
    .from(readyArtDesign)
    .where(and(...counted));
  return readyArtAllowance(plan, row?.used ?? 0, now);
}

// ── Claim ──────────────────────────────────────────────────────────────────

export class ReadyArtClaimError extends HttpError {}

export interface ClaimInput {
  slug: string;
  /** Where the code goes; empty: this design's page until it's set */
  destinationUrl?: string | null;
}

export interface ClaimResult {
  codeId: string;
  slug: string;
}

/** Puts a claim that didn't get its code back, so the design stays in the gallery. */
async function undoClaim(id: string, scope: ActiveScope) {
  await db
    .update(readyArtDesign)
    .set({
      status: "available",
      claimedByUserId: null,
      claimedByOrganizationId: null,
      claimedPlan: null,
      claimedAt: null,
    })
    .where(
      and(
        eq(readyArtDesign.id, id),
        eq(readyArtDesign.claimedByUserId, scope.userId),
        isNull(readyArtDesign.claimedCodeId),
      ),
    );
}

/**
 * Claims a design for the scope's workspace and makes its code. Race-safe
 * without a transaction (the driver has none): the design is taken by one
 * conditional update, so of two people claiming it exactly one gets it; the
 * allowance is counted after that write, like AI art credits, so parallel
 * claims can't pass it; anything that fails before the code exists puts the
 * design back. Once the code exists the design is never put back.
 */
export async function claimReadyArt(
  scope: ActiveScope,
  { slug, destinationUrl }: ClaimInput,
  now = new Date(),
): Promise<ClaimResult> {
  assertCan(scope, "content.write");
  const design = await getReadyArt(slug);
  if (!design || design.status === "retired") {
    throw new ReadyArtClaimError(
      404,
      "NOT_FOUND",
      "This design doesn't exist.",
    );
  }
  const before = await getReadyArtAllowance(scope, now);
  if (before.remaining < 1) throw allowanceError(before);

  const [taken] = await db
    .update(readyArtDesign)
    .set({
      status: "claimed",
      claimedByUserId: scope.userId,
      claimedByOrganizationId: scope.organizationId,
      claimedPlan: before.plan,
      claimedAt: now,
    })
    .where(
      and(
        eq(readyArtDesign.id, design.id),
        or(
          eq(readyArtDesign.status, "available"),
          // A claim that crashed before its code was made.
          and(
            eq(readyArtDesign.status, "claimed"),
            isNull(readyArtDesign.claimedCodeId),
            lt(
              readyArtDesign.claimedAt,
              new Date(now.getTime() - STALE_CLAIM_MS),
            ),
          ),
        ),
      ),
    )
    .returning({ id: readyArtDesign.id });
  if (!taken) {
    throw new ReadyArtClaimError(
      409,
      "READY_ART_TAKEN",
      "Someone else claimed this design a moment ago.",
    );
  }

  let codeId: string;
  try {
    const after = await getReadyArtAllowance(scope, now);
    if (after.used > after.limit) {
      throw allowanceError({ ...after, remaining: 0 });
    }
    const destination =
      destinationUrl?.trim() ||
      new URL(readyArtHref(design.slug), baseUrl).toString();
    const { codes } = await createCodesBatch(
      scope,
      [{ destinationUrl: destination, title: design.title, style: null }],
      { via: "ready-art", readyArtSlug: design.slug },
    );
    codeId = codes[0]?.id as string;
    if (!codeId) throw new Error("The code wasn't created");
  } catch (error) {
    await undoClaim(design.id, scope).catch((undoError) =>
      console.error(
        JSON.stringify({
          event: "ready_art.undo_failed",
          design: design.id,
          error:
            undoError instanceof Error ? undoError.message : String(undoError),
        }),
      ),
    );
    throw error;
  }
  await db
    .update(readyArtDesign)
    .set({ claimedCodeId: codeId })
    .where(eq(readyArtDesign.id, design.id));
  return { codeId, slug: design.slug };
}

function allowanceError(allowance: ReadyArtAllowance): HttpError {
  const message =
    allowance.per === "total"
      ? `Free includes ${allowance.limit} ready-made design, and you've claimed it. Upgrade to claim more.`
      : `You've claimed all ${allowance.limit} ready-made designs your plan includes this month. More from ${new Date(allowance.resetsAt as string).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}.`;
  return allowance.plan === "business"
    ? new ReadyArtClaimError(429, "READY_ART_ALLOWANCE_USED", message)
    : new ReadyArtClaimError(402, "READY_ART_ALLOWANCE_USED", message);
}

/** Who may download a claimed design's full image: members of the workspace that claimed it. */
export function isClaimedBy(
  design: Pick<ReadyArtRow, "status" | "claimedByOrganizationId">,
  organizationIds: readonly string[],
): boolean {
  return (
    design.status === "claimed" &&
    design.claimedByOrganizationId !== null &&
    organizationIds.includes(design.claimedByOrganizationId)
  );
}

import "server-only";

import {
  customDomain,
  database as db,
  folder,
  landingPage,
  qrCode,
  qrCodeTag,
  qrScan,
  tag,
} from "@repo/database";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { scopeWhere } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { readFreezeStatus } from "@/lib/freeze/server";
import { parseLandingPageContent } from "@/lib/landing/registry";
import { isUnpublishedTemplate } from "@/lib/landing/template-samples";
import type { ActiveScope } from "@/lib/scope";
import { codeLinks, SHARED_SLUG_SCOPE } from "@/lib/short-links";
import type { LandingPageContent } from "@/types/landing";
import {
  buildHealthReport,
  type DomainState,
  type HealthCode,
  type HealthReport,
  type PageState,
} from "./checks";
import { healthScopeKey, loadDestinationChecks } from "./store";
import type { ScanWindow } from "./types";

// Loads a workspace's live codes and everything the checks read, once, and
// builds the Health report (lib/health/checks.ts). The page, GET /v1/health
// and the MCP tool all read it here.

export interface HealthReportCode extends HealthCode {
  shortLink: string;
  folderId: string | null;
  tagIds: string[];
  /** The custom domain's hostname, when the code uses one */
  domain: string | null;
}

export interface WorkspaceHealth {
  report: HealthReport<HealthReportCode>;
  folders: { id: string; name: string }[];
  tags: { id: string; name: string; color: string | null }[];
  generatedAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Scans of the scope's live codes in the last 7 and 30 days and the 28 days before the last 7. */
async function scanWindows(
  scope: ActiveScope,
  now: Date,
): Promise<Map<string, ScanWindow>> {
  const d7 = new Date(now.getTime() - 7 * DAY_MS);
  const d30 = new Date(now.getTime() - 30 * DAY_MS);
  const d35 = new Date(now.getTime() - 35 * DAY_MS);
  const rows = await db
    .select({
      codeId: qrScan.qrCodeId,
      last7:
        sql<number>`count(*) filter (where ${qrScan.scannedAt} >= ${d7})`.mapWith(
          Number,
        ),
      last30:
        sql<number>`count(*) filter (where ${qrScan.scannedAt} >= ${d30})`.mapWith(
          Number,
        ),
      prior28:
        sql<number>`count(*) filter (where ${qrScan.scannedAt} < ${d7})`.mapWith(
          Number,
        ),
    })
    .from(qrScan)
    .innerJoin(qrCode, eq(qrCode.id, qrScan.qrCodeId))
    .where(
      and(
        scopeWhere(scope),
        isNull(qrCode.archivedAt),
        isNull(qrCode.deletedAt),
        sql`${qrScan.scannedAt} >= ${d35}`,
      ),
    )
    .groupBy(qrScan.qrCodeId);
  return new Map(
    rows.map(({ codeId, ...window }) => [codeId, window as ScanWindow]),
  );
}

/** How scans see each page (app/(app)/p/_lib/public-page.ts). */
async function pageStates(ids: string[]): Promise<Map<string, PageState>> {
  const states = new Map<string, PageState>();
  if (ids.length === 0) return states;
  const rows = await db
    .select({
      id: landingPage.id,
      type: landingPage.type,
      version: landingPage.version,
      content: landingPage.content,
    })
    .from(landingPage)
    .where(inArray(landingPage.id, ids));
  for (const row of rows) {
    const parsed = parseLandingPageContent(row.content, { mode: "read" });
    if (!parsed.success) {
      states.set(row.id, "unreadable");
      continue;
    }
    states.set(
      row.id,
      isUnpublishedTemplate({
        type: row.type,
        version: row.version,
        content: parsed.data as LandingPageContent,
      })
        ? "never-published"
        : "ok",
    );
  }
  return states;
}

/** What Settings → Domains last found (custom_domain.verification). */
function domainState(row: {
  hostname: string;
  verified: boolean;
  verification: Record<string, unknown> | null;
}): DomainState {
  const message = row.verification?.message;
  const checkedAt = row.verification?.checkedAt;
  return {
    hostname: row.hostname,
    verified: row.verified,
    // A verified domain's check leaves a message only when it no longer
    // points to QRdx (lib/custom-domains.ts checkVercelDomain).
    pointing: !(row.verified && typeof message === "string" && message),
    checkedAt:
      typeof checkedAt === "string" && !Number.isNaN(Date.parse(checkedAt))
        ? new Date(checkedAt)
        : null,
  };
}

/** The workspace's Health report. Archived, trashed and turned-off codes aren't checked. */
export async function loadWorkspaceHealth(
  scope: ActiveScope,
  now: Date = new Date(),
): Promise<WorkspaceHealth> {
  const rows = await db
    .select({
      id: qrCode.id,
      title: qrCode.title,
      slug: qrCode.slug,
      slugScope: qrCode.slugScope,
      kind: qrCode.kind,
      destinationUrl: qrCode.destinationUrl,
      domainId: qrCode.domainId,
      pageId: qrCode.pageId,
      folderId: qrCode.folderId,
      startsAt: qrCode.startsAt,
      expiresAt: qrCode.expiresAt,
      scanLimit: qrCode.scanLimit,
      scanCount: qrCode.scanCount,
      pausedAt: qrCode.pausedAt,
      frozenAt: qrCode.frozenAt,
    })
    .from(qrCode)
    .where(
      and(
        scopeWhere(scope),
        eq(qrCode.isActive, true),
        isNull(qrCode.archivedAt),
        isNull(qrCode.deletedAt),
      ),
    );
  const ids = rows.map((row) => row.id);
  const domainIds = [
    ...new Set(rows.flatMap((row) => (row.domainId ? [row.domainId] : []))),
  ];
  const pageIds = [
    ...new Set(
      rows.flatMap((row) =>
        row.kind === "page" && row.pageId ? [row.pageId] : [],
      ),
    ),
  ];

  const [
    scans,
    pages,
    domainRows,
    destinations,
    tagRows,
    folders,
    tags,
    freeze,
  ] = await Promise.all([
    scanWindows(scope, now),
    pageStates(pageIds),
    domainIds.length > 0
      ? db
          .select({
            id: customDomain.id,
            hostname: customDomain.hostname,
            verified: customDomain.verified,
            verification: customDomain.verification,
          })
          .from(customDomain)
          .where(inArray(customDomain.id, domainIds))
      : Promise.resolve([]),
    loadDestinationChecks(healthScopeKey(scope)),
    ids.length > 0
      ? db
          .select({ codeId: qrCodeTag.qrCodeId, tagId: qrCodeTag.tagId })
          .from(qrCodeTag)
          .where(inArray(qrCodeTag.qrCodeId, ids))
      : Promise.resolve([]),
    db
      .select({ id: folder.id, name: folder.name })
      .from(folder)
      .where(
        scope.organizationId
          ? eq(folder.organizationId, scope.organizationId)
          : and(eq(folder.userId, scope.userId), isNull(folder.organizationId)),
      )
      .orderBy(asc(folder.name)),
    db
      .select({ id: tag.id, name: tag.name, color: tag.color })
      .from(tag)
      .where(
        scope.organizationId
          ? eq(tag.organizationId, scope.organizationId)
          : and(eq(tag.userId, scope.userId), isNull(tag.organizationId)),
      )
      .orderBy(asc(tag.name)),
    readFreezeStatus(scope),
  ]);

  const domains = new Map(domainRows.map((row) => [row.id, row]));
  const tagsByCode = new Map<string, string[]>();
  for (const { codeId, tagId } of tagRows) {
    tagsByCode.set(codeId, [...(tagsByCode.get(codeId) ?? []), tagId]);
  }
  // Frozen codes' analytics need an upgrade (lib/freeze): no scan counts.
  const locking = freeze.frozen > 0;
  const codes: HealthReportCode[] = rows.map((row) => {
    const domain = row.domainId ? domains.get(row.domainId) : undefined;
    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      kind: row.kind,
      destinationUrl: row.destinationUrl,
      domainId: row.domainId,
      domainScoped: row.slugScope !== SHARED_SLUG_SCOPE,
      pageId: row.pageId,
      startsAt: row.startsAt,
      expiresAt: row.expiresAt,
      scanLimit: row.scanLimit,
      scanCount: row.scanCount,
      pausedAt: row.pausedAt,
      analyticsLocked: locking && Boolean(row.frozenAt),
      shortLink: codeLinks(row, domain ?? null).link,
      folderId: row.folderId,
      tagIds: tagsByCode.get(row.id) ?? [],
      domain: domain?.hostname ?? null,
    };
  });

  return {
    report: buildHealthReport(codes, {
      now,
      pages,
      domains: new Map(
        domainRows.map((row) => [
          row.id,
          domainState({
            ...row,
            verification: row.verification as Record<string, unknown> | null,
          }),
        ]),
      ),
      destinations,
      scans,
    }),
    folders,
    tags,
    generatedAt: now.toISOString(),
  };
}

// The workspace Health view's checks (issue #1191): each a small pure
// function over data loaded once per workspace (lib/health/report.ts), so
// the page, GET /v1/health and the MCP tool give the same answer, and each
// is tested on its own (tests/health/checks.test.ts).
//
// Severity: critical when scanners hit an error page or the fallback now,
// warning when the code will break soon or may already be broken (one
// failed check), review when it needs a look but may be on purpose. Codes
// paused by their owner are listed apart and never count as issues.

import { endedReason } from "@/lib/redirect/lifecycle";
import type { DestinationErrorKind } from "./destination";
import {
  HEALTH_SEVERITIES,
  type HealthIssue,
  type HealthSeverity,
  NO_SCANS,
  type ScanWindow,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** A failure seen on this many checks in a row is no longer a blip. */
export const FAILURES_FOR_CRITICAL = 2;
/** Schedules ending within this many days are a warning. */
export const EXPIRING_DAYS = 7;
/** A scan limit this far used is a warning. */
export const LIMIT_NEAR_SHARE = 0.9;
/**
 * "Scans stopped": no scans in the last 7 days after at least this many in
 * the 4 weeks before (one a day on average).
 */
export const STOPPED_MIN_BEFORE = 28;

/** What the checks read of a code. Archived, trashed and turned-off codes never get here. */
export interface HealthCode {
  id: string;
  title: string | null;
  slug: string;
  kind: "redirect" | "page";
  destinationUrl: string;
  domainId: string | null;
  /**
   * The slug is a back-half of the custom domain (not a QRdx slug moved to
   * it): its only link is the domain's (lib/short-links.ts codeLinks).
   */
  domainScoped?: boolean;
  pageId: string | null;
  startsAt: Date | null;
  expiresAt: Date | null;
  scanLimit: number | null;
  scanCount: number;
  pausedAt: Date | null;
  /**
   * Frozen over a Free limit (lib/freeze): its scans are recorded but
   * reading them needs an upgrade, so its scan counts are never shown.
   */
  analyticsLocked?: boolean;
}

/**
 * A hosted page as scans see it (app/(app)/p/_lib/public-page.ts):
 * "unreadable" when its content no longer parses (the page answers 404),
 * "never-published" when it is still its template exactly as it was made
 * (lib/landing/template-samples.ts isUnpublishedTemplate: scans get "This
 * page isn't ready yet").
 */
export type PageState = "ok" | "unreadable" | "never-published";

/** What Settings → Domains last found for a custom domain. */
export interface DomainState {
  hostname: string;
  verified: boolean;
  /** False when its last check said it doesn't point to QRdx */
  pointing: boolean;
  checkedAt: Date | null;
}

/** The last check of a destination (code_health_check). */
export interface DestinationCheck {
  /** Final HTTP status, when the chain reached a URL that answered */
  httpStatus: number | null;
  /** Why the check failed; null when the chain completed */
  errorKind: DestinationErrorKind | null;
  /** Host the redirects ended on */
  finalHost: string | null;
  checkedAt: Date;
  /** Failed checks in a row, this one included */
  failures: number;
}

const iso = (date: Date | null | undefined) => date?.toISOString();

/** A destination the scheduled checks request: an http(s) URL. App links (tel:, mailto:, market:) aren't. */
export function isCheckableDestination(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/** Warning on the first failed check, critical once it failed again. */
const byFailures = (failures: number): HealthSeverity =>
  failures >= FAILURES_FOR_CRITICAL ? "critical" : "warning";

/** The last destination check, as an issue (null: it works, or it was never checked). */
export function checkDestination(
  code: HealthCode,
  check: DestinationCheck | undefined,
): HealthIssue | null {
  if (code.kind !== "redirect" || !check) return null;
  const base = {
    codeId: code.id,
    type: "destination",
    fix: "edit-destination",
  } as const;
  const detail = {
    checkedAt: iso(check.checkedAt),
    ...(check.finalHost ? { host: check.finalHost } : {}),
    failures: check.failures,
  };
  const issue = (
    reason: HealthIssue["reason"],
    severity: HealthSeverity,
    extra: HealthIssue["detail"] = {},
  ): HealthIssue => ({
    ...base,
    reason,
    severity,
    detail: { ...detail, ...extra },
  });

  switch (check.errorKind) {
    case null:
      break;
    case "qrdx-code-off":
      return issue("qrdx-code-off", "critical");
    case "qrdx-code-ended":
      return issue("qrdx-code-ended", "critical");
    case "loop":
      return issue("redirect-loop", "critical");
    case "too-many-redirects":
      return issue("long-chain", "review");
    case "blocked-address":
    case "private-address":
    case "port":
    case "credentials":
      return issue("not-checkable", "review");
    case "bad-location":
      return issue("bad-redirect", byFailures(check.failures));
    case "dns":
    case "tls":
    case "timeout":
    case "network":
      return issue(check.errorKind, byFailures(check.failures));
    case "unsupported-scheme":
      // An app link at the end of the chain is a destination, not an error.
      return null;
    default:
      return null;
  }

  const status = check.httpStatus;
  if (status === null || status < 400) return null;
  if (status === 404 || status === 410) {
    return issue("not-found", "critical", { status });
  }
  if ([401, 403, 407, 429].includes(status)) {
    return issue("refused", "review", { status });
  }
  return issue(
    status >= 500 ? "server-error" : "client-error",
    byFailures(check.failures),
    { status },
  );
}

/**
 * The custom domain the code's short link uses (null on QRdx's own domain).
 * Codes only move to verified domains, and a verified domain stays verified
 * (app/(app)/dashboard/domains/_lib/domains.ts), so "unverified" is a
 * back-half made on a domain that never was; "not pointing" is what the
 * Domains page's last check found.
 */
export function checkDomain(
  code: HealthCode,
  domain: DomainState | undefined,
): HealthIssue | null {
  if (!(code.domainId && domain)) return null;
  const base = {
    codeId: code.id,
    type: "domain",
    fix: "verify-domain",
  } as const;
  const detail = {
    domain: domain.hostname,
    ...(domain.checkedAt ? { checkedAt: iso(domain.checkedAt) } : {}),
  };
  if (!domain.verified) {
    // Until the domain is verified a QRdx slug keeps its default link (the
    // one printed); only a back-half of the domain has no other link.
    if (!code.domainScoped) return null;
    return {
      ...base,
      reason: "domain-unverified",
      severity: "critical",
      detail,
    };
  }
  if (!domain.pointing) {
    // What the last check found, which may be old: Re-check on the Domains page.
    return {
      ...base,
      reason: "domain-not-pointing",
      severity: "warning",
      detail,
    };
  }
  return null;
}

/** A hosted page code's page (undefined: the page is gone). */
export function checkPage(
  code: HealthCode,
  page: PageState | undefined,
): HealthIssue | null {
  if (code.kind !== "page") return null;
  if (!(code.pageId && page)) {
    return {
      codeId: code.id,
      type: "page",
      reason: "page-missing",
      severity: "critical",
      fix: "edit-destination",
      detail: {},
    };
  }
  if (page === "ok") return null;
  return {
    codeId: code.id,
    type: "page",
    reason: page === "unreadable" ? "page-unreadable" : "page-not-published",
    severity: "critical",
    fix: "publish-page",
    detail: {},
  };
}

/**
 * Scanned codes outside their schedule: not started yet, expired (scans get
 * the fallback or an "ended" page). Recent scans make it critical; scans
 * only earlier in the month, review. A code nobody scans any more ended on
 * purpose. Codes ending within EXPIRING_DAYS that people scan: warning.
 */
export function checkSchedule(
  code: HealthCode,
  scans: ScanWindow = NO_SCANS,
  now: Date = new Date(),
): HealthIssue | null {
  const base = {
    codeId: code.id,
    type: "schedule",
    fix: "edit-schedule",
  } as const;
  const reason = endedReason({ ...code, pausedAt: null }, { now });
  if (reason === "not-started" || reason === "expired") {
    if (scans.last30 === 0) return null;
    return {
      ...base,
      reason,
      severity: scans.last7 > 0 ? "critical" : "review",
      detail: {
        at: iso(reason === "expired" ? code.expiresAt : code.startsAt),
      },
    };
  }
  if (
    reason === null &&
    code.expiresAt &&
    code.expiresAt.getTime() - now.getTime() <= EXPIRING_DAYS * DAY_MS &&
    scans.last30 > 0
  ) {
    return {
      ...base,
      reason: "expiring",
      severity: "warning",
      detail: { at: iso(code.expiresAt) },
    };
  }
  return null;
}

/** Scanned codes at their scan limit (critical or review, as above), or close to it (warning). */
export function checkScanLimit(
  code: HealthCode,
  scans: ScanWindow = NO_SCANS,
  now: Date = new Date(),
): HealthIssue | null {
  if (code.scanLimit === null || scans.last30 === 0) return null;
  const base = {
    codeId: code.id,
    type: "scan-limit",
    fix: "edit-schedule",
    detail: { used: code.scanCount, limit: code.scanLimit },
  } as const;
  const reason = endedReason({ ...code, pausedAt: null }, { now });
  if (reason === "scan-limit") {
    return {
      ...base,
      reason: "limit-reached",
      severity: scans.last7 > 0 ? "critical" : "review",
    };
  }
  if (reason === null && code.scanCount >= code.scanLimit * LIMIT_NEAR_SHARE) {
    return { ...base, reason: "limit-near", severity: "warning" };
  }
  return null;
}

/**
 * A code with real traffic that got no scans in the last 7 days: something
 * may have happened to the printed code (covered, torn down, reprinted with
 * another one). Review: it may be a finished campaign.
 */
export function checkTraffic(
  code: HealthCode,
  scans: ScanWindow = NO_SCANS,
): HealthIssue | null {
  if (scans.last7 > 0 || scans.prior28 < STOPPED_MIN_BEFORE) return null;
  return {
    codeId: code.id,
    type: "traffic",
    reason: "scans-stopped",
    severity: "review",
    fix: "view-analytics",
    detail: { before: scans.prior28 },
  };
}

export interface HealthContext {
  now: Date;
  /** Page states by page id; a code's page missing here is gone */
  pages: ReadonlyMap<string, PageState>;
  domains: ReadonlyMap<string, DomainState>;
  /** Last checks by destination URL; null before the table exists */
  destinations: ReadonlyMap<string, DestinationCheck> | null;
  scans: ReadonlyMap<string, ScanWindow>;
}

/**
 * Every issue of one code. A paused code has none (it's listed apart); a
 * code whose schedule ended isn't also blamed for its scans stopping.
 */
export function checkCode(code: HealthCode, ctx: HealthContext): HealthIssue[] {
  if (code.pausedAt) return [];
  const scans = ctx.scans.get(code.id) ?? NO_SCANS;
  const schedule = checkSchedule(code, scans, ctx.now);
  const limit = checkScanLimit(code, scans, ctx.now);
  const ended = [schedule, limit].some(
    (issue) =>
      issue && issue.reason !== "expiring" && issue.reason !== "limit-near",
  );
  return [
    checkPage(code, code.pageId ? ctx.pages.get(code.pageId) : undefined),
    checkDomain(
      code,
      code.domainId ? ctx.domains.get(code.domainId) : undefined,
    ),
    checkDestination(code, ctx.destinations?.get(code.destinationUrl)),
    schedule,
    limit,
    ended ? null : checkTraffic(code, scans),
  ].filter((issue): issue is HealthIssue => issue !== null);
}

export interface HealthRow<C extends HealthCode = HealthCode> {
  code: C;
  issue: HealthIssue;
  /** Scans in the last 30 days; null when the code's analytics are locked */
  scans30d: number | null;
}

const severityRank = (severity: HealthSeverity) =>
  HEALTH_SEVERITIES.indexOf(severity);

/** Most severe first, then most scanned (locked counts last), then by title. */
export function compareRows(a: HealthRow, b: HealthRow): number {
  return (
    severityRank(a.issue.severity) - severityRank(b.issue.severity) ||
    (b.scans30d ?? -1) - (a.scans30d ?? -1) ||
    (a.code.title ?? a.code.slug).localeCompare(b.code.title ?? b.code.slug) ||
    a.code.id.localeCompare(b.code.id) ||
    a.issue.type.localeCompare(b.issue.type)
  );
}

export interface HealthSummary {
  /** Live codes, paused ones left out */
  codes: number;
  /** Of those, codes without any issue */
  healthy: number;
  /** healthy / codes, 1 when there are none */
  healthyShare: number;
  /** Issues by severity */
  issues: Record<HealthSeverity, number>;
  paused: number;
  destinations: {
    /** False until the code_health_check table exists */
    available: boolean;
    /** Distinct destinations with a check, and without one yet */
    checked: number;
    unchecked: number;
    /** Oldest and newest check among them */
    oldestCheckAt: string | null;
    newestCheckAt: string | null;
  };
}

export interface HealthReport<C extends HealthCode = HealthCode> {
  rows: HealthRow<C>[];
  paused: { code: C; scans30d: number | null }[];
  summary: HealthSummary;
}

/** The whole workspace's report: ranked issues, paused codes and the summary. */
export function buildHealthReport<C extends HealthCode>(
  codes: readonly C[],
  ctx: HealthContext,
): HealthReport<C> {
  const scans30 = (code: C) =>
    code.analyticsLocked ? null : (ctx.scans.get(code.id)?.last30 ?? 0);
  const rows: HealthRow<C>[] = [];
  const paused: HealthReport<C>["paused"] = [];
  const issues: Record<HealthSeverity, number> = {
    critical: 0,
    warning: 0,
    review: 0,
  };
  const destinations = new Map<string, DestinationCheck | null>();
  let live = 0;
  let healthy = 0;

  for (const code of codes) {
    if (code.pausedAt) {
      paused.push({ code, scans30d: scans30(code) });
      continue;
    }
    live += 1;
    if (
      code.kind === "redirect" &&
      isCheckableDestination(code.destinationUrl)
    ) {
      destinations.set(
        code.destinationUrl,
        ctx.destinations?.get(code.destinationUrl) ?? null,
      );
    }
    const found = checkCode(code, ctx);
    if (found.length === 0) healthy += 1;
    for (const issue of found) {
      issues[issue.severity] += 1;
      rows.push({ code, issue, scans30d: scans30(code) });
    }
  }

  const checks = [...destinations.values()].filter(
    (check): check is DestinationCheck => check !== null,
  );
  let oldest = Number.POSITIVE_INFINITY;
  let newest = Number.NEGATIVE_INFINITY;
  for (const check of checks) {
    oldest = Math.min(oldest, check.checkedAt.getTime());
    newest = Math.max(newest, check.checkedAt.getTime());
  }
  rows.sort(compareRows);
  paused.sort(
    (a, b) =>
      (b.scans30d ?? -1) - (a.scans30d ?? -1) ||
      a.code.id.localeCompare(b.code.id),
  );
  return {
    rows,
    paused,
    summary: {
      codes: live,
      healthy,
      healthyShare: live === 0 ? 1 : healthy / live,
      issues,
      paused: paused.length,
      destinations: {
        available: ctx.destinations !== null,
        checked: checks.length,
        unchecked: destinations.size - checks.length,
        oldestCheckAt:
          checks.length > 0 ? new Date(oldest).toISOString() : null,
        newestCheckAt:
          checks.length > 0 ? new Date(newest).toISOString() : null,
      },
    },
  };
}

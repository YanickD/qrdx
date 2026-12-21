// The workspace Health view's words for what can be wrong with a live code
// (lib/health/checks.ts decides them, the page, GET /v1/health and the MCP
// tool show them). Client-safe: types and constants only.

/**
 * - critical: scanners hit an error page or the fallback now
 * - warning: will break soon, or may be broken (one failed check)
 * - review: needs a look; may be on purpose
 */
export const HEALTH_SEVERITIES = ["critical", "warning", "review"] as const;
export type HealthSeverity = (typeof HEALTH_SEVERITIES)[number];

/** What part of a code an issue is about: the page's "issue type" filter. */
export const HEALTH_ISSUE_TYPES = [
  "destination",
  "domain",
  "page",
  "schedule",
  "scan-limit",
  "traffic",
] as const;
export type HealthIssueType = (typeof HEALTH_ISSUE_TYPES)[number];

/** The exact reason, by type. */
export const HEALTH_REASONS = {
  destination: [
    // 404 or 410
    "not-found",
    // Any other 4xx the site answers to people too
    "client-error",
    "server-error",
    "dns",
    "tls",
    "timeout",
    "network",
    "redirect-loop",
    "bad-redirect",
    // 401, 403, 407, 429: the site turned the check away; people may get in
    "refused",
    // A private address, a port or credentials: not checked from our servers
    "not-checkable",
    // More hops than the checker follows (5); browsers follow more
    "long-chain",
    // Points at a QRdx code that doesn't exist, is in the trash, archived
    // or turned off
    "qrdx-code-off",
    // Points at a QRdx code whose schedule or scan limit ended it
    "qrdx-code-ended",
  ],
  domain: ["domain-unverified", "domain-not-pointing"],
  page: ["page-missing", "page-unreadable", "page-not-published"],
  schedule: ["not-started", "expired", "expiring"],
  "scan-limit": ["limit-reached", "limit-near"],
  traffic: ["scans-stopped"],
} as const satisfies Record<HealthIssueType, readonly string[]>;

export type HealthReason =
  (typeof HEALTH_REASONS)[HealthIssueType][number];

/** Where the fix is: a place that already exists in the app. */
export const HEALTH_FIXES = [
  // The code's form (Overview tab)
  "edit-destination",
  // The code's schedule and scan limit (Overview tab, #schedule)
  "edit-schedule",
  // The page editor
  "publish-page",
  // Settings → Domains
  "verify-domain",
  // The code's Analytics tab
  "view-analytics",
] as const;
export type HealthFix = (typeof HEALTH_FIXES)[number];

/** Facts behind a reason, for its sentence. Dates are ISO strings. */
export interface HealthIssueDetail {
  /** HTTP status the destination answered */
  status?: number;
  /** Host the destination's redirects ended on */
  host?: string;
  /** Custom domain the code's short link uses */
  domain?: string;
  /** When the destination or the domain was last checked */
  checkedAt?: string;
  /** Failed checks in a row */
  failures?: number;
  /** Start or end date of the schedule */
  at?: string;
  /** Scans so far and the code's scan limit */
  used?: number;
  limit?: number;
  /** Scans in the 4 weeks before the last 7 days */
  before?: number;
}

export interface HealthIssue {
  codeId: string;
  type: HealthIssueType;
  reason: HealthReason;
  severity: HealthSeverity;
  fix: HealthFix;
  detail: HealthIssueDetail;
}

/** Scans of a code in the windows the checks read. */
export interface ScanWindow {
  last7: number;
  last30: number;
  /** The 28 days before the last 7 */
  prior28: number;
}

export const NO_SCANS: ScanWindow = { last7: 0, last30: 0, prior28: 0 };

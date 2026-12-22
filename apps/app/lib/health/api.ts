import "server-only";

import { baseUrl } from "@/lib/metadata";
import type { ActiveScope } from "@/lib/scope";
import { workspaceLink } from "@/lib/workspace-paths";
import { workspaceSlug } from "@/lib/workspaces";
import { describeIssue } from "./describe";
import { fixLabel, fixPath } from "./present";
import type { HealthQuery } from "./query";
import { loadWorkspaceHealth } from "./report";
import type {
  HealthIssueDetail,
  HealthIssueType,
  HealthReason,
  HealthSeverity,
} from "./types";

// The Health report for GET /v1/health and the MCP tool check_code_health:
// the same checks as the dashboard's Health page (lib/health/report.ts),
// with English sentences and links into the dashboard.

export interface HealthApiIssue {
  codeId: string;
  title: string | null;
  shortLink: string;
  type: HealthIssueType;
  reason: HealthReason;
  severity: HealthSeverity;
  /** The reason in one English sentence */
  message: string;
  detail: HealthIssueDetail;
  /** Scans in the last 30 days; null while the code is frozen over a Free limit */
  scans30d: number | null;
  fix: { action: string; label: string; url: string };
}

export interface HealthApiReport {
  generatedAt: string;
  summary: {
    codes: number;
    healthy: number;
    healthyShare: number;
    issues: Record<HealthSeverity, number>;
    paused: number;
    destinations: {
      available: boolean;
      checked: number;
      unchecked: number;
      lastCheckedAt: string | null;
    };
  };
  /** Issues matching the filters, before `limit` */
  total: number;
  issues: HealthApiIssue[];
  paused: {
    codeId: string;
    title: string | null;
    shortLink: string;
    scans30d: number | null;
  }[];
  /** The workspace's Health page */
  url: string;
}

/** The workspace's Health report, filtered and cut to `limit`, worst first. */
export async function healthReportForApi(
  scope: ActiveScope,
  query: HealthQuery,
): Promise<HealthApiReport> {
  const [health, slug] = await Promise.all([
    loadWorkspaceHealth(scope),
    workspaceSlug(scope.organizationId),
  ]);
  const now = new Date(health.generatedAt);
  const url = (path: string) =>
    new URL(workspaceLink(slug, path), baseUrl).toString();
  const { summary } = health.report;
  const matching = health.report.rows.filter(
    (row) =>
      (!query.type || row.issue.type === query.type) &&
      (!query.severity || row.issue.severity === query.severity),
  );
  return {
    generatedAt: health.generatedAt,
    summary: {
      codes: summary.codes,
      healthy: summary.healthy,
      healthyShare: Math.round(summary.healthyShare * 10_000) / 10_000,
      issues: summary.issues,
      paused: summary.paused,
      destinations: {
        available: summary.destinations.available,
        checked: summary.destinations.checked,
        unchecked: summary.destinations.unchecked,
        lastCheckedAt: summary.destinations.newestCheckAt,
      },
    },
    total: matching.length,
    issues: matching.slice(0, query.limit).map(({ code, issue, scans30d }) => {
      const text = describeIssue(issue, { now });
      return {
        codeId: code.id,
        title: code.title,
        shortLink: code.shortLink,
        type: issue.type,
        reason: issue.reason,
        severity: issue.severity,
        message: text.reason,
        detail: issue.detail,
        scans30d,
        fix: {
          action: fixLabel(issue),
          label: text.fix,
          url: url(fixPath(issue, code)),
        },
      };
    }),
    paused: health.report.paused.map(({ code, scans30d }) => ({
      codeId: code.id,
      title: code.title,
      shortLink: code.shortLink,
      scans30d,
    })),
    url: url("/health"),
  };
}

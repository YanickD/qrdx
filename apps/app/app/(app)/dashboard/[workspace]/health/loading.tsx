import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { HealthView } from "@/app/(app)/dashboard/health/_components/health-view";
import { NO_HEALTH_FILTERS } from "@/app/(app)/dashboard/health/_lib/filters";
import type { HealthReportCode, WorkspaceHealth } from "@/lib/health/report";
import type { HealthIssue } from "@/lib/health/types";
import { requestWorkspaceSlug } from "@/lib/scope";

/**
 * The Health skeleton: the page's own view (health-view.tsx) from a sample
 * shaped like the docs' Harbor Lane Coffee workspace, drawn as bars by
 * LoadingRegion's skeleton. Only the sample's widths show: a few typical
 * issues with their reasons, no paused codes, no filters.
 */

const code = (id: string, title: string): HealthReportCode => ({
  id,
  title,
  slug: id,
  kind: "redirect",
  destinationUrl: "https://example.org/",
  domainId: null,
  pageId: null,
  startsAt: null,
  expiresAt: null,
  scanLimit: null,
  scanCount: 0,
  pausedAt: null,
  shortLink: `qrdx.dev/${id}`,
  folderId: null,
  tagIds: [],
  domain: null,
});

function sample(): WorkspaceHealth {
  const now = new Date();
  const checkedAt = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();
  const issue = (
    codeId: string,
    rest: Omit<HealthIssue, "codeId" | "detail">,
    detail: HealthIssue["detail"] = {},
  ): HealthIssue => ({ codeId, ...rest, detail });
  const rows = [
    {
      code: code("menu", "Table menu"),
      issue: issue(
        "menu",
        {
          type: "destination",
          reason: "not-found",
          severity: "critical",
          fix: "edit-destination",
        },
        { status: 404, host: "harborlane.example", checkedAt },
      ),
      scans30d: 412,
    },
    {
      code: code("poster", "Window poster"),
      issue: issue(
        "poster",
        {
          type: "schedule",
          reason: "expiring",
          severity: "warning",
          fix: "edit-schedule",
        },
        { at: new Date(now.getTime() + 3 * 86_400_000).toISOString() },
      ),
      scans30d: 318,
    },
    {
      code: code("cards", "Loyalty card"),
      issue: issue(
        "cards",
        {
          type: "traffic",
          reason: "scans-stopped",
          severity: "review",
          fix: "view-analytics",
        },
        { before: 96 },
      ),
      scans30d: 54,
    },
  ];
  return {
    report: {
      rows,
      paused: [],
      summary: {
        codes: 14,
        healthy: 11,
        healthyShare: 11 / 14,
        issues: { critical: 1, warning: 1, review: 1 },
        paused: 0,
        destinations: {
          available: true,
          checked: 12,
          unchecked: 0,
          oldestCheckAt: checkedAt,
          newestCheckAt: checkedAt,
        },
      },
    },
    folders: [],
    tags: [],
    generatedAt: now.toISOString(),
  };
}

export default function HealthLoading() {
  const slug = use(requestWorkspaceSlug());
  return (
    <LoadingRegion className="space-y-0">
      <HealthView
        data={{
          health: sample(),
          filters: NO_HEALTH_FILTERS,
          slug: slug ?? "",
          canCheck: false,
        }}
      />
    </LoadingRegion>
  );
}

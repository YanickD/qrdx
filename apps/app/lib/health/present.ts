// Where each Health issue is fixed and what its button says: places that
// already exist in the app. Client-safe and pure; the page links them inside
// the workspace, GET /v1/health and the MCP tool as full URLs.

import type { HealthIssue } from "./types";

/** The fix's label key under app.dashboard.health.fixes. */
export type HealthFixLabel =
  | "edit-destination"
  | "edit-code"
  | "edit-schedule"
  | "edit-limit"
  | "publish-page"
  | "open-page"
  | "verify-domain"
  | "view-analytics";

export function fixLabel(
  issue: Pick<HealthIssue, "fix" | "reason" | "type">,
): HealthFixLabel {
  if (issue.reason === "page-missing") return "edit-code";
  if (issue.reason === "page-unreadable") return "open-page";
  if (issue.type === "scan-limit") return "edit-limit";
  return issue.fix;
}

/**
 * The fix's path inside the workspace (for workspaceHref): the code's form,
 * its schedule panel (#schedule opens it under the Schedule title; every
 * code kind offers it, code-options.ts codeOptionsFor), its analytics,
 * the page editor or Settings → Domains.
 */
export function fixPath(
  issue: Pick<HealthIssue, "fix">,
  code: { id: string; pageId: string | null },
): string {
  const codePath = `/codes/${encodeURIComponent(code.id)}`;
  switch (issue.fix) {
    case "edit-schedule":
      return `${codePath}#schedule`;
    case "view-analytics":
      return `${codePath}?tab=analytics`;
    case "publish-page":
      return code.pageId
        ? `/pages/${encodeURIComponent(code.pageId)}`
        : codePath;
    case "verify-domain":
      return "/settings/domains";
    default:
      return codePath;
  }
}

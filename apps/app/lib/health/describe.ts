// Health issues in sentences (app.dashboard.health in messages/en.json):
// the page passes the app's translator, GET /v1/health and the MCP tool use
// the English default. Server-only: it carries the English catalog, which
// client components must not bundle.
import "server-only";

import { createTranslator } from "use-intl/core";
import { MAX_HOPS } from "@/app/api/scan/check/_lib/resolve";
import type { Messages } from "@/lib/i18n/messages";
import en from "@/messages/en.json";
import { fixLabel } from "./present";
import type { HealthIssue } from "./types";

export type HealthTranslator = ReturnType<
  typeof createTranslator<Messages, "app.dashboard.health">
>;

export const ENGLISH_HEALTH = createTranslator({
  locale: "en",
  messages: en,
  namespace: "app.dashboard.health",
});

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "3 hours ago", "in 2 days", "yesterday": `iso` against `now`. */
export function relativeTime(iso: string, now: Date, locale: string): string {
  const seconds = (Date.parse(iso) - now.getTime()) / 1000;
  const abs = Math.abs(seconds);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (abs < HOUR) return format.format(Math.round(seconds / MINUTE), "minute");
  if (abs < DAY) return format.format(Math.round(seconds / HOUR), "hour");
  if (abs < 30 * DAY) return format.format(Math.round(seconds / DAY), "day");
  if (abs < 365 * DAY) {
    return format.format(Math.round(seconds / (30 * DAY)), "month");
  }
  return format.format(Math.round(seconds / (365 * DAY)), "year");
}

export interface IssueText {
  /** What's wrong, in one sentence */
  reason: string;
  /** Short facts under it: where the redirects ended, when it was checked */
  meta: string[];
  /** The issue type's name */
  type: string;
  severity: string;
  /** The fix button's label */
  fix: string;
}

/** One issue in the reader's language (English by default). */
export function describeIssue(
  issue: HealthIssue,
  {
    now = new Date(),
    t = ENGLISH_HEALTH,
    locale = "en",
  }: { now?: Date; t?: HealthTranslator; locale?: string } = {},
): IssueText {
  const { detail } = issue;
  const when = (iso: string | undefined) =>
    iso ? relativeTime(iso, now, locale) : "";
  const reason = t(`reasons.${issue.reason}`, {
    status: detail.status ?? 0,
    host: detail.host ?? "",
    domain: detail.domain ?? "",
    at: when(detail.at),
    used: detail.used ?? 0,
    limit: detail.limit ?? 0,
    before: detail.before ?? 0,
    max: MAX_HOPS,
  });
  const meta: string[] = [];
  if (issue.type === "destination" && detail.host) {
    meta.push(t("meta.landsOn", { host: detail.host }));
  }
  if (
    (issue.type === "destination" || issue.type === "domain") &&
    detail.checkedAt
  ) {
    meta.push(t("meta.checked", { when: when(detail.checkedAt) }));
  }
  if (issue.type === "destination" && (detail.failures ?? 0) >= 2) {
    meta.push(t("meta.failures", { count: detail.failures ?? 0 }));
  }
  return {
    reason,
    meta,
    type: t(`types.${issue.type}`),
    severity: t(`summary.severities.${issue.severity}`),
    fix: t(`fixes.${fixLabel(issue)}`),
  };
}

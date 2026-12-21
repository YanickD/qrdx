import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import { use } from "react";
import { codeLabel } from "@/app/(app)/dashboard/analytics/_lib/code-label";
import { displayUrl } from "@/app/(app)/dashboard/codes/_components/format";
import {
  countHealthFilters,
  filterHealthRows,
  type HealthFilters,
  healthHref,
  matchesPlace,
  NO_HEALTH_FILTERS,
} from "@/app/(app)/dashboard/health/_lib/filters";
import { PageHeader } from "@/components/app-shell/page-header";
import { formatCount } from "@/lib/format-count";
import { describeIssue, relativeTime } from "@/lib/health/describe";
import { fixPath } from "@/lib/health/present";
import type { WorkspaceHealth } from "@/lib/health/report";
import { HEALTH_SEVERITIES, type HealthSeverity } from "@/lib/health/types";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { workspaceHref } from "@/lib/workspace-paths";
import { CheckNowButton } from "./check-now-button";
import { HealthToolbar } from "./health-toolbar";

/** A severity's square (styles/clean-app.css .qa-status). */
const TONES: Record<HealthSeverity, "bad" | "warn" | "dim"> = {
  critical: "bad",
  warning: "warn",
  review: "dim",
};

export interface HealthViewData {
  health: WorkspaceHealth;
  filters: HealthFilters;
  slug: string;
  /** Members who can edit codes get Check now (lib/permissions.ts content.write) */
  canCheck: boolean;
}

/**
 * The workspace's Health page (issue #1191): how many live codes work, then
 * every issue, worst and most scanned first, each with the place that fixes
 * it, then the codes paused on purpose. The report comes from
 * lib/health/report.ts; the route's loading.tsx draws this view from a
 * sample.
 */
export function HealthView({ data }: { data: HealthViewData }) {
  const t = use(getAppTranslations("app.dashboard.health"));
  const locale = use(getAppLocale());
  const { health, filters, slug, canCheck } = data;
  const { summary } = health.report;
  const now = new Date(health.generatedAt);
  const base = workspaceHref(slug, "/health");
  const href = (path: string) => workspaceHref(slug, path);
  const number = (value: number) => formatCount(value, locale);
  // Floored, so a workspace with one issue never reads 100%. The sign is
  // drawn in the body face: Doto's "%" reads as an "X" at this size.
  const share = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  })
    .formatToParts(Math.floor(summary.healthyShare * 100) / 100)
    .map((part, index) =>
      part.type === "percentSign" ? (
        <span
          className="ms-0.5 align-top text-[0.5em] leading-none font-semibold [font-family:var(--hc-sans)]"
          key={index}
        >
          {part.value}
        </span>
      ) : (
        part.value
      ),
    );

  const rows = filterHealthRows(health.report.rows, filters);
  const filtering = countHealthFilters(filters) > 0;
  // Paused codes aren't issues: listed while no issue filter is on.
  const paused =
    filters.type || filters.severity
      ? []
      : health.report.paused.filter((item) => matchesPlace(item.code, filters));
  const totalIssues = HEALTH_SEVERITIES.reduce(
    (sum, severity) => sum + summary.issues[severity],
    0,
  );

  const scans = (count: number | null) =>
    count === null ? (
      <span className="qa-row-n" title={t("list.scansLockedTitle")}>
        {t("list.scansLocked")}
      </span>
    ) : (
      <span className="qa-row-n">
        {t.rich("list.scans30d", {
          count,
          b: (chunks) => <b>{chunks}</b>,
        })}
      </span>
    );

  const { destinations } = summary;
  const destinationNote = !destinations.available
    ? t("destinations.unavailable")
    : [
        destinations.newestCheckAt
          ? t("destinations.lastChecked", {
              when: relativeTime(destinations.newestCheckAt, now, locale),
            })
          : t("destinations.notYet"),
        destinations.checked > 0 && destinations.unchecked > 0
          ? t("destinations.unchecked", { count: destinations.unchecked })
          : null,
      ]
        .filter(Boolean)
        .join(" ");

  return (
    <div>
      <PageHeader description={t("page.description")} title={t("page.title")}>
        {canCheck && summary.codes > 0 && destinations.available && (
          <CheckNowButton />
        )}
      </PageHeader>
      <div className="flex flex-col gap-10">
        {summary.codes === 0 && summary.paused === 0 ? (
          <div className="qc-empty">
            <p className="font-medium text-sm">{t("empty.noCodesTitle")}</p>
            <p className="text-muted-foreground mt-1 text-sm text-pretty">
              {t("empty.noCodesBody")}
            </p>
            <Button asChild className="mt-4" variant="outline">
              <Link href={href("/codes")}>{t("empty.noCodesAction")}</Link>
            </Button>
          </div>
        ) : summary.codes === 0 ? null : (
          <>
            {/* The figures as Home has them (styles/clean-calm.css .qc-sum):
              the healthy share leads, each severity links to its filter. */}
            <div className="flex flex-col gap-4">
              <div className="qc-sum">
                <div className="qc-hero">
                  <span className="qc-sum-l">{t("summary.healthy")}</span>
                  <span className="qc-hero-n">{share}</span>
                </div>
                <div className="qc-figs">
                  {HEALTH_SEVERITIES.map((severity) => (
                    <Link
                      className="qc-fig"
                      href={healthHref(base, NO_HEALTH_FILTERS, { severity })}
                      key={severity}
                      title={t(`summary.severityHints.${severity}`)}
                    >
                      <span className="qc-sum-l">
                        <span className="qa-status" data-tone={TONES[severity]}>
                          {t(`summary.severities.${severity}`)}
                        </span>
                        <ArrowRight aria-hidden className="rtl:-scale-x-100" />
                      </span>
                      <span className="qc-fig-n">
                        {number(summary.issues[severity])}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
              <p className="text-muted-foreground text-sm text-pretty">
                {t("summary.healthyOf", {
                  healthy: summary.healthy,
                  codes: summary.codes,
                })}
                {" · "}
                {destinationNote}
              </p>
            </div>

            <section aria-labelledby="health-issues-title" className="qa-sec">
              {/* The heading, its count, and the Filter at the row's end as
                the codes list has it; the filters in use as chips under it. */}
              <div className="qa-sec-h mb-3">
                <HealthToolbar
                  filters={filters}
                  folders={health.folders}
                  showFilter={totalIssues > 0}
                  tags={health.tags}
                >
                  <h2 id="health-issues-title">{t("list.issues")}</h2>
                  {totalIssues > 0 && (
                    <span className="text-muted-foreground text-sm tabular-nums">
                      {t("list.issueCount", {
                        count: filtering ? rows.length : totalIssues,
                      })}
                    </span>
                  )}
                </HealthToolbar>
              </div>
              {totalIssues === 0 ? (
                <div className="qc-empty">
                  <p className="font-medium text-sm">
                    {t("empty.healthyTitle")}
                  </p>
                  <p className="text-muted-foreground mt-1 text-sm text-pretty">
                    {t("empty.healthyBody", { count: summary.codes })}
                  </p>
                </div>
              ) : rows.length === 0 ? (
                <div className="qc-empty">
                  <p className="font-medium text-sm">
                    {t("empty.noMatchTitle")}
                  </p>
                  <p className="text-muted-foreground mt-1 text-sm text-pretty">
                    {t("empty.noMatchBody")}
                  </p>
                  <Button asChild className="mt-4" variant="outline">
                    <Link href={base}>{t("filters.clearAll")}</Link>
                  </Button>
                </div>
              ) : (
                <ul className="qa-rows qc-list">
                  {rows.map(({ code, issue, scans30d }) => {
                    const text = describeIssue(issue, { now, t, locale });
                    return (
                      <li
                        className="flex flex-col gap-3 px-4 py-3.5 md:grid md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] md:items-center md:gap-x-6"
                        key={`${code.id}:${issue.type}`}
                      >
                        <div className="min-w-0">
                          <Link
                            className="qa-row-t hover:underline"
                            href={href(`/codes/${encodeURIComponent(code.id)}`)}
                          >
                            {codeLabel(code)}
                          </Link>
                          <span className="qa-row-s">
                            {displayUrl(code.shortLink)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span
                              className="qa-status"
                              data-tone={TONES[issue.severity]}
                            >
                              {text.severity}
                            </span>
                            <span className="text-muted-foreground text-xs">
                              {text.type}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm text-pretty">
                            {text.reason}
                          </p>
                          {text.meta.length > 0 && (
                            <p className="text-muted-foreground mt-0.5 text-xs [overflow-wrap:anywhere]">
                              {text.meta.join(" · ")}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-4 md:justify-end">
                          {scans(scans30d)}
                          <Button asChild size="sm" variant="outline">
                            <Link href={href(fixPath(issue, code))}>
                              {text.fix}
                            </Link>
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
        {paused.length > 0 && (
          <section aria-labelledby="health-paused-title" className="qa-sec">
            <div className="qa-sec-h mb-4 pb-3">
              <h2 id="health-paused-title">{t("paused.title")}</h2>
              <p className="qa-sec-d mt-1 text-pretty">
                {t("paused.description")}
              </p>
            </div>
            <ul className="qa-rows qc-list">
              {paused.map(({ code, scans30d }) => (
                <li
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-6"
                  key={code.id}
                >
                  <div className="min-w-0 flex-1">
                    <span className="qa-row-t">{codeLabel(code)}</span>
                    <span className="qa-row-s">
                      {displayUrl(code.shortLink)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    {scans(scans30d)}
                    <Button asChild size="sm" variant="outline">
                      <Link
                        href={href(`/codes/${encodeURIComponent(code.id)}`)}
                      >
                        {t("paused.open")}
                      </Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

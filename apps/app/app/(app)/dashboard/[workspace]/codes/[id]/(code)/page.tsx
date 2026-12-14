import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCodeMarketing } from "@/actions/code-marketing";
import { CodeOptionPlansProvider } from "@/app/(app)/dashboard/codes/_components/code-options";
import { CodeHeader } from "@/app/(app)/dashboard/codes/_components/code-overview";
import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import { ReadyArtCard } from "@/app/(app)/dashboard/codes/_components/ready-art-card";
import { codeOptionPlansFor } from "@/app/(app)/dashboard/codes/_lib/code-option-plans";
import {
  codeTabHref,
  resolveCodeTab,
} from "@/app/(app)/dashboard/codes/_lib/code-tabs";
import {
  getCodeItem,
  requireDashboardScope,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import {
  AnalyticsLock,
  type AnalyticsLockAccess,
} from "@/app/(app)/dashboard/codes/[id]/_components/analytics-lock";
import { AnalyticsTab } from "@/app/(app)/dashboard/codes/[id]/_components/analytics-tab";
import { CodeTabsNav } from "@/app/(app)/dashboard/codes/[id]/_components/code-tabs-nav";
import { OverviewTab } from "@/app/(app)/dashboard/codes/[id]/_components/overview-tab";
import { SettingsTab } from "@/app/(app)/dashboard/codes/[id]/_components/settings-tab";
import { ViewOnly } from "@/components/workspaces/view-only";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import { HttpError } from "@/lib/error-response";
import { isAnalyticsLocked } from "@/lib/freeze/server";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { logError } from "@/lib/log-error";
import { can } from "@/lib/permissions";
import { getPlanForScope, getPlanLimits } from "@/lib/plans";
import { SHORT_LINK_BASE } from "@/lib/short-links";
import { workspaceHref } from "@/lib/workspace-paths";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("qrCode"),
    robots: { index: false, follow: false },
  };
}

/**
 * One dynamic code: Overview (its edit form, with the code beside it),
 * Analytics and Settings (precise location and history), each its own URL
 * (see _lib/code-tabs.ts).
 */
export default async function CodeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getAppTranslations("app.dashboard.codes.overviewTab");
  const scope = await requireDashboardScope();
  const [{ workspace: slug, id }, query] = await Promise.all([
    params,
    searchParams,
  ]);

  const [loaded, plan, locale] = await Promise.all([
    getCodeItem(scope, id).catch((error: unknown) => {
      if (error instanceof HttpError && error.status === 404) notFound();
      throw error;
    }),
    getPlanForScope(scope),
    getAppLocale(),
  ]);
  // A row left frozen on a paid workspace heals where it matters (an edit,
  // a scan, the webhook); the page never shows it as frozen meanwhile.
  const code = plan === "free" ? loaded : { ...loaded, frozen: false };
  const tab = resolveCodeTab(query);
  const plans = codeOptionPlansFor(plan);
  // A frozen code's analytics wait behind an upgrade (lib/freeze); a row
  // left stale by a plan change is brought in line first. If that fails,
  // the row decides.
  const locked =
    tab === "analytics" &&
    code.frozen === true &&
    (await isAnalyticsLocked(scope, code).catch((error: unknown) => {
      logError(error as Error, { action: "freeze.analytics_lock" });
      return true;
    }));
  const lock: AnalyticsLockAccess | null = locked
    ? {
        canUpgrade: can(scope.role, "billing.manage"),
        onSale: getCheckoutOpen().pro,
      }
    : null;
  // Viewers and billing members see the settings, disabled (the server
  // refuses every save too).
  const readOnly = !can(scope.role, "content.write");
  // A code that opens a hosted page leads with it (a deleted page leaves
  // pageId null, and the head as for a link).
  const hostedPage =
    code.kind === "page" && code.pageId
      ? {
          editHref: workspaceHref(
            slug,
            `/pages/${encodeURIComponent(code.pageId)}`,
          ),
          viewHref: `${SHORT_LINK_BASE}/p/${encodeURIComponent(code.slug)}`,
        }
      : null;

  return (
    <CodeOptionPlansProvider plans={plans}>
      <div className="space-y-6">
        <div className="space-y-5">
          <CodeHeader
            analyticsHref={codeTabHref(slug, code.id, "analytics")}
            code={code}
            hostedPage={hostedPage}
            scans={t("scansCount", {
              count: code.scanCount,
              value: formatNumber(code.scanCount, locale),
            })}
          />
          <CodeTabsNav codeId={code.id} current={tab} slug={slug} />
        </div>

        {tab === "overview" && (
          <ReadyArtCard
            codeId={code.id}
            organizationId={scope.organizationId}
          />
        )}
        {tab === "overview" && (
          <OverviewTab
            code={code}
            marketing={getCodeMarketing(code.id)}
            scope={scope}
            viewHref={hostedPage?.viewHref ?? null}
          />
        )}
        {tab === "analytics" &&
          (lock ? (
            <AnalyticsLock access={lock} code={code} />
          ) : (
            <AnalyticsTab
              code={code}
              query={query}
              retentionDays={getPlanLimits(plan).analyticsRetentionDays}
            />
          ))}
        {tab === "settings" && (
          // Precise location and history (the options are chips on the form).
          <ViewOnly
            notice="You have view-only access, so this code's settings can't be changed."
            readOnly={readOnly}
          >
            <SettingsTab code={code} marketing={getCodeMarketing(code.id)} />
          </ViewOnly>
        )}
      </div>
    </CodeOptionPlansProvider>
  );
}

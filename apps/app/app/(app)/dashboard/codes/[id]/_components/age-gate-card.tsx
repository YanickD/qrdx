import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import { PageSection } from "@/components/app-shell/page-section";
import { ageGateTotals } from "@/lib/age-gate/counts";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { Metric } from "./analytics-tab";

/**
 * The age gate's counts for the tab's date range (lib/age-gate/counts.ts):
 * screens shown, passed and declined. Only for a code with a gate, or one
 * that had a gate in this range. Inside the Analytics tab, so behind the
 * same lock as every other card there.
 */
export async function AgeGateCard({
  codeId,
  gated,
  from,
  description,
}: {
  codeId: string;
  /** The code has an age gate now */
  gated: boolean;
  from: Date;
  /** The range, as the tab's other cards say it */
  description: string;
}) {
  const totals = await ageGateTotals(codeId, { from, to: new Date() });
  if (!(gated || totals.shown || totals.passed || totals.declined)) {
    return null;
  }
  const [locale, t] = await Promise.all([
    getAppLocale(),
    getAppTranslations("app.dashboard.codes.ageGateCard"),
  ]);
  return (
    <PageSection description={description} title={t("title")}>
      <div className="grid grid-cols-3 gap-px border-y bg-border">
        <Metric
          hint={t("shownHint")}
          label={t("shown")}
          value={formatNumber(totals.shown, locale)}
        />
        <Metric
          hint={t("passedHint")}
          label={t("passed")}
          value={formatNumber(totals.passed, locale)}
        />
        <Metric
          hint={t("declinedHint")}
          label={t("declined")}
          value={formatNumber(totals.declined, locale)}
        />
      </div>
      <p className="text-muted-foreground mt-3 text-xs">{t("privacy")}</p>
    </PageSection>
  );
}

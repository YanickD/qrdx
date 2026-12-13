import Link from "next/link";
import { scanLabels } from "@/app/(app)/dashboard/_lib/scan-labels";
import {
  formatDate,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { AnalyticsSample } from "@/app/(app)/dashboard/codes/[id]/_components/analytics-sample";
import { Metric } from "@/app/(app)/dashboard/codes/[id]/_components/analytics-tab";
import { UpgradeGate } from "@/components/limits/upgrade-gate";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";

/** Settings → Profile & security → Your data (the full data download) */
const DATA_DOWNLOAD_HREF = "/settings/account#data";

/** The guarantee's section on frozen codes (apps/docs never-hostage.mdx) */
const FROZEN_CODES_HELP_HREF =
  "/docs/help/account-and-billing/never-hostage#what-changes";

/** Who may do what about the lock. */
export interface AnalyticsLockAccess {
  /** billing.manage: may upgrade the workspace (lib/permissions.ts) */
  canUpgrade: boolean;
  /** Pro is on sale here (lib/checkout-availability.ts getCheckoutOpen) */
  onSale: boolean;
}

/**
 * The Analytics tab of a code frozen over a Free limit (lib/freeze): its
 * scans are recorded like any code's, so the total and the last scan show
 * and keep moving; the charts, breakdowns and exports wait behind an
 * upgrade gate (the Get Pro dialog, surface analytics_lock) over a faded
 * sample of the tab. Keeping the code instead of another is offered by the
 * frozen note above the tabs. Nothing is hidden for good: upgrading shows
 * every scan, those recorded while it was frozen included, and the full
 * data download has them all along.
 */
export async function AnalyticsLock({
  code,
  access,
}: {
  code: QrCodeView;
  access: AnalyticsLockAccess;
}) {
  const locale = await getAppLocale();
  const [t, tTab, labels] = await Promise.all([
    getAppTranslations("app.dashboard.codes.analyticsLock"),
    getAppTranslations("app.dashboard.codes.analyticsTab"),
    scanLabels(locale),
  ]);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-px border-y bg-border">
        <Metric
          hint={labels.t("sinceTheCodeWasCreated")}
          label={tTab("totalScans")}
          value={formatNumber(code.scanCount, locale)}
        />
        <Metric
          hint={t("stillRecorded")}
          label={tTab("lastScan")}
          value={formatDate(code.lastScannedAt, locale)}
        />
      </div>
      <UpgradeGate
        action={t("upgrade")}
        body={
          <>
            {t("body")}
            {!access.canUpgrade && <> {t("askUpgrade")}</>}
          </>
        }
        canUpgrade={access.canUpgrade && access.onSale}
        figure="Chart"
        learnMoreHref={FROZEN_CODES_HELP_HREF}
        preview={
          <AnalyticsSample
            breakdownTitles={[
              tTab("topCountries"),
              tTab("devices"),
              tTab("browsers"),
            ]}
            chartTitle={tTab("scansOverTime")}
          />
        }
        surface="analytics_lock"
        title={t("title")}
      />
      <p className="text-muted-foreground text-center text-xs text-pretty">
        {t.rich("dataDownload", {
          link: (chunks) => (
            <Link
              className="text-foreground underline underline-offset-4"
              href={DATA_DOWNLOAD_HREF}
            >
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}

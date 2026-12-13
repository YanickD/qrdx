import { Button } from "@repo/design-system/components/ui/button";
import { Lock } from "iconsax-reactjs";
import Link from "next/link";
import { scanLabels } from "@/app/(app)/dashboard/_lib/scan-labels";
import {
  formatDate,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
import { UpgradeDialogButton } from "@/app/(app)/dashboard/codes/_components/upgrade-dialog-button";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { Metric } from "@/app/(app)/dashboard/codes/[id]/_components/analytics-tab";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";

/** Settings → Profile & security → Your data (the full data download) */
const DATA_DOWNLOAD_HREF = "/settings/account#data";

/** Who may do what about the lock, and where choosing happens. */
export interface AnalyticsLockAccess {
  /** billing.manage: may upgrade the workspace (lib/permissions.ts) */
  canUpgrade: boolean;
  /** content.write: may choose which codes to keep */
  canChoose: boolean;
  /** "Choose which codes to keep" (/dashboard/<workspace>/codes/keep) */
  chooseHref: string;
  /** Pro is on sale here (lib/checkout-availability.ts getCheckoutOpen) */
  onSale: boolean;
}

/**
 * The Analytics tab of a code frozen over a Free limit (lib/freeze): its
 * scans are recorded like any code's, so the total and the last scan show
 * and keep moving; the charts, breakdowns and exports wait behind an
 * upgrade (the Get Pro dialog, surface analytics_lock) or keeping the code
 * instead of another. Nothing is hidden for good: upgrading shows every
 * scan, those recorded while it was frozen included.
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
  const upgrade = access.canUpgrade && access.onSale;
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
      <section aria-labelledby="analytics-lock" className="space-y-3 text-sm">
        <h2 className="flex items-center gap-2 font-medium" id="analytics-lock">
          <Lock aria-hidden className="text-muted-foreground size-4" />
          {t("title")}
        </h2>
        {/* The frozen note above the tabs says why and links to how it works. */}
        <p className="text-muted-foreground max-w-2xl text-pretty">
          {t("body")}
          {!access.canUpgrade && <> {t("askUpgrade")}</>}
          {!access.canChoose && <> {t("askChoose")}</>}
        </p>
        {(upgrade || access.canChoose) && (
          <div className="flex flex-wrap gap-2">
            {upgrade && (
              <UpgradeDialogButton size="sm" surface="analytics_lock">
                {t("upgrade")}
              </UpgradeDialogButton>
            )}
            {access.canChoose && (
              <Button
                asChild
                size="sm"
                variant={upgrade ? "outline" : "default"}
              >
                <Link href={access.chooseHref}>{t("choose")}</Link>
              </Button>
            )}
          </div>
        )}
        <p className="text-muted-foreground text-xs text-pretty">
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
      </section>
    </div>
  );
}

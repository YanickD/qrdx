import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { CodeOptionPlansProvider } from "@/app/(app)/dashboard/codes/_components/code-options";
import { CodeHeader } from "@/app/(app)/dashboard/codes/_components/code-overview";
import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import { NfcCard } from "@/app/(app)/dashboard/codes/_components/nfc-card";
import { codeOptionPlansFor } from "@/app/(app)/dashboard/codes/_lib/code-option-plans";
import { codeOptionStatus } from "@/app/(app)/dashboard/codes/_lib/code-options";
import { codeTabHref } from "@/app/(app)/dashboard/codes/_lib/code-tabs";
import {
  SAMPLE_CODES,
  SAMPLE_SPARKLINES,
  SAMPLE_USAGE,
} from "@/app/(app)/dashboard/codes/_lib/loading-samples";
import { CodeTabsNav } from "@/app/(app)/dashboard/codes/[id]/_components/code-tabs-nav";
import { OverviewTabView } from "@/app/(app)/dashboard/codes/[id]/_components/overview-tab";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { requestWorkspaceSlug } from "@/lib/scope";

const CODE = SAMPLE_CODES[0];

/**
 * One code's skeleton ([workspace]/codes/[id]/(code)/page.tsx in its Overview
 * shape, the tab most visits open): the code's head and tabs, then the
 * Overview tab itself (OverviewTabView, the code's form), all rendered from
 * a sample code with nothing set up yet and drawn as bars by
 * LoadingRegion's skeleton, so nothing moves when the page arrives.
 */
export default async function CodeDetailLoading() {
  const t = await getAppTranslations("app.dashboard.codes.overviewTab");
  const [slug, locale] = await Promise.all([
    requestWorkspaceSlug().then((value) => value ?? ""),
    getAppLocale(),
  ]);

  return (
    <LoadingRegion className="space-y-0">
      <CodeOptionPlansProvider plans={codeOptionPlansFor(SAMPLE_USAGE.plan)}>
        <div className="space-y-6">
          <div className="space-y-5">
            <CodeHeader
              analyticsHref={codeTabHref(slug, CODE.id, "analytics")}
              code={CODE}
              scans={t("scansCount", {
                count: CODE.scanCount,
                value: formatNumber(CODE.scanCount, locale),
              })}
            />
            <CodeTabsNav codeId={CODE.id} current="overview" slug={slug} />
          </div>
          <OverviewTabView
            code={CODE}
            creator={null}
            data={{ folders: [], tags: [], domains: null, problems: [] }}
            nfc={<NfcCard code={CODE} />}
            readOnly={false}
            status={codeOptionStatus(null, null)}
            week={SAMPLE_SPARKLINES[CODE.id] ?? []}
          />
        </div>
      </CodeOptionPlansProvider>
    </LoadingRegion>
  );
}

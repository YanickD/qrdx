import type { ReactNode } from "react";
import { getCodeLifecycle } from "@/actions/code-lifecycle";
import { CodeOverview } from "@/app/(app)/dashboard/codes/_components/code-overview";
import {
  formatDate,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
// NFC (feat/nfc): "Use with NFC" / "Put this card on NFC".
import { NfcCard } from "@/app/(app)/dashboard/codes/_components/nfc-card";
import { Sparkline } from "@/app/(app)/dashboard/codes/_components/sparkline";
import {
  type CodeOptionId,
  codeOptionStatus,
} from "@/app/(app)/dashboard/codes/_lib/code-options";
import {
  listFolders,
  listTags,
} from "@/app/(app)/dashboard/codes/_lib/organize";
import {
  getCodeCreatorName,
  type QrCodeListItem,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { getDomainOptions } from "@/app/(app)/dashboard/domains/_lib/domains";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { logError } from "@/lib/log-error";
import { can } from "@/lib/permissions";
import { getScanSparklines } from "@/lib/scans";
import type { ActiveScope } from "@/lib/scope";
import { CodeEditForm, type CodeFormData } from "./code-edit-form";
import { CodeOptionChips } from "./code-option-chips";
import { LandingPagePanel } from "./landing-page-panel";
import type { MarketingSettingsPromise } from "./routing-panel";

/** A part of the form's data, or null (logged) when it couldn't load. */
async function part<T>(
  load: Promise<T>,
  name: string,
  problems: string[],
  message: string,
): Promise<T | null> {
  try {
    return await load;
  } catch (error) {
    logError(error as Error, { action: "codePage.formData", part: name });
    problems.push(message);
    return null;
  }
}

/**
 * The Overview tab, which is the code's edit form: its fields and option
 * chips, and beside them the code itself, its downloads, its week of scans
 * and NFC.
 */
export async function OverviewTab({
  code,
  scope,
  marketing,
  viewHref,
}: {
  /** The code with its folder, tags and notes */
  code: QrCodeListItem;
  scope: ActiveScope;
  marketing: MarketingSettingsPromise;
  /** A hosted page code: the page as people see it */
  viewHref: string | null;
}) {
  const t = await getAppTranslations("app.dashboard.codes.codeForm");
  const problems: string[] = [];
  const [sparklines, settings, lifecycle, folders, tags, domains, creator] =
    await Promise.all([
      // A frozen code's scans need an upgrade to view (lib/freeze): its total
      // shows, its week doesn't.
      code.frozen
        ? new Map<string, number[]>()
        : getScanSparklines([code.id], 7),
      marketing,
      getCodeLifecycle(code.id),
      part(listFolders(scope), "folders", problems, t("foldersFailed")),
      part(listTags(scope), "tags", problems, t("tagsFailed")),
      part(getDomainOptions(scope), "domains", problems, t("domainsFailed")),
      getCodeCreatorName(code).catch(() => null),
    ]);
  const status = codeOptionStatus(
    settings.success ? settings.data : null,
    lifecycle.success ? lifecycle.data : null,
  );

  return (
    <OverviewTabView
      code={code}
      creator={creator}
      data={{ folders, tags, domains, problems }}
      landing={
        code.kind === "page" ? (
          <LandingPagePanel codeId={code.id} viewHref={viewHref} />
        ) : undefined
      }
      nfc={<NfcCard code={code} />}
      readOnly={!can(scope.role, "content.write")}
      status={status}
      week={sparklines.get(code.id) ?? []}
    />
  );
}

/**
 * The Overview tab drawn from its data; one code's skeleton
 * ([workspace]/codes/[id]/(code)/loading.tsx) renders it from a sample.
 */
export async function OverviewTabView({
  code,
  data,
  status,
  week,
  readOnly,
  creator,
  landing,
  nfc,
}: {
  code: QrCodeListItem;
  data: CodeFormData;
  status: Record<CodeOptionId, boolean>;
  /** Daily scans, last 7 days */
  week: number[];
  /** Viewers and billing members (no content.write) */
  readOnly: boolean;
  /** Who made the code; null when unknown */
  creator: string | null;
  /** What a hosted page code opens (LandingPagePanel) */
  landing?: ReactNode;
  /** "Use with NFC" (NfcCard) */
  nfc: ReactNode;
}) {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.codes.overviewTab");
  const tForm = await getAppTranslations("app.dashboard.codes.codeForm");
  const weekTotal = week.reduce((sum, value) => sum + value, 0);
  const kind = code.kind === "page" ? "page" : "redirect";
  const frozen = code.status === "active" && code.frozen === true;
  const created = formatDate(code.createdAt, locale);

  return (
    <CodeOverview
      aside={nfc}
      code={code}
      scans={
        // The week and the last scan; the total is the head's pill.
        <dl className="qc-panel qc-facts text-sm">
          <div>
            <dt className="text-muted-foreground">{t("last7Days")}</dt>
            <dd className="flex items-center gap-2 font-medium tabular-nums">
              {weekTotal > 0 && <Sparkline values={week} />}
              {formatNumber(weekTotal, locale)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("lastScan")}</dt>
            <dd className="font-medium tabular-nums">
              {formatDate(code.lastScannedAt, locale)}
            </dd>
          </div>
        </dl>
      }
    >
      <CodeEditForm
        code={code}
        data={data}
        editable={!(readOnly || frozen)}
        footnote={
          <p className="text-muted-foreground px-1 text-xs">
            {creator
              ? tForm("createdBy", { name: creator, date: created })
              : tForm("created", { date: created })}
          </p>
        }
        opens={landing}
        options={
          <CodeOptionChips
            codeId={code.id}
            kind={kind}
            readOnly={readOnly}
            status={status}
          />
        }
        readOnly={readOnly}
      />
    </CodeOverview>
  );
}

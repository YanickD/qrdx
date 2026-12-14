import { database as db, landingPage, qrCode } from "@repo/database";
import { and, eq } from "drizzle-orm";
import { ExportSquare as ExternalLink } from "iconsax-reactjs";
import { displayUrl } from "@/app/(app)/dashboard/codes/_components/format";
import {
  requireDashboardScope,
  scopeWhere,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { pageTypeName } from "@/lib/landing/page-type-name";

/**
 * For codes that open a hosted page (kind 'page'): the form's "Opens"
 * field, read-only: the page's link (↗ views it) and which page it is.
 * Editing it is the page head's Edit page.
 */
export async function LandingPagePanel({
  codeId,
  viewHref,
}: {
  codeId: string;
  /** The page as people see it after a scan */
  viewHref: string | null;
}) {
  const t = await getAppTranslations("app.dashboard.codes.landingPagePanel");
  const scope = await requireDashboardScope();
  const [row] = await db
    .select({
      kind: qrCode.kind,
      pageId: landingPage.id,
      title: landingPage.title,
      type: landingPage.type,
    })
    .from(qrCode)
    .leftJoin(landingPage, eq(landingPage.id, qrCode.pageId))
    .where(and(eq(qrCode.id, codeId), scopeWhere(scope)))
    .limit(1);
  if (row?.kind !== "page") return null;

  if (!(row.pageId && viewHref)) {
    return (
      <p className="text-muted-foreground text-sm">
        {t("thePageThisCodeOpened")}
      </p>
    );
  }

  const label = await pageTypeName(row.type, await getAppLocale());
  return (
    <div className="space-y-1">
      <a
        className="qc-code-dest inline-flex max-w-full items-center gap-1.5 text-sm"
        href={viewHref}
        rel="noopener noreferrer"
        target="_blank"
      >
        <span className="truncate">{displayUrl(viewHref)}</span>
        <ExternalLink aria-hidden className="size-3.5 shrink-0" />
      </a>
      <p className="text-muted-foreground text-sm">
        {row.title
          ? t("scansOpenTitle", { title: row.title, label })
          : t("scansOpenYourPage", { label })}
      </p>
    </div>
  );
}

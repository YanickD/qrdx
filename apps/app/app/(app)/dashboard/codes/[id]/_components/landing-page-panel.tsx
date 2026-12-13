import { database as db, landingPage, qrCode } from "@repo/database";
import { and, eq } from "drizzle-orm";
import {
  requireDashboardScope,
  scopeWhere,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { PageSection } from "@/components/app-shell/page-section";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { pageTypeName } from "@/lib/landing/page-type-name";

/**
 * For codes that open a hosted page (kind 'page'): which page it is. Editing
 * and viewing it are the page head's (CodeHeader: Edit page, and the link
 * it opens).
 */
export async function LandingPagePanel({ codeId }: { codeId: string }) {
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

  if (!row.pageId) {
    return (
      <PageSection
        description={t("thePageThisCodeOpened")}
        title={t("hostedPage")}
      />
    );
  }

  const label = await pageTypeName(row.type, await getAppLocale());
  return (
    <PageSection
      description={
        row.title
          ? t("scansOpenTitle", { title: row.title, label })
          : t("scansOpenYourPage", { label })
      }
      title={t("hostedPage")}
    />
  );
}

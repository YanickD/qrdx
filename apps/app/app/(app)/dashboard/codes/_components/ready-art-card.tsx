import { database as db, readyArtDesign } from "@repo/database";
import { Button } from "@repo/design-system/components/ui/button";
import { and, eq } from "drizzle-orm";
import { DocumentDownload, Gallery } from "iconsax-reactjs";
import Link from "next/link";
import { PageSection } from "@/components/app-shell/page-section";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { isMissingTableError } from "@/lib/path-alias-missing";
import { readyArtImageUrl } from "@/lib/ready-art/images";
import { readyArtHref } from "@/lib/ready-art/shared";

/**
 * A claimed ready-made art design on its code's Overview tab
 * (lib/ready-art): the clean picture, which scans, and its download. Only
 * for the workspace that claimed it; nothing for any other code.
 */
export async function ReadyArtCard({
  codeId,
  organizationId,
}: {
  codeId: string;
  organizationId: string;
}) {
  let design:
    | {
        id: string;
        slug: string;
        title: string;
        images: typeof readyArtDesign.$inferSelect.images;
      }
    | undefined;
  try {
    [design] = await db
      .select({
        id: readyArtDesign.id,
        slug: readyArtDesign.slug,
        title: readyArtDesign.title,
        images: readyArtDesign.images,
      })
      .from(readyArtDesign)
      .where(
        and(
          eq(readyArtDesign.claimedCodeId, codeId),
          eq(readyArtDesign.claimedByOrganizationId, organizationId),
          eq(readyArtDesign.status, "claimed"),
        ),
      )
      .limit(1);
  } catch (error) {
    // ready_art_design not there yet: no code has a design.
    if (isMissingTableError(error)) return null;
    throw error;
  }
  if (!design) return null;
  const t = await getAppTranslations("app.dashboard.codes.readyArtCard");
  const full = readyArtImageUrl(design, "full");
  return (
    <PageSection description={t("description")} title={t("title")}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <img
          alt={design.title}
          className="size-40 shrink-0 rounded-md border bg-white object-cover"
          height={design.images.full.height}
          src={full}
          width={design.images.full.width}
        />
        <div className="flex flex-col gap-3">
          <p className="font-medium text-sm">{design.title}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <a download href={full}>
                <DocumentDownload />
                {t("download", { size: design.images.full.width })}
              </a>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href={readyArtHref(design.slug)}>
                <Gallery />
                {t("designPage")}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </PageSection>
  );
}

import { ogSize, renderPageOgImage } from "@repo/design-system/og/brand";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  findCategory,
  stylesIn,
} from "@/components/sections/ai-art-styles/catalogue";
import { categoryName } from "@/components/sections/ai-art-styles/copy";
import {
  OG_QUAD_SIDE,
  OgCodes,
  previewDataUrl,
} from "@/components/sections/ai-art-styles/og";
import { isArtConfigured } from "@/lib/ai/art";
import { ogTextLocale } from "@/lib/i18n/og-locale";
import { requireLocaleParam } from "@/lib/i18n/static-params";
import { onDemandParams } from "@/lib/static-params";

export const alt = "AI art styles for QR codes on QRdx";
export const size = ogSize;
export const contentType = "image/png";

// Rendered on its first request, like the page (lib/static-params.ts).
export function generateStaticParams() {
  return onDemandParams();
}

export default async function Image({
  params,
}: {
  params: Promise<{ lang: string; category: string }>;
}) {
  await requireLocaleParam(params);
  const { category: id } = await params;
  const category = isArtConfigured ? findCategory(id) : undefined;
  const styles = category ? stylesIn(category.id) : [];
  if (!category || styles.length === 0) notFound();
  const t = await getTranslations({
    locale: await ogTextLocale(params),
    namespace: "aiArtStyles",
  });
  const previews = (
    await Promise.all(
      styles.slice(0, 4).map(({ id }) => previewDataUrl(id, OG_QUAD_SIDE)),
    )
  ).filter((src): src is string => src !== null);
  const name = categoryName(t, category);
  return renderPageOgImage({
    label: t("og.categoryLabel"),
    title: t("categoryTitle", { name }),
    description: t("categoryTitleRest", { count: styles.length }),
    footer: t("og.footer"),
    // The category's first four previews, two by two.
    picture:
      previews.length === 4 ? (
        <OgCodes
          rows={[previews.slice(0, 2), previews.slice(2)]}
          side={OG_QUAD_SIDE}
        />
      ) : undefined,
  });
}

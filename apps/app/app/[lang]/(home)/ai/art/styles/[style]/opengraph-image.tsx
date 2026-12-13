import { ogSize } from "@repo/design-system/og/brand";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  findCategory,
  findStyle,
} from "@/components/sections/ai-art-styles/catalogue";
import {
  firstSentence,
  styleText,
} from "@/components/sections/ai-art-styles/copy";
import {
  previewDataUrl,
  renderStyleOgImage,
} from "@/components/sections/ai-art-styles/og";
import { isArtConfigured } from "@/lib/ai/art";
import { ogTextLocale } from "@/lib/i18n/og-locale";
import { requireLocaleParam } from "@/lib/i18n/static-params";
import { onDemandParams } from "@/lib/static-params";

export const alt = "An AI art style for QR codes on QRdx";
export const size = ogSize;
export const contentType = "image/png";

// Rendered on its first request, like the page (lib/static-params.ts).
export function generateStaticParams() {
  return onDemandParams();
}

export default async function Image({
  params,
}: {
  params: Promise<{ lang: string; style: string }>;
}) {
  await requireLocaleParam(params);
  const { style } = await params;
  const preset = isArtConfigured ? findStyle(style) : undefined;
  const category = preset && findCategory(preset.category);
  if (!(preset && category)) notFound();
  const t = await getTranslations({
    locale: await ogTextLocale(params),
    namespace: "aiArtStyles",
  });
  return renderStyleOgImage({
    label: t("og.label"),
    title: t("title", { name: preset.name }),
    description: firstSentence(styleText(t, preset, category)),
    footer: t("og.footer"),
    preview: await previewDataUrl(preset.id),
  });
}

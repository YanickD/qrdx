import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { localizeHref } from "@repo/i18n/paths";
import { ArrowRight, TickCircle } from "iconsax-reactjs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  Band,
  PageHero,
  Row,
  SectionHead,
} from "@/components/clean/parts";
import { LocaleLink } from "@/components/i18n/locale-link";
import { artPlaygroundHref } from "@/components/sections/ai-art/config";
import { AI_ART_PRESET_COUNT, aiArtPresetPreview } from "@/components/sections/ai-art/preset-meta";
import {
  findCategory,
  findStyle,
  relatedStyles,
  STYLE_PREVIEW_SIZE,
  STYLE_PREVIEW_TEXT,
} from "@/components/sections/ai-art-styles/catalogue";
import {
  categoryName,
  styleText,
  titleName,
} from "@/components/sections/ai-art-styles/copy";
import {
  categoryPagePath,
  stylePagePath,
} from "@/components/sections/ai-art-styles/paths";
import { StyleGrid } from "@/components/sections/ai-art-styles/style-grid";
import { isArtConfigured } from "@/lib/ai/art";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { PLAN_LIMITS } from "@/lib/plans";
import { onDemandParams } from "@/lib/static-params";

// One page per AI art style preset, for the people who search for that look
// ("watercolor QR code"): its preview, what it looks like and where it
// works, a link that opens the studio with it picked, and its neighbours in
// its category. Never prerendered: about 190 styles in 22 languages would
// be thousands of pages at build time (lib/static-params.ts), so each
// renders on its first visit and is cached from then on. Only where this
// deployment offers AI art (the same switch as /ai/art); elsewhere a 404.

type Props = PageProps<"/[lang]/ai/art/styles/[style]">;

export function generateStaticParams() {
  return onDemandParams();
}

/** The style and its category, or a 404. */
async function styleOf(params: Props["params"]) {
  const { style: id } = await params;
  const preset = isArtConfigured ? findStyle(id) : undefined;
  const category = preset && findCategory(preset.category);
  if (!(preset && category)) notFound();
  return { preset, category };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale();
  const { preset } = await styleOf(params);
  const t = await getTranslations({ locale, namespace: "aiArtStyles" });
  const name = preset.name.toLowerCase();
  return localizedMetadata({
    locale,
    path: stylePagePath(preset.id),
    title: t("metaTitle", { name: titleName(preset.name, locale) }),
    description: t("metaDescription", {
      name: preset.name,
      free: PLAN_LIMITS.free.aiArtPerMonth,
    }),
    keywords: [
      `${name} qr code`,
      `${name} qr code art`,
      `${name} ai qr code`,
      "ai qr code art",
    ],
    ownOgImage: true,
  });
}

export default async function StylePage({ params }: Props) {
  const locale = await requireLocale();
  const { preset, category } = await styleOf(params);
  const [t, common] = await Promise.all([
    getTranslations({ locale, namespace: "aiArtStyles" }),
    getTranslations({ locale, namespace: "common" }),
  ]);
  const section = categoryName(t, category);
  const lede = styleText(t, preset, category);
  const preview = aiArtPresetPreview(preset.id);
  const link = STYLE_PREVIEW_TEXT.replace(/^https?:\/\//, "");
  const related = relatedStyles(preset);
  const pageUrl = new URL(
    localizeHref(stylePagePath(preset.id), locale),
    baseUrl,
  ).toString();
  const steps = (["open", "link", "download"] as const).map((step, index) => ({
    step,
    number: String(index + 1).padStart(2, "0"),
  }));

  return (
    <main className="flex w-full flex-col">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ImageObject",
          name: t("previewName", { name: preset.name }),
          description: lede,
          contentUrl: new URL(preview, baseUrl).toString(),
          encodingFormat: "image/webp",
          width: STYLE_PREVIEW_SIZE,
          height: STYLE_PREVIEW_SIZE,
          creator: { "@type": "Organization", name: "QRdx" },
          isPartOf: { "@type": "WebPage", url: pageUrl },
        }}
      />
      <PageHero
        aside={
          <figure className="qx-style-hero">
            <span className="qx-art-pic">
              <img
                alt={t("previewAlt", { name: preset.name })}
                decoding="async"
                fetchPriority="high"
                height={STYLE_PREVIEW_SIZE}
                src={preview}
                width={STYLE_PREVIEW_SIZE}
              />
            </span>
            <figcaption>{t("previewCaption", { link })}</figcaption>
          </figure>
        }
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/ai/art" },
          { name: section, path: categoryPagePath(category.id) },
          { name: preset.name, path: stylePagePath(preset.id) },
        ]}
        lede={lede}
        more={t("more")}
        title={t("title", { name: preset.name })}
      >
        <div className="hc-btns">
          <LocaleLink className="hc-b sec" href="/ai/art">
            {t("allStyles", { count: AI_ART_PRESET_COUNT })}
          </LocaleLink>
          <LocaleLink
            className="hc-b pri"
            href={artPlaygroundHref("ai", preset.id)}
          >
            {t("make")}
            <ArrowRight aria-hidden className="hc-ix go" />
          </LocaleLink>
        </div>
        <ul className="qx-facts">
          <li>
            <TickCircle aria-hidden />
            {t("facts.free", { count: PLAN_LIMITS.free.aiArtPerMonth })}
          </li>
          <li>
            <TickCircle aria-hidden />
            {t("facts.checked")}
          </li>
        </ul>
      </PageHero>

      <section aria-labelledby="how">
        <SectionHead id="how" title={t("howTitle", { name: preset.name })} />
        <Row inner="hc-cells c3">
          {steps.map(({ step, number }) => (
            <div className="hc-cell" key={step}>
              <span aria-hidden className="qx-num">
                {number}
              </span>
              <h3>{t(`steps.${step}.title`)}</h3>
              <p>{t(`steps.${step}.text`, { name: preset.name })}</p>
            </div>
          ))}
        </Row>
      </section>

      {related.length > 0 && (
        <>
          <Band />
          <section aria-labelledby="related">
            <SectionHead
              id="related"
              sub={t("relatedSub")}
              title={t("relatedTitle", { category: section })}
            >
              <div className="hc-btns">
                <LocaleLink
                  className="hc-b sec"
                  href={categoryPagePath(category.id)}
                >
                  {t("seeCategory", { category: section })}
                  <ArrowRight aria-hidden className="hc-ix go" />
                </LocaleLink>
              </div>
            </SectionHead>
            <Row>
              <StyleGrid
                tiles={related.map((style) => ({
                  id: style.id,
                  name: style.name,
                  href: stylePagePath(style.id),
                  src: aiArtPresetPreview(style.id),
                  alt: t("previewAlt", { name: style.name }),
                }))}
              />
            </Row>
          </section>
        </>
      )}
    </main>
  );
}

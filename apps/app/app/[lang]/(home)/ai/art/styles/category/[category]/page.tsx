import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { localizeHref } from "@repo/i18n/paths";
import { ArrowRight } from "iconsax-reactjs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Band, PageHero, Row, SectionHead } from "@/components/clean/parts";
import { LocaleLink } from "@/components/i18n/locale-link";
import { artPlaygroundHref } from "@/components/sections/ai-art/config";
import { aiArtPresetPreview } from "@/components/sections/ai-art/preset-meta";
import {
  findCategory,
  styleCategories,
  stylesIn,
} from "@/components/sections/ai-art-styles/catalogue";
import {
  categoryName,
  categoryText,
  firstSentence,
  type StylesTranslator,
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
import { onDemandParams } from "@/lib/static-params";

// One page per AI art style category: every style in it with its preview,
// each linking to the style's own page, and the other categories. Rendered
// on demand like the style pages (lib/static-params.ts), and only where AI
// art is offered.

type Props = PageProps<"/[lang]/ai/art/styles/category/[category]">;

export function generateStaticParams() {
  return onDemandParams();
}

async function categoryOf(params: Props["params"]) {
  const { category: id } = await params;
  const category = isArtConfigured ? findCategory(id) : undefined;
  const styles = category ? stylesIn(category.id) : [];
  if (!category || styles.length === 0) notFound();
  return { category, styles };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale();
  const { category, styles } = await categoryOf(params);
  const t = await getTranslations({ locale, namespace: "aiArtStyles" });
  const name = categoryName(t, category);
  return localizedMetadata({
    locale,
    path: categoryPagePath(category.id),
    title: t("categoryMetaTitle", {
      name: titleName(name, locale),
      count: styles.length,
    }),
    description: t("categoryMetaDescription", {
      name,
      count: styles.length,
    }),
    ownOgImage: true,
  });
}

function OtherCategories({
  current,
  t,
}: {
  current: string;
  t: StylesTranslator;
}) {
  return (
    <ul className="qx-style-cats">
      {styleCategories()
        .filter((category) => category.id !== current)
        .map((category) => (
          <li key={category.id}>
            <LocaleLink href={categoryPagePath(category.id)}>
              {categoryName(t, category)}
              <span>{stylesIn(category.id).length}</span>
            </LocaleLink>
          </li>
        ))}
    </ul>
  );
}

export default async function StyleCategoryPage({ params }: Props) {
  const locale = await requireLocale();
  const { category, styles } = await categoryOf(params);
  const [t, common] = await Promise.all([
    getTranslations({ locale, namespace: "aiArtStyles" }),
    getTranslations({ locale, namespace: "common" }),
  ]);
  const name = categoryName(t, category);
  const absolute = (path: string) =>
    new URL(localizeHref(path, locale), baseUrl).toString();

  return (
    <main className="flex w-full flex-col">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: t("categoryTitle", { name }),
          url: absolute(categoryPagePath(category.id)),
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: styles.length,
            itemListElement: styles.map((style, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: style.name,
              url: absolute(stylePagePath(style.id)),
            })),
          },
        }}
      />
      <PageHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/ai/art" },
          { name, path: categoryPagePath(category.id) },
        ]}
        lede={categoryText(t, category)}
        title={t("categoryTitle", { name })}
        titleRest={t("categoryTitleRest", { count: styles.length })}
      >
        <div className="hc-btns">
          <LocaleLink className="hc-b sec" href="/ai/art">
            {t("crumb")}
          </LocaleLink>
          <LocaleLink className="hc-b pri" href={artPlaygroundHref("ai")}>
            {t("openStudio")}
            <ArrowRight aria-hidden className="hc-ix go" />
          </LocaleLink>
        </div>
      </PageHero>

      <section aria-label={t("categoryStyles", { name })}>
        <Row>
          <StyleGrid
            tiles={styles.map((style) => ({
              id: style.id,
              name: style.name,
              href: stylePagePath(style.id),
              src: aiArtPresetPreview(style.id),
              alt: t("previewAlt", { name: style.name }),
              text: firstSentence(styleText(t, style, category)),
            }))}
          />
        </Row>
      </section>
      <Band />

      <section aria-labelledby="categories">
        <SectionHead
          id="categories"
          sub={t("otherCategoriesSub")}
          title={t("otherCategories")}
        />
        <Row inner="qx-style-cats-row">
          <OtherCategories current={category.id} t={t} />
        </Row>
      </section>
    </main>
  );
}

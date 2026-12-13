import { localizeHref } from "@repo/i18n/paths";
import { ArrowRight } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Band, PageHero, Row, SectionHead } from "@/components/clean/parts";
import { LocaleLink } from "@/components/i18n/locale-link";
import { DesignGrid } from "@/components/ready-art/design-grid";
import { AI_ART_CATEGORIES } from "@/components/sections/ai-art/preset-meta";
import { AI_ART_PRESETS } from "@/components/sections/ai-art/presets";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { READY_ART_ALLOWANCE } from "@/lib/plan-allowances";
import { listReadyArt, readyArtFacets } from "@/lib/ready-art/server";
import {
  parseReadyArtFilters,
  READY_ART_COLORS,
  READY_ART_GALLERY_HREF,
  READY_ART_QUERY_MAX,
  READY_ART_USE_CASES,
  readyArtGalleryHref,
} from "@/lib/ready-art/shared";

// /ai/art/gallery: the ready-made AI art designs that nobody has claimed,
// newest first, with a search and four filters in one plain GET form (no
// script needed). Read from the database on each request: the filters are
// in the query string, and a claim takes a design out at once.

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const styleNames = new Map(
  AI_ART_PRESETS.map((preset) => [preset.id, preset.name]),
);
const styleName = (id: string) => styleNames.get(id) ?? id;

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "readyArt" });
  const filtered =
    Object.keys(parseReadyArtFilters(await searchParams)).length > 0;
  return localizedMetadata({
    locale,
    path: READY_ART_GALLERY_HREF,
    title: t("metaTitle"),
    description: t("metaDescription"),
    // Filtered and later pages are the same designs again.
    ...(filtered && { robots: { index: false, follow: true } }),
  });
}

export default async function ReadyArtGalleryPage({ searchParams }: Props) {
  const locale = await requireLocale();
  const filters = parseReadyArtFilters(await searchParams);
  const [t, list, facets] = await Promise.all([
    getTranslations({ locale, namespace: "readyArt" }),
    listReadyArt(filters),
    readyArtFacets(),
  ]);
  const categories = AI_ART_CATEGORIES.filter(({ id }) =>
    facets.categories.has(id),
  );
  const styles = AI_ART_PRESETS.filter(({ id }) => facets.styles.has(id)).sort(
    (a, b) => a.name.localeCompare(b.name),
  );
  const filtered = Object.keys(filters).some((key) => key !== "page");
  return (
    <main className="flex w-full flex-col">
      <PageHero
        crumbs={[
          { name: t("crumbAi"), path: "/ai" },
          { name: t("crumbArt"), path: "/ai/art" },
          { name: t("crumbGallery"), path: READY_ART_GALLERY_HREF },
        ]}
        lede={t("lede")}
        more={t("allowance", {
          free: READY_ART_ALLOWANCE.free.count,
          pro: READY_ART_ALLOWANCE.pro.count,
          business: READY_ART_ALLOWANCE.business.count,
        })}
        title={t("title")}
        titleRest={t("titleRest")}
      />
      <Row as="section" aria-label={t("searchLabel")} inner="qx-ra-bar">
        <form
          action={localizeHref(READY_ART_GALLERY_HREF, locale)}
          className="qx-ra-filters"
          method="get"
        >
          <input
            aria-label={t("searchLabel")}
            className="hc-field qx-ra-q"
            defaultValue={filters.q}
            maxLength={READY_ART_QUERY_MAX}
            name="q"
            placeholder={t("search")}
            type="search"
          />
          <select
            aria-label={t("category")}
            className="hc-field"
            defaultValue={filters.category ?? ""}
            name="category"
          >
            <option value="">{t("allCategories")}</option>
            {categories.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label={t("style")}
            className="hc-field"
            defaultValue={filters.style ?? ""}
            name="style"
          >
            <option value="">{t("allStyles")}</option>
            {styles.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label={t("use")}
            className="hc-field"
            defaultValue={filters.use ?? ""}
            name="use"
          >
            <option value="">{t("anyUse")}</option>
            {READY_ART_USE_CASES.map((id) => (
              <option key={id} value={id}>
                {t(`useCases.${id}`)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("color")}
            className="hc-field"
            defaultValue={filters.color ?? ""}
            name="color"
          >
            <option value="">{t("anyColor")}</option>
            {READY_ART_COLORS.map((id) => (
              <option key={id} value={id}>
                {t(`colors.${id}`)}
              </option>
            ))}
          </select>
          <button className="hc-b pri sm" type="submit">
            {t("show")}
          </button>
        </form>
        <p className="qx-ra-count">
          {t("results", { count: list.total })}
          {filtered && (
            <>
              {" · "}
              <LocaleLink href={READY_ART_GALLERY_HREF}>
                {t("clear")}
              </LocaleLink>
            </>
          )}
        </p>
      </Row>
      <Row>
        {list.designs.length > 0 ? (
          <DesignGrid designs={list.designs} styleName={styleName} />
        ) : (
          <p className="qx-ra-empty">
            {facets.total > 0 ? t("empty") : t("emptyAll")}
          </p>
        )}
      </Row>
      {list.pages > 1 && (
        <Row inner="qx-ra-pages">
          {list.page > 1 ? (
            <LocaleLink
              href={readyArtGalleryHref({ ...filters, page: list.page - 1 })}
              rel="prev"
            >
              {t("previous")}
            </LocaleLink>
          ) : (
            <span />
          )}
          <span>{t("pageOf", { page: list.page, pages: list.pages })}</span>
          {list.page < list.pages ? (
            <LocaleLink
              href={readyArtGalleryHref({ ...filters, page: list.page + 1 })}
              rel="next"
            >
              {t("next")}
            </LocaleLink>
          ) : (
            <span />
          )}
        </Row>
      )}
      <Band />
      <SectionHead id="your-own" sub={t("ownText")} title={t("ownTitle")}>
        <div className="hc-btns">
          <LocaleLink className="hc-b sec" href="/ai/art">
            {t("ownButton")}
            <ArrowRight aria-hidden className="hc-ix go" />
          </LocaleLink>
        </div>
      </SectionHead>
    </main>
  );
}

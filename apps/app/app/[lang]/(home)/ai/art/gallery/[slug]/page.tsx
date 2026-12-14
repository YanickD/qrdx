import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import {
  ArrowRight,
  Edit2,
  Lock1,
  MirroringScreen,
  ScanBarcode,
} from "iconsax-reactjs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { QRCodeSVG } from "qrdx";
import {
  Band,
  Cells,
  PageHero,
  Row,
  SectionHead,
} from "@/components/clean/parts";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import { ArtView } from "@/components/ready-art/art-view";
import { ClaimPanel } from "@/components/ready-art/claim-panel";
import { DesignGrid } from "@/components/ready-art/design-grid";
import { AI_ART_CATEGORIES } from "@/components/sections/ai-art/preset-meta";
import { AI_ART_PRESETS } from "@/components/sections/ai-art/presets";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { playgroundHref } from "@/lib/playground-links";
import { QR_DEFAULTS } from "@/lib/qr-image-url";
import {
  modulesAtLevelH,
  previewTagBox,
  previewTagStyle,
  type TagBox,
} from "@/lib/ready-art/preview-tag";
import {
  getReadyArt,
  relatedReadyArt,
  toReadyArtView,
} from "@/lib/ready-art/server";
import {
  READY_ART_GALLERY_HREF,
  readyArtHref,
  scanGradeOf,
} from "@/lib/ready-art/shared";
import { onDemandParams } from "@/lib/static-params";

// /ai/art/gallery/<slug>: one ready-made design. Rendered on its first
// request and cached (hundreds of designs in every language: nothing at
// build time); a claim revalidates it (lib/ready-art/actions.ts). The
// viewer's own state (signed in, what their plan has left, theirs or not)
// comes from the claim panel. A taken design shows no picture of itself:
// it would scan into its new owner's code.

export const generateStaticParams = onDemandParams;
export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

/** The plain-code view: the code as the art pipeline draws it first (level H, a 4-module quiet zone). */
const CODE_SIZE = 512;
/** What the art view's toggle and "See it on…" read on the client. */
const ART_VIEW_NAMESPACES = [
  "editor.art.artPrint",
  "mockups",
  "editor.dialogCloseButton",
];
const CODE_MARGIN = 4;

const presets = new Map(AI_ART_PRESETS.map((preset) => [preset.id, preset]));
const styleName = (id: string) => presets.get(id)?.name ?? id;
const categoryName = (id: string) =>
  AI_ART_CATEGORIES.find((category) => category.id === id)?.label ?? id;

/** The Preview tag over the plain code's top-right finder (lib/ready-art/preview-tag.ts). */
function PreviewTag({ box, label }: { box: TagBox; label: string }) {
  const { font, inset } = previewTagStyle(box);
  return (
    <g aria-hidden>
      <rect
        fill="#ffffff"
        height={box.side}
        width={box.side}
        x={box.x}
        y={box.y}
      />
      <rect
        fill="none"
        height={box.side - inset}
        stroke="#d4d4d4"
        strokeWidth={inset}
        width={box.side - inset}
        x={box.x + inset / 2}
        y={box.y + inset / 2}
      />
      <text
        dominantBaseline="central"
        fill="#171717"
        fontFamily="Funnel Sans, Helvetica, Arial, sans-serif"
        fontSize={font}
        fontWeight={500}
        textAnchor="middle"
        x={box.x + box.side / 2}
        y={box.y + box.side / 2}
      >
        {label}
      </text>
    </g>
  );
}

async function load(params: Props["params"]) {
  const { slug } = await params;
  if (!/^[0-9A-Za-z]{7}$/.test(slug)) notFound();
  const design = await getReadyArt(slug);
  if (!design || design.status === "retired") notFound();
  return design;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale();
  const design = await load(params);
  const t = await getTranslations({ locale, namespace: "readyArt.item" });
  const view = toReadyArtView(design);
  return localizedMetadata({
    locale,
    path: readyArtHref(design.slug),
    title: t("metaTitle", { title: design.title }),
    description: t("metaDescription", {
      description: design.description,
      style: styleName(design.presetId),
    }),
    ...(view.images && {
      openGraph: {
        images: [
          {
            url: new URL(view.images.display.url, baseUrl).toString(),
            width: view.images.display.width,
            height: view.images.display.height,
            alt: design.description,
          },
        ],
      },
      twitter: {
        images: [new URL(view.images.display.url, baseUrl).toString()],
      },
    }),
    // Taken: nothing left to find here.
    ...(design.status !== "available" && {
      robots: { index: false, follow: true },
    }),
  });
}

export default async function ReadyArtDesignPage({ params }: Props) {
  const locale = await requireLocale();
  const design = await load(params);
  const [t, gallery, related] = await Promise.all([
    getTranslations({ locale, namespace: "readyArt.item" }),
    getTranslations({ locale, namespace: "readyArt" }),
    relatedReadyArt(design),
  ]);
  const view = toReadyArtView(design);
  const available = view.status === "available";
  const style = styleName(design.presetId);
  const makeLike = playgroundHref({ art: "ai", artStyle: design.presetId });
  const link = view.shortLink.replace(/^https?:\/\//, "");

  const art = view.images ? (
    <img
      alt={t("artAlt", { description: design.description })}
      className="qx-ra-art"
      height={view.images.display.height}
      src={view.images.display.url}
      width={view.images.display.width}
    />
  ) : null;
  // The plain code with the same Preview tag as the art: it doesn't scan
  // either (lib/ready-art/preview-tag.ts).
  const modules = modulesAtLevelH(view.shortLink) ?? 33;
  const pitch = CODE_SIZE / (modules + 2 * CODE_MARGIN);
  const tagBox = previewTagBox(
    { left: CODE_MARGIN * pitch, top: CODE_MARGIN * pitch, pitch },
    modules,
    CODE_SIZE,
  );
  const code = (
    <svg
      aria-label={t("codeAlt", { link })}
      role="img"
      viewBox={`0 0 ${CODE_SIZE} ${CODE_SIZE}`}
    >
      <QRCodeSVG
        bgColor="#ffffff"
        bodyPattern={QR_DEFAULTS.body}
        cornerEyeDotPattern={QR_DEFAULTS.dot}
        cornerEyePattern={QR_DEFAULTS.eye}
        fgColor="#000000"
        level="H"
        margin={CODE_MARGIN}
        size={CODE_SIZE}
        value={view.shortLink}
      />
      <PreviewTag box={tagBox} label={t("previewTag")} />
    </svg>
  );
  const aside =
    available && view.images ? (
      <ClientMessages namespaces={ART_VIEW_NAMESPACES}>
        <ArtView
          art={art}
          code={code}
          link={view.shortLink}
          mode={design.mode === "scene" ? "scene" : "code"}
          picture={view.images.display.url}
        />
      </ClientMessages>
    ) : (
      <div className="qx-ra-taken">
        {art}
        <span className="qx-tag">{t("taken")}</span>
      </div>
    );

  return (
    <main className="flex w-full flex-col">
      {view.images && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ImageObject",
            name: design.title,
            description: design.description,
            contentUrl: new URL(view.images.display.url, baseUrl).toString(),
            thumbnailUrl: new URL(view.images.thumb.url, baseUrl).toString(),
            width: view.images.display.width,
            height: view.images.display.height,
            encodingFormat: "image/webp",
            genre: style,
            keywords: design.subjectTags.join(", "),
            url: new URL(readyArtHref(design.slug), baseUrl).toString(),
            creator: { "@type": "Organization", name: "QRdx" },
            dateCreated: view.createdAt,
          }}
        />
      )}
      <PageHero
        aside={aside}
        crumbs={[
          { name: gallery("crumbArt"), path: "/ai/art" },
          { name: gallery("crumbGallery"), path: READY_ART_GALLERY_HREF },
          { name: design.title, path: readyArtHref(design.slug) },
        ]}
        lede={design.description}
        title={design.title}
      >
        <dl className="qx-ra-meta">
          <div>
            <dt>{t("styleLabel")}</dt>
            <dd>
              <LocaleLink
                href={`${READY_ART_GALLERY_HREF}?style=${design.presetId}`}
              >
                {style}
              </LocaleLink>
            </dd>
          </div>
          <div>
            <dt>{t("categoryLabel")}</dt>
            <dd>
              <LocaleLink
                href={`${READY_ART_GALLERY_HREF}?category=${design.category}`}
              >
                {categoryName(design.category)}
              </LocaleLink>
            </dd>
          </div>
          <div>
            <dt>{t("linkLabel")}</dt>
            <dd dir="ltr">{link}</dd>
          </div>
          <div>
            <dt>{t("scanLabel")}</dt>
            <dd>
              {t("scanValue", {
                score: design.scanScore,
                grade: scanGradeOf(design.scanScore),
              })}
            </dd>
          </div>
        </dl>
        {available ? (
          <>
            <p className="qx-ra-how">
              {t("scanHow")} {t("previewNote")}
            </p>
            <ClientMessages namespaces={["readyArt.item"]}>
              <ClaimPanel slug={design.slug} />
            </ClientMessages>
          </>
        ) : (
          <div className="qx-ra-claim">
            <ClientMessages namespaces={["readyArt.item"]}>
              <ClaimPanel slug={design.slug} taken>
                <p className="qx-ra-note">
                  <b>{t("takenTitle")}</b> {t("takenText", { style })}
                </p>
              </ClaimPanel>
            </ClientMessages>
            <div className="hc-btns">
              <LocaleLink className="hc-b sec" href={makeLike}>
                {t("makeLike")}
                <ArrowRight aria-hidden className="hc-ix go" />
              </LocaleLink>
            </div>
          </div>
        )}
      </PageHero>
      {available && (
        <>
          <Band />
          <SectionHead id="what-you-get" title={t("getTitle")} />
          <Cells
            cells={[
              {
                key: "code",
                icon: ScanBarcode,
                title: t("get.codeTitle"),
                text: t("get.code"),
              },
              {
                key: "edit",
                icon: Edit2,
                title: t("get.editTitle"),
                text: t("get.edit"),
              },
              {
                key: "files",
                icon: MirroringScreen,
                title: t("get.filesTitle"),
                text: t("get.files", { size: design.images.full.width }),
              },
              {
                key: "once",
                icon: Lock1,
                title: t("get.onceTitle"),
                text: t("get.once"),
              },
            ]}
          />
        </>
      )}
      {related.length > 0 && (
        <>
          <Band />
          <SectionHead
            id="related"
            sub={t("relatedSub")}
            title={t("relatedTitle")}
          />
          <Row>
            <DesignGrid designs={related} styleName={styleName} />
          </Row>
        </>
      )}
    </main>
  );
}

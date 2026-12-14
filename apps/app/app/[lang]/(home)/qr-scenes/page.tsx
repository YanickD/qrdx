import { CANONICAL_HOST } from "@repo/config";
import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { localizeHref } from "@repo/i18n/paths";
import { TickCircle } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  Band,
  Crumbs,
  Faq,
  Row,
  SectionHead,
} from "@/components/clean/parts";
import { ClientMessages } from "@/components/i18n/client-messages";
import { QrScenesTool } from "@/components/scene/qr-scenes-tool";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { SCENE_LINK_MAX, SCENE_PICTURE_SIZE } from "@/lib/scene-link";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "qrScenes" });
  return localizedMetadata({
    locale,
    path: "/qr-scenes",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

const FACTS = ["static", "stored", "hash"] as const;
const STEPS = ["link", "scene", "turn", "share"] as const;

/** The client components' catalog parts (components/scene/qr-scenes-*.tsx). */
const TOOL_MESSAGES = ["qrScenes.tool", "qrScenes.scenes"];

export default async function QrScenesPage() {
  const locale = await requireLocale();
  const [t, common] = await Promise.all([
    getTranslations({ locale, namespace: "qrScenes" }),
    getTranslations({ locale, namespace: "common" }),
  ]);
  const pageUrl = new URL(
    localizeHref("/qr-scenes", locale),
    baseUrl,
  ).toString();
  const steps = {
    link: t("steps.linkText", { max: SCENE_LINK_MAX }),
    scene: t("steps.sceneText"),
    turn: t("steps.turnText"),
    share: t("steps.shareText"),
  } satisfies Record<(typeof STEPS)[number], string>;
  const faqs = [
    { question: t("faq.scanQuestion"), answer: t("faq.scanAnswer") },
    { question: t("faq.privateQuestion"), answer: t("faq.privateAnswer") },
    { question: t("faq.codeQuestion"), answer: t("faq.codeAnswer") },
    { question: t("faq.changeQuestion"), answer: t("faq.changeAnswer") },
    {
      question: t("faq.downloadQuestion"),
      answer: t("faq.downloadAnswer", { size: SCENE_PICTURE_SIZE }),
    },
    {
      question: t("faq.linksQuestion"),
      answer: t("faq.linksAnswer", { max: SCENE_LINK_MAX }),
    },
    {
      question: t("faq.webglQuestion"),
      answer: t("faq.webglAnswer", { host: CANONICAL_HOST }),
    },
  ];
  return (
    <main className="flex w-full flex-col">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "QRdx QR code scenes",
          url: pageUrl,
          applicationCategory: "DesignApplication",
          operatingSystem: "Any (web browser)",
          browserRequirements: "Requires WebGL for the 3D scenes",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          featureList: [
            "A small 3D scene that turns to face you as a QR code for your link",
            "A plain static QR code for the link exactly as typed",
            "Download the scene as a PNG and the plain code as a PNG or SVG",
            "A share link that keeps the link in the URL hash",
          ],
        }}
      />
      {/* The stage: the scene full-bleed under the header, the bar on it */}
      <section aria-label={t("toolLabel")} data-qr-scenes-tool="">
        <ClientMessages namespaces={TOOL_MESSAGES}>
          <QrScenesTool>
            <Crumbs
              crumbs={[
                { name: common("home"), path: "/" },
                { name: common("tools"), path: "/tools" },
                { name: t("crumb"), path: "/qr-scenes" },
              ]}
            />
            <h1>{t("title")}</h1>
            <p>{t("stageLede")}</p>
          </QrScenesTool>
        </ClientMessages>
      </section>

      <section aria-labelledby="about">
        <SectionHead id="about" title={t("aboutTitle")} sub={t("intro1")} />
        <Row inner="qx-scenes-about">
          <p className="qx-lede2">{t("intro2")}</p>
          <ul className="qx-facts">
            {FACTS.map((fact) => (
              <li key={fact}>
                <TickCircle aria-hidden />
                {t(`facts.${fact}`)}
              </li>
            ))}
          </ul>
        </Row>
      </section>
      <Band />

      <section aria-labelledby="how">
        <SectionHead id="how" title={t("howTitle")} sub={t("howSub")} />
        <Row>
          <ol className="qx-steps">
            {STEPS.map((step, index) => (
              <li key={step}>
                <span aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{t(`steps.${step}Title`)}</h3>
                  <p>{steps[step]}</p>
                </div>
              </li>
            ))}
          </ol>
        </Row>
      </section>
      <Band />

      <Faq title={t("faqTitle")} faqs={faqs} />
    </main>
  );
}

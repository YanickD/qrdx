import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { localizeHref } from "@repo/i18n/paths";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientMessages } from "@/components/i18n/client-messages";
import {
  COMBINATION_COUNT,
  RELEASED_SCENE_MESSAGES,
  RELEASED_SCENES,
} from "@/components/scene/catalog";
import { generatedScenesBuilt } from "@/components/scene/generated/adapter";
import { QrScenesTool } from "@/components/scene/qr-scenes-tool";
import { breadcrumbSchema } from "@/components/sections/tools/json-ld";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { organizationId, organizationSchema } from "@/lib/seo-schema";

// /playground/scenes in every language (packages/i18n/localized-paths.json):
// the 3D scenes in the playground's own shell and nothing else (owner
// decision, 16 Dec 2026), outside app/[lang]/playground's layout so it
// carries none of the editor's code. /qr-scenes, its old address, redirects
// here with its query (lib/moved-pages.ts); the link rides in the hash.

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "qrScenes" });
  return localizedMetadata({
    locale,
    path: "/playground/scenes",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

/**
 * The client components' catalog parts (components/scene/qr-scenes-*.tsx),
 * the playground's own wording for the scan score (scene-score-pill.tsx)
 * and for undo and redo, and Generate's (components/scene/generate: its
 * section, the faded upgrade gate and the upgrade button).
 */
const TOOL_MESSAGES = [
  "qrScenes.tool",
  ...RELEASED_SCENE_MESSAGES,
  "qrScenes.editor",
  "qrScenes.share",
  "qrScenes.generate",
  "editor.scanScore",
  "editor.actionBar.undoRedoButtons",
  "limits.upgradeGate",
  "limits.meters",
];

export default async function QrScenesPage() {
  const locale = await requireLocale();
  const [t, common, playground] = await Promise.all([
    getTranslations({ locale, namespace: "qrScenes" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "playground" }),
  ]);
  const path = localizeHref("/playground/scenes", locale);
  // Generate is named only where this server offers it (its key and switch,
  // and the scenes' kit adapter built); the built-in scenes stay free
  const generateOffered =
    isFeatureAvailable("sceneGenerate") && generatedScenesBuilt();
  return (
    <>
      <JsonLd data={organizationSchema} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "QRdx 3D QR code scenes",
          url: new URL(path, baseUrl).toString(),
          applicationCategory: "DesignApplication",
          operatingSystem: "Any (web browser)",
          browserRequirements: "Requires WebGL for the 3D scenes",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          provider: { "@id": organizationId },
          featureList: [
            `${RELEASED_SCENES.length} 3D scenes that turn to face you as a QR code for your link, in ${COMBINATION_COUNT} combinations of colour, light and backdrop`,
            "A plain static QR code for the link exactly as typed",
            "Scan score of the scene facing you",
            "Download the scene as a PNG facing you or at an angle, a short video of the turn, and the plain code as a PNG or SVG",
            "An embed code for any website",
            "A share link that keeps the link in the URL hash",
            ...(generateOffered
              ? [
                  "Generate a 3D scene from a description with AI, checked to scan before it shows (Pro and Business plans)",
                ]
              : []),
          ],
        }}
      />
      <JsonLd
        data={breadcrumbSchema([
          { name: common("home"), path: localizeHref("/", locale) },
          {
            name: playground("heading"),
            path: localizeHref("/playground", locale),
          },
          { name: t("title"), path },
        ])}
      />
      <ClientMessages namespaces={TOOL_MESSAGES}>
        <QrScenesTool heading={t("title")} />
      </ClientMessages>
    </>
  );
}

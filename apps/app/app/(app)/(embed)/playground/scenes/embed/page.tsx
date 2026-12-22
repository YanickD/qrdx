import type { Metadata } from "next";
import { ClientMessages } from "@/components/i18n/client-messages";
import { RELEASED_SCENE_MESSAGES } from "@/components/scene/catalog";
import { SceneEmbed } from "@/components/scene/qr-scenes-embed";

// A scene for other sites to frame (the share sheet's "Embed on your site"):
// the stage only, turned by a click or Space, with a small link back. The
// scene and the link come from the address (?scene…#link=…), read in the
// browser, so the page renders on demand and is never indexed. It's the one
// page other sites may frame (next.config.ts, @repo/next-config/csp).

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "QR code scene",
  robots: { index: false, follow: false },
};

export default function QrScenesEmbedPage() {
  return (
    <ClientMessages
      namespaces={[
        "qrScenes.tool",
        ...RELEASED_SCENE_MESSAGES,
        "qrScenes.share",
      ]}
    >
      {/* Nothing here is tracked, so there's nothing to ask consent for */}
      <style>{`section[aria-labelledby="cookie-banner-title"]{display:none!important}`}</style>
      <SceneEmbed />
    </ClientMessages>
  );
}

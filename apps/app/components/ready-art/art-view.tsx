"use client";

import type { ReactNode } from "react";
import {
  ArtViewToggle,
  useArtView,
} from "@/components/editor/art/art-view-toggle";
import { SeeItOnButton } from "@/components/mockups/see-it-on";
import type { ArtMode } from "@/components/sections/ai-art/config";
import { artMockupCode } from "@/lib/mockups/codes";

/**
 * A design's art and, in the same place, the plain code it carries, behind
 * the AI art result's own Art | Plain code toggle (components/editor/art/
 * art-view-toggle.tsx), then "See it on…" with the scenes. The plain code is
 * the page's own drawing, with the Preview tag: the toggle's PlainCodeImage
 * would draw it clean, and it would scan. The scenes get the tagged picture
 * too, so no mockup of an unclaimed design scans either. Both views are in
 * the server HTML; the toggle only hides one.
 */
export function ArtView({
  art,
  code,
  picture,
  link,
  mode,
}: {
  art: ReactNode;
  code: ReactNode;
  /** The tagged display picture, for the scenes */
  picture: string;
  /** The short link the art encodes */
  link: string;
  mode: ArtMode;
}) {
  const state = useArtView();
  return (
    <div className="qx-ra-view">
      <div className="qx-ra-stage">
        <div hidden={state.view !== "art"}>{art}</div>
        <div className="qx-ra-code" hidden={state.view !== "code"}>
          {code}
        </div>
      </div>
      <div className="qx-ra-tools">
        <ArtViewToggle state={state} />
        <SeeItOnButton
          getCode={() => artMockupCode(picture, { text: link, mode })}
          source="ai_art"
        />
      </div>
    </div>
  );
}

// The code pictures "See it on…" opens with, and how many modules each is
// across: the scene's printed width divided by that is the module size the
// printed-size check reads (./placement.ts, printedSize).

import {
  getQRAsCanvas,
  getQRModuleCount,
  type QRProps,
  withQRSize,
} from "qrdx";
import type { ArtMode } from "@/components/sections/ai-art/config";
import type { CodeSource } from "./render";

/** A code to put in the scenes. */
export interface MockupCode {
  /** The code picture: a URL (data:, blob: or a path) or a drawn canvas. */
  source: CodeSource;
  /**
   * Modules across the whole picture, quiet zone (and a frame) included.
   * Unset hides the printed-size check.
   */
  modulesAcross?: number;
}

/** The side the editor's code is drawn at for the scenes (and their download). */
export const MOCKUP_CODE_SIZE = 1024;

/**
 * The AI art image's quiet zone in code mode, in modules: the control code's
 * (CONTROL_QUIET_ZONE_MODULES in lib/ai/art-image.ts, server only).
 */
export const ART_CODE_QUIET_MODULES = 6;
/**
 * Scene and photo modes paint the code into a square this share of the
 * picture wide, with this margin in modules (PICTURE_REGION.size and
 * PAINT_MARGIN_MODULES in lib/ai/art-picture.ts, server only).
 */
export const ART_PICTURE_SHARE = 0.64;
export const ART_PAINT_MARGIN_MODULES = 2;

/**
 * Modules across an AI art image: its control code is error correction H,
 * filling the image in code mode, or painted into a square of the picture in
 * scene and photo modes.
 */
export function artModulesAcross(text: string, mode: ArtMode): number {
  const symbol = getQRModuleCount({ value: text, level: "H", margin: 0 });
  return mode === "code"
    ? symbol + 2 * ART_CODE_QUIET_MODULES
    : (symbol + 2 * ART_PAINT_MARGIN_MODULES) / ART_PICTURE_SHARE;
}

/** An AI art result's image, with its module count when the mode is known. */
export function artMockupCode(
  imageUrl: string,
  run: { text: string; mode?: ArtMode },
): MockupCode {
  let modulesAcross: number | undefined;
  try {
    modulesAcross = run.mode ? artModulesAcross(run.text, run.mode) : undefined;
  } catch {
    modulesAcross = undefined;
  }
  return { source: imageUrl, modulesAcross };
}

/**
 * The editor's code drawn for the scenes (browser only): its frame
 * included, logos inlined. Pass the props with the real background colour,
 * as a print has.
 */
export async function editorMockupCode(props: QRProps): Promise<MockupCode> {
  const canvas = await getQRAsCanvas(
    withQRSize(props, MOCKUP_CODE_SIZE),
    "image/png",
    true,
  );
  if (typeof canvas === "string") throw new Error("No canvas");
  let modulesAcross: number | undefined;
  try {
    // A frame widens the picture around the code's own square.
    modulesAcross = (getQRModuleCount(props) * canvas.width) / MOCKUP_CODE_SIZE;
  } catch {
    modulesAcross = undefined;
  }
  return { source: canvas, modulesAcross };
}

// The code under an AI art image, rebuilt from its text in the browser: the
// module map the server's control image carried (lib/ai/art-image.ts) and
// where in the image the server put it. The art response carries only the
// image and the text, so the print copy and the plain-code view work these
// out again. tests/lib/art-print.test.ts checks them against the server's
// own control image and scene geometry.
//
// No QR library import of its own: the page encodes with "qrdx", the print
// worker with the React-free "qrdx/core" (a worker can't load qrdx's React
// components), and each passes its symbol in.

import type { QRProps, QRSymbol } from "qrdx";
import {
  ART_IMAGE_SIZE,
  type ArtMode,
} from "@/components/sections/ai-art/config";
import {
  type BlendStyle,
  CODE_BLEND_STYLE,
  type ModuleGrid,
  moduleKinds,
  type QRModuleMap,
  SCENE_BLEND_STYLE,
} from "@/lib/ai/art-blend-core";

/** Light border of the code-mode control, in modules (art-image.ts). */
export const CODE_QUIET_ZONE_MODULES = 6;
/** Scene and photo modes' painted square (art-picture.ts PICTURE_REGION). */
export const SCENE_REGION = { size: 0.64, x: 0.5, y: 0.5 } as const;
/** Picture around the code inside that square, in modules (PAINT_MARGIN_MODULES). */
export const SCENE_MARGIN_MODULES = 2;

/**
 * The plain code the art carries, as the engine draws it: black square
 * modules on white, error correction H, as the control image (art-image.ts
 * controlProps). `margin` is the quiet zone, in modules.
 */
export function plainCodeProps(
  text: string,
  size: number,
  margin = CODE_QUIET_ZONE_MODULES,
): QRProps {
  return {
    value: text,
    level: "H",
    size,
    margin,
    fgColor: "#000000",
    bgColor: "#ffffff",
    bodyPattern: "square",
    cornerEyePattern: "square",
    cornerEyeDotPattern: "square",
  };
}

/** What to encode for the art's code: `getQRSymbol(artSymbolProps(text))`. */
export const artSymbolProps = (text: string): QRProps => ({
  value: text,
  level: "H",
});

/** Every module of the art's code, its value and kind, from its symbol. */
export function artModuleMap(
  symbol: Pick<QRSymbol, "size" | "version" | "modules">,
): QRModuleMap {
  const { size, version, modules } = symbol;
  const dark = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    const row = modules[y] as boolean[];
    for (let x = 0; x < size; x++) dark[y * size + x] = row[x] ? 1 : 0;
  }
  return { size, dark, kinds: moduleKinds(version) };
}

/**
 * Where the server drew the code in a `side` px square image (the model
 * may have moved it a little: locateGrid finds it from here).
 */
export function expectedArtGrid(
  modules: number,
  mode: ArtMode,
  side = ART_IMAGE_SIZE,
): Omit<ModuleGrid, "fit"> {
  if (mode === "code") {
    const pitch = side / (modules + 2 * CODE_QUIET_ZONE_MODULES);
    const edge = CODE_QUIET_ZONE_MODULES * pitch;
    return { left: edge, top: edge, pitch };
  }
  // art-picture.ts paintGeometry, at ART_IMAGE_SIZE, scaled to `side`.
  const scale = side / ART_IMAGE_SIZE;
  const square = Math.round(SCENE_REGION.size * ART_IMAGE_SIZE);
  const place = (center: number) =>
    Math.min(
      Math.max(Math.round(center * ART_IMAGE_SIZE - square / 2), 0),
      ART_IMAGE_SIZE - square,
    );
  const pitch = square / (modules + 2 * SCENE_MARGIN_MODULES);
  return {
    left: (place(SCENE_REGION.x) + SCENE_MARGIN_MODULES * pitch) * scale,
    top: (place(SCENE_REGION.y) + SCENE_MARGIN_MODULES * pitch) * scale,
    pitch: pitch * scale,
  };
}

/** How the server's blend treated this mode's picture. */
export function blendStyleFor(mode: ArtMode | undefined): BlendStyle {
  return mode === "scene" || mode === "photo"
    ? SCENE_BLEND_STYLE
    : CODE_BLEND_STYLE;
}

// The plain code under an AI art image, the same size and in the same
// place: the module map rebuilt from the text (./module-map.ts) drawn on
// the grid where the art carries it (located again, as the print copy
// does). Shown by the art result's Plain code view, so people can see the
// art is a real code. Pure.

import { type DecodedImage, getQRSymbol } from "qrdx";
import type { ArtMode } from "@/components/sections/ai-art/config";
import {
  locateGrid,
  type ModuleGrid,
  type QRModuleMap,
} from "@/lib/ai/art-blend-core";
import {
  artModuleMap,
  artSymbolProps,
  blendStyleFor,
  expectedArtGrid,
} from "./module-map";

/** The art's module map, encoded with the page's QR library. */
export const plainModuleMap = (text: string): QRModuleMap =>
  artModuleMap(getQRSymbol(artSymbolProps(text)));

export interface PlainCodeLayout {
  /** The image's side, px: the drawing's viewBox */
  side: number;
  map: QRModuleMap;
  grid: Omit<ModuleGrid, "fit">;
}

/**
 * Where the art carries its code: the located grid, or where the server
 * drew it when the art doesn't follow the map well enough to locate.
 */
export function plainCodeLayout(
  pixels: DecodedImage,
  text: string,
  mode: ArtMode = "code",
): PlainCodeLayout {
  const map = plainModuleMap(text);
  const style = blendStyleFor(mode);
  const expected = expectedArtGrid(map.size, mode, pixels.width);
  const found = locateGrid(pixels, map, expected, { wide: style.wideSearch });
  const { left, top, pitch } = found.fit >= style.minFit ? found : expected;
  return { side: pixels.width, map, grid: { left, top, pitch } };
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * SVG path data for the dark modules on `grid`: one rectangle per run of
 * dark modules in a row.
 */
export function plainCodePath(
  map: QRModuleMap,
  grid: Omit<ModuleGrid, "fit">,
): string {
  const { size, dark } = map;
  const { left, top, pitch } = grid;
  const parts: string[] = [];
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (dark[y * size + x] !== 1) {
        x++;
        continue;
      }
      const start = x;
      while (x < size && dark[y * size + x] === 1) x++;
      parts.push(
        `M${round(left + start * pitch)} ${round(top + y * pitch)}h${round((x - start) * pitch)}v${round(pitch)}h${round(-(x - start) * pitch)}z`,
      );
    }
  }
  return parts.join("");
}

// The code's fixed parts drawn crisp again at print size: every module of
// the finders and their separators, the timing rows, the alignment patterns
// and the format information becomes a hard-edged square in its own colour
// (the median of its middle, kept on the right side of dark or light), with
// exact coverage at the grid's sub-pixel edges. The data modules, where the
// art is painted, stay as resampled. Pure pixel math.
//
// Why only these: the model draws them as flat blocks (the prompt asks for
// flat finder eyes), so a hard square is what they already are, only sharp;
// resampling had spread each edge over about 9 px at 3072 px. In
// scripts/ai/art-print-eval.ts this is what made zbarimg read every print
// copy at full size (resampling alone: 3 of 5).

import type { DecodedImage } from "qrdx";
import {
  type ModuleGrid,
  ModuleKind,
  type QRModuleMap,
} from "@/lib/ai/art-blend";

/**
 * Darkest a light module and lightest a dark one may be, as luma (0–255):
 * the least blend's limits for finders at full strength (art-blend.ts
 * limitsFor, anchors).
 */
export const CRISP_DARK_MAX = 0.2 * 255;
export const CRISP_LIGHT_MIN = 0.82 * 255;

const luma = (r: number, g: number, b: number) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b;

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[values.length >> 1] ?? 0;
}

/** A module's colour, moved to the right side of the limits if it isn't. */
export function crispColor(
  rgb: readonly [number, number, number],
  dark: boolean,
): [number, number, number] {
  let [r, g, b] = rgb;
  const l = luma(r, g, b);
  if (dark && l > CRISP_DARK_MAX) {
    const f = CRISP_DARK_MAX / l;
    r *= f;
    g *= f;
    b *= f;
  } else if (!dark && l < CRISP_LIGHT_MIN) {
    const k = (CRISP_LIGHT_MIN - l) / (255 - l);
    r += (255 - r) * k;
    g += (255 - g) * k;
    b += (255 - b) * k;
  }
  return [r, g, b];
}

/** `pixels` with every fixed-pattern module redrawn crisp. A new image. */
export function crispFixedPatterns(
  pixels: DecodedImage,
  map: QRModuleMap,
  grid: Omit<ModuleGrid, "fit">,
): DecodedImage {
  const { width, height } = pixels;
  const source = pixels.data;
  const data = new Uint8Array(source);
  const { size, dark, kinds } = map;
  const { pitch } = grid;
  const reds: number[] = [];
  const greens: number[] = [];
  const blues: number[] = [];
  for (let my = 0; my < size; my++) {
    for (let mx = 0; mx < size; mx++) {
      const m = my * size + mx;
      if (kinds[m] === ModuleKind.data) continue;
      const x0 = grid.left + mx * pitch;
      const y0 = grid.top + my * pitch;
      // Its colour: the median of its middle half, from the input.
      reds.length = 0;
      greens.length = 0;
      blues.length = 0;
      const top = Math.max(0, Math.floor(y0 + pitch * 0.25));
      const bottom = Math.min(height, Math.ceil(y0 + pitch * 0.75));
      const left = Math.max(0, Math.floor(x0 + pitch * 0.25));
      const right = Math.min(width, Math.ceil(x0 + pitch * 0.75));
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = (y * width + x) * 4;
          reds.push(source[i] as number);
          greens.push(source[i + 1] as number);
          blues.push(source[i + 2] as number);
        }
      }
      if (reds.length === 0) continue;
      const [r, g, b] = crispColor(
        [median(reds), median(greens), median(blues)],
        dark[m] === 1,
      );
      // The square, each pixel covered by its share of it.
      const x1 = x0 + pitch;
      const y1 = y0 + pitch;
      for (
        let y = Math.max(0, Math.floor(y0));
        y < Math.min(height, Math.ceil(y1));
        y++
      ) {
        const cy = Math.min(y + 1, y1) - Math.max(y, y0);
        for (
          let x = Math.max(0, Math.floor(x0));
          x < Math.min(width, Math.ceil(x1));
          x++
        ) {
          const cx = Math.min(x + 1, x1) - Math.max(x, x0);
          const c = Math.min(1, Math.max(0, cx * cy));
          if (c <= 0) continue;
          const i = (y * width + x) * 4;
          data[i] = Math.round((data[i] as number) * (1 - c) + r * c);
          data[i + 1] = Math.round((data[i + 1] as number) * (1 - c) + g * c);
          data[i + 2] = Math.round((data[i + 2] as number) * (1 - c) + b * c);
        }
      }
    }
  }
  return { width, height, data };
}

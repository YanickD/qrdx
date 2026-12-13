// The code's finders and alignment patterns drawn crisp again at print
// size: each ring of each pattern (a finder's light separator, dark ring,
// light ring and dark core; an alignment pattern's dark ring, light ring and
// dark centre) becomes a hard-edged band in one colour of its own (the
// median of its modules' middles, kept on the right side of dark or light),
// with exact coverage at the grid's sub-pixel edges. Everything else (the
// data modules, the timing rows and the format modules, where the art is
// painted) stays as resampled. Pure pixel math.
//
// Why only these: the model draws them as flat blocks (the prompt asks for
// flat finder eyes), so a hard band is what they already are, only sharp;
// resampling had spread each edge over about 9 px at 3072 px. One colour per
// ring, composited once per pattern, so no seam shows between its modules.
// In scripts/ai/art-print-eval.ts this is what made zbarimg read every print
// copy at full size (resampling alone: 3 of 5).

import type { DecodedImage } from "qrdx";
import {
  type ModuleGrid,
  ModuleKind,
  type QRModuleMap,
} from "@/lib/ai/art-blend-core";

/**
 * Lightest a dark band and darkest a light one may be, as luma (0–255): the
 * least blend's limits for finders at full strength (art-blend.ts limitsFor,
 * anchors).
 */
export const CRISP_DARK_MAX = 0.2 * 255;
export const CRISP_LIGHT_MIN = 0.82 * 255;

const luma = (r: number, g: number, b: number) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b;

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[values.length >> 1] ?? 0;
}

/** A band's colour, moved to the right side of the limits if it isn't. */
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

/** One finder or alignment pattern: its box and its rings, in modules. */
export interface FixedPattern {
  x0: number;
  y0: number;
  /** Modules across the box */
  side: number;
  /** Ring (0 outermost) of each module in the box, row by row; -1: none */
  ring: Int8Array;
}

/** Rings of a square of `side` modules, counted from its edge. */
function rings(side: number, within = side): Int8Array {
  const out = new Int8Array(within * within).fill(-1);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      out[y * within + x] = Math.min(x, y, side - 1 - x, side - 1 - y);
    }
  }
  return out;
}

/**
 * The finders (each with its separator: an 8 × 8 box at the corner, its
 * separator as ring 0) and the alignment patterns of `map`, found from its
 * module kinds.
 */
export function fixedPatterns(map: QRModuleMap): FixedPattern[] {
  const { size, kinds } = map;
  const patterns: FixedPattern[] = [];
  // Finders: 7 × 7 with a one-module separator on the two inner sides.
  const finder = (
    x0: number,
    y0: number,
    sepLeft: boolean,
    sepTop: boolean,
  ) => {
    const box = new Int8Array(64);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const fx = sepLeft ? x - 1 : x;
        const fy = sepTop ? y - 1 : y;
        box[y * 8 + x] =
          fx < 0 || fy < 0 || fx > 6 || fy > 6
            ? 0
            : // The 3 × 3 core is one ring.
              1 + Math.min(fx, fy, 6 - fx, 6 - fy, 2);
      }
    }
    patterns.push({ x0, y0, side: 8, ring: box });
  };
  finder(0, 0, false, false);
  finder(size - 8, 0, true, false);
  finder(0, size - 8, false, true);
  // Alignment patterns: 5 × 5 boxes of alignment modules, found by their
  // top-left corner.
  for (let y = 0; y + 5 <= size; y++) {
    for (let x = 0; x + 5 <= size; x++) {
      const at = (dx: number, dy: number) =>
        kinds[(y + dy) * size + x + dx] === ModuleKind.alignment;
      const left = x === 0 || !at(-1, 0);
      const top = y === 0 || !at(0, -1);
      if (at(0, 0) && left && top && at(4, 4)) {
        patterns.push({ x0: x, y0: y, side: 5, ring: rings(5) });
        x += 4;
      }
    }
  }
  return patterns;
}

/** `pixels` with every finder and alignment pattern redrawn crisp. A new image. */
export function crispFixedPatterns(
  pixels: DecodedImage,
  map: QRModuleMap,
  grid: Omit<ModuleGrid, "fit">,
): DecodedImage {
  const { width, height } = pixels;
  const source = pixels.data;
  const data = new Uint8Array(source);
  const { size, dark } = map;
  const { pitch } = grid;

  for (const pattern of fixedPatterns(map)) {
    const ringCount = Math.max(...pattern.ring) + 1;
    // Each ring's colour: medians over its modules' middle halves.
    const samples = Array.from({ length: ringCount }, () => ({
      r: [] as number[],
      g: [] as number[],
      b: [] as number[],
      dark: false,
    }));
    for (let my = 0; my < pattern.side; my++) {
      for (let mx = 0; mx < pattern.side; mx++) {
        const ring = pattern.ring[my * pattern.side + mx] as number;
        if (ring < 0) continue;
        const gx = pattern.x0 + mx;
        const gy = pattern.y0 + my;
        const sample = samples[ring] as (typeof samples)[number];
        sample.dark = dark[gy * size + gx] === 1;
        const x0 = grid.left + gx * pitch;
        const y0 = grid.top + gy * pitch;
        for (
          let y = Math.max(0, Math.floor(y0 + pitch * 0.25));
          y < Math.min(height, Math.ceil(y0 + pitch * 0.75));
          y++
        ) {
          for (
            let x = Math.max(0, Math.floor(x0 + pitch * 0.25));
            x < Math.min(width, Math.ceil(x0 + pitch * 0.75));
            x++
          ) {
            const i = (y * width + x) * 4;
            sample.r.push(source[i] as number);
            sample.g.push(source[i + 1] as number);
            sample.b.push(source[i + 2] as number);
          }
        }
      }
    }
    const colors = samples.map((s) =>
      s.r.length
        ? crispColor([median(s.r), median(s.g), median(s.b)], s.dark)
        : null,
    );

    // Coverage and colour summed over the pattern's box, then one blend.
    const left = grid.left + pattern.x0 * pitch;
    const top = grid.top + pattern.y0 * pitch;
    const span = pattern.side * pitch;
    const bx0 = Math.max(0, Math.floor(left));
    const by0 = Math.max(0, Math.floor(top));
    const bx1 = Math.min(width, Math.ceil(left + span));
    const by1 = Math.min(height, Math.ceil(top + span));
    const bw = bx1 - bx0;
    if (bw <= 0 || by1 <= by0) continue;
    const cover = new Float32Array(bw * (by1 - by0));
    const sum = new Float32Array(bw * (by1 - by0) * 3);
    for (let my = 0; my < pattern.side; my++) {
      for (let mx = 0; mx < pattern.side; mx++) {
        const ring = pattern.ring[my * pattern.side + mx] as number;
        const color = ring < 0 ? null : colors[ring];
        if (!color) continue;
        const x0 = left + mx * pitch;
        const y0 = top + my * pitch;
        const x1 = x0 + pitch;
        const y1 = y0 + pitch;
        for (
          let y = Math.max(by0, Math.floor(y0));
          y < Math.min(by1, Math.ceil(y1));
          y++
        ) {
          const cy = Math.min(y + 1, y1) - Math.max(y, y0);
          for (
            let x = Math.max(bx0, Math.floor(x0));
            x < Math.min(bx1, Math.ceil(x1));
            x++
          ) {
            const c = (Math.min(x + 1, x1) - Math.max(x, x0)) * cy;
            if (c <= 0) continue;
            const k = (y - by0) * bw + (x - bx0);
            cover[k] = (cover[k] as number) + c;
            sum[k * 3] = (sum[k * 3] as number) + color[0] * c;
            sum[k * 3 + 1] = (sum[k * 3 + 1] as number) + color[1] * c;
            sum[k * 3 + 2] = (sum[k * 3 + 2] as number) + color[2] * c;
          }
        }
      }
    }
    for (let y = by0; y < by1; y++) {
      for (let x = bx0; x < bx1; x++) {
        const k = (y - by0) * bw + (x - bx0);
        const c = Math.min(1, cover[k] as number);
        if (c <= 0) continue;
        const total = cover[k] as number;
        const i = (y * width + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const painted = (sum[k * 3 + ch] as number) / total;
          data[i + ch] = Math.round(
            (source[i + ch] as number) * (1 - c) + painted * c,
          );
        }
      }
    }
  }
  return { width, height, data };
}

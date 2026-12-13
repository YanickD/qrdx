// The least blend: the smallest change to the art model's image that makes it
// scan, found by a search over one strength (0 = the image as drawn, 1 = every
// module forced to its value). Pure pixel math, so tests run it on fake images.
//
// Why images that look scannable fail: in the eval, the models kept 96–100% of
// the modules right, yet jsQR found no code in any of them. jsQR (a port of
// ZXing's detector) ranks finder candidates by an absolute pixel error and
// only tries its best triple, so at 1024 px the real 23 px-module finders,
// carrying the scene's texture and ragged edges, lose to small finder-like
// clusters of texture inside the code. And under the phone-camera model, a
// scene painted into the quiet zone swallows the finders' outer ring. So the
// blend works in this order:
// 1. Register the module grid where the model drew it (models move or scale
//    the code by a few percent), against the control's module map.
// 2. At strength s, push each module's pixels toward its value just past
//    luma limits that tighten with s (function patterns and the quiet zone
//    twice as fast as data), covering more of each data module as s grows.
// 3. Clean the function patterns and quiet zone (and, near the top of the
//    range, the data modules) in the binarizer's own terms: reproduce jsQR's
//    HybridBinarizer thresholds and nudge only the pixels it would read
//    wrong just across their threshold.
// The caller keeps the delivery gate: only images scanQRPixels decodes are
// delivered, and the search asks for more than the gate (a smaller code too).

import { type DecodedImage, PIXEL_SCAN_SIZES, scanQRPixels } from "qrdx";
import {
  type BlendStyle,
  CODE_BLEND_STYLE,
  correctArt,
  type LeastBlendBounds,
  locateGrid,
  type ModuleGrid,
  type PixelScan,
  type QRModuleMap,
} from "./art-blend-core";

// The pure half lives in ./art-blend-core.ts (it runs in the browser too).
export {
  type BlendStyle,
  CODE_BLEND_STYLE,
  correctArt,
  encodePng,
  type LeastBlendBounds,
  leastBlendBounds,
  locateGrid,
  MIN_GRID_FIT,
  type ModuleGrid,
  ModuleKind,
  moduleKinds,
  type PixelScan,
  type QRModuleMap,
  readModuleMap,
  SCENE_BLEND_STYLE,
} from "./art-blend-core";

// ── Search ─────────────────────────────────────────────────────────────────

/**
 * Code widths (px) the search's scan check reads through the camera model:
 * the delivery gate's own sizes plus a smaller one, so a delivered image
 * isn't merely on the edge of scanning.
 */
export const LEAST_BLEND_SCAN_SIZES: readonly number[] = [
  200,
  ...PIXEL_SCAN_SIZES,
];

export const scanPixels: PixelScan = async (pixels, text, sizes) =>
  (await scanQRPixels(pixels, text, { sizes })).passed;

/** Strengths tried, as a share of the floor-to-cap range, before bisecting. */
const LADDER = [0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 1];
const BISECT_STEPS = 2;

export interface LeastBlend {
  pixels: DecodedImage;
  /** 0–1 */
  strength: number;
  grid: ModuleGrid;
  /** Strengths scan-checked */
  tries: number;
}

/**
 * The lowest strength in `bounds` whose corrected image passes `scan`, or
 * null (also, without scanning, when the model's grid fits worse than
 * MIN_GRID_FIT). Climbs a ladder of strengths, then bisects between the last
 * failure and the first success. Stops early at `deadline` (a Date.now()
 * time) or when `signal` aborts.
 */
export async function findLeastBlend({
  pixels,
  text,
  map,
  expected,
  bounds,
  scan = scanPixels,
  deadline = Number.POSITIVE_INFINITY,
  signal,
  style = CODE_BLEND_STYLE,
}: {
  pixels: DecodedImage;
  text: string;
  map: QRModuleMap;
  /** Where the control image has the code; the model's grid is found near it */
  expected: Omit<ModuleGrid, "fit">;
  bounds: LeastBlendBounds;
  scan?: PixelScan;
  deadline?: number;
  signal?: AbortSignal;
  /** How the picture around the code is treated (scenes and photos differ) */
  style?: BlendStyle;
}): Promise<LeastBlend | null> {
  const grid = locateGrid(pixels, map, expected, { wide: style.wideSearch });
  if (grid.fit < style.minFit) return null;
  const { floor, cap } = bounds;
  let tries = 0;
  const attempt = async (strength: number) => {
    signal?.throwIfAborted();
    tries++;
    const corrected = correctArt(pixels, map, grid, strength, style);
    return (await scan(corrected, text, LEAST_BLEND_SCAN_SIZES))
      ? corrected
      : null;
  };
  const strengths = [
    ...(floor > 0 ? [floor] : []),
    ...LADDER.map((t) => floor + (cap - floor) * t),
  ].filter((s, i, all) => s > 0 && s <= cap && all.indexOf(s) === i);

  let below = floor;
  let found: { strength: number; pixels: DecodedImage } | null = null;
  for (const strength of strengths) {
    if (Date.now() > deadline) break;
    const corrected = await attempt(strength);
    if (corrected) {
      found = { strength, pixels: corrected };
      break;
    }
    below = strength;
  }
  if (!found) return null;
  let best: { strength: number; pixels: DecodedImage } = found;
  for (let step = 0; step < BISECT_STEPS; step++) {
    if (Date.now() > deadline) break;
    const mid: number = (below + best.strength) / 2;
    if (mid <= 0 || best.strength - mid < 0.01) break;
    const corrected = await attempt(mid);
    if (corrected) best = { strength: mid, pixels: corrected };
    else below = mid;
  }
  return {
    pixels: best.pixels,
    strength: Math.round(best.strength * 1000) / 1000,
    grid,
    tries,
  };
}

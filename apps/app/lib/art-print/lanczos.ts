// Lanczos-3 resampling of RGBA pixels, in plain TypeScript so the print copy
// is made the same way in the browser, in Node and in tests (a canvas's
// "high" smoothing differs from browser to browser). Shrinking, it matches
// sharp's lanczos3 within about 2 levels in 255 (tests/lib/art-print.test.ts).
// Enlarging, sharp uses an interpolator of its own instead of the kernel; on
// real art the two differ by 1.6 to 2.4 levels on average
// (scripts/ai/art-print-eval.ts).

import type { DecodedImage } from "qrdx/core";

const LOBES = 3;

const sinc = (x: number) => {
  if (x === 0) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
};

/** The Lanczos-3 kernel at `x` (0 outside ±3). */
export function lanczos3(x: number): number {
  const ax = Math.abs(x);
  return ax < LOBES ? sinc(x) * sinc(x / LOBES) : 0;
}

interface Taps {
  /** First source index of each output index */
  first: Int32Array;
  /** Taps per output index (the same for all) */
  count: number;
  /** count weights per output index, normalised to sum 1 */
  weights: Float32Array;
}

/**
 * The source pixels and weights behind each of `to` output pixels along an
 * axis of `from` pixels. Pixel centers line up (as in libvips and canvas);
 * when shrinking, the kernel widens with the scale so it averages.
 */
function taps(from: number, to: number): Taps {
  const scale = to / from;
  const support = scale < 1 ? LOBES / scale : LOBES;
  const stretch = scale < 1 ? scale : 1;
  const count = Math.ceil(support) * 2 + 1;
  const first = new Int32Array(to);
  const weights = new Float32Array(to * count);
  for (let o = 0; o < to; o++) {
    const center = (o + 0.5) / scale - 0.5;
    const start = Math.floor(center - support) + 1;
    first[o] = start;
    let sum = 0;
    for (let k = 0; k < count; k++) {
      const w = lanczos3((start + k - center) * stretch);
      weights[o * count + k] = w;
      sum += w;
    }
    for (let k = 0; k < count; k++) weights[o * count + k] /= sum;
  }
  return { first, count, weights };
}

const clampByte = (v: number) => (v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v));

/**
 * `source` resampled to `width` × `height` with Lanczos-3, edges clamped.
 * The result is opaque (art is): alpha is set to 255.
 */
export function resizeLanczos(
  source: DecodedImage,
  width: number,
  height: number,
): DecodedImage {
  const { width: sw, height: sh, data } = source;
  if (!(width > 0 && height > 0 && sw > 0 && sh > 0)) {
    throw new Error("Sizes must be positive");
  }
  // Across first, into a float buffer of sh rows × width columns, RGB only.
  const across = taps(sw, width);
  const mid = new Float32Array(sh * width * 3);
  for (let y = 0; y < sh; y++) {
    const row = y * sw * 4;
    for (let x = 0; x < width; x++) {
      const start = across.first[x] as number;
      const base = x * across.count;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < across.count; k++) {
        const sx = Math.min(sw - 1, Math.max(0, start + k));
        const w = across.weights[base + k] as number;
        const i = row + sx * 4;
        r += (data[i] as number) * w;
        g += (data[i + 1] as number) * w;
        b += (data[i + 2] as number) * w;
      }
      const o = (y * width + x) * 3;
      mid[o] = r;
      mid[o + 1] = g;
      mid[o + 2] = b;
    }
  }
  // Then down.
  const down = taps(sh, height);
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = down.first[y] as number;
    const base = y * down.count;
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < down.count; k++) {
        const sy = Math.min(sh - 1, Math.max(0, start + k));
        const w = down.weights[base + k] as number;
        const i = (sy * width + x) * 3;
        r += (mid[i] as number) * w;
        g += (mid[i + 1] as number) * w;
        b += (mid[i + 2] as number) * w;
      }
      const o = (y * width + x) * 4;
      out[o] = clampByte(r);
      out[o + 1] = clampByte(g);
      out[o + 2] = clampByte(b);
      out[o + 3] = 255;
    }
  }
  return { width, height, data: out };
}

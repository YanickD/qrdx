// Puts a code picture onto a scene picture, pixel by pixel: every scene pixel
// inside the code's four corners looks back through the inverse projective
// map (./homography.ts) at the code, so straight edges stay straight, and the
// code is laid on like ink on the surface (a multiply): white leaves the
// surface as it is, dark modules darken it but keep a little of its light, so
// the code takes the paper's lighting, shading and grain. Pure, on plain RGBA
// buffers, so the browser (canvas ImageData) and Node (sharp's raw output,
// in the tests) composite the same way.

import {
  invert,
  type Point,
  type Quad,
  quadBounds,
  rectToQuad,
} from "./homography";

/** An RGBA picture, 4 bytes a pixel, rows from the top, not premultiplied. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

/**
 * How much of the surface's light the darkest ink takes away: 0.92 leaves 8%,
 * so black modules on a lit card read as printed ink, not a hole.
 */
export const INK_STRENGTH = 0.92;

/** Samples per pixel along each side (3 × 3), so module edges stay smooth. */
export const SAMPLES = 3;

/** A picture half the size, each pixel the average of four (alpha-weighted). */
export function halve(source: Pixels): Pixels {
  const width = Math.max(1, Math.floor(source.width / 2));
  const height = Math.max(1, Math.floor(source.height / 2));
  const data = new Uint8ClampedArray(width * height * 4);
  const src = source.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let dy = 0; dy < 2; dy++) {
        const sy = Math.min(source.height - 1, y * 2 + dy);
        for (let dx = 0; dx < 2; dx++) {
          const sx = Math.min(source.width - 1, x * 2 + dx);
          const i = (sy * source.width + sx) * 4;
          const alpha = src[i + 3];
          r += src[i] * alpha;
          g += src[i + 1] * alpha;
          b += src[i + 2] * alpha;
          a += alpha;
        }
      }
      const o = (y * width + x) * 4;
      if (a > 0) {
        data[o] = r / a;
        data[o + 1] = g / a;
        data[o + 2] = b / a;
      }
      data[o + 3] = a / 4;
    }
  }
  return { width, height, data };
}

const edge = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot(bx - ax, by - ay);

/**
 * The code picture at about the size it lands at (never under it): sampling
 * a picture several times bigger than its spot skips modules.
 */
function sized(code: Pixels, quad: Quad): Pixels {
  const across = Math.max(edge(quad[0], quad[1]), edge(quad[3], quad[2]));
  const down = Math.max(edge(quad[0], quad[3]), edge(quad[1], quad[2]));
  let picture = code;
  while (
    picture.width / 2 >= across * 1.5 &&
    picture.height / 2 >= down * 1.5 &&
    picture.width >= 4 &&
    picture.height >= 4
  ) {
    picture = halve(picture);
  }
  return picture;
}

/**
 * Lays `code` onto `scene` (changed in place) with its corners on `quad`, in
 * the scene's pixels: top left, top right, bottom right, bottom left of the
 * code picture. Transparent parts of the code leave the surface alone.
 */
export function compositeCode(
  scene: Pixels,
  code: Pixels,
  quad: Quad,
  { ink = INK_STRENGTH, samples = SAMPLES } = {},
): void {
  const picture = sized(code, quad);
  const { width: cw, height: ch, data: cd } = picture;
  const back = invert(rectToQuad(cw, ch, quad));
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = back;
  const { x0, y0, x1, y1 } = quadBounds(quad, scene.width, scene.height);
  const sd = scene.data;
  const perPixel = samples * samples;
  const step = 1 / samples;

  // What a sample of the code does to the surface, per channel: 1 leaves it
  // as it is, lower darkens it. Bilinear, on premultiplied colour.
  const keep = [0, 0, 0];
  const sample = (u: number, v: number) => {
    const fx = u - 0.5;
    const fy = v - 0.5;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    let alpha = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let k = 0; k < 4; k++) {
      const sx = Math.min(cw - 1, Math.max(0, ix + (k & 1)));
      const sy = Math.min(ch - 1, Math.max(0, iy + (k >> 1)));
      const weight = (k & 1 ? tx : 1 - tx) * (k >> 1 ? ty : 1 - ty);
      if (weight === 0) continue;
      const i = (sy * cw + sx) * 4;
      const a = (cd[i + 3] / 255) * weight;
      alpha += a;
      r += cd[i] * a;
      g += cd[i + 1] * a;
      b += cd[i + 2] * a;
    }
    // 1 − ink × alpha × (1 − colour): white or clear keeps the surface.
    keep[0] = 1 - ink * (alpha - r / 255);
    keep[1] = 1 - ink * (alpha - g / 255);
    keep[2] = 1 - ink * (alpha - b / 255);
  };

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      let kr = 0;
      let kg = 0;
      let kb = 0;
      let inside = 0;
      for (let j = 0; j < samples; j++) {
        const py = y + (j + 0.5) * step;
        for (let i = 0; i < samples; i++) {
          const px = x + (i + 0.5) * step;
          const w = m6 * px + m7 * py + m8;
          const u = (m0 * px + m1 * py + m2) / w;
          const v = (m3 * px + m4 * py + m5) / w;
          if (u < 0 || v < 0 || u >= cw || v >= ch || !(w > 0)) {
            kr += 1;
            kg += 1;
            kb += 1;
            continue;
          }
          inside++;
          sample(u, v);
          kr += keep[0];
          kg += keep[1];
          kb += keep[2];
        }
      }
      if (inside === 0) continue;
      const o = (y * scene.width + x) * 4;
      sd[o] = Math.round(sd[o] * (kr / perPixel));
      sd[o + 1] = Math.round(sd[o + 1] * (kg / perPixel));
      sd[o + 2] = Math.round(sd[o + 2] * (kb / perPixel));
    }
  }
}

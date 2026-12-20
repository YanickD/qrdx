import * as THREE from "three";
import type { Effect } from "../effects";
import { finderOrigins, functionMask } from "../qr-layout";
import { createRandom } from "../random";
import { paintTexture } from "./parts";

/**
 * The organic scenes' shared part (seasons.ts): foliage made of small cards
 * with a painted leaf or blossom spray on each, cut out by its alpha, lit
 * as one soft body; grass blades; bark; paving that carries the code's
 * colour only as it faces you; and the calm things in the air.
 *
 * Seen from straight above such a scene is a plain code: every dark module
 * one flat tile in a natural tone of its family, every light module the
 * cream floor. At an angle the tiles pale to stone and every foliage card
 * rises from its own module to its place in the crown. Nothing is loaded:
 * every picture is painted on a canvas when the scene is built.
 */

/** The floor: warm cream. */
export const CREAM = 0xf7_f1_e3;
/** The lightest a dark module's tile may be (sRGB lightness, two measures). */
export const TILE_MAX = 0.3;
/** The lightest a small fleck on a dark module may be. */
export const FLECK_MAX = 0.38;

const toSrgb = (v: number) =>
  v <= 0.003_130_8 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

/** A colour's lightness as a camera sees it (sRGB, 0 to 1). */
export const lightnessOf = (c: THREE.Color) =>
  0.299 * toSrgb(c.r) + 0.587 * toSrgb(c.g) + 0.114 * toSrgb(c.b);

/** A colour's grey as decoders weigh it (green counts for more). */
const greyOf = (c: THREE.Color) =>
  0.2126 * toSrgb(c.r) + 0.7152 * toSrgb(c.g) + 0.0722 * toSrgb(c.b);

/** The hue kept, deepened until it reads as dark by both measures. */
export function deepen(colour: THREE.Color, max: number): THREE.Color {
  for (
    let i = 0;
    i < 120 && (lightnessOf(colour) > max || greyOf(colour) > max + 0.01);
    i++
  ) {
    colour.multiplyScalar(0.975);
  }
  return colour;
}

export const smoothStep = (from: number, to: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/** A steady number from 0 to 1 for a module. */
export const speck = (x: number, y: number, seed: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43_758.545_3;
  return v - Math.floor(v);
};

const grey = (tone: number) => {
  const v = Math.round(Math.min(255, Math.max(0, tone)));
  return `rgb(${v},${v},${v})`;
};

/** A small seeded generator for the painters (the same picture every time). */
const painterRandom = (seed: number) => createRandom(seed * 7919 + 13);

/** How many pictures every foliage atlas holds, side by side. */
export const PICTURES = 4;
const S = 256;

function atlas(
  draw: (
    context: CanvasRenderingContext2D,
    picture: number,
    random: () => number,
  ) => void,
  width = S,
  height = S,
): THREE.CanvasTexture {
  const texture = paintTexture(width * PICTURES, height, (context) => {
    context.clearRect(0, 0, width * PICTURES, height);
    for (let picture = 0; picture < PICTURES; picture++) {
      context.save();
      context.translate(picture * width, 0);
      // Kept inside its own part of the atlas, with a clear margin
      context.beginPath();
      context.rect(3, 3, width - 6, height - 6);
      context.clip();
      draw(context, picture, painterRandom(picture + 1));
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** One open blossom: five rounded petals, lighter at their tips, round a deeper heart. */
function blossom(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  turn: number,
  tone: number,
) {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  // The shade it throws on what lies under it
  context.fillStyle = "rgba(168,150,160,0.34)";
  context.beginPath();
  context.arc(2, 3, radius * 1.02, 0, Math.PI * 2);
  context.fill();
  for (let k = 0; k < 5; k++) {
    context.save();
    context.rotate((k / 5) * Math.PI * 2);
    const petal = context.createLinearGradient(0, 0, 0, -radius);
    petal.addColorStop(0, grey(tone - 30));
    petal.addColorStop(0.45, grey(tone - 8));
    petal.addColorStop(1, grey(tone + 8));
    context.fillStyle = petal;
    context.beginPath();
    context.moveTo(0, -radius * 0.08);
    context.bezierCurveTo(
      -radius * 0.62,
      -radius * 0.3,
      -radius * 0.5,
      -radius * 1.02,
      0,
      -radius * 0.9,
    );
    context.bezierCurveTo(
      radius * 0.5,
      -radius * 1.02,
      radius * 0.62,
      -radius * 0.3,
      0,
      -radius * 0.08,
    );
    context.fill();
    context.restore();
  }
  // The heart: deeper, with a few pale stamens
  const heart = context.createRadialGradient(0, 0, 0, 0, 0, radius * 0.34);
  heart.addColorStop(0, "rgba(236,150,172,0.9)");
  heart.addColorStop(1, "rgba(236,150,172,0)");
  context.fillStyle = heart;
  context.beginPath();
  context.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgb(255,236,190)";
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.6;
    context.beginPath();
    context.arc(
      Math.cos(a) * radius * 0.16,
      Math.sin(a) * radius * 0.16,
      Math.max(1.2, radius * 0.045),
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  context.restore();
}

/** A leaf from (x, y) towards `angle`: a lit half, a shaded half, a pale midrib, over its own shade. */
function leaf(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  long: number,
  wide: number,
  tone: number,
) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = "rgba(40,48,30,0.6)";
  context.beginPath();
  context.moveTo(-2, 2);
  context.quadraticCurveTo(long * 0.42, wide + 6, long + 3, 3);
  context.quadraticCurveTo(long * 0.42, -wide - 2, -2, 2);
  context.fill();
  context.fillStyle = grey(tone - 58);
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(long * 0.4, wide, long, 0);
  context.closePath();
  context.fill();
  const lit = context.createLinearGradient(0, 0, long, 0);
  lit.addColorStop(0, grey(tone - 22));
  lit.addColorStop(1, grey(tone + 14));
  context.fillStyle = lit;
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(long * 0.4, -wide, long, 0);
  context.closePath();
  context.fill();
  context.strokeStyle = grey(tone + 30);
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(2, 0);
  context.lineTo(long * 0.94, 0);
  context.stroke();
  context.restore();
}

/** A spray of leaves on a twig, from the card's foot up: the pictures differ in how they spread. */
function spray(
  context: CanvasRenderingContext2D,
  random: () => number,
  {
    long,
    pairs,
    splay,
    wide,
  }: { long: number; pairs: number; splay: number; wide: number },
) {
  const gap = 176 / pairs;
  const lean = (random() - 0.5) * 0.3;
  const at = (i: number): [number, number] => [
    128 + Math.sin(lean) * (244 - (236 - i * gap)) + Math.sin(i * 1.3) * 5,
    236 - i * gap,
  ];
  context.strokeStyle = grey(84);
  context.lineWidth = 5;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(...at(0));
  for (let i = 1; i <= pairs; i++) context.lineTo(...at(i));
  context.stroke();
  for (let i = 0; i < pairs; i++) {
    const [x, y] = at(i + 0.35);
    const height = i / Math.max(1, pairs - 1);
    for (const side of [-1, 1]) {
      const reach = long * (1 - 0.3 * height) * (0.82 + random() * 0.32);
      leaf(
        context,
        x,
        y + (random() - 0.5) * 8,
        -Math.PI / 2 + lean + side * (splay + (random() - 0.5) * 0.36),
        reach,
        wide * (0.85 + random() * 0.3),
        172 + height * 52 + random() * 26 + (side < 0 ? 12 : 0),
      );
    }
  }
  const [x, y] = at(pairs);
  leaf(context, x, y + 8, -Math.PI / 2 + lean, long * 0.78, wide, 238);
}

/**
 * Blossom: three pictures of open blossoms crowded on a twig's end (many
 * small, a few large, a loose handful with buds) and one of young leaves.
 */
export function blossomAtlas(): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    if (picture === 3) {
      spray(context, random, { long: 74, pairs: 4, splay: 0.92, wide: 21 });
      return;
    }
    const count = [13, 6, 9][picture] as number;
    const size = [31, 46, 36][picture] as number;
    const spread = [78, 62, 84][picture] as number;
    // Buds first, under the blossoms
    for (let k = 0; k < 5; k++) {
      const a = random() * Math.PI * 2;
      const d = spread * (0.75 + random() * 0.4);
      context.fillStyle = grey(168 + random() * 30);
      context.beginPath();
      context.ellipse(
        128 + Math.cos(a) * d,
        128 + Math.sin(a) * d,
        7,
        10,
        a,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    // From the rim inwards, so the middle ones lie on top
    const spots: [number, number, number][] = [];
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 * 1.618 + random() * 0.8;
      const d = spread * Math.sqrt((k + 0.6) / count) * (0.86 + random() * 0.2);
      spots.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d, d]);
    }
    spots.sort((p, q) => q[2] - p[2]);
    for (const [x, y, d] of spots) {
      blossom(
        context,
        x,
        y,
        size * (0.8 + random() * 0.36),
        random() * Math.PI * 2,
        236 - 26 * (d / spread) + random() * 14,
      );
    }
  });
}

/** Leaves: four sprays (long and narrow, broad, loose, a short fan). */
export function leafAtlas(broad = false): THREE.CanvasTexture {
  const sprays = broad
    ? [
        { long: 78, pairs: 4, splay: 0.94, wide: 34 },
        { long: 88, pairs: 3, splay: 1.08, wide: 40 },
        { long: 72, pairs: 4, splay: 0.8, wide: 31 },
        { long: 92, pairs: 3, splay: 1.2, wide: 38 },
      ]
    : [
        { long: 84, pairs: 5, splay: 0.86, wide: 24 },
        { long: 92, pairs: 4, splay: 1.02, wide: 29 },
        { long: 76, pairs: 5, splay: 0.74, wide: 22 },
        { long: 96, pairs: 3, splay: 1.16, wide: 30 },
      ];
  return atlas((context, picture, random) => {
    spray(context, random, sprays[picture] as (typeof sprays)[number]);
  });
}

/** The shapes a single-leaf card can carry. */
export type LeafShape = "maple" | "oak" | "oval";

/** How a single-leaf card is painted (CSS colours; the card's own tone multiplies them). */
export interface LeafPaint {
  /** Its colour by the stem: the deeper end of its gradient */
  heart: string;
  shape: LeafShape;
  /** Its colour at the lobes' tips: the paler end */
  tip: string;
  /** A few small dots round the heart (a blossom leaf's stamens); none if left out */
  dots?: string;
  /** Its veins, drawn thin over the blade; none if left out */
  vein?: string;
}

/** A leaf's outline in a 256 square, stem at the foot: points round it, and where its tips are. */
function leafOutline(
  shape: LeafShape,
  picture: number,
  random: () => number,
): { centre: [number, number]; points: [number, number][]; tips: [number, number][] } {
  const points: [number, number][] = [];
  const tips: [number, number][] = [];
  if (shape === "maple") {
    // Five pointed lobes round a middle a little above the card's centre,
    // the top three long, the two by the stem short; fine teeth on the lobes
    const centre: [number, number] = [128, 136];
    const reach = 112 - picture * 3;
    const lobes = [
      { a: 0, long: 1, wide: 0.62 },
      { a: 0.98 + picture * 0.04, long: 0.92, wide: 0.6 },
      { a: -0.98 - picture * 0.04, long: 0.9, wide: 0.6 },
      { a: 2.02, long: 0.6, wide: 0.5 },
      { a: -2.02, long: 0.58, wide: 0.5 },
    ].map((lobe) => ({
      ...lobe,
      a: lobe.a + (random() - 0.5) * 0.12,
      long: lobe.long * (0.92 + random() * 0.12),
    }));
    for (let k = 0; k < 220; k++) {
      const a = -Math.PI + (k / 220) * Math.PI * 2;
      let lobe = 0;
      for (const { a: at, long, wide } of lobes) {
        let d = Math.abs(a - at);
        d = Math.min(d, Math.PI * 2 - d);
        lobe = Math.max(lobe, long * Math.max(0, 1 - d / wide) ** 1.25);
      }
      // A notch where the stem meets the blade
      const stem = Math.max(0, 1 - (Math.PI - Math.abs(a)) / 0.4);
      const teeth = lobe > 0.25 ? 0.035 * ((k * 0.37) % 1) : 0;
      const r = reach * (0.34 + 0.66 * lobe + teeth) * (1 - 0.6 * stem);
      points.push([centre[0] + Math.sin(a) * r, centre[1] - Math.cos(a) * r]);
    }
    for (const { a, long } of lobes) {
      const r = reach * (0.34 + 0.66 * long);
      tips.push([centre[0] + Math.sin(a) * r, centre[1] - Math.cos(a) * r]);
    }
    return { centre, points, tips };
  }
  // A blade from the stem (y 226) to its tip (y 12): smooth for the oval,
  // in rounded lobes for the oak
  const foot = 226;
  const length = 212;
  const wide = (shape === "oval" ? 74 : 86) * (0.86 + picture * 0.06);
  const lobes = 4 + (picture % 2);
  const lean = (random() - 0.5) * 10;
  const halfWidth = (v: number) => {
    const body = Math.sin(Math.PI * Math.min(1, 0.04 + v * 0.98)) ** 0.85;
    const swell = shape === "oval" ? 1 - 0.25 * v : 1 - 0.15 * v;
    if (shape === "oval") return wide * body * swell;
    const lobe = 0.58 + 0.42 * Math.abs(Math.sin(v * Math.PI * lobes)) ** 0.55;
    return wide * body * swell * lobe;
  };
  const steps = 90;
  for (let k = 0; k <= steps; k++) {
    const v = k / steps;
    points.push([128 + halfWidth(v) + lean * v, foot - v * length]);
  }
  for (let k = steps; k >= 0; k--) {
    const v = k / steps;
    points.push([128 - halfWidth(v) + lean * v, foot - v * length]);
  }
  tips.push([128 + lean, foot - length]);
  if (shape === "oak") {
    for (let k = 0; k < lobes; k++) {
      const v = (k + 0.5) / lobes;
      for (const side of [-1, 1]) {
        tips.push([128 + side * halfWidth(v) + lean * v, foot - v * length]);
      }
    }
  }
  return { centre: [128, foot - length * 0.35], points, tips };
}

/**
 * Single large leaves, one to a card, four pictures: a five-lobed maple, an
 * oak's rounded lobes or a plain oval with its midrib. Each is deeper by
 * its stem and paler to its tips (a soft gradient from `heart` to `tip`),
 * with its stem at the card's foot. Paint the colours you want to see on a
 * lit leaf; the card's own tone (its place in the crown) multiplies them.
 */
export function leafCardAtlas(paint: LeafPaint): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    const { centre, points, tips } = leafOutline(paint.shape, picture, random);
    // The stem, from the card's foot into the blade
    context.strokeStyle = paint.heart;
    context.lineCap = "round";
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(128, 252);
    context.lineTo(centre[0], Math.min(232, centre[1] + 70));
    context.stroke();
    context.beginPath();
    for (const [k, [x, y]] of points.entries()) {
      if (k === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    const fill =
      paint.shape === "maple"
        ? context.createRadialGradient(
            centre[0],
            centre[1] + 28,
            4,
            centre[0],
            centre[1],
            118,
          )
        : context.createLinearGradient(128, 228, 128, 12);
    fill.addColorStop(0, paint.heart);
    fill.addColorStop(paint.shape === "maple" ? 0.18 : 0.2, paint.heart);
    fill.addColorStop(paint.shape === "maple" ? 0.62 : 1, paint.tip);
    fill.addColorStop(1, paint.tip);
    context.fillStyle = fill;
    context.fill();
    context.save();
    context.clip();
    if (paint.shape !== "maple") {
      // One half of the blade a shade deeper, as it folds along its midrib
      context.fillStyle = "rgba(0,0,0,0.07)";
      context.fillRect(0, 0, 128, 256);
    }
    if (paint.vein) {
      context.strokeStyle = paint.vein;
      context.globalAlpha = 0.55;
      context.lineWidth = 2.4;
      const from: [number, number] =
        paint.shape === "maple" ? [centre[0], centre[1] + 30] : [128, 226];
      for (const [x, y] of tips) {
        context.beginPath();
        context.moveTo(...from);
        context.quadraticCurveTo(
          (from[0] + x) / 2 + (random() - 0.5) * 8,
          (from[1] + y) / 2,
          x,
          y,
        );
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    context.restore();
    if (paint.dots) {
      context.fillStyle = paint.dots;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + random() * 0.5;
        const d = 7 + random() * 9;
        context.beginPath();
        context.arc(
          centre[0] + Math.cos(a) * d,
          centre[1] + 14 + Math.sin(a) * d,
          2.6,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  });
}

/**
 * A fir's bough: four sprays of needles, from the card's foot up. A stem
 * with side twigs, each lined with short needles on both sides, the ones
 * nearer the tip lighter.
 */
export function needleAtlas(): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    context.lineCap = "round";
    const twig = (
      x0: number,
      y0: number,
      angle: number,
      long: number,
      tone: number,
    ) => {
      const steps = Math.max(5, Math.round(long / 7));
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      context.strokeStyle = grey(tone - 70);
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(x0, y0);
      context.lineTo(x0 + dx * long, y0 + dy * long);
      context.stroke();
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const x = x0 + dx * long * f;
        const y = y0 + dy * long * f;
        const needle = (13 + random() * 6) * (1 - 0.45 * f);
        for (const side of [-1, 1]) {
          const a = angle + side * (0.62 + random() * 0.3);
          context.strokeStyle = grey(
            tone - 34 + f * 40 + random() * 34 + (side < 0 ? 10 : -6),
          );
          context.lineWidth = 2.9 + random() * 1.1;
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + Math.cos(a) * needle, y + Math.sin(a) * needle);
          context.stroke();
        }
      }
    };
    const lean = (random() - 0.5) * 0.24;
    const up = -Math.PI / 2 + lean;
    const twigs = 4 + (picture % 2);
    // Side twigs first, the lowest longest; the stem over them
    for (let k = 0; k < twigs; k++) {
      const f = (k + 0.4) / twigs;
      const x = 128 + Math.cos(up) * 200 * f;
      const y = 244 + Math.sin(up) * 200 * f;
      for (const side of [-1, 1]) {
        twig(
          x,
          y,
          up + side * (0.7 + 0.25 * random() + picture * 0.05),
          (98 - 52 * f) * (0.85 + random() * 0.3),
          176 + f * 30,
        );
      }
    }
    twig(128, 246, up, 226, 206);
  });
}

/** Grass: four tufts of curved blades, deeper at the foot, pale at the tips. */
export function bladeAtlas(): THREE.CanvasTexture {
  return atlas(
    (context, picture, random) => {
      const blades = 7 + picture;
      for (let k = 0; k < blades; k++) {
        const f = (k + 0.5) / blades - 0.5;
        const foot = 64 + f * 46 + (random() - 0.5) * 8;
        const tall = 150 + random() * 96;
        const lean = f * 96 + (random() - 0.5) * 40;
        const wide = 6.5 + random() * 4;
        const shade = context.createLinearGradient(0, 256, 0, 256 - tall);
        const tone = 190 + random() * 50 - (k % 2) * 34;
        shade.addColorStop(0, grey(tone - 96));
        shade.addColorStop(0.55, grey(tone - 20));
        shade.addColorStop(1, grey(tone + 16));
        context.fillStyle = shade;
        context.beginPath();
        context.moveTo(foot - wide, 256);
        context.quadraticCurveTo(
          foot - wide * 0.4 + lean * 0.25,
          256 - tall * 0.6,
          foot + lean,
          256 - tall,
        );
        context.quadraticCurveTo(
          foot + wide * 0.9 + lean * 0.3,
          256 - tall * 0.55,
          foot + wide,
          256,
        );
        context.closePath();
        context.fill();
      }
    },
    128,
    256,
  );
}

/** Snow lying on a bough: four soft clumps of overlapping rounds, shaded under. */
export function snowAtlas(): THREE.CanvasTexture {
  return atlas((context, _picture, random) => {
    const rounds = 5 + Math.floor(random() * 3);
    for (let k = 0; k < rounds; k++) {
      const x = 128 + (random() - 0.5) * 120;
      const y = 132 + (random() - 0.5) * 70;
      const r = 34 + random() * 30;
      const soft = context.createRadialGradient(x, y - r * 0.3, 2, x, y, r);
      soft.addColorStop(0, grey(255));
      soft.addColorStop(0.75, grey(246));
      soft.addColorStop(1, grey(222));
      context.fillStyle = soft;
      context.beginPath();
      context.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
      context.fill();
    }
  });
}

/**
 * Bark, painted to repeat up a trunk: `bark` furrowed brown, `cherry`
 * reddish with pale breathing marks and dark ring bands round it, `birch`
 * pale with dark flecks. `rings` lays that many ring bands across one
 * repeat (cherry has three of its own).
 */
export function barkTexture(
  kind: "bark" | "birch" | "cherry",
  rings = kind === "cherry" ? 3 : 0,
): THREE.CanvasTexture {
  const texture = paintTexture(128, 256, (context) => {
    const random = painterRandom(kind === "bark" ? 5 : kind === "birch" ? 9 : 7);
    if (kind === "birch") {
      context.fillStyle = "#ece7da";
      context.fillRect(0, 0, 128, 256);
      for (let k = 0; k < 16; k++) {
        context.fillStyle = `rgba(150,146,132,${0.12 + random() * 0.14})`;
        context.fillRect(random() * 128, 0, 2 + random() * 5, 256);
      }
      for (let k = 0; k < 46; k++) {
        const scar = random() < 0.16;
        context.fillStyle = `rgba(44,40,36,${scar ? 0.9 : 0.5 + random() * 0.4})`;
        context.beginPath();
        context.ellipse(
          random() * 128,
          random() * 256,
          scar ? 9 + random() * 7 : 4 + random() * 12,
          scar ? 4 + random() * 3 : 1.2 + random() * 1.4,
          (random() - 0.5) * 0.2,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    } else {
      context.fillStyle = kind === "cherry" ? "#8a5444" : "#7d5b45";
      context.fillRect(0, 0, 128, 256);
      for (let k = 0; k < (kind === "cherry" ? 14 : 34); k++) {
        const x = random() * 128;
        const deep = random() < 0.6;
        context.strokeStyle = deep
          ? `rgba(52,34,24,${0.35 + random() * 0.4})`
          : `rgba(176,140,108,${0.25 + random() * 0.3})`;
        context.lineWidth = deep ? 2 + random() * 4 : 1 + random() * 2;
        context.beginPath();
        let y = -10 + random() * 60;
        context.moveTo(x, y);
        const end = y + 60 + random() * 180;
        let px = x;
        while (y < end) {
          y += 14 + random() * 12;
          px += (random() - 0.5) * 9;
          context.lineTo(px, y);
        }
        context.stroke();
      }
      if (kind === "cherry") {
        // Pale breathing marks across the trunk
        for (let k = 0; k < 40; k++) {
          context.fillStyle = `rgba(196,150,120,${0.35 + random() * 0.35})`;
          context.fillRect(random() * 128, random() * 256, 6 + random() * 12, 1.6);
        }
      }
    }
    for (let k = 0; k < rings; k++) {
      // A band round the trunk: a dark groove with a lit lip over it
      const y = ((k + 0.5) / rings) * 256 + (random() - 0.5) * 18;
      context.fillStyle = "rgba(40,22,16,0.62)";
      context.fillRect(0, y, 128, 4);
      context.fillStyle = "rgba(214,170,140,0.35)";
      context.fillRect(0, y - 3, 128, 2);
    }
  });
  texture.anisotropy = 8;
  return texture;
}

/**
 * A trunk standing on y = 0, `height` tall: tapered, a little bent,
 * flared at its foot, with `rings` slight bulges up it (set the bark's
 * `rings` to match the repeats so the bands sit on them).
 * Example: `new THREE.Mesh(trunkGeometry({ height: 18, radius: 1.1, rings: 9 }), barkMaterial)`.
 */
export function trunkGeometry({
  bend = 0,
  flare = 0.9,
  height,
  radius,
  rings = 0,
}: {
  bend?: number;
  flare?: number;
  height: number;
  radius: number;
  rings?: number;
}): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 14, Math.max(12, rings * 4), true);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const a = Math.atan2(position.getZ(i), position.getX(i));
    const ring = rings > 0 ? 0.04 * Math.cos(y * rings * Math.PI * 2) ** 8 : 0;
    const r =
      radius *
      (0.7 + 0.3 * (1 - y)) *
      (1 + flare * Math.exp(-y * 11)) *
      (1 + 0.07 * Math.sin(a * 3 + y * 9) + ring);
    position.setXYZ(
      i,
      Math.cos(a) * r + Math.sin(y * 2.4) * bend,
      y * height,
      Math.sin(a) * r + Math.sin(y * 1.7 + 1) * bend * 0.6,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A tapering limb from one point to another (a branch showing in a crown's gaps). */
export function limb(
  from: THREE.Vector3,
  to: THREE.Vector3,
  r0: number,
  r1: number,
  material: THREE.Material,
): THREE.Mesh {
  const length = from.distanceTo(to);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r1, r0, length, 7, 1, true),
    material,
  );
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    to.clone().sub(from).normalize(),
  );
  mesh.castShadow = true;
  return mesh;
}

/**
 * Leaves lying flat on the paving round a trunk, `count` of them, mostly
 * near it and thinning out to `reach`: the picture is the first of a leaf
 * card atlas (`leafCardAtlas`), so they match the crown. `gone(g)` thins
 * them to nothing (0 all there, 1 none), as a scene faces you; they lie
 * over light modules too, so they must be gone at the top view.
 */
export function fallenLeaves({
  atlas,
  colours,
  count,
  rand,
  reach,
  size,
}: {
  atlas: THREE.Texture;
  colours: readonly number[];
  count: number;
  rand: () => number;
  /** How far out from the trunk they lie, in modules */
  reach: number;
  /** Their size in modules */
  size: number;
}): { gone: (g: number) => void; mesh: THREE.InstancedMesh } {
  const map = atlas.clone();
  map.repeat.set(1 / PICTURES, 1);
  map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    alphaTest: 0.3,
    map,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material,
    Math.max(1, count),
  );
  mesh.count = count;
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const d = reach * (0.1 + 0.9 * rand() ** 1.4);
    const s = size * (0.75 + rand() * 0.4);
    euler.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, 0, "YXZ");
    matrix.compose(
      new THREE.Vector3(Math.cos(a) * d, 0.05 + (i % 9) * 0.004, Math.sin(a) * d),
      q.setFromEuler(euler),
      new THREE.Vector3(s, 1, s),
    );
    mesh.setMatrixAt(i, matrix);
    colour
      .setHex(colours[Math.floor(rand() * colours.length)] as number)
      .multiplyScalar(0.92 + 0.12 * rand());
    mesh.setColorAt(i, colour);
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    gone(g) {
      mesh.visible = g < 0.99;
      material.alphaTest = 0.3 + 0.72 * g;
    },
    mesh,
  };
}

/** What the foliage shaders read, set by the scene each turn and frame. */
export interface FoliageState {
  /** How far the cards' soft normals replace their own (0 as it faces you) */
  uPuff: { value: number };
  /** 0 with reduced motion or facing you */
  uSway: { value: number };
  /** 0 at an angle: the painted card. 1 facing you: a plain square in its tile's tone */
  uTidy: { value: number };
  uTime: { value: number };
  /** The tint a blade's tip takes (the season's), and how much of it */
  uTip: { value: THREE.Color };
  uTipMix: { value: number };
}

export const foliageState = (): FoliageState => ({
  uPuff: { value: 1 },
  uSway: { value: 0 },
  uTidy: { value: 0 },
  uTime: { value: 0 },
  uTip: { value: new THREE.Color(0xff_ff_ff) },
  uTipMix: { value: 0 },
});

/**
 * A foliage material and its shadow-casting twin. Each card shows one
 * picture of the atlas (`aVar.x`), sways a little (`aVar.y` is its phase),
 * is lit by its soft normal (`aPuff`: out from the crown's heart) so that
 * thousands of flat cards shade as one body, and eases to a plain square in
 * its tile's own tone (`aTile`) as the scene faces you. A `blade` sways
 * from its foot and keeps its picture.
 */
export function foliageMaterial(
  map: THREE.Texture,
  state: FoliageState,
  kind: "blade" | "card",
  puff = 0.82,
): { depth: THREE.MeshDepthMaterial; material: THREE.MeshStandardMaterial } {
  const sway =
    kind === "card"
      ? `
	float swayPhase = aVar.y * 6.2831;
	float gust = sin(uTime * 0.9 + instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23);
	float flutter = sin(uTime * 2.3 + swayPhase + position.x * 3.0);
	transformed.x += (gust * 0.075 + flutter * 0.028) * uSway;
	transformed.y += gust * 0.03 * uSway;
	transformed.z += flutter * 0.1 * (uv.y - 0.3) * uSway;`
      : `
	float swayPhase = aVar.y * 6.2831;
	float gust = sin(uTime * 1.1 + instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29);
	float flutter = sin(uTime * 2.7 + swayPhase);
	transformed.x += (gust * 0.2 + flutter * 0.06) * uv.y * uv.y * uSway;`;
  const vertex = (shader: { uniforms: object; vertexShader: string }) => {
    Object.assign(shader.uniforms, state);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aTile;\nattribute vec3 aPuff;\nattribute vec2 aVar;\nuniform float uTime;\nuniform float uSway;\nuniform float uPuff;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv.x = (vMapUv.x + aVar.x) / ${PICTURES.toFixed(1)};\n#endif`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>${sway}\n\tvTile = aTile;`,
      )
      .replace(
        "#include <defaultnormal_vertex>",
        `#include <defaultnormal_vertex>\n\ttransformedNormal = normalize(mix(normalize(transformedNormal), normalize(normalMatrix * aPuff), ${puff.toFixed(3)} * uPuff));`,
      );
  };
  const cut =
    kind === "card"
      ? "mix(texel.a, 1.0, uTidy)"
      : // A blade keeps its outline: it sinks into the floor instead
        "texel.a";
  const material = new THREE.MeshStandardMaterial({
    alphaTest: 0.42,
    map,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    vertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTidy;\nuniform vec3 uTip;\nuniform float uTipMix;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <map_fragment>",
        // The picture, its colour freed of the dark fringe a cut-out's edge filters in
        `#ifdef USE_MAP\n\tvec4 texel = texture2D(map, vMapUv);\n\tvec3 painted = texel.rgb / max(texel.a, 0.04);\n\tdiffuseColor *= vec4(mix(painted, vec3(1.0), uTidy), ${cut});\n#endif`,
      )
      .replace(
        "#include <color_fragment>",
        kind === "blade"
          ? "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, uTip, uTipMix * smoothstep(0.42, 0.95, vMapUv.y));\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);"
          : "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);",
      )
      .replace(
        "#include <normal_fragment_begin>",
        // Lit the same from both sides: the soft normal is the crown's, not the card's
        THREE.ShaderChunk.normal_fragment_begin.replace(
          "gl_FrontFacing ? 1.0 : - 1.0",
          "1.0",
        ),
      );
  };
  material.customProgramCacheKey = () => `organic-foliage-${kind}-${puff}`;
  const depth = new THREE.MeshDepthMaterial({
    alphaTest: 0.42,
    depthPacking: THREE.RGBADepthPacking,
    map,
  });
  depth.onBeforeCompile = (shader) => {
    vertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTidy;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP\n\tvec4 texel = texture2D(map, vMapUv);\n\tdiffuseColor.a *= ${cut};\n#endif`,
      );
  };
  depth.customProgramCacheKey = () => `organic-foliage-depth-${kind}`;
  return { depth, material };
}

/** One foliage card: where it stands in the crown, and the module it belongs to. */
export interface CardPose {
  /** Its module's middle */
  home: readonly [number, number];
  /** Out from the crown's heart: what it is lit by */
  normal: THREE.Vector3;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  size: number;
  /** Its module's tile tone (linear), which it becomes as the scene faces you */
  tile: THREE.Color;
  /** Its own colour at an angle (linear) */
  tone: THREE.Color;
  variant: number;
}

/** The furthest a card stands sideways from its own module's middle, in modules. */
export const CARD_REACH = 1.4;

const FLAT = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  -Math.PI / 2,
);

/**
 * A crown's cards as one instanced mesh. `turn(k)` moves every card between
 * its place in the crown (0) and lying flat over its own module as a square
 * the module's size (1), along a straight line, so it is never further
 * sideways from its module than where it started.
 */
export class Foliage {
  readonly mesh: THREE.InstancedMesh;
  private readonly from: Float32Array;
  private readonly matrix = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly q0 = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly to: Float32Array;
  constructor(
    readonly poses: readonly CardPose[],
    material: THREE.Material,
    depth: THREE.Material,
    random: () => number,
  ) {
    const count = poses.length;
    const geometry = new THREE.PlaneGeometry(1, 1);
    const tile = new Float32Array(count * 3);
    const puff = new Float32Array(count * 3);
    const variant = new Float32Array(count * 2);
    this.from = new Float32Array(count * 8);
    this.to = new Float32Array(count * 3);
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    this.mesh.count = count;
    for (const [i, pose] of poses.entries()) {
      // Never far sideways from its own module, wherever the crown put it
      const dx = pose.position.x - pose.home[0];
      const dz = pose.position.z - pose.home[1];
      const away = Math.hypot(dx, dz);
      if (away > CARD_REACH) {
        pose.position.x = pose.home[0] + (dx / away) * CARD_REACH;
        pose.position.z = pose.home[1] + (dz / away) * CARD_REACH;
      }
      tile.set([pose.tile.r, pose.tile.g, pose.tile.b], i * 3);
      puff.set([pose.normal.x, pose.normal.y, pose.normal.z], i * 3);
      variant.set([pose.variant, random()], i * 2);
      this.from.set(
        [
          pose.position.x,
          pose.position.y,
          pose.position.z,
          pose.quaternion.x,
          pose.quaternion.y,
          pose.quaternion.z,
          pose.quaternion.w,
          pose.size,
        ],
        i * 8,
      );
      // Flat over its module, a hair above the tile, no two at one height
      this.to.set(
        [pose.home[0], 0.03 + (i % 16) * 0.0004, pose.home[1]],
        i * 3,
      );
      this.mesh.setColorAt(i, pose.tone);
    }
    geometry.setAttribute("aTile", new THREE.InstancedBufferAttribute(tile, 3));
    geometry.setAttribute("aPuff", new THREE.InstancedBufferAttribute(puff, 3));
    geometry.setAttribute(
      "aVar",
      new THREE.InstancedBufferAttribute(variant, 2),
    );
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.userData.keep = true;
    this.turn(0);
  }
  /** Each card's matrix at `k` (0 in the crown, 1 flat over its module). */
  turn(k: number) {
    const { from, to } = this;
    for (let i = 0; i < this.poses.length; i++) {
      const a = i * 8;
      const b = i * 3;
      this.p.set(
        (from[a] as number) + ((to[b] as number) - (from[a] as number)) * k,
        (from[a + 1] as number) +
          ((to[b + 1] as number) - (from[a + 1] as number)) * k,
        (from[a + 2] as number) +
          ((to[b + 2] as number) - (from[a + 2] as number)) * k,
      );
      this.q0.set(
        from[a + 3] as number,
        from[a + 4] as number,
        from[a + 5] as number,
        from[a + 6] as number,
      );
      this.q.copy(this.q0).slerp(FLAT, k);
      const size = (from[a + 7] as number) + (1 - (from[a + 7] as number)) * k;
      this.s.set(size, size, 1);
      this.matrix.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Where card `i` is at `k`, for checks. */
  at(i: number, k: number, out: THREE.Vector3): THREE.Vector3 {
    const a = i * 8;
    const b = i * 3;
    return out.set(
      (this.from[a] as number) +
        ((this.to[b] as number) - (this.from[a] as number)) * k,
      (this.from[a + 1] as number) +
        ((this.to[b + 1] as number) - (this.from[a + 1] as number)) * k,
      (this.from[a + 2] as number) +
        ((this.to[b + 2] as number) - (this.from[a + 2] as number)) * k,
    );
  }
}

/** A card's turn in the crown: its face along `normal`, its foot-to-tip along `up` as near as may be. */
export function facing(
  normal: THREE.Vector3,
  up: THREE.Vector3,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const z = normal.clone().normalize();
  const x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** One module of the code, as an organic scene sees it (positions in modules from the code's middle; z towards the viewer's side of the rows). */
export interface Module {
  cx: number;
  cz: number;
  dark: boolean;
  /** How near the code's edge: 0 in the middle, 1 on the outermost ring */
  edge: number;
  /** In a finder eye or its separator */
  eye: boolean;
  /** In a finder eye's dark 3 by 3 middle */
  eyeCore: boolean;
  /** Part of a finder, timing or alignment pattern */
  fixed: boolean;
  /** Its place in `cells`: `y * size + x` */
  index: number;
  /** Distance from the code's middle, in modules */
  r: number;
  x: number;
  y: number;
}

/** Every module of a code, with lookups the organic builders share. */
export interface ModuleGrid {
  /** The module at a column and row, if there is one */
  at: (x: number, y: number) => Module | undefined;
  cells: readonly Module[];
  darks: readonly Module[];
  /** The three finder eyes' top-left modules */
  eyes: readonly { x: number; y: number }[];
  half: number;
  /** The dark module nearest a point on the floor, no further than `reach` modules (and that `accept` allows), or null */
  nearestDark: (
    x: number,
    z: number,
    reach: number,
    accept?: (cell: Module) => boolean,
  ) => Module | null;
  size: number;
}

/** The code's modules for the organic builders: `moduleGrid(dark)`. */
export function moduleGrid(dark: readonly (readonly boolean[])[]): ModuleGrid {
  const size = dark.length;
  const half = size / 2;
  const fixed = functionMask(dark);
  const eyes = finderOrigins(size);
  const cells: Module[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = x + 0.5 - half;
      const cz = y + 0.5 - half;
      const eye = eyes.find(
        (o) => x >= o.x - 1 && x < o.x + 8 && y >= o.y - 1 && y < o.y + 8,
      );
      cells.push({
        cx,
        cz,
        dark: dark[y]?.[x] === true,
        edge: Math.max(Math.abs(cx), Math.abs(cz)) / (half - 0.5),
        eye: eye !== undefined,
        eyeCore:
          eye !== undefined &&
          x >= eye.x + 2 &&
          x < eye.x + 5 &&
          y >= eye.y + 2 &&
          y < eye.y + 5,
        fixed: fixed[y]?.[x] === true,
        index: y * size + x,
        r: Math.hypot(cx, cz),
        x,
        y,
      });
    }
  }
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size ? cells[y * size + x] : undefined;
  return {
    at,
    cells,
    darks: cells.filter((cell) => cell.dark),
    eyes,
    half,
    nearestDark(x, z, reach, accept) {
      const span = Math.ceil(reach) + 1;
      const mx = Math.floor(x + half);
      const my = Math.floor(z + half);
      let best: Module | null = null;
      let bestAway = reach;
      for (let y = my - span; y <= my + span; y++) {
        for (let k = mx - span; k <= mx + span; k++) {
          const cell = at(k, y);
          if (!cell?.dark || (accept && !accept(cell))) continue;
          const away = Math.hypot(cell.cx - x, cell.cz - z);
          if (away <= bestAway) {
            best = cell;
            bestAway = away;
          }
        }
      }
      return best;
    },
    size,
  };
}

/** One spray of a broadleaf crown: a broad, flattish pad of leaves, lit on top and shaded under. */
export interface Spray {
  /** How far its underside drops below its middle, in modules */
  down: number;
  /** Its outline: the radius at evenly spaced angles round it, as a share of `rx` and `rz` (smooth between) */
  lobes: readonly number[];
  /** Half its width along its own x and z (before `turn`), in modules */
  rx: number;
  rz: number;
  /** Turned this far round the vertical, radians */
  turn: number;
  /** How far its top rises over its middle, in modules */
  up: number;
  x: number;
  y: number;
  z: number;
}

/** Where a point of the floor lies under a spray: `q` 0 at its middle, 1 on its outline; (`ox`, `oz`) outwards. */
export function sprayAt(
  spray: Spray,
  x: number,
  z: number,
): { lobe: number; ox: number; oz: number; q: number } {
  const c = Math.cos(spray.turn);
  const s = Math.sin(spray.turn);
  const dx = x - spray.x;
  const dz = z - spray.z;
  const lx = (dx * c + dz * s) / spray.rx;
  const lz = (-dx * s + dz * c) / spray.rz;
  const phi = Math.atan2(lz, lx);
  const n = spray.lobes.length;
  const f = (((phi / (Math.PI * 2)) * n) % n + n) % n;
  const i = Math.floor(f);
  const w = (1 - Math.cos((f - i) * Math.PI)) / 2;
  const lobe =
    (spray.lobes[i] as number) * (1 - w) + (spray.lobes[(i + 1) % n] as number) * w;
  const away = Math.hypot(dx, dz) || 1;
  return { lobe, ox: dx / away, oz: dz / away, q: Math.hypot(lx, lz) / lobe };
}

/** How deep a point lies inside a spray: 1 at its heart, 0 on its skin, below 0 outside. */
export function sprayDepth(spray: Spray, p: THREE.Vector3): number {
  const { q } = sprayAt(spray, p.x, p.z);
  const v = (p.y - spray.y) / (p.y >= spray.y ? spray.up : spray.down);
  return 1 - Math.hypot(q, v);
}

/** True where any of the sprays is overhead: the crown's footprint on the code. */
export const underCrown = (sprays: readonly Spray[], x: number, z: number) =>
  sprays.some((spray) => sprayAt(spray, x, z).q < 1);

/** The shape of a broadleaf crown, for `crownSprays`. */
export interface CrownLayout {
  /** The long axis's direction on the floor, radians from +x towards +z. Put it along the view's left to right and the crown reads wide */
  axis?: number;
  /** The height of the crown's underside and of its top, in modules */
  base: number;
  /** A see-through gap: how far one spray of the lowest ring is drawn in and shrunk (0 to 1; default 0.5) */
  open?: number;
  /** The crown's half width along its long axis and across it, in modules */
  reach: readonly [number, number];
  /** How many tiers of sprays, 3 to 5 (default 4) */
  tiers?: number;
  top: number;
}

/**
 * A broadleaf crown as tiers of broad, flattish sprays at uneven heights:
 * a wide ring low down, smaller ones set in and higher, one on top. Wider
 * than tall, with gaps between the sprays. Feed it to `sprayCrown`.
 * Example: `crownSprays({ base: 15, top: 32, reach: [14, 12], axis: -Math.PI / 4 }, rand)`.
 */
export function crownSprays(layout: CrownLayout, rand: () => number): Spray[] {
  const tiers = Math.min(5, Math.max(3, Math.round(layout.tiers ?? 4)));
  const counts = { 3: [6, 3, 1], 4: [6, 4, 2, 1], 5: [6, 5, 3, 2, 1] }[
    tiers as 3 | 4 | 5
  ];
  const [along, across] = layout.reach;
  const axis = layout.axis ?? 0;
  const ca = Math.cos(axis);
  const sa = Math.sin(axis);
  const sprays: Spray[] = [];
  const turn0 = rand() * Math.PI * 2;
  // The low ring has a spray at each end of the long axis (the crown's
  // widest), and its gap at the back left
  const gap = 4;
  for (let tier = 0; tier < tiers; tier++) {
    const f = tier / (tiers - 1);
    const count = counts[tier] as number;
    // Out from the middle, and how big, as shares of the reach
    const out = 0.56 * (1 - f) ** 0.85;
    const big = (tier === 0 ? 0.5 : 0.46) - 0.06 * f;
    for (let i = 0; i < count; i++) {
      const a =
        tier === 0
          ? (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.3
          : turn0 +
            tier * 0.9 +
            ((i + 0.5) / count) * Math.PI * 2 +
            (rand() - 0.5) * (2.2 / count);
      const shrink =
        tier === 0 && i === gap ? 1 - 0.45 * (layout.open ?? 0.5) : 1;
      const lx = Math.cos(a) * out * along * shrink;
      const lz = Math.sin(a) * out * across * shrink;
      const rx = big * along * shrink * (0.9 + 0.2 * rand());
      const rz = big * across * shrink * (0.9 + 0.2 * rand());
      const size = Math.max(rx, rz);
      sprays.push({
        down: size * (0.13 + 0.04 * rand()),
        lobes: Array.from({ length: 7 }, () => 0.8 + 0.32 * rand()),
        rx,
        rz,
        turn: axis,
        up: size * (0.3 + 0.16 * f + 0.06 * rand()),
        x: lx * ca - lz * sa,
        y: f,
        z: lx * sa + lz * ca,
      });
    }
  }
  // Heights: the lowest ring's underside at the base, the top spray's top at
  // the top, the tiers between at uneven steps
  const low = sprays.filter((s) => s.y === 0);
  const high = sprays.filter((s) => s.y === 1);
  const from = layout.base + Math.max(...low.map((s) => s.down));
  const to = layout.top - Math.max(...high.map((s) => s.up));
  for (const spray of sprays) {
    const f = spray.y;
    // Uneven: the low ring's sprays rise a little each, the middle tiers
    // shift up or down
    const shift =
      f === 0 ? rand() * 0.1 : f < 1 ? (rand() - 0.5) * 0.12 : 0;
    spray.y = from + (to - from) * (f + shift);
  }
  return sprays;
}

/** Tones for a crown of leaf cards. */
export interface CrownTones {
  /** Lit leaves, from the lightest */
  lit: readonly number[];
  /** How far the tones scatter across the light (0.2: calm, 0.6: mottled; default 0.35) */
  mix?: number;
  /** The undersides and the shade inside: the crown's colour in shadow, not grey */
  shade: number;
}

/** Towards a calm day's sun at an angle (azimuth -50, elevation 40, as the organic scenes light it). */
export const ORGANIC_SUN = new THREE.Vector3(-0.587, 0.643, 0.492);
/** High overhead, a little to the sun's side: the light a crown's sprays shade each other from. */
const OVERHEAD = new THREE.Vector3(-0.28, 0.92, 0.26).normalize();

/**
 * The leaf cards of a broadleaf crown made of sprays: on each spray's top
 * many large single leaves (lit, pale), round its rim more, and under its
 * rim a few in the shade colour. Every card belongs to the dark module
 * nearest it (no further than `reach`, 1.3 modules by default; a place
 * with none near is left open), so it can come down onto that module.
 * `leaf` is the cards' size in modules (about 1.35 on a 29-module code;
 * grow it with the code so the crown keeps its look). `tileOf` is a
 * module's tone as the code faces you.
 */
export function sprayCrown({
  density = 5.5,
  grid,
  leaf,
  rand,
  reach = 1.3,
  shadowFrom = OVERHEAD,
  sprays,
  sun = ORGANIC_SUN,
  tileOf,
  tones,
  view,
}: {
  /** Leaves to a leaf's area of spray top (5.5: full, with gaps between the sprays) */
  density?: number;
  grid: ModuleGrid;
  leaf: number;
  rand: () => number;
  reach?: number;
  /** Where the light that the sprays shade each other from comes from (high overhead by default) */
  shadowFrom?: THREE.Vector3;
  sprays: readonly Spray[];
  /** The scene's sun: the side of the crown towards it is lighter */
  sun?: THREE.Vector3;
  tileOf: (cell: Module) => THREE.Color;
  tones: CrownTones;
  /** Towards the angled view's camera: leaves turn a little towards it, so they read full rather than edge-on */
  view?: THREE.Vector3;
}): CardPose[] {
  const poses: CardPose[] = [];
  const low = Math.min(...sprays.map((s) => s.y - s.down));
  const high = Math.max(...sprays.map((s) => s.y + s.up));
  const heart = new THREE.Vector3(0, low + (high - low) * 0.4, 0);
  const shade = new THREE.Color(tones.shade);
  const mix = tones.mix ?? 0.35;
  const p = new THREE.Vector3();
  const ray = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const area = leaf * leaf * 0.55;
  for (const [index, spray] of sprays.entries()) {
    const c = Math.cos(spray.turn);
    const s = Math.sin(spray.turn);
    const meanLobe =
      spray.lobes.reduce((sum, lobe) => sum + lobe * lobe, 0) /
      spray.lobes.length;
    const count = Math.round(
      (density * Math.PI * spray.rx * spray.rz * meanLobe) / area,
    );
    for (let j = 0; j < count; j++) {
      const phi = rand() * Math.PI * 2;
      const q0 = Math.sqrt(rand()) * 0.97;
      // Its point on the floor (the lobe found from where it lands)
      const ux = Math.cos(phi);
      const uz = Math.sin(phi);
      let lx = ux * spray.rx * q0;
      let lz = uz * spray.rz * q0;
      let x = spray.x + lx * c - lz * s;
      let z = spray.z + lx * s + lz * c;
      const lobe = sprayAt(spray, x, z).lobe;
      lx *= lobe;
      lz *= lobe;
      x = spray.x + lx * c - lz * s;
      z = spray.z + lx * s + lz * c;
      const q = q0;
      const rim = Math.sqrt(Math.max(0, 1 - q * q));
      // On top; near the rim some round its edge, some under it
      const roll = rand();
      const kind =
        q > 0.55 && roll < 0.28 * q
          ? "under"
          : q > 0.7 && roll < 0.55
            ? "rim"
            : "top";
      const y =
        kind === "top"
          ? spray.y + spray.up * rim ** 0.85
          : kind === "under"
            ? spray.y - spray.down * rim
            : spray.y + (rand() * 1.1 - 0.45) * spray.up * Math.max(0.35, rim);
      p.set(x, y, z);
      if (
        sprays.some((other, k) => k !== index && sprayDepth(other, p) > 0.16)
      ) {
        continue;
      }
      const home = grid.nearestDark(x, z, reach);
      if (!home) continue;
      // Out of the spray's skin (an ellipsoid's gradient)
      const a = spray.rx * lobe;
      const b = kind === "under" ? spray.down : spray.up;
      const d = spray.rz * lobe;
      const gx = lx / (a * a);
      const gz = lz / (d * d);
      normal
        .set(gx * c - gz * s, (y - spray.y) / (b * b), gx * s + gz * c)
        .normalize();
      const soft = normal
        .clone()
        .multiplyScalar(0.6)
        .addScaledVector(p.clone().sub(heart).normalize(), 0.4)
        .normalize();
      const outward = new THREE.Vector3(
        ux * c - uz * s,
        0,
        ux * s + uz * c,
      );
      if (q < 0.25) outward.set(rand() - 0.5, 0, rand() - 0.5).normalize();
      // Its face: out of the skin, tipped every way a little; its tip outwards and a little down
      const face = normal
        .clone()
        .add(
          new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(
            0.6,
          ),
        );
      if (view) face.addScaledVector(view, 0.45);
      face.normalize();
      const tip = outward
        .clone()
        .multiplyScalar(0.9)
        .add(
          new THREE.Vector3(
            (rand() - 0.5) * 0.9,
            kind === "under" ? -0.5 : -0.2 + (rand() - 0.5) * 0.6,
            (rand() - 0.5) * 0.9,
          ),
        );
      const light = 0.5 + 0.5 * soft.dot(sun);
      const tall = (y - low) / Math.max(1e-3, high - low);
      // In another spray's shadow: a few steps towards the sun meet it
      let shadowed = 0;
      for (let step = 1.2; step < 14; step += 1.1) {
        ray.copy(p).addScaledVector(shadowFrom, step);
        if (sprays.some((other, k) => k !== index && sprayDepth(other, ray) > 0.08)) {
          shadowed = 1;
          break;
        }
      }
      const tone = new THREE.Color();
      if (kind === "under") {
        tone.copy(shade).multiplyScalar(0.82 + 0.16 * rand());
      } else {
        const place = Math.min(
          0.999,
          Math.max(
            0,
            1.05 - light * 0.95 - tall * 0.3 + (rand() - 0.5) * mix * 2,
          ),
        );
        tone.setHex(tones.lit[Math.floor(place * tones.lit.length)] as number);
        // Deeper towards the rim's lower edge and on the side away from the sun
        const shadeBy =
          (kind === "rim" ? 0.5 + 0.3 * rand() : 0.15 * (1 - rim)) +
          0.5 * Math.max(0, 0.5 - light) +
          0.85 * shadowed;
        tone.lerp(shade, Math.min(0.92, shadeBy));
      }
      poses.push({
        home: [home.cx, home.cz],
        normal: soft,
        position: p
          .clone()
          .addScaledVector(normal, (rand() - 0.35) * 0.3 * leaf),
        quaternion: facing(face, tip),
        size: leaf * (kind === "under" ? 0.8 : 0.82 + 0.36 * rand()),
        tile: tileOf(home).clone(),
        tone,
        variant: Math.floor(rand() * PICTURES),
      });
    }
  }
  return poses;
}

/** A tiered cone (a fir): how high its skin is over each radius, tier by tier. */
export interface ConeShape {
  /** Its tip's height */
  apex: number;
  /** Its lowest skirt's height at its rim */
  base: number;
  /** Its skirt's radius */
  reach: number;
  /** The skin over radius `r`: its height `y`, how far across its tier (`u`, 0 by the tier above, 1 at its rim) and that tier's `drop` */
  skin: (r: number) => { drop: number; u: number; y: number };
  tiers: number;
}

/**
 * A fir's shape: `tiers` skirts from `base` at the rim up to `apex`, each a
 * little flatter than the cone and its rim standing out over the next one
 * by `step` of a tier's height, so the tiers read.
 * Example: `coneShape({ apex: 30, base: 4, reach: 14, tiers: 6 })`.
 */
export function coneShape({
  apex,
  base,
  reach,
  step = 0.62,
  tiers,
}: {
  apex: number;
  base: number;
  reach: number;
  step?: number;
  tiers: number;
}): ConeShape {
  const cone = (f: number) =>
    base + (apex - base) * (1 - Math.min(1, f)) ** 1.12;
  return {
    apex,
    base,
    reach,
    skin(r) {
      const f = Math.min(0.999, r / reach);
      const tier = Math.floor(f * tiers);
      const u = f * tiers - tier;
      const top = cone(tier / tiers);
      const drop = top - cone((tier + 1) / tiers);
      return { drop, u, y: top - drop * 0.06 - u * drop * (1 - step) };
    },
    tiers,
  };
}

/**
 * A fir's boughs: every dark module under the cone (`canopy`) sends
 * `sprays` needle cards up to the tier over it, drooping outwards low down
 * and standing up near the tip, the ones tucked under a tier deeper. Some
 * upper sprays carry a card of lying snow (`snowShare`; give those cards
 * `snowAtlas`). `leaf` is the cards' size in modules.
 */
export function coneCrown({
  canopy,
  grid,
  leaf,
  rand,
  shape,
  snowShare = 0,
  sprays = 5.5,
  tileOf,
  tones,
}: {
  canopy: (cell: Module) => boolean;
  grid: ModuleGrid;
  leaf: number;
  rand: () => number;
  shape: ConeShape;
  snowShare?: number;
  /** Cards to a module, on average */
  sprays?: number;
  tileOf: (cell: Module) => THREE.Color;
  /** The boughs' tones (picked at random, then lit by their place) */
  tones: readonly number[];
}): { boughs: CardPose[]; snow: CardPose[] } {
  const boughs: CardPose[] = [];
  const snow: CardPose[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const radial = new THREE.Vector3();
  for (const cell of grid.darks) {
    if (!canopy(cell)) continue;
    const count = Math.floor(sprays) + (rand() < sprays % 1 ? 1 : 0);
    for (let j = 0; j < count; j++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 0.9;
      const x = cell.cx + Math.cos(a) * d;
      const z = cell.cz + Math.sin(a) * d;
      const r = Math.hypot(x, z);
      const { drop, u, y } = shape.skin(r);
      if (r < 0.01) radial.set(1, 0, 0);
      else radial.set(x / r, 0, z / r);
      // Near the tip the sprays stand up; lower down they droop outwards
      const f = r / shape.reach;
      const droop =
        f < 0.14 ? -1.1 + f * 4 : 0.28 + 0.45 * u + (rand() - 0.5) * 0.3;
      const tip = radial
        .clone()
        .multiplyScalar(Math.cos(droop))
        .addScaledVector(up, -Math.sin(droop));
      const face = up
        .clone()
        .multiplyScalar(Math.cos(droop))
        .addScaledVector(radial, Math.sin(droop))
        .add(new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5).multiplyScalar(0.5))
        .normalize();
      const under = j > 0 ? rand() * drop * 0.6 : 0;
      const tone = new THREE.Color(tones[Math.floor(rand() * tones.length)] as number);
      // Lighter out at a tier's rim, deep in the shade just under the tier above
      tone.multiplyScalar(
        (0.62 + 0.38 * (1 - f)) *
          (j > 0 ? 0.56 + 0.2 * rand() : 0.92 + 0.2 * rand()) *
          (0.62 + 0.38 * u),
      );
      const position = new THREE.Vector3(x, y - under + (rand() - 0.5) * 0.3, z);
      boughs.push({
        home: [cell.cx, cell.cz],
        normal: radial.clone().multiplyScalar(0.7).addScaledVector(up, 0.72),
        position,
        quaternion: facing(face, tip),
        size: leaf * (0.85 + rand() * 0.45) * (0.66 + 0.5 * f),
        tile: tileOf(cell).clone(),
        tone,
        variant: Math.floor(rand() * PICTURES),
      });
      if (j === 0 && rand() < snowShare) {
        snow.push({
          home: [cell.cx, cell.cz],
          normal: up.clone().multiplyScalar(0.9).addScaledVector(radial, 0.3),
          position: position.clone().addScaledVector(up, 0.22),
          quaternion: facing(
            up.clone().addScaledVector(radial, 0.35 + 0.6 * Math.sin(droop)),
            tip,
          ),
          size: leaf * (0.33 + rand() * 0.24),
          tile: tileOf(cell).clone(),
          tone: new THREE.Color(0xf2_f6_fb).multiplyScalar(0.9 + 0.1 * rand()),
          variant: Math.floor(rand() * PICTURES),
        });
      }
    }
  }
  return { boughs, snow };
}

/**
 * The paving: one flat square per dark module, exactly over it. Its
 * instance colour is the module's tone as the code faces you; `uStone`
 * (1 at an angle) pales it to one of two close stone tones.
 */
export function pavingMaterial(stone: {
  uStone: { value: number };
  uStoneA: { value: THREE.Color };
  uStoneB: { value: THREE.Color };
}): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, stone);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aStone;\nvarying float vStone;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n\tvStone = aStone;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uStone;\nuniform vec3 uStoneA;\nuniform vec3 uStoneB;\nvarying float vStone;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, mix(uStoneA, uStoneB, vStone), uStone);",
      );
  };
  material.customProgramCacheKey = () => "organic-paving";
  return material;
}

type Shape =
  | "dot"
  | "flake"
  | "glow"
  | "leaf"
  | "petal"
  | "seed"
  | "soft"
  | "streak";

function sprite(shape: Shape): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    context.clearRect(0, 0, 64, 64);
    context.fillStyle = "#fff";
    context.strokeStyle = "#fff";
    if (shape === "glow" || shape === "soft") {
      // A light's bright heart in a wide soft halo, or a flake out of focus
      const soft = context.createRadialGradient(32, 32, 0, 32, 32, 31);
      if (shape === "glow") {
        soft.addColorStop(0, "rgba(255,255,255,1)");
        soft.addColorStop(0.16, "rgba(255,255,255,0.95)");
        soft.addColorStop(0.3, "rgba(255,255,255,0.34)");
        soft.addColorStop(1, "rgba(255,255,255,0)");
      } else {
        soft.addColorStop(0, "rgba(255,255,255,0.7)");
        soft.addColorStop(0.55, "rgba(255,255,255,0.5)");
        soft.addColorStop(1, "rgba(255,255,255,0)");
      }
      context.fillStyle = soft;
      context.fillRect(0, 0, 64, 64);
    } else if (shape === "dot" || shape === "flake") {
      const soft = context.createRadialGradient(32, 32, 0, 32, 32, 30);
      soft.addColorStop(0, "rgba(255,255,255,1)");
      soft.addColorStop(
        shape === "flake" ? 0.5 : 0.25,
        "rgba(255,255,255,0.9)",
      );
      soft.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = soft;
      context.fillRect(0, 0, 64, 64);
    } else if (shape === "streak") {
      const fade = context.createLinearGradient(0, 4, 0, 60);
      fade.addColorStop(0, "rgba(255,255,255,0)");
      fade.addColorStop(0.6, "rgba(255,255,255,0.9)");
      fade.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = fade;
      context.fillRect(31, 4, 2.2, 56);
    } else if (shape === "seed") {
      context.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k - 4) * 0.3;
        context.beginPath();
        context.moveTo(32, 44);
        context.lineTo(32 + Math.cos(a) * 26, 44 + Math.sin(a) * 30);
        context.stroke();
      }
      context.beginPath();
      context.ellipse(32, 50, 2.6, 6, 0, 0, Math.PI * 2);
      context.fill();
    } else if (shape === "petal") {
      context.beginPath();
      context.moveTo(32, 58);
      context.bezierCurveTo(8, 42, 12, 10, 32, 8);
      context.bezierCurveTo(52, 10, 56, 42, 32, 58);
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(32, 4);
      context.quadraticCurveTo(58, 30, 32, 60);
      context.quadraticCurveTo(6, 30, 32, 4);
      context.fill();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** An effect the scene can switch off (another season's), whatever the stage fades it to. */
export interface Ambience extends Effect {
  setActive: (active: boolean) => void;
}

/**
 * Calm, sparse things in the air in a box `width` wide and `height` tall
 * over the tile: petals, leaves or seeds that drift down and tumble, snow,
 * or thin rain. Sizes in modules. One draw call; only the time changes.
 */
export function createDrift({
  bottom = 0,
  colours,
  count,
  fall,
  front = false,
  height,
  opacity = 0.9,
  seed = 41,
  shape,
  size,
  spin = 1,
  sway,
  width,
}: {
  bottom?: number;
  colours: readonly number[];
  count: number;
  /** Slowest and fastest fall, modules a second */
  fall: readonly [number, number];
  /** Drawn over everything, as if close to the eye */
  front?: boolean;
  height: number;
  opacity?: number;
  seed?: number;
  shape: Shape;
  size: number;
  /** How fast each one tumbles (0: it keeps upright, as rain does) */
  spin?: number;
  sway: number;
  width: number;
}): Ambience {
  const rand = createRandom(seed);
  const seeds = new Float32Array(count * 4);
  const tints = new Float32Array(count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    seeds.set(
      [(rand() - 0.5) * width, rand() * height, (rand() - 0.5) * width, rand()],
      i * 4,
    );
    colour.setHex(colours[Math.floor(rand() * colours.length)] as number);
    tints.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3),
  );
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({
    depthTest: !front,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uBottom: { value: bottom },
      uFall: { value: new THREE.Vector2(fall[0], fall[1]) },
      uHeight: { value: height },
      uMap: { value: sprite(shape) },
      uOpacity: { value: 1 },
      uScale: { value: 1 },
      uSize: { value: size },
      uSpin: { value: spin },
      uStrength: { value: opacity },
      uSway: { value: sway },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      attribute vec3 tint;
      uniform float uTime, uHeight, uBottom, uSize, uScale, uSway, uSpin;
      uniform vec2 uFall;
      varying float vFade;
      varying float vSpin;
      varying vec3 vTint;
      void main() {
        float speed = mix(uFall.x, uFall.y, seed.w);
        float y = mod(seed.y - uTime * speed, uHeight);
        vec3 p = vec3(
          seed.x + sin(uTime * 0.45 + seed.w * 40.0) * uSway,
          uBottom + y,
          seed.z + cos(uTime * 0.33 + seed.w * 23.0) * uSway
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        gl_PointSize = uSize * (0.7 + seed.w * 0.5) * projectionMatrix[1][1] * perspective * uScale;
        vFade = smoothstep(0.0, 0.1, y / uHeight) * (1.0 - smoothstep(0.82, 1.0, y / uHeight));
        vSpin = uSpin * (uTime * (0.5 + seed.w) + seed.w * 6.28);
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity, uStrength;
      varying float vFade;
      varying float vSpin;
      varying vec3 vTint;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float s = sin(vSpin), k = cos(vSpin);
        vec2 r = vec2(k * c.x - s * c.y, s * c.x + k * c.y) + 0.5;
        float a = texture2D(uMap, r).a * uOpacity * uStrength * vFade;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vTint, a);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  if (front) points.renderOrder = 6;
  return ambience(points, material);
}

/**
 * Small warm lights at fixed places (a tree's), each glowing and dimming
 * softly on its own time. `move(k)` lets the scene carry them down with
 * the crown.
 */
export function createTwinkle(
  places: readonly THREE.Vector3[],
  colours: readonly number[],
  size: number,
  halo: boolean | "soft" = false,
): Ambience & { move: (at: (i: number, out: THREE.Vector3) => void) => void } {
  const rand = createRandom(53);
  const count = places.length;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const tints = new Float32Array(count * 3);
  const colour = new THREE.Color();
  for (const [i, place] of places.entries()) {
    positions.set([place.x, place.y, place.z], i * 3);
    seeds[i] = rand();
    colour.setHex(colours[i % colours.length] as number);
    tints.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute("position", position);
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: {
      uMap: {
        value: sprite(halo === "soft" ? "soft" : halo ? "glow" : "dot"),
      },
      uOpacity: { value: 1 },
      uScale: { value: 1 },
      uSize: { value: size },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float seed;
      attribute vec3 tint;
      uniform float uTime, uSize, uScale;
      varying float vGlow;
      varying vec3 vTint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        // Pulled a little towards the eye, so a bough just in front does not hide it
        gl_Position.z -= 0.0015 * gl_Position.w;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        vGlow = 0.62 + 0.38 * sin(uTime * (1.1 + seed * 1.3) + seed * 40.0);
        gl_PointSize = uSize * (0.8 + 0.3 * vGlow) * projectionMatrix[1][1] * perspective * uScale;
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vGlow;
      varying vec3 vTint;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * uOpacity * vGlow;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vTint, vec3(1.0), 0.35 * a), a);
      }
    `,
  });
  const out = new THREE.Vector3();
  return {
    ...ambience(new THREE.Points(geometry, material), material),
    move(at) {
      for (let i = 0; i < count; i++) {
        at(i, out);
        position.setXYZ(i, out.x, out.y, out.z);
      }
      position.needsUpdate = true;
    },
  };
}

function ambience(
  object: THREE.Points,
  material: THREE.ShaderMaterial,
): Ambience {
  object.frustumCulled = false;
  object.userData.keep = true;
  object.userData.effect = true;
  let active = true;
  let shown = 1;
  const apply = () => {
    object.visible = active && shown > 0.01;
  };
  return {
    object,
    setActive(next) {
      active = next;
      apply();
    },
    setOpacity(opacity) {
      shown = opacity;
      (material.uniforms.uOpacity as { value: number }).value = opacity;
      apply();
    },
    update(time) {
      (material.uniforms.uTime as { value: number }).value = time;
    },
  };
}

/**
 * A knitted band for a base's edge: cream, a solid stripe along each side
 * in `a`, and between them a row of bold filled diamonds in `a` and `b` by
 * turns, each with a cream stitch at its heart and small `b` stitches
 * between. It repeats along its length (one repeat twice as long as the
 * band is wide).
 */
export function knitTexture(a: string, b: string): THREE.CanvasTexture {
  const texture = paintTexture(128, 64, (context) => {
    context.fillStyle = "#f7f1e3";
    context.fillRect(0, 0, 128, 64);
    // Stitches: squares on a 4 px grid, as knitting draws a pattern
    const stitch = (x: number, y: number, colour: string) => {
      context.fillStyle = colour;
      context.fillRect(x * 4 + 0.4, y * 4 + 0.4, 3.2, 3.2);
    };
    for (let x = 0; x < 32; x++) {
      for (const y of [1, 2, 13, 14]) stitch(x, y, a);
    }
    for (let half = 0; half < 2; half++) {
      const x0 = half * 16 + 8;
      const colour = half === 0 ? a : b;
      for (let dy = -4; dy <= 4; dy++) {
        const wide = 4 - Math.abs(dy);
        for (let dx = -wide; dx <= wide; dx++) {
          stitch(x0 + dx, 8 + dy, dx === 0 && dy === 0 ? "#f7f1e3" : colour);
        }
      }
      // Small stitches in the other colour between the diamonds
      const other = half === 0 ? b : a;
      stitch(x0 + 8, 5, other);
      stitch(x0 + 8, 11, other);
      stitch(x0 + 7, 8, other);
      stitch(x0 + 9, 8, other);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

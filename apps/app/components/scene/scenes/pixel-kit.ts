import * as THREE from "three";
import {
  accentCells,
  alignmentCentres,
  finderOrigins,
  functionMask,
} from "../qr-layout";
import { paintTexture } from "./parts";
import { createTile, QUIET, SLAB, tileHalf } from "./tile";
import type { BuildContext } from "./types";

/**
 * The picture-first scenes: seen from straight above, the square is a
 * picture drawn with the code's own modules. Every module is one pixel that
 * stays above its own square for the whole turn; the 3D form comes from each
 * pixel's height alone (and, in the folded kind, from a leaf that tilts on
 * its own pixel). Nothing travels sideways, nothing fades, nothing glows.
 *
 * A dark module's pixel has a deep-toned top (lightness at most 0.31), a
 * light module's a pale one (at least 0.8): the hues change by where the
 * pixel sits in the picture (the tree's rings of boughs, its star, the
 * garland, the skirt, a present in each finder eye), the tones never do.
 */

export type PixelKind = "fold" | "pixel";

export interface PixelPalette {
  /** Round beads on a few dark pixels (lightness at most 0.4) */
  beads: number[];
  /** The ground's dark pixels round the tree */
  field: [number, number];
  /** The light floor */
  floor: number;
  /** The border: its rails, its pale middle row, its two dots */
  frame: { dots: [number, number]; main: number; pale: number };
  /** A present in each finder eye: wrapping (dark), paper (light), bow (dark), the box's sides */
  gifts: { bow: number; box: number; paper: number; side: number }[];
  /** Bough tops from deep shade to the tips of a tier */
  greens: [number, number, number, number];
  /** Ornaments along the garland (dark pixels) */
  jewels: number[];
  /** The garland's lights (light pixels) */
  lights: number;
  /** The boughs' sides, seen only at an angle: in shade and lit */
  sides: [number, number];
  /** The skirt round the foot: two darks and a light */
  skirt: [number, number, number];
  /** Snow on the boughs (light pixels): inside a tier and at its tip */
  snow: [number, number];
  /** The star: its dark pixels, its light ones, the topper */
  star: [number, number, number];
}

const RED = 0xb0_18_2a;
const BLUE = 0x1f_4f_c0;
const PURPLE = 0x6a_2a_a0;
const TEAL = 0x0a_7a_80;
const PINK = 0xb0_18_68;
const AMBER = 0x8a_5a_00;

export const PIXEL_PALETTES: Record<string, PixelPalette> = {
  mixed: {
    greens: [0x0a_30_1c, 0x12_4a_28, 0x1a_62_38, 0x1e_70_3a],
    sides: [0x1c_6e_38, 0x2c_92_4a],
    snow: [0xa4_e8_b2, 0xc6_f4_ce],
    lights: 0xff_e2_70,
    jewels: [RED, BLUE, PURPLE, PINK, TEAL],
    star: [AMBER, 0xff_e0_8a, 0xf0_b8_30],
    skirt: [0xb0_1c_28, 0x86_14_20, 0xff_c8_c4],
    field: [0x1d_2f_52, 0x24_3a_63],
    floor: 0xfa_f6_ee,
    gifts: [
      { box: TEAL, paper: 0xda_f4_f2, bow: RED, side: 0x12_a0_a8 },
      { box: BLUE, paper: 0xe0_ea_ff, bow: AMBER, side: 0x2f_66_e0 },
      { box: PURPLE, paper: 0xf0_e2_ff, bow: PINK, side: 0x8a_3a_c8 },
    ],
    frame: {
      main: 0xc0_39_2f,
      pale: 0xfa_f2_e4,
      dots: [0x2f_8a_4c, 0xe0_b0_40],
    },
    beads: [0xc8_1e_2a, 0x24_56_c8, 0x7a_2a_a0],
  },
  pine: {
    greens: [0x12_38_26, 0x18_48_30, 0x1e_56_38, 0x24_62_40],
    sides: [0x1e_5c_3a, 0x2e_7e_4e],
    snow: [0xb4_e0_b8, 0xd0_ee_d0],
    lights: 0xf6_e8_c4,
    jewels: [0x7a_3a_1e, 0x5a_44_14, 0x1f_5a_3a],
    star: [0x6a_4a_1c, 0xf2_e2_b8, 0xc8_a0_5a],
    skirt: [0x6a_44_26, 0x4e_30_1a, 0xf4_ea_dc],
    field: [0x3a_2c_20, 0x4a_38_28],
    floor: 0xf8_f4_ea,
    gifts: [
      { box: 0x6a_44_26, paper: 0xf6_ec_dc, bow: 0x1e_56_38, side: 0x9a_6a_40 },
      { box: 0x1e_56_38, paper: 0xe8_f2_e4, bow: 0x6a_44_26, side: 0x2e_7e_4e },
      { box: 0x5a_44_14, paper: 0xf6_ee_d0, bow: 0x7a_3a_1e, side: 0x8a_6a_24 },
    ],
    frame: {
      main: 0x7a_5a_3c,
      pale: 0xf6_f0_e2,
      dots: [0x2e_7e_4e, 0xb8_8a_4a],
    },
    beads: [0x8a_3a_22, 0x6a_4a_1c],
  },
  frost: {
    greens: [0x10_34_3e, 0x16_44_4e, 0x1a_52_5c, 0x1e_5e_68],
    sides: [0x1c_5e_6c, 0x2c_86_96],
    snow: [0xa4_e0_ec, 0xc8_f0_f6],
    lights: 0xd8_ec_ff,
    jewels: [0x1e_4f_b0, 0x5a_3a_b8, 0x0c_6f_86, 0x3a_3a_8a],
    star: [0x2a_4a_8a, 0xe2_f0_ff, 0x9a_c4_f0],
    skirt: [0x2a_4a_8a, 0x1e_38_6a, 0xe2_ec_fa],
    field: [0x22_30_4e, 0x2c_3c_60],
    floor: 0xf4_f7_fb,
    gifts: [
      { box: 0x1e_4f_b0, paper: 0xe0_ea_ff, bow: 0x0c_6f_86, side: 0x3a_70_d8 },
      { box: 0x0c_6f_86, paper: 0xdc_f2_f6, bow: 0x5a_3a_b8, side: 0x1c_96_b0 },
      { box: 0x5a_3a_b8, paper: 0xea_e4_ff, bow: 0x1e_4f_b0, side: 0x7a_5a_e0 },
    ],
    frame: {
      main: 0x4a_78_a8,
      pale: 0xf0_f5_fa,
      dots: [0x2c_86_96, 0xbf_d8_f0],
    },
    beads: [0x1e_4f_b0, 0x5a_3a_b8],
  },
  holly: {
    greens: [0x10_3a_20, 0x16_4c_28, 0x1a_5a_30, 0x1e_66_36],
    sides: [0x1c_68_34, 0x2a_8c_46],
    snow: [0xa8_ea_b4, 0xca_f4_d0],
    lights: 0xff_dc_d6,
    jewels: [0xb8_18_26, 0x98_12_1e, 0xc0_28_34],
    star: [0xa0_14_20, 0xff_d8_d2, 0xe0_30_3a],
    skirt: [0xb0_18_26, 0x86_10_1c, 0xfc_e6_e0],
    field: [0x12_40_24, 0x18_50_2c],
    floor: 0xfb_f7_f0,
    gifts: [
      { box: 0xb0_18_26, paper: 0xff_e6_e0, bow: 0x16_4c_28, side: 0xd8_2c_3a },
      { box: 0x16_4c_28, paper: 0xe6_f4_e4, bow: 0xb0_18_26, side: 0x2a_8c_46 },
      { box: 0x86_10_1c, paper: 0xfa_ea_e2, bow: 0x1a_5a_30, side: 0xb8_24_2c },
    ],
    frame: {
      main: 0xb8_24_2c,
      pale: 0xfa_f4_ea,
      dots: [0x2a_8c_46, 0xb8_24_2c],
    },
    beads: [0xc8_1e_2a, 0xa0_14_20],
  },
  gilded: {
    greens: [0x14_36_1e, 0x1a_46_26, 0x20_54_2e, 0x26_60_34],
    sides: [0x22_60_30, 0x34_82_42],
    snow: [0xc4_e6_a8, 0xdc_f0_c4],
    lights: 0xff_e2_8a,
    jewels: [0x7a_4e_0c, 0x62_40_0a, 0x86_5a_14],
    star: [0x7a_4e_0c, 0xff_e4_96, 0xe8_b0_30],
    skirt: [0x7a_4e_0c, 0x5a_3a_0a, 0xfa_ee_cc],
    field: [0x3c_30_18, 0x4c_3c_1c],
    floor: 0xfb_f6_e8,
    gifts: [
      { box: 0x7a_4e_0c, paper: 0xfc_f0_cc, bow: 0x1a_46_26, side: 0xc8_92_28 },
      { box: 0x1a_46_26, paper: 0xee_f2_dc, bow: 0x7a_4e_0c, side: 0x34_82_42 },
      { box: 0x62_40_0a, paper: 0xfa_ee_d2, bow: 0x20_54_2e, side: 0xa8_78_1e },
    ],
    frame: {
      main: 0xb8_86_2e,
      pale: 0xfb_f4_e2,
      dots: [0x34_82_42, 0xe8_c0_5a],
    },
    beads: [0x8a_5a_10, 0x6a_44_0e],
  },
  midnight: {
    greens: [0x16_26_4a, 0x1c_30_58, 0x22_3a_66, 0x28_44_72],
    sides: [0x1c_34_5e, 0x2c_4c_86],
    // Paler than the other palettes' snow: with a deeper blue here the
    // short link read at 96 px only some of the time (measured, 18 Dec)
    snow: [0xe2_e6_f4, 0xf4_f5_fb],
    lights: 0xf2_e6_c0,
    jewels: [0x3a_2a_8a, 0x6a_2a_7a, 0x1e_3a_8a, 0x5a_44_14],
    star: [0x5a_44_14, 0xf6_ea_c0, 0xd8_c0_70],
    skirt: [0x3a_2a_6a, 0x2a_1e_50, 0xe8_e4_f6],
    field: [0x2a_2a_30, 0x34_34_3c],
    floor: 0xf4_f4_f8,
    gifts: [
      { box: 0x1a_14_40, paper: 0xe8_e4_fa, bow: 0x5a_44_14, side: 0x5a_48_c0 },
      { box: 0x0e_1a_44, paper: 0xe0_e8_fa, bow: 0x6a_2a_7a, side: 0x34_58_c0 },
      { box: 0x2a_10_3a, paper: 0xf2_e2_f4, bow: 0x1e_3a_8a, side: 0x92_44_a6 },
    ],
    frame: {
      main: 0x2a_34_58,
      pale: 0xf0_f0_f6,
      dots: [0x2c_4c_86, 0xd8_c0_70],
    },
    beads: [0x3a_2a_8a, 0x6a_2a_7a],
  },
};

/** A colour's lightness as a camera sees it (sRGB, 0 to 1). */
function lightnessOf(colour: THREE.Color): number {
  const c = colour.clone().convertLinearToSRGB();
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

const DARK_MAX = 0.31;
const LIGHT_MIN = 0.8;
const BEAD_MAX = 0.39;
const EYE_MAX = 0.16;
const WHITE = new THREE.Color(0xff_ff_ff);

/**
 * A colour's grey as the decoders weigh it (Rec. 709): green counts for
 * more than in `lightnessOf`, so a teal or a leaf green that looks deep
 * enough is lighter to a scanner than a red or a blue of the same depth.
 */
function greyOf(colour: THREE.Color): number {
  const c = colour.clone().convertLinearToSRGB();
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/**
 * A dark pixel's tone: the hue as given, deepened until it reads as dark
 * by both measures. Measured on the flat picture at 96 px: a finder eye
 * whose ring was a teal of grey 0.345 read only some of the time, and
 * every time at 0.32 or under.
 */
function deep(hex: number, max = DARK_MAX): THREE.Color {
  const colour = new THREE.Color(hex);
  for (
    let i = 0;
    i < 80 && (lightnessOf(colour) > max || greyOf(colour) > max + 0.01);
    i++
  ) {
    colour.multiplyScalar(0.97);
  }
  return colour;
}

/** A light pixel's tone: the hue as given, paled until it reads as light. */
function pale(hex: number): THREE.Color {
  const colour = new THREE.Color(hex);
  for (let i = 0; i < 60 && lightnessOf(colour) < LIGHT_MIN; i++) {
    colour.lerp(WHITE, 0.08);
  }
  return colour;
}

/** Every tone a pixel can ask for, by name, for one palette. */
function tonesOf(p: PixelPalette): Record<string, THREE.Color> {
  const tones: Record<string, THREE.Color> = {
    lit: pale(p.lights),
    sn0: pale(p.snow[0]),
    sn1: pale(p.snow[1]),
    stD: deep(p.star[0]),
    stL: pale(p.star[1]),
    skA: deep(p.skirt[0]),
    skB: deep(p.skirt[1]),
    skL: pale(p.skirt[2]),
    fdA: deep(p.field[0]),
    fdB: deep(p.field[1]),
    sideA: new THREE.Color(p.sides[0]),
    sideB: new THREE.Color(p.sides[1]),
    sideSk: new THREE.Color(p.skirt[0]),
    frM: new THREE.Color(p.frame.main),
    frP: new THREE.Color(p.frame.pale),
    frD0: new THREE.Color(p.frame.dots[0]),
    frD1: new THREE.Color(p.frame.dots[1]),
  };
  for (const [i, green] of p.greens.entries()) {
    tones[`g${i}`] = deep(green);
  }
  for (let i = 0; i < 6; i++) {
    tones[`j${i}`] = deep(p.jewels[i % p.jewels.length] as number);
  }
  for (let i = 0; i < 3; i++) {
    const gift = p.gifts[i % p.gifts.length] as PixelPalette["gifts"][number];
    // The finder eyes deeper than anything else in the picture: a scanner
    // finds the code by them. Measured on the flat picture at 96 px: with
    // rings at 0.27 three palettes read only some of the time; at 0.16
    // (and bows at 0.2) all six read every time.
    tones[`e${i}box`] = deep(gift.box, EYE_MAX);
    tones[`e${i}paper`] = pale(gift.paper);
    tones[`e${i}bow`] = deep(gift.bow, EYE_MAX + 0.04);
    tones[`e${i}side`] = new THREE.Color(gift.side);
  }
  return tones;
}

/** One module's pixel: where it is, how tall, and its tones by name. */
interface Pixel {
  /** In the tree's crown (it carries a leaf in the folded kind) */
  crown: boolean;
  cx: number;
  cz: number;
  dark: boolean;
  /** How far out in its tier (0 at the trunk side, 1 at the tip) */
  f: number;
  h: number;
  /** A shade on the top's tone (1 or a little under) */
  shade: number;
  side: string;
  /** The angle round the trunk */
  theta: number;
  top: string;
  x: number;
  y: number;
}

const frac = (v: number) => v - Math.floor(v);
/** Points on each tier of boughs, seen from above. */
const POINTS = 8;

/** The picture: every module's pixel for this code. */
function planPixels(
  dark: readonly (readonly boolean[])[],
  size: number,
  rand: () => number,
  kind: PixelKind,
) {
  const half = size / 2;
  const radius = half * (size <= 29 ? 0.74 : 0.76);
  const tiers = size <= 29 ? 3 : size <= 45 ? 4 : 5;
  const height = radius * (kind === "pixel" ? 1.45 : 1.25);
  const starRadius = Math.max(1.65, radius * 0.2);
  const eyes = finderOrigins(size);
  const aligns = alignmentCentres(dark);
  /**
   * The crown from above: tiers of boughs, each a star of eight points,
   * every other one turned half a point, the upper ones lying over the
   * lower. Returns the tier a point is in, how far out in it, how near a
   * point of the star, and the crown's height there (null outside it).
   */
  const crownAt = (dx: number, dz: number) => {
    const r = Math.hypot(dx, dz);
    const theta = Math.atan2(dz, dx);
    let inner = 0;
    for (let k = 0; k < tiers; k++) {
      const tip =
        1 -
        2 *
          Math.abs(
            frac((theta * POINTS) / (2 * Math.PI) + (tiers - k) * 0.5) - 0.5,
          );
      const outer = ((radius * (k + 1)) / tiers) * (0.68 + 0.32 * tip);
      if (r <= outer) {
        const f = Math.min(1, Math.max(0, (r - inner) / (outer - inner)));
        const h =
          kind === "pixel"
            ? height * (1 - (k + 0.85 * f) / tiers)
            : // Folded: the same tiers, rounded off towards a dome
              height *
              (0.55 * (1 - (k + 0.85 * f) / tiers) +
                0.45 * Math.cos(((r / radius) * Math.PI) / 2) ** 0.9);
        return { f, h: Math.max(0.6, h), k, r, theta, tip };
      }
      inner = Math.max(inner, outer);
    }
    return null;
  };
  const pixels: Pixel[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isDark = dark[y]?.[x] === true;
      const dx = x + 0.5 - half;
      const dz = y + 0.5 - half;
      const pixel: Pixel = {
        crown: false,
        cx: dx,
        cz: dz,
        dark: isDark,
        f: 0,
        h: 0,
        shade: 1,
        side: "",
        theta: Math.atan2(dz, dx),
        top: "",
        x,
        y,
      };
      const eye = eyes.findIndex(
        (o) => x >= o.x && x < o.x + 7 && y >= o.y && y < o.y + 7,
      );
      const align = aligns.findIndex(
        (a) => Math.abs(a.x - x) <= 2 && Math.abs(a.y - y) <= 2,
      );
      const crown = crownAt(dx, dz);
      const r = Math.hypot(dx, dz);
      if (eye >= 0) {
        // A present: a box, a square of paper on its lid, a bow in the middle
        const o = eyes[eye] as { x: number; y: number };
        const ring = Math.max(Math.abs(x - o.x - 3), Math.abs(y - o.y - 3));
        pixel.top = isDark
          ? ring <= 1
            ? `e${eye}bow`
            : `e${eye}box`
          : `e${eye}paper`;
        pixel.side = `e${eye}side`;
        pixel.h = ring <= 1 ? 2.9 : 2.2;
      } else if (align >= 0) {
        // A small present of its own, sitting where it falls
        const a = aligns[align] as { x: number; y: number };
        const ring = Math.max(Math.abs(x - a.x), Math.abs(y - a.y));
        const under = crownAt(a.x + 0.5 - half, a.y + 0.5 - half);
        const gift = align % 3;
        // In the very middle it is the star's own
        const star = Math.hypot(a.x + 0.5 - half, a.y + 0.5 - half) < 1;
        pixel.top = star
          ? isDark
            ? "stD"
            : "stL"
          : isDark
            ? ring === 0
              ? `e${gift}bow`
              : `e${gift}box`
            : `e${gift}paper`;
        pixel.side = star ? "sideB" : `e${gift}side`;
        pixel.h = (under ? under.h : 0.6) + (ring === 0 ? 0.9 : 0.5);
      } else if (
        (Math.abs(dx) / starRadius) ** 0.65 +
          (Math.abs(dz) / starRadius) ** 0.65 <=
        1
      ) {
        pixel.top = isDark ? "stD" : "stL";
        pixel.side = "sideB";
        pixel.h = height + (r < 0.8 ? 1 : 0.5);
      } else if (crown) {
        pixel.crown = true;
        pixel.f = crown.f;
        // Tiers turn about: a paler one with snow on it, then a deeper one
        const pale = (tiers - 1 - crown.k) % 2 === 0;
        const atTip = crown.tip > 0.7 && crown.f > 0.55;
        const jewel = (x * 7 + y * 13) % 6;
        if (isDark) {
          // Folded, the pixel is the deep tone under a lighter leaf
          const inShade = kind === "fold" || crown.f < 0.3;
          pixel.top = atTip
            ? `j${jewel}`
            : pale
              ? inShade
                ? "g1"
                : "g3"
              : inShade
                ? "g0"
                : "g1";
          pixel.shade = 0.88 + 0.12 * rand();
        } else {
          const lamp = (x * 5 + y * 11) % 9 === 0;
          pixel.top = lamp ? "lit" : pale || crown.f > 0.8 ? "sn1" : "sn0";
        }
        pixel.side = pale ? "sideB" : "sideA";
        pixel.h = crown.h + (isDark && atTip ? 0.5 : 0);
      } else if (r <= radius * 1.06 + 0.5) {
        // The skirt: a knitted round under the lowest boughs
        const stitch =
          Math.floor((Math.atan2(dz, dx) / (2 * Math.PI)) * 24 + 24) % 2;
        pixel.top = isDark ? (stitch === 0 ? "skA" : "skB") : "skL";
        pixel.side = "sideSk";
        pixel.h = 0.4;
      } else if (isDark) {
        pixel.top = rand() < 0.5 ? "fdA" : "fdB";
        pixel.side = pixel.top;
        pixel.h = 0.2;
        pixel.shade = 0.88 + 0.12 * rand();
      }
      if (kind === "pixel" && pixel.h > 0.45) {
        // Stacked pixels: every height is a whole number of half blocks
        pixel.h = Math.round(pixel.h * 2) / 2;
      }
      pixels.push(pixel);
    }
  }
  return { height, pixels, radius };
}

/**
 * The picture on its own, as flat colours: each module's top tone as an
 * sRGB hex number, row by row (the floor's tone where no pixel stands).
 * The scenes draw exactly this from above; tests read it.
 */
export function pixelPicture(
  dark: readonly (readonly boolean[])[],
  rand: () => number,
  kind: PixelKind,
  colour: string,
): number[][] {
  const size = dark.length;
  const palette =
    PIXEL_PALETTES[colour] ?? (PIXEL_PALETTES.mixed as PixelPalette);
  const tones = tonesOf(palette);
  const floor = pale(palette.floor);
  const rows: number[][] = Array.from({ length: size }, () => []);
  const tone = new THREE.Color();
  for (const p of planPixels(dark, size, rand, kind).pixels) {
    tone.copy(p.h > 0 ? (tones[p.top] ?? floor) : floor);
    if (p.dark) tone.multiplyScalar(p.shade);
    (rows[p.y] as number[])[p.x] = tone.getHex(THREE.SRGBColorSpace);
  }
  return rows;
}

/** A pixel's top: a slightly darker rim, so each one reads as a pixel. */
function rimTexture(strength: number): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 64, 64);
    context.strokeStyle = `rgba(0,0,0,${strength})`;
    context.lineWidth = 5;
    context.strokeRect(0, 0, 64, 64);
    context.strokeStyle = `rgba(0,0,0,${strength * 0.45})`;
    context.lineWidth = 3;
    context.strokeRect(5, 5, 54, 54);
  });
  return texture;
}

/** The floor: plain and light, with a faint dot where four modules meet. */
function floorTexture(): THREE.CanvasTexture {
  return paintTexture(64, 64, (context) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = "rgba(90,80,60,0.05)";
    for (const [x, y] of [
      [0, 0],
      [64, 0],
      [0, 64],
      [64, 64],
    ] as const) {
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
    }
  });
}

/** A five-pointed star, flat, `radius` to its points. */
function starGeometry(radius: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/**
 * A leaf for the folded kind: pointed, with a midrib (white: tinted per
 * leaf). `veins` is how dark the ribs are: faint on a light module's leaf,
 * where a dark line would count against the module.
 */
function leafTexture(veins: number): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (context) => {
    context.clearRect(0, 0, 128, 128);
    context.fillStyle = "#fff";
    context.beginPath();
    context.moveTo(64, 126);
    context.bezierCurveTo(-8, 96, 2, 30, 64, 2);
    context.bezierCurveTo(126, 30, 136, 96, 64, 126);
    context.fill();
    context.strokeStyle = `rgba(0,0,0,${veins})`;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(64, 122);
    context.lineTo(64, 10);
    context.stroke();
    context.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const y = 104 - i * 19;
      context.beginPath();
      context.moveTo(64, y);
      context.lineTo(64 - 34 + i * 4, y - 20);
      context.moveTo(64, y);
      context.lineTo(64 + 34 - i * 4, y - 20);
      context.stroke();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

const smooth = (from: number, to: number, t: number) => {
  const f = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return f * f * (3 - 2 * f);
};

/** A pixel's top, a hair inside its square (see the instance matrices below). */
const TOP = 0.985;
/** The angled view shared by the picture-first scenes. */
export const PIXEL_ANGLED = {
  yaw: 45,
  pitch: 33,
  fov: 24,
  zoom: 1,
  targetY: 0,
};

/** Builds a picture-first tree: stacked pixels, or pixels with a folding leaf each. */
export function buildPixelTree(
  { choice, dark, rand, size }: BuildContext,
  kind: PixelKind,
): THREE.Group {
  const half = size / 2;
  const tile = tileHalf(size);
  const group = new THREE.Group();
  const { height, pixels, radius } = planPixels(dark, size, rand, kind);
  const standing = pixels.filter((p) => p.h > 0);
  const darks = standing.filter((p) => p.dark);
  const lights = standing.filter((p) => !p.dark);

  // ---- Materials (tones are set per pixel; these carry the surface only)
  const matte = (extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ roughness: 0.86, ...extra });
  const darkTop = matte({ map: rimTexture(0.3) });
  const lightTop = matte({ map: rimTexture(0.03) });
  const sideTone = matte({ roughness: 0.92 });
  const bed = matte({ color: 0x12_30_20, roughness: 1 });
  const floorMap = floorTexture();
  floorMap.repeat.set(tile * 2, tile * 2);
  const floor = matte({ color: 0xfa_f6_ee, map: floorMap, roughness: 0.94 });
  const tileSide = matte({ color: 0xe9_e2_d8 });
  const trim = matte({ color: 0xc0_39_2f });
  const frameTone = matte({ roughness: 0.8 });
  const gold = matte({ color: 0xf0_b8_30, roughness: 0.45, metalness: 0.35 });

  group.add(createTile({ floor, half: tile, side: tileSide, trim }));

  // ---- The dark bed: a flat mask exactly on the dark modules, under the pixels
  {
    const positions: number[] = [];
    for (const p of pixels) {
      if (!p.dark) continue;
      const x0 = p.cx - 0.5;
      const z0 = p.cz - 0.5;
      positions.push(x0, 0, z0, x0, 0, z0 + 1, x0 + 1, 0, z0 + 1);
      positions.push(x0, 0, z0, x0 + 1, 0, z0 + 1, x0 + 1, 0, z0);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.computeVertexNormals();
    const mask = new THREE.Mesh(geometry, bed);
    mask.position.y = 0.004;
    group.add(mask);
  }

  // ---- The pixels' tops: one flat square each, exactly over its module
  const topGeometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const flat = new THREE.Matrix4();
  const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const scale = new THREE.Matrix4().makeScale(TOP, TOP, 1);
  const move = new THREE.Matrix4();
  const tops = (list: Pixel[], material: THREE.Material, role: string) => {
    const mesh = new THREE.InstancedMesh(topGeometry, material, list.length);
    for (const [i, p] of list.entries()) {
      move.makeTranslation(p.cx, p.h, p.cz + TOP / 2);
      flat.copy(move).multiply(lay).multiply(scale);
      mesh.setMatrixAt(i, flat);
    }
    mesh.userData.keep = true;
    mesh.userData.decor = true;
    mesh.userData.cardRole = role;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const darkTops = tops(darks, darkTop, "dark");
  const lightTops = tops(lights, lightTop, "light");

  // ---- Their sides: four walls each, straight up (edge-on from above)
  const wallGeometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  {
    // Without the top and bottom faces (groups 2 and 3 of a box)
    const index = wallGeometry.index as THREE.BufferAttribute;
    const kept: number[] = [];
    for (const g of wallGeometry.groups) {
      if (g.materialIndex === 2 || g.materialIndex === 3) continue;
      for (let i = g.start; i < g.start + g.count; i++) {
        kept.push(index.getX(i));
      }
    }
    wallGeometry.setIndex(kept);
    wallGeometry.clearGroups();
  }
  const walls = new THREE.InstancedMesh(
    wallGeometry,
    sideTone,
    standing.length,
  );
  for (const [i, p] of standing.entries()) {
    flat.makeScale(1, p.h, 1).setPosition(p.cx, 0, p.cz);
    walls.setMatrixAt(i, flat);
  }
  walls.userData.keep = true;
  walls.userData.upright = true;
  walls.castShadow = true;
  walls.receiveShadow = true;
  walls.frustumCulled = false;
  group.add(walls);

  // ---- The folded kind: a leaf on every dark pixel of the crown, hinged
  // at its own middle. Flat and inside its square facing you; lifted, larger
  // and tipped outwards at an angle.
  const leafy = (list: Pixel[]) =>
    kind === "fold"
      ? list.filter((p) => p.crown && /^(g|sn)\d$/.test(p.top))
      : [];
  const leafSets: { list: Pixel[]; mesh: THREE.InstancedMesh }[] = [];
  for (const [list, role] of [
    [leafy(darks), "dark"],
    [leafy(lights), "light"],
  ] as const) {
    if (list.length === 0) continue;
    const leafTone = new THREE.MeshStandardMaterial({
      map: leafTexture(role === "dark" ? 0.3 : 0.05),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    const mesh = new THREE.InstancedMesh(topGeometry, leafTone, list.length);
    mesh.userData.keep = true;
    mesh.userData.decor = true;
    mesh.userData.cardRole = role;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    leafSets.push({ list, mesh });
  }
  const tilt = new THREE.Matrix4();
  const axis = new THREE.Vector3();
  const centre = new THREE.Matrix4().makeTranslation(0, -0.5, 0);
  const grow = new THREE.Matrix4();
  const spin = new THREE.Matrix4();
  const placeLeaves = (t: number) => {
    const open = 1 - smooth(0.05, 0.95, t);
    for (const { list, mesh } of leafSets) {
      for (const [i, p] of list.entries()) {
        // The leaf's tip points away from the trunk, in quarter turns so
        // that flat it lies square on its module
        const quarter = Math.round(p.theta / (Math.PI / 2));
        const wobble = ((p.x * 31 + p.y * 17) % 7) / 7 - 0.5;
        const angle = (0.62 + 0.28 * p.f + 0.2 * wobble) * open;
        const s = 0.94 + (p.dark ? 1.15 + 0.5 * p.f : 0.7) * open;
        axis.set(-Math.sin(p.theta), 0, Math.cos(p.theta));
        tilt.makeRotationAxis(axis, -angle);
        spin.makeRotationY(-quarter * (Math.PI / 2) - Math.PI / 2);
        grow.makeScale(s, s, 1);
        move.makeTranslation(p.cx, p.h + 0.03 + 0.32 * open, p.cz);
        flat
          .copy(move)
          .multiply(tilt)
          .multiply(spin)
          .multiply(lay)
          .multiply(grow)
          .multiply(centre);
        mesh.setMatrixAt(i, flat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  // ---- Beads: a few round ornaments, each sitting on its own dark pixel
  const fixed = functionMask(dark);
  const byCell = new Map(pixels.map((p) => [`${p.x},${p.y}`, p]));
  const beadCells = accentCells(dark, rand, (x, y) => {
    const p = byCell.get(`${x},${y}`);
    return Boolean(p?.dark && p.crown && !fixed[y]?.[x]);
  });
  const beadTones = [0, 1, 2].map(() =>
    matte({ roughness: 0.5, metalness: 0.1 }),
  );
  const beadGeometry = new THREE.SphereGeometry(0.3, 14, 10);
  for (const [i, cell] of beadCells.entries()) {
    const p = byCell.get(`${cell.x},${cell.y}`) as Pixel;
    const bead = new THREE.Mesh(
      beadGeometry,
      beadTones[i % beadTones.length] as THREE.Material,
    );
    bead.position.set(p.cx, p.h + 0.26, p.cz);
    bead.castShadow = true;
    bead.userData.accent = true;
    bead.userData.cell = [p.cx - 0.5, p.cz - 0.5];
    group.add(bead);
  }
  group.userData.accentCount = beadCells.length;

  // ---- The star on top: upright, thin, over the middle pixel
  const middle = byCell.get(`${(size - 1) / 2},${(size - 1) / 2}`);
  const starSize = Math.max(1.5, radius * 0.17);
  const top = (middle?.h ?? height) + starSize * 0.95;
  const star = new THREE.Mesh(starGeometry(starSize, 0.12), gold);
  star.position.set(0, top, 0);
  star.rotation.y = (PIXEL_ANGLED.yaw * Math.PI) / 180;
  star.castShadow = true;
  star.userData.keep = true;
  star.userData.upright = true;
  star.userData.offCode = true;
  group.add(star);

  // ---- The border: three rows of pixels round the quiet zone, posts at the corners
  const inner = half + QUIET;
  const frameCells: { h: number; tone: string; x: number; z: number }[] = [];
  for (let gz = -tile; gz < tile; gz++) {
    for (let gx = -tile; gx < tile; gx++) {
      const x = gx + 0.5;
      const z = gz + 0.5;
      const ax = Math.abs(x);
      const az = Math.abs(z);
      if (Math.max(ax, az) < inner) continue;
      const row = Math.floor(Math.max(ax, az) - inner);
      if (ax > inner && az > inner) {
        // A corner post: a block of nine with a raised dot
        const mid =
          Math.floor(ax - inner) === 1 && Math.floor(az - inner) === 1;
        frameCells.push({
          h: mid ? 1.5 : 0.95,
          tone: mid ? "frD1" : "frM",
          x,
          z,
        });
        continue;
      }
      const along = Math.round((ax > az ? z : x) + 1000);
      if (row === 1) {
        const dot = along % 4 === 0 ? "frD0" : along % 4 === 2 ? "frD1" : "";
        frameCells.push({
          h: dot ? 0.7 : 0.3,
          tone: dot || "frP",
          x,
          z,
        });
      } else {
        frameCells.push({ h: 0.55, tone: "frM", x, z });
      }
    }
  }
  const frame = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    frameTone,
    frameCells.length,
  );
  for (const [i, c] of frameCells.entries()) {
    flat.makeScale(1, c.h, 1).setPosition(c.x, 0, c.z);
    frame.setMatrixAt(i, flat);
  }
  frame.userData.keep = true;
  frame.userData.offCode = true;
  frame.castShadow = true;
  frame.receiveShadow = true;
  frame.frustumCulled = false;
  group.add(frame);

  group.userData.framePoints = [
    new THREE.Vector3(0, top + starSize * 1.1, 0),
    ...[
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].flatMap(([sx, sz]) => [
      new THREE.Vector3((sx as number) * tile, 1.5, (sz as number) * tile),
      new THREE.Vector3((sx as number) * tile, -SLAB, (sz as number) * tile),
    ]),
  ];
  group.userData.radius = tile * Math.SQRT2;
  group.userData.faceRadius = tile;

  // ---- Colour (in place) and the turn (the camera's; the scene only settles its leaves)
  const colour = new THREE.Color();
  const paint = (mesh: THREE.InstancedMesh, list: Pixel[], side: boolean) => {
    return (tones: Record<string, THREE.Color>) => {
      for (const [i, p] of list.entries()) {
        const tone = tones[side ? p.side : p.top] ?? WHITE;
        colour.copy(tone);
        if (!side && p.dark) colour.multiplyScalar(p.shade);
        mesh.setColorAt(i, colour);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
  };
  const painters = [
    paint(darkTops, darks, false),
    paint(lightTops, lights, false),
    paint(walls, standing, true),
  ];
  group.userData.applyOptions = (options: { colour: string }) => {
    const p = PIXEL_PALETTES[options.colour] ?? PIXEL_PALETTES.mixed;
    if (!p) return;
    const tones = tonesOf(p);
    for (const apply of painters) apply(tones);
    for (const { list, mesh } of leafSets) {
      for (const [i, leaf] of list.entries()) {
        // A leaf a step off the pixel under it, so it shows facing you
        const other = leaf.dark
          ? `g${Math.min(3, Number(leaf.top[1]) + 2)}`
          : leaf.top === "sn0"
            ? "sn1"
            : "sn0";
        colour.copy(tones[other] ?? WHITE);
        mesh.setColorAt(i, colour);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    for (const [i, c] of frameCells.entries()) {
      frame.setColorAt(i, tones[c.tone] ?? WHITE);
    }
    if (frame.instanceColor) frame.instanceColor.needsUpdate = true;
    for (const [i, material] of beadTones.entries()) {
      material.color.copy(
        deep(p.beads[i % p.beads.length] as number, BEAD_MAX),
      );
    }
    bed.color.copy(tones.g1 ?? WHITE);
    floor.color.copy(pale(p.floor));
    trim.color.setHex(p.frame.main);
    gold.color.setHex(p.star[2]);
  };
  group.userData.onTurn = (t: number) => {
    // Facing you the light is straight overhead: no pixel shades its neighbour
    const faced = t > 0.995;
    for (const mesh of [darkTops, lightTops, walls, frame]) {
      mesh.castShadow = !faced;
    }
    // The star stays where it is and draws in to its own pixel's width
    star.scale.setScalar(1 - (1 - 0.45 / starSize) * smooth(0.55, 1, t));
    star.position.y =
      (middle?.h ?? height) + starSize * 0.95 * star.scale.x + 0.02;
    placeLeaves(t);
  };
  group.userData.applyOptions({ colour: choice?.colour ?? "mixed" });
  group.userData.onTurn(0);
  return group;
}

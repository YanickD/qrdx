import * as THREE from "three";
import {
  flatShape,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  type PixelThing,
  pixelPart,
  pixelScene,
  rectPoints,
  starPoints,
} from "./pixel-kit";

/**
 * Birthday balloons: a great wrapped gift seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family. The gift
 * lies at the middle, its ribbon crossed over it under a bow, and the
 * balloons float in a ring round it over blocks of four modules, deep
 * ones over dark blocks and pastel ones over light blocks; confetti lies
 * between them, party hats and cupcakes stand on the floor and a balloon
 * sits in each finder eye. At an angle the balloons stand on their
 * strings at several heights round the gift (see pixel-kit.ts). No
 * figures, no writing.
 */

const DEEP = [0xd0_22_3a, 0x24_52_d0, 0x7a_32_c8, 0x1e_8a_4a] as const;
const PALE = [0xff_c0_c8, 0xc0_d4_ff, 0xff_ec_a0, 0xc4_f0_c8] as const;

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  gifts: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    ...Object.fromEntries(DEEP.map((hex, i) => [`deep${i}`, hex])),
    ...Object.fromEntries(PALE.map((hex, i) => [`pale${i}`, hex])),
    ...Object.fromEntries(DEEP.map((hex, i) => [`dot${i}`, hex])),
    ...Object.fromEntries(DEEP.map((hex, i) => [`bit${i}`, hex])),
    ...Object.fromEntries(DEEP.map((hex, i) => [`eye${i}`, hex])),
    gift0: gifts[0],
    gift1: gifts[1],
    gift2: gifts[2],
    giftPale0: gifts[0],
    giftPale1: gifts[1],
    giftPale2: gifts[2],
    ribbon: 0xff_dc_70,
    ribbonDeep: 0xb0_78_0a,
    bow: 0xff_c4_58,
    bowDeep: 0xc8_5a_08,
    string: 0xe8_e0_d0,
    stringDeep: 0x5a_52_4a,
    hat: 0xc8_24_5a,
    pom: 0xc8_8a_0a,
    cup: 0xff_e4_c0,
    frosting: 0xff_c0_d8,
    cherry: 0xff_b0_b0,
    eyeKnot: 0x4a_42_3a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  candy: palette(
    [0x6a_0e_2e, 0xa8_1a_44, 0xc0_40_5a],
    0x58_0c_26,
    0xe0_b8_c4,
    [0xe0_3a_6a, 0x2a_8a_d0, 0xf0_b0_20],
  ),
  ocean: palette(
    [0x12_30_6a, 0x1a_4e_96, 0x1e_72_a0],
    0x0e_26_56,
    0xb0_c4_dc,
    [0x2a_7a_e0, 0xf0_7a_3a, 0x2a_b0_a0],
  ),
  citrus: palette(
    [0x6a_32_06, 0xa0_56_0a, 0xb0_80_0e],
    0x58_28_04,
    0xe0_cc_a0,
    [0xf0_8a_1a, 0x4a_a8_3a, 0xe0_3a_5a],
  ),
  grape: palette(
    [0x34_18_6a, 0x5a_2a_9a, 0x7a_3a_b0],
    0x2a_12_56,
    0xcc_bc_e0,
    [0x8a_4a_e0, 0xe0_3a_8a, 0x2a_a0_c0],
  ),
  mint: palette(
    [0x0e_4a_3e, 0x12_70_5a, 0x2e_8a_66],
    0x0c_3c_32,
    0xb0_cc_c0,
    [0x2a_b0_8a, 0xe0_4a_6a, 0xf0_b0_20],
  ),
  midnight: palette(
    [0x1a_1e_4a, 0x2a_2e_72, 0x3e_44_8e],
    0x14_18_3c,
    0xb8_bc_d8,
    [0x3a_4a_d0, 0xe0_3a_6a, 0xf0_b0_20],
  ),
};

const BALLOON = new THREE.IcosahedronGeometry(0.9, 1).scale(1, 1.16, 1);
const KNOT = new THREE.ConeGeometry(0.17, 0.3, 5);
const DOT = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 8);
const BIT = flatShape(starPoints(5, 0.42, 0.18), 0.05);
const HAT = new THREE.ConeGeometry(0.84, 2.1, 10);
const POM = new THREE.IcosahedronGeometry(0.26, 0);
const CUP = new THREE.CylinderGeometry(0.8, 0.56, 0.8, 10);
const FROSTING = new THREE.ConeGeometry(0.84, 1, 8);
const CHERRY = new THREE.IcosahedronGeometry(0.22, 0);
const EYE_BALLOON = new THREE.IcosahedronGeometry(1.4, 1).scale(1, 1.14, 1);
const EYE_KNOT = new THREE.ConeGeometry(0.3, 0.5, 5);
const EYE_STRING = new THREE.CylinderGeometry(0.07, 0.07, 0.7, 4);

/** A balloon on a short string, filling a finder eye's middle. */
function eyeBalloon(m: PixelMaterials, index: number): THREE.Object3D {
  const group = new THREE.Group();
  const tone = m[`eye${index % 3}`] as THREE.Material;
  group.add(
    pixelPart(EYE_STRING, m.eyeKnot as THREE.Material, [0, 0.35, 0]),
    pixelPart(EYE_KNOT, tone, [0, 0.86, 0]),
    pixelPart(EYE_BALLOON, tone, [0, 2.6, 0]),
  );
  return group;
}

/** A kind of balloon: its tone, the tone of module it floats over, and how high. */
const balloon = (
  on: "dark" | "light",
  slot: string,
  string: string,
  high: number,
): PixelThing => ({
  on,
  where: "any",
  zone: "ring",
  share: 0,
  span: 2,
  count: (size) => Math.max(3, Math.round(size * 0.13)),
  rise: { by: (size) => high * (size / 29) ** 0.7, slot: string },
  make: (m) => {
    const group = new THREE.Group();
    const tone = m[slot] as THREE.Material;
    group.add(
      pixelPart(KNOT, tone, [0, 0.1, 0]),
      pixelPart(BALLOON, tone, [0, 1.2, 0]),
    );
    return group;
  },
});

/** The great gift at the middle: its half size and its height, and how far out the ring of balloons reaches. */
const giftOf = (size: number) => ({
  half: Math.max(3.5, Math.round(size * 0.16) + 0.5),
  high: size * 0.2,
});
const ringOf = (size: number) => giftOf(size).half + size * 0.28;
/** A bow's loop: a rounded leaf from the knot out along `angle`. */
const loop = (reach: number, angle: number) =>
  Array.from({ length: 14 }, (_, i) => {
    const f = i / 13;
    const a = angle + (f - 0.5) * 1.5;
    const r = reach * Math.sin(Math.PI * f) ** 0.6;
    return [Math.cos(a) * r, Math.sin(a) * r] as [number, number];
  });

export const balloonsSubject: PixelSubject = {
  id: "balloons",
  palettes: PALETTES,
  lift: 1,
  motif: [
    [0, 0.34],
    [0.22, -0.22],
    [-0.22, -0.22],
  ],
  slots: {
    ...Object.fromEntries(DEEP.map((_, i) => [`deep${i}`, "bright"])),
    ...Object.fromEntries(PALE.map((_, i) => [`pale${i}`, "pale"])),
    ...Object.fromEntries(DEEP.map((_, i) => [`dot${i}`, "dark"])),
    ...Object.fromEntries(DEEP.map((_, i) => [`bit${i}`, "light"])),
    ...Object.fromEntries(DEEP.map((_, i) => [`eye${i}`, "base"])),
    gift0: "free",
    gift1: "free",
    gift2: "free",
    giftPale0: "pale",
    giftPale1: "pale",
    giftPale2: "pale",
    ribbon: "pale",
    ribbonDeep: "bright",
    bow: "pale",
    bowDeep: "bright",
    string: "pale",
    stringDeep: "base",
    hat: "bright",
    pom: "bright",
    cup: "pale",
    frosting: "pale",
    cherry: "pale",
    eyeKnot: "base",
  } as PixelSubject["slots"],
  plan: (size) => {
    const gift = giftOf(size);
    const ring = ringOf(size);
    return ({ dx, dz, r }) => {
      const out = Math.max(Math.abs(dx), Math.abs(dz));
      if (out <= gift.half) {
        // The great gift: a flat-topped box in its paper, its lid a step higher at the rim
        const rim = out > gift.half - 1;
        return {
          h: gift.high + (rim ? 0.5 : 0),
          inside: true,
          peak: 0.04,
          t: rim ? 0.55 : 0.95,
          v: rim ? 0.74 : 1,
          wall: "gift0",
        };
      }
      // The floor, deeper under the ring of balloons
      const under = r <= ring;
      return {
        h: 0.14,
        t: 0.05,
        v: under ? 0.5 : 0.62,
        zone: under ? "ring" : undefined,
      };
    };
  },
  inlays: (size) => {
    const gift = giftOf(size);
    const band = Math.max(0.95, size * 0.036);
    const bow = gift.half * 0.72;
    const lifted = (r: number) => gift.high + 0.2 + 1.5 * Math.min(1, r / bow);
    return [
      // The gift's paper on its light modules, and its lid's rim a shade apart
      {
        at: [0, 0],
        light: "giftPale0",
        outline: rectPoints(gift.half * 2, gift.half * 2),
      },
      {
        at: [0, 0],
        light: "giftPale1",
        outline: rectPoints(gift.half * 2, gift.half * 2),
        hole: rectPoints(gift.half * 2 - 2, gift.half * 2 - 2),
      },
      // Its ribbon, crossed
      {
        at: [0, 0],
        dark: "ribbonDeep",
        light: "ribbon",
        outline: rectPoints(band * 2, gift.half * 2),
      },
      {
        at: [0, 0],
        dark: "ribbonDeep",
        light: "ribbon",
        outline: rectPoints(gift.half * 2, band * 2),
      },
      // The bow: four loops rising from the knot, two long and two short
      ...[0.6, 0.6 + Math.PI, 2.2, 2.2 + Math.PI].map(
        (angle, i): PixelInlay => ({
          at: [0, 0],
          dark: "bowDeep",
          light: "bow",
          outline: loop(i < 2 ? bow : bow * 0.72, angle),
          height: lifted,
        }),
      ),
      {
        at: [0, 0],
        dark: "ribbonDeep",
        light: "ribbon",
        outline: rectPoints(band * 1.7, band * 1.7),
        height: () => gift.high + 0.5,
      },
    ];
  },
  eyePiece: eyeBalloon,
  things: [
    balloon("dark", "deep0", "stringDeep", 8.4),
    balloon("light", "pale0", "string", 7.2),
    balloon("dark", "deep1", "stringDeep", 6.2),
    balloon("light", "pale1", "string", 5.4),
    balloon("dark", "deep2", "stringDeep", 4.6),
    balloon("light", "pale2", "string", 9.2),
    balloon("dark", "deep3", "stringDeep", 7.4),
    balloon("light", "pale3", "string", 4),
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(2, Math.round(size * 0.06)),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(HAT, m.hat as THREE.Material, [0, 1.05, 0]),
          pixelPart(POM, m.pom as THREE.Material, [0, 2.2, 0]),
        );
        return group;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(2, Math.round(size * 0.06)),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(CUP, m.cup as THREE.Material, [0, 0.4, 0]),
          pixelPart(FROSTING, m.frosting as THREE.Material, [0, 1.3, 0]),
          pixelPart(CHERRY, m.cherry as THREE.Material, [0, 1.9, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "any",
      share: 1,
      make: (m, rand) =>
        pixelPart(
          DOT,
          m[`dot${Math.floor(rand() * 4)}`] as THREE.Material,
          [0, 0.05, 0],
        ),
    },
    {
      on: "light",
      where: "any",
      share: 1,
      make: (m, rand) => {
        const bit = pixelPart(
          BIT,
          m[`bit${Math.floor(rand() * 4)}`] as THREE.Material,
          [0, 0.07, 0],
        );
        bit.rotation.y = rand() * Math.PI * 2;
        return bit;
      },
    },
  ],
};

export const balloons = pixelScene(balloonsSubject);

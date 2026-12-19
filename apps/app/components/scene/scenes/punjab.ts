import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  rectPoints,
} from "./pixel-kit";

/**
 * Punjab mustard fields: a round of farmland seen from above, drawn with
 * the code's own modules. Every dark module is a tile in one family (soil
 * by default) and the light modules of the fields are mustard in flower,
 * yellow rows and green rows turn about. A round brick well stands among
 * them with a channel of water running from it, a red tractor is at work
 * in the rows and embroidered squares lie on the ground outside. At an
 * angle the mustard stands in tall ridges, the well has a post at each
 * side and a beam across them, and the tractor has its big rear wheels
 * and a roof on posts over the seat (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  cloth: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    mustardDark: 0xb0_6a_00,
    mustardLight: 0xff_e0_3a,
    mustard: 0xf6_c8_1a,
    leafDark: 0x1e_5e_1a,
    leafLight: 0xbc_ec_8a,
    leaf: 0x4a_a0_3a,
    brickDark: 0x8a_2a_12,
    brickLight: 0xf4_b4_9a,
    brick: 0xc0_4a_2a,
    waterDark: 0x12_5a_9a,
    waterLight: 0xa4_dc_f6,
    wood: 0x8a_5a_2a,
    bodyDark: 0xa8_14_14,
    bodyLight: 0xff_a8_98,
    body: 0xd8_2a_1e,
    roofDark: 0x3a_42_56,
    roofLight: 0xf0_f2_f8,
    roof: 0x4a_52_6a,
    tyreDark: 0x1e_1e_26,
    tyreLight: 0xc4_c6_d0,
    tyre: 0x2a_2a_32,
    clothBase: cloth[0],
    clothMark: 0xf4_b8_1e,
    clothDeep: cloth[1],
    clothGlow: 0xd0_6a_0a,
    clothPale: cloth[2],
    clothGold: 0xff_e4_7a,
    sheaf: 0x9a_72_10,
    band: 0xa8_1e_2a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  soil: palette(
    [0x4e_2a_0c, 0x86_4e_12, 0xa2_72_1e],
    0x44_24_0a,
    0xe0_cc_a4,
    [0xf0_4a_8a, 0xa8_1e_62, 0xff_b8_d4],
  ),
  indigo: palette(
    [0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2],
    0x14_1a_4e,
    0xb4_bc_dc,
    [0xf0_4a_8a, 0xa8_1e_62, 0xff_b8_d4],
  ),
  phulkari: palette(
    [0x5e_10_3a, 0x9a_1e_62, 0xb4_3e_72],
    0x52_0e_32,
    0xe4_bc_d0,
    [0xf2_7a_1e, 0x1e_4a_8a, 0xff_d0_a0],
  ),
  leaf: palette(
    [0x12_3e_26, 0x1a_66_36, 0x3e_82_32],
    0x0e_36_20,
    0xb0_cc_b0,
    [0xf0_4a_8a, 0xa8_1e_62, 0xff_b8_d4],
  ),
  brick: palette(
    [0x5e_1a_0c, 0x9e_32_14, 0xb8_52_22],
    0x52_16_0a,
    0xe4_c4_b0,
    [0xf0_4a_8a, 0x1e_4a_8a, 0xff_b8_d4],
  ),
  dusk: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    [0xf0_4a_8a, 0xa8_1e_62, 0xff_b8_d4],
  ),
};

const diamondPoints = (r: number): [number, number][] => [
  [r, 0],
  [0, r],
  [-r, 0],
  [0, -r],
];
const PATCH = flatShape(rectPoints(0.84, 0.84), 0.05);
const MARK = flatShape(diamondPoints(0.34), 0.05);
const CLOTH = flatShape(rectPoints(1.8, 1.8), 0.05);
const CLOTH_MARK = flatShape(diamondPoints(0.74), 0.05);
const CLOTH_DOT = flatShape(diamondPoints(0.24), 0.05);
const SHEAF = new THREE.CylinderGeometry(0.62, 1.15, 1.7, 9);
const SHEAF_BAND = new THREE.CylinderGeometry(0.7, 0.7, 0.3, 9);
const SHEAF_EARS = new THREE.CylinderGeometry(1.3, 0.62, 1.2, 9);

/** A sheaf of wheat tied round its middle, standing in the eye. */
function sheaf(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const straw = m.sheaf as THREE.Material;
  group.add(
    pixelPart(SHEAF, straw, [0, 0.85, 0]),
    pixelPart(SHEAF_BAND, m.band as THREE.Material, [0, 1.75, 0]),
    pixelPart(SHEAF_EARS, straw, [0, 2.5, 0]),
  );
  return group;
}

/** An embroidered square: a diamond stitched on a patch of cloth. */
const patch = (base: string, mark: string) => (m: PixelMaterials) => {
  const group = new THREE.Group();
  group.add(
    pixelPart(PATCH, m[base] as THREE.Material, [0, 0.02, 0]),
    pixelPart(MARK, m[mark] as THREE.Material, [0, 0.05, 0]),
  );
  return group;
};

/** A larger embroidered cloth over a block of four light modules. */
function cloth(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const gold = m.clothGold as THREE.Material;
  group.add(
    pixelPart(CLOTH, m.clothPale as THREE.Material, [0, 0.02, 0]),
    pixelPart(CLOTH_MARK, gold, [0, 0.05, 0]),
  );
  for (const [x, z] of [
    [-0.62, -0.62],
    [0.62, -0.62],
    [-0.62, 0.62],
    [0.62, 0.62],
  ] as const) {
    group.add(pixelPart(CLOTH_DOT, gold, [x, 0.05, z]));
  }
  return group;
}

/** The farm for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const row = Math.max(2, Math.round(size / 14.5));
  return {
    half,
    k: (size / 29) ** 0.8,
    round: half * 0.72,
    row,
    well: { x: half * 0.22, z: -half * 0.22, r: half * 0.18 },
    // The tractor: its middle, half its length and half its width
    tractor: {
      x: -half * 0.24,
      z: half * 0.28,
      long: half * 0.21,
      wide: half * 0.14,
    },
  };
}

type Layout = ReturnType<typeof layout>;

/** Which part of the tractor a point is, if any. */
function tractorPart(l: Layout, dx: number, dz: number) {
  const t = l.tractor;
  const u = (dx - t.x) / t.long;
  const v = Math.abs(dz - t.z) / t.wide;
  if (Math.abs(u) > 1 || v > 1) return;
  if (v > 0.5) {
    if (u < -0.15) return "rear";
    return u > 0.55 ? "front" : undefined;
  }
  return u < -0.15 ? "cab" : "bonnet";
}

export const punjabSubject: PixelSubject = {
  id: "punjab",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: diamondPoints(0.24),
  slots: {
    mustardDark: "bright",
    mustardLight: "pale",
    mustard: "free",
    leafDark: "bright",
    leafLight: "pale",
    leaf: "free",
    brickDark: "bright",
    brickLight: "pale",
    brick: "free",
    waterDark: "bright",
    waterLight: "pale",
    wood: "free",
    bodyDark: "bright",
    bodyLight: "pale",
    body: "free",
    roofDark: "bright",
    roofLight: "pale",
    roof: "free",
    tyreDark: "base",
    tyreLight: "pale",
    tyre: "free",
    clothBase: "light",
    clothMark: "light",
    clothDeep: "dark",
    clothGlow: "dark",
    clothPale: "pale",
    clothGold: "pale",
    sheaf: "base",
    band: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const w = l.well;
    return ({ dx, dz, r }) => {
      const part = tractorPart(l, dx, dz);
      if (part) {
        const wheel = part === "rear" || part === "front";
        const h = { rear: 4.4, front: 2.6, cab: 7, bonnet: 3.8 }[part] * l.k;
        // The cab is a roof on its posts, open underneath
        const cab = part === "cab";
        return {
          h,
          from: cab ? h - 0.8 * l.k : undefined,
          inside: true,
          peak: cab ? 0.25 : 0.06,
          stem: cab ? { slot: "body", w: 0.34 } : undefined,
          t: 0.3,
          v: 0.7,
          wall: wheel ? "tyre" : cab ? "roof" : "body",
          zone: "tractor",
        };
      }
      const d = Math.hypot(dx - w.x, dz - w.z);
      if (d <= w.r) {
        // The well: a brick wall round the water, two posts and the beam across them
        const across = Math.abs(dz - w.z) < 0.5;
        const post = across && d > w.r - 1;
        const wall = d > w.r * 0.52;
        const beam = across && !post;
        const h = (across ? 8.2 : wall ? 3.6 : 1) * l.k;
        return {
          h,
          from: beam ? h - 0.8 * l.k : undefined,
          inside: true,
          peak: beam ? 0.3 : 0.05,
          t: 0.5,
          v: 0.8,
          wall: across ? "wood" : "brick",
          zone: wall ? "well" : "water",
        };
      }
      if (r < l.round) {
        const channel = Math.abs(dz - w.z) < 0.5 && dx > w.x;
        if (channel) {
          return { h: 0.2, inside: true, lift: 0, t: 0.9, zone: "channel" };
        }
        // The rows: mustard in flower, then green, turn about
        const yellow = Math.floor((dz + 0.5 + l.row * 40) / l.row) % 2 === 0;
        return {
          h: (yellow ? 3 : 1) * l.k,
          inside: true,
          peak: yellow ? 0.55 : 0.2,
          t: yellow ? 0.8 : 0.3,
          v: yellow ? 0.95 : 0.7,
          wall: yellow ? "mustard" : "leaf",
          zone: yellow ? "mustard" : "green",
        };
      }
      return { h: 0.16, t: 0.2, v: 0.65, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const w = l.well;
    const t = l.tractor;
    const rows: PixelInlay[] = [];
    const first = -Math.ceil(l.round / l.row) - 1;
    for (let i = first; i <= -first; i++) {
      const yellow = ((i % 2) + 2) % 2 === 0;
      const z0 = i * l.row - 0.5;
      const z1 = z0 + l.row;
      const near = Math.min(Math.abs(z0), Math.abs(z1));
      if (near >= l.round && z0 * z1 > 0) continue;
      // A strip of the round field, its ends cut to the circle
      const outline: [number, number][] = [];
      const steps = 10;
      const edge = (z: number) =>
        Math.sqrt(Math.max(0, l.round * l.round - z * z));
      for (let s = 0; s <= steps; s++) {
        const z = z0 + ((z1 - z0) * s) / steps;
        outline.push([edge(z), -z]);
      }
      for (let s = steps; s >= 0; s--) {
        const z = z0 + ((z1 - z0) * s) / steps;
        outline.push([-edge(z), -z]);
      }
      rows.push({
        at: [0, 0],
        dark: yellow ? "mustardDark" : "leafDark",
        light: yellow ? "mustardLight" : "leafLight",
        outline,
      });
    }
    return [
      ...rows,
      // The channel from the well to the field's edge
      {
        at: [(w.x + l.round) / 2, w.z],
        dark: "waterDark",
        light: "waterLight",
        outline: rectPoints(l.round - w.x, 1),
      },
      {
        at: [w.x, w.z],
        dark: "brickDark",
        light: "brickLight",
        outline: discPoints(w.r, 20),
      },
      {
        at: [w.x, w.z],
        dark: "waterDark",
        light: "waterLight",
        outline: discPoints(w.r * 0.52, 16),
      },
      // The tractor: tyres, body, cab roof
      ...[-1, 1].flatMap((s): PixelInlay[] => [
        {
          at: [t.x - t.long * 0.575, t.z + s * t.wide * 0.75],
          dark: "tyreDark",
          light: "tyreLight",
          outline: rectPoints(t.long * 0.85, t.wide * 0.5),
        },
        {
          at: [t.x + t.long * 0.775, t.z + s * t.wide * 0.75],
          dark: "tyreDark",
          light: "tyreLight",
          outline: rectPoints(t.long * 0.45, t.wide * 0.5),
        },
      ]),
      {
        at: [t.x, t.z],
        dark: "bodyDark",
        light: "bodyLight",
        outline: rectPoints(t.long * 2, t.wide),
      },
      {
        at: [t.x - t.long * 0.575, t.z],
        dark: "roofDark",
        light: "roofLight",
        outline: rectPoints(t.long * 0.7, t.wide * 0.8),
      },
    ];
  },
  eyePiece: sheaf,
  things: [
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => size * 0.1,
      make: cloth,
    },
    {
      on: "light",
      where: "outside",
      share: 0.6,
      make: patch("clothBase", "clothMark"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.5,
      make: patch("clothDeep", "clothGlow"),
    },
  ],
};

export const punjab = pixelScene(punjabSubject);

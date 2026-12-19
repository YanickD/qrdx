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
  starPoints,
} from "./pixel-kit";

/**
 * Wedding canopy: a wedding canopy seen from above, drawn with the code's
 * own modules. Every dark module is a tile in one family (rose by default)
 * and the light modules of the round floor are pale. The canopy is a square
 * of silk in four panels under a gold edge, with a bunch of flowers at each
 * corner and garlands along its sides; an aisle of petals between two rows
 * of flowers leads to it, with cushions at either side. At an angle the
 * canopy is a tent of silk on four posts over the aisle (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  silk: [number, number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    floor: 0xfc_e8_cc,
    silkDark: silk[0],
    silkLight: silk[1],
    silkDeep: silk[2],
    silkPale: new THREE.Color(silk[1])
      .lerp(new THREE.Color(0xff_ff_ff), 0.55)
      .getHex(),
    silkWall: silk[3],
    heartDark: 0xc4_14_3a,
    heartLight: 0xff_8e_ae,
    goldDark: 0x8e_62_08,
    goldLight: 0xff_de_72,
    post: 0xd8_a8_3a,
    bunchDark: 0xa8_1e_56,
    bunchLight: 0xff_c0_dc,
    garlandDark: 0xb0_52_0a,
    garlandLight: 0xff_c8_7a,
    aisleDark: 0xa0_22_4a,
    aisleLight: 0xff_d2_dc,
    petal: 0xf0_5a_8a,
    petalDeep: 0xc8_22_4a,
    marigold: 0xf0_9a_1e,
    cushionDark: 0x7a_1e_56,
    cushionLight: 0xf8_cc_e4,
    cushionSide: 0xc8_3a_8a,
    wreath: silk[2],
    wreathHeart: 0x8a_5e_0a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  rose: palette(
    [0x5e_10_2a, 0x9e_1e_46, 0xb8_3a_5e],
    0x52_0e_24,
    0xe4_c0_cc,
    [0xa8_1e_3a, 0xff_c4_cc, 0x7a_12_2a, 0xd8_2a_4a],
  ),
  marigold: palette(
    [0x56_26_0a, 0x96_4a_10, 0xae_72_18],
    0x4c_20_08,
    0xe0_c8_a8,
    [0xb4_56_0c, 0xff_d4_96, 0x8a_3a_08, 0xf0_8a_1c],
  ),
  ivory: palette(
    [0x4e_36_0e, 0x86_62_16, 0xa0_82_26],
    0x44_2e_0c,
    0xdc_d0_ac,
    [0x9a_76_0c, 0xff_ee_b4, 0x76_56_08, 0xe8_c8_70],
  ),
  peacock: palette(
    [0x10_32_52, 0x12_5a_76, 0x1a_7a_7e],
    0x0e_2a_46,
    0xac_c8_d0,
    [0x12_62_86, 0xc0_e8_f4, 0x0e_46_66, 0x1a_8a_b0],
  ),
  emerald: palette(
    [0x12_3e_26, 0x1a_66_36, 0x3e_82_32],
    0x0e_36_20,
    0xb0_cc_b0,
    [0x1e_72_3a, 0xc8_f0_c0, 0x14_52_2a, 0x2a_a0_52],
  ),
  plum: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    [0x6a_2a_96, 0xdc_c4_fa, 0x4e_1a_72, 0x8a_3a_c8],
  ),
};

const PETAL = flatShape(starPoints(5, 0.34, 0.16), 0.1);
const BLOOM = flatShape(starPoints(8, 0.4, 0.27), 0.14);
const BUD = new THREE.IcosahedronGeometry(0.22, 0);
const CUSHION_SIDE = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 8, 1, true);
const CUSHION_TOP = new THREE.CylinderGeometry(0.43, 0.43, 0.06, 8);
const WREATH = new THREE.TorusGeometry(0.92, 0.46, 6, 12).rotateX(Math.PI / 2);
const HEART = new THREE.IcosahedronGeometry(0.5, 0);

/** A wreath of flowers, filling the eye's middle. */
function wreath(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(WREATH, m.wreath as THREE.Material, [0, 0.46, 0]),
    pixelPart(HEART, m.wreathHeart as THREE.Material, [0, 0.4, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

const cushion = (top: string) => (m: PixelMaterials) => {
  const group = new THREE.Group();
  group.add(
    pixelPart(CUSHION_SIDE, m.cushionSide as THREE.Material, [0, 0.17, 0]),
    pixelPart(CUSHION_TOP, m[top] as THREE.Material, [0, 0.37, 0]),
  );
  return group;
};

/** A heart's outline, `r` from its middle to either side. */
const heartPoints = (r: number): [number, number][] =>
  Array.from({ length: 40 }, (_, i) => {
    const t = (i / 40) * Math.PI * 2;
    return [
      (r * 16 * Math.sin(t) ** 3) / 16,
      (r *
        (13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t) +
          2.5)) /
        16,
    ];
  });

/** The canopy and the aisle for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const side = half * 0.33;
  const mid = -half * 0.16;
  return {
    half,
    k: (size / 29) ** 0.8,
    side,
    mid,
    edge: Math.max(0.6, half * 0.05),
    aisle: half * 0.115,
    front: mid + side,
    end: half * 0.7,
    floor: half * 0.72,
  };
}

export const weddingSubject: PixelSubject = {
  id: "wedding",
  palettes: PALETTES,
  lift: 1,
  side: 0.85,
  motif: starPoints(5, 0.24, 0.12),
  slots: {
    floor: "pale",
    silkDark: "bright",
    silkLight: "pale",
    silkDeep: "base",
    silkPale: "pale",
    silkWall: "free",
    heartDark: "bright",
    heartLight: "pale",
    goldDark: "bright",
    goldLight: "pale",
    post: "free",
    bunchDark: "bright",
    bunchLight: "pale",
    garlandDark: "bright",
    garlandLight: "pale",
    aisleDark: "bright",
    aisleLight: "pale",
    petal: "light",
    petalDeep: "dark",
    marigold: "light",
    cushionDark: "bright",
    cushionLight: "pale",
    cushionSide: "free",
    wreath: "base",
    wreathHeart: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      const ax = Math.abs(dx);
      const c = Math.max(ax, Math.abs(dz - l.mid));
      if (c <= l.side) {
        // The canopy: a tent of silk, highest at its middle, on four posts
        const h = (4.6 + 3.4 * (1 - c / l.side)) * l.k;
        const corner =
          Math.hypot(
            ax - (l.side - 0.5),
            Math.abs(dz - l.mid) - (l.side - 0.5),
          ) < 0.75;
        return {
          h,
          from: h - 0.7,
          inside: true,
          peak: 0.35,
          stem: corner ? { slot: "post", w: 0.5 } : undefined,
          t: 0.6,
          v: 0.9,
          wall: "silkWall",
          zone: "canopy",
        };
      }
      if (ax <= l.aisle && dz > l.front && dz <= l.end) {
        return { h: 0.3 * l.k, t: 0.6, v: 0.85, zone: "aisle" };
      }
      if (
        ax > l.aisle * 1.9 &&
        ax <= l.half * 0.5 &&
        dz > l.front + 1 &&
        dz <= l.end - 1
      ) {
        return { h: 0.14, t: 0.3, v: 0.62, zone: "seats" };
      }
      if (r < l.floor) return { h: 0.14, t: 0.3, v: 0.62, zone: "floor" };
      return { h: 0.18, t: 0.1, v: 0.56, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const s = l.side;
    // The silk roof: one cloth, a band of the deeper silk round it
    const panels: PixelInlay[] = [
      {
        at: [0, l.mid],
        dark: "silkDeep",
        light: "silkPale",
        outline: rectPoints(s * 2, s * 2),
      },
      {
        at: [0, l.mid],
        dark: "silkDark",
        light: "silkLight",
        outline: rectPoints((s - l.edge) * 2, (s - l.edge) * 2),
        hole: rectPoints((s - l.edge * 2) * 2, (s - l.edge * 2) * 2),
      },
    ];
    const blob = l.half * 0.034;
    const garlands: PixelInlay[] = [];
    const swags = 5;
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < swags; i++) {
        const along = -s + ((i + 0.5) / swags) * 2 * s;
        const out = s + blob * 1.5;
        const [x, z] = [
          [along, -out],
          [along, out],
          [-out, along],
          [out, along],
        ][side] as [number, number];
        garlands.push({
          at: [x, l.mid + z],
          dark: "garlandDark",
          light: "garlandLight",
          outline: discPoints(blob * 1.25, 9),
        });
      }
    }
    const rows: PixelInlay[] = [];
    const steps = Math.max(4, Math.round((l.end - l.front) / 1.6));
    for (let i = 0; i < steps; i++) {
      const z = l.front + ((i + 0.6) / steps) * (l.end - l.front);
      for (const x of [-l.aisle - blob, l.aisle + blob]) {
        rows.push({
          at: [x, z],
          dark: "garlandDark",
          light: "garlandLight",
          outline: starPoints(6, blob * 1.5, blob),
        });
      }
    }
    return [
      { at: [0, 0], light: "floor", outline: discPoints(l.floor, 48) },
      {
        at: [0, (l.front + l.end) / 2],
        dark: "aisleDark",
        light: "aisleLight",
        outline: rectPoints(l.aisle * 2, l.end - l.front),
      },
      ...rows,
      ...garlands,
      ...panels,
      {
        at: [0, l.mid],
        dark: "goldDark",
        light: "goldLight",
        outline: rectPoints(s * 2, s * 2),
        hole: rectPoints((s - l.edge) * 2, (s - l.edge) * 2),
      },
      ...[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(
        ([sx, sz]): PixelInlay => ({
          at: [
            (sx as number) * (s - l.edge * 0.5),
            l.mid + (sz as number) * (s - l.edge * 0.5),
          ],
          dark: "bunchDark",
          light: "bunchLight",
          outline: starPoints(7, l.edge * 1.5, l.edge * 1.1),
        }),
      ),
      // A heart worked into the middle of the roof
      {
        at: [0, l.mid],
        dark: "heartDark",
        light: "heartLight",
        outline: heartPoints(s * 0.66),
      },
    ];
  },
  eyePiece: wreath,
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "seats",
      share: 0,
      count: (size) => size * 0.28,
      make: cushion("cushionDark"),
    },
    {
      on: "light",
      where: "outside",
      zone: "seats",
      share: 0,
      count: (size) => size * 0.28,
      make: cushion("cushionLight"),
    },
    {
      on: "light",
      where: "outside",
      zone: "aisle",
      share: 1,
      make: single(PETAL, "petal", 0.03),
    },
    {
      on: "dark",
      where: "outside",
      zone: "aisle",
      share: 1,
      make: single(BUD, "petalDeep", 0.2),
    },
    {
      on: "light",
      where: "outside",
      zone: "floor",
      share: 0.3,
      make: single(BLOOM, "marigold", 0.03),
    },
    {
      on: "dark",
      where: "outside",
      zone: "floor",
      share: 0.15,
      make: single(BUD, "petalDeep", 0.2),
    },
  ],
};

export const wedding = pixelScene(weddingSubject);

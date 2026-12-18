import * as THREE from "three";
import {
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Pixel maple: an autumn tree seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family of rusts: each clump
 * of the crown lighter at its heart and deep between clumps, the ground
 * deepest. A large leaf lies over the crown's middle, toned by each module
 * it crosses, whole leaves lie on the ground, and a pumpkin sits in each
 * finder eye. At an angle the crown's tiles float on a trunk (see
 * pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  leaves: [number, number, number],
  pumpkin: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    leaf0: leaves[0],
    leaf1: leaves[1],
    ember: leaves[2],
    wide: leaves[1],
    wideDeep: leaves[2],
    crest: leaves[1],
    crestDeep: 0xd8_40_0c,
    pumpkin,
    rib: 0x4a_1c_06,
    stem: 0x3a_4a_1a,
    bark: 0x4a_2c_1a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  rust: palette(
    [0x6e_1e_1c, 0xa8_3a_14, 0xc0_72_0c],
    0x5a_1c_14,
    0xdc_be_a4,
    [0xf8_92_30, 0xf8_c0_3a, 0xd8_3a_1a],
    0x9a_46_08,
  ),
  amber: palette(
    [0x7a_42_0c, 0xa8_66_08, 0xb8_8a_0c],
    0x5e_36_0a,
    0xdc_c8_9a,
    [0xf8_b0_30, 0xf4_d8_5a, 0xc8_52_0c],
    0x8a_3a_0a,
  ),
  crimson: palette(
    [0x5e_14_2a, 0x9a_1a_22, 0xb8_3a_18],
    0x4e_10_20,
    0xdc_b4_b0,
    [0xf8_7a_5a, 0xf8_a8_3a, 0xd8_22_3a],
    0x9a_3a_0c,
  ),
  plum: palette(
    [0x4a_1e_4e, 0x7a_22_4a, 0x9a_30_30],
    0x3c_18_40,
    0xd4_b8_c8,
    [0xf8_8a_a0, 0xf8_b8_5a, 0xc8_2a_6a],
    0x8a_3a_10,
  ),
  olive: palette(
    [0x4a_4a_14, 0x76_62_0e, 0xa8_6e_0c],
    0x3a_3c_12,
    0xd0_cc_a0,
    [0xf4_c0_3a, 0xf8_9a_3a, 0xc8_4a_14],
    0x9a_46_08,
  ),
  umber: palette(
    [0x42_26_1a, 0x66_38_1c, 0x8a_52_1c],
    0x34_1e_14,
    0xd4_c2_b0,
    [0xf0_a8_5a, 0xf4_cc_7a, 0xc0_4a_1a],
    0x8a_42_10,
  ),
};

/** A maple leaf's outline: five lobes and a stem, inside a circle of radius 1. */
const OUTLINE: [number, number][] = [
  [0, 1],
  [0.16, 0.62],
  [0.42, 0.74],
  [0.4, 0.44],
  [0.86, 0.5],
  [0.66, 0.16],
  [0.98, -0.06],
  [0.52, -0.2],
  [0.6, -0.5],
  [0.14, -0.4],
  [0.07, -0.44],
  [0.05, -0.92],
  [-0.05, -0.92],
  [-0.07, -0.44],
  [-0.14, -0.4],
  [-0.6, -0.5],
  [-0.52, -0.2],
  [-0.98, -0.06],
  [-0.66, 0.16],
  [-0.86, 0.5],
  [-0.4, 0.44],
  [-0.42, 0.74],
  [-0.16, 0.62],
];
const leafShape = (reach: number) =>
  OUTLINE.map(([x, y]) => [x * reach, y * reach] as const);
const LEAF = flatShape(leafShape(0.47), 0.04);
const WIDE = flatShape(leafShape(0.93), 0.05);
const PUMPKIN = new THREE.IcosahedronGeometry(1.45, 1).scale(1, 0.8, 1);
const RIB = new THREE.BoxGeometry(0.14, 2.36, 2.94);
const STEM = new THREE.CylinderGeometry(0.16, 0.26, 0.7, 5);

/** A pumpkin filling the eye's middle, ribbed, with its stalk. */
function pumpkin(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(PUMPKIN, m.pumpkin as THREE.Material, [0, 1.16, 0]),
    pixelPart(STEM, m.stem as THREE.Material, [0, 2.6, 0]),
  );
  for (const turn of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const rib = pixelPart(RIB, m.rib as THREE.Material, [0, 1.16, 0]);
    rib.rotation.y = turn;
    rib.scale.set(1, 0.98, turn % (Math.PI / 2) === 0 ? 0.985 : 0.7);
    group.add(rib);
  }
  return group;
}

const leaf =
  (geometry: THREE.BufferGeometry, slot: string) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, 0.02, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The crown's reach for a code's size. */
const reach = (size: number) => (size / 2) * 0.68;

export const mapleSubject: PixelSubject = {
  id: "maple-pixel",
  palettes: PALETTES,
  lift: 0.94,
  side: 0.82,
  motif: [
    [0, 0.34],
    [0.2, 0.04],
    [0, -0.26],
    [-0.2, 0.04],
  ],
  slots: {
    leaf0: "light",
    leaf1: "light",
    ember: "dark",
    wide: "pale",
    wideDeep: "bright",
    crest: "pale",
    crestDeep: "bright",
    pumpkin: "base",
    rib: "base",
    stem: "base",
    bark: "free",
  },
  plan: (size, rand) => {
    const radius = reach(size);
    const height = size * 0.5;
    const trunk = Math.max(1.5, size * 0.055);
    // The crown from above: one clump of leaves in the middle and six round it
    const turn = rand() * Math.PI * 2;
    const clumps = [{ r: radius * 0.58, x: 0, z: 0 }];
    for (let i = 0; i < 6; i++) {
      const a = turn + (i / 6) * Math.PI * 2;
      const out = radius * (0.56 + 0.06 * rand());
      clumps.push({
        r: radius * (0.38 + 0.08 * rand()),
        x: Math.cos(a) * out,
        z: Math.sin(a) * out,
      });
    }
    return ({ dx, dz, r, x, y }) => {
      let dome = 0;
      let heart = 0;
      for (const [i, clump] of clumps.entries()) {
        const q = Math.hypot(dx - clump.x, dz - clump.z) / clump.r;
        if (q < 1) {
          // Each clump a soft dome, the middle one standing highest
          const lift = (i === 0 ? 1 : 0.72) * Math.sqrt(1 - q * q);
          if (lift > dome) {
            dome = lift;
            heart = 1 - q;
          }
        }
      }
      if (dome > 0) {
        const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.22;
        const h = height * (0.52 + 0.48 * dome) + wobble;
        // The crown's underside rises towards its rim, over the trunk
        const from = height * (0.46 + 0.16 * (r / radius) ** 2);
        return {
          h,
          from: Math.min(from, h - 1.1),
          inside: true,
          peak: 0.4,
          stem: r < trunk ? { slot: "bark", w: 1 } : undefined,
          // Each clump lighter at its heart, deep between clumps
          t: 0.25 + 0.75 * heart ** 0.8,
          v: 0.5 + 0.5 * heart ** 0.7,
        };
      }
      // The ground, deeper under the crown's shadow
      return { h: 0.16, t: 0.05, v: r < radius * 1.15 ? 0.45 : 0.62 };
    };
  },
  inlays: (size) => [
    {
      at: [0, 0],
      dark: "crestDeep",
      light: "crest",
      outline: leafShape(size * 0.15),
    },
  ],
  eyePiece: pumpkin,
  things: [
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.24),
      make: leaf(WIDE, "wide"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: leaf(WIDE, "wideDeep"),
    },
    { on: "light", where: "outside", share: 1, make: leaf(LEAF, "leaf0") },
    { on: "light", where: "any", share: 0.5, make: leaf(LEAF, "leaf1") },
    { on: "dark", where: "any", share: 0.45, make: leaf(LEAF, "ember") },
  ],
};

export const maplePixel = pixelScene(mapleSubject);

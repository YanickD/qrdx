import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Lunar New Year: a great round lantern seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family, on a
 * floor laid as a faint lattice; the light modules on the lantern carry
 * its pale red, with its ribs drawn across and a gold cap at the middle.
 * Small lanterns stand on posts over blocks of four dark modules, plum
 * blossoms lie over blocks of four light ones, gold ingots stand on the
 * floor with mandarins, coins and small blossoms between, and a lantern
 * sits in each finder eye. At an angle the great lantern hangs over its
 * stand as a red drum (see pixel-kit.ts). No figures, no writing.
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    lanternWall: 0xd0_20_2a,
    lanternPale: 0xff_c4_c0,
    rib: 0x6a_0e_12,
    ribPale: 0xf8_a8_a0,
    cap: 0xff_dc_70,
    capDeep: 0xb0_78_0a,
    stand: 0x6a_3a_14,
    small: 0xc0_1c_26,
    smallCap: 0x8a_5e_08,
    post: 0x5a_32_14,
    blossom: 0xff_c0_d4,
    blossomHeart: 0xff_e0_80,
    petal: 0xff_a8_c4,
    ingot: 0xb0_78_0a,
    mandarin: 0xe8_6a_08,
    leaf: 0x1e_5a_22,
    coin: 0xff_c8_30,
    eyeLantern: 0xa8_18_20,
    eyeCap: 0x8a_5e_08,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  crimson: palette(
    [0x5a_0e_16, 0x9a_1a_1e, 0xb8_42_1a],
    0x4a_0c_12,
    0xe0_b8_b0,
  ),
  amber: palette([0x52_24_04, 0x70_3a_06, 0x7c_50_08], 0x44_1e_04, 0xe0_cc_a0),
  jade: palette([0x0e_4a_34, 0x12_6a_44, 0x2e_86_50], 0x0c_3c_2a, 0xb0_cc_b8),
  plum: palette([0x3e_18_48, 0x66_22_60, 0x8a_34_60], 0x32_12_3c, 0xd0_b8_d0),
  indigo: palette([0x1a_20_5a, 0x2a_34_8a, 0x3a_52_a0], 0x14_1a_48, 0xb8_c0_dc),
  rosewood: palette(
    [0x4a_1a_1e, 0x7a_2e_2a, 0x9a_4a_34],
    0x3e_14_18,
    0xdc_c0_b8,
  ),
};

/** A blossom of five round petals, inside a circle of radius `reach`. */
const blossomShape = (reach: number) =>
  Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    const r = reach * (0.62 + 0.38 * Math.abs(Math.cos(a * 2.5)));
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
const BLOSSOM = flatShape(blossomShape(0.92), 0.08);
const BLOSSOM_HEART = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 8);
const PETALS = flatShape(blossomShape(0.46), 0.05);
const SMALL = new THREE.IcosahedronGeometry(0.88, 1).scale(1, 0.84, 1);
const SMALL_CAP = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 8);
const TASSEL = new THREE.CylinderGeometry(0.07, 0.12, 0.6, 5);
const INGOT = flatShape(
  [
    [-0.9, 0],
    [-0.6, -0.5],
    [0.6, -0.5],
    [0.9, 0],
    [0.6, 0.5],
    [-0.6, 0.5],
  ],
  0.5,
);
const INGOT_TOP = new THREE.IcosahedronGeometry(0.44, 0).scale(1, 0.7, 1);
const MANDARIN = new THREE.IcosahedronGeometry(0.36, 0);
const MANDARIN_LEAF = new THREE.BoxGeometry(0.22, 0.05, 0.12);
const COIN = new THREE.CylinderGeometry(0.34, 0.34, 0.06, 4).rotateY(
  Math.PI / 4,
);
const EYE_LANTERN = new THREE.IcosahedronGeometry(1.44, 1).scale(1, 0.86, 1);
const EYE_CAP = new THREE.CylinderGeometry(0.7, 0.7, 0.3, 8);
const EYE_LOOP = new THREE.TorusGeometry(0.26, 0.08, 4, 8);

/** A round lantern with its caps, filling a finder eye's middle. */
function eyeLantern(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const cap = m.eyeCap as THREE.Material;
  group.add(
    pixelPart(EYE_CAP, cap, [0, 0.15, 0]),
    pixelPart(EYE_LANTERN, m.eyeLantern as THREE.Material, [0, 1.5, 0]),
    pixelPart(EYE_CAP, cap, [0, 2.85, 0]),
    pixelPart(EYE_LOOP, cap, [0, 3.2, 0]),
  );
  return group;
}

/** The great lantern's reach, and the heights of its top and its underside, for a code's size. */
const reach = (size: number) => (size / 2) * 0.44;
const topOf = (size: number) => size * 0.48;
const underOf = (size: number) => size * 0.2;
const RIBS = 4;

export const lunarSubject: PixelSubject = {
  id: "lunar",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: blossomShape(0.3),
  slots: {
    lanternWall: "free",
    lanternPale: "pale",
    rib: "base",
    ribPale: "pale",
    cap: "pale",
    capDeep: "bright",
    stand: "free",
    small: "bright",
    smallCap: "base",
    post: "base",
    blossom: "pale",
    blossomHeart: "pale",
    petal: "light",
    ingot: "bright",
    mandarin: "dark",
    leaf: "dark",
    coin: "light",
    eyeLantern: "base",
    eyeCap: "base",
  },
  plan: (size) => {
    const radius = reach(size);
    const top = topOf(size);
    const under = underOf(size);
    const bulge = size * 0.12;
    return ({ r, theta, x, y }) => {
      if (r <= radius) {
        // The great lantern: a drum rounded above and below, hung over its stand
        const q = (r / radius) ** 2;
        const rib = Math.abs(Math.cos(theta * RIBS));
        return {
          h: top - bulge * q,
          from: under + bulge * q,
          inside: true,
          peak: 0.12,
          stem: r < 1.9 ? { slot: "stand", w: 1 } : undefined,
          t: 0.5 + 0.5 * rib,
          v: 0.7 + 0.3 * rib,
          wall: "lanternWall",
        };
      }
      // The floor: a faint lattice, deeper under the lantern
      const lattice = (x + y) % 4 === 0 || (x - y + 400) % 4 === 0 ? 1 : 0;
      return {
        h: 0.14,
        t: 0.04 + 0.12 * lattice,
        v: (r < radius * 1.3 ? 0.42 : 0.52) + 0.1 * lattice,
      };
    };
  },
  inlays: (size) => {
    const radius = reach(size);
    const half = 0.14 * (size / 29) ** 0.5;
    const cap = Math.max(1.5, size * 0.06);
    return [
      // The lantern's pale red on its light modules
      { at: [0, 0], light: "lanternPale", outline: discPoints(radius, 40) },
      // Its ribs, through the middle
      ...Array.from({ length: RIBS }, (_, k) => {
        const a = ((k + 0.5) * Math.PI) / RIBS;
        const along = [
          Math.cos(a) * radius * 0.97,
          Math.sin(a) * radius * 0.97,
        ];
        const across = [-Math.sin(a) * half, Math.cos(a) * half];
        return {
          at: [0, 0] as const,
          dark: "rib",
          light: "ribPale",
          outline: [
            [along[0] + across[0], along[1] + across[1]],
            [-along[0] + across[0], -along[1] + across[1]],
            [-along[0] - across[0], -along[1] - across[1]],
            [along[0] - across[0], along[1] - across[1]],
          ] as [number, number][],
        };
      }),
      // Its gold cap
      {
        at: [0, 0],
        dark: "capDeep",
        light: "cap",
        outline: discPoints(cap, 16),
        height: () => topOf(size) + 0.3,
      },
    ];
  },
  eyePiece: eyeLantern,
  things: [
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      rise: { by: (size) => 3.6 * (size / 29) ** 0.7, slot: "post" },
      make: (m) => {
        const group = new THREE.Group();
        const cap = m.smallCap as THREE.Material;
        group.add(
          pixelPart(TASSEL, cap, [0, -0.3, 0]),
          pixelPart(SMALL_CAP, cap, [0, 0.1, 0]),
          pixelPart(SMALL, m.small as THREE.Material, [0, 0.9, 0]),
          pixelPart(SMALL_CAP, cap, [0, 1.7, 0]),
        );
        return group;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.24),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(BLOSSOM, m.blossom as THREE.Material, [0, 0.02, 0]),
          pixelPart(
            BLOSSOM_HEART,
            m.blossomHeart as THREE.Material,
            [0, 0.12, 0],
          ),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(3, Math.round(size * 0.07)),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(INGOT, m.ingot as THREE.Material, [0, 0, 0]),
          pixelPart(INGOT_TOP, m.ingot as THREE.Material, [0, 0.6, 0]),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
    {
      on: "light",
      where: "any",
      share: 0.8,
      make: (m, rand) => {
        const petals = pixelPart(
          PETALS,
          m.petal as THREE.Material,
          [0, 0.07, 0],
        );
        petals.rotation.y = rand() * Math.PI * 2;
        return petals;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 0.4,
      make: (m) => pixelPart(COIN, m.coin as THREE.Material, [0, 0.05, 0]),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.8,
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(MANDARIN, m.mandarin as THREE.Material, [0, 0.3, 0]),
          pixelPart(MANDARIN_LEAF, m.leaf as THREE.Material, [0.1, 0.64, 0]),
        );
        return group;
      },
    },
  ],
};

export const lunar = pixelScene(lunarSubject);

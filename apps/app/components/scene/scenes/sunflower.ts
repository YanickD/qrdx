import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Sunflower field: a field seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (leaf greens by
 * default), laid in rows. One great sunflower is open over the middle, its
 * ring of petals and its head of seeds toned by each module they cross;
 * smaller sunflowers stand over blocks of modules all round it, with a
 * scarecrow's straw hat among them, single flowers, leaves and bees
 * between, and a straw beehive in each finder eye. At an angle the
 * flowers stand on their stems, the great one highest (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  leaf: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    petalLight: 0xff_dc_3a,
    petalDark: 0xb0_78_06,
    innerLight: 0xff_ec_8a,
    innerDark: 0x9a_5e_08,
    seedLight: 0xe6_c4_8a,
    seedDark: 0x4a_2a_10,
    coreLight: 0xf2_dc_b0,
    coreDark: 0x2e_1a_0c,
    stalk: 0x3a_7a_2a,
    head: 0xff_dc_3a,
    headSeed: 0xe0_b8_78,
    headDeep: 0xb0_78_06,
    headDeepSeed: 0x3e_22_0e,
    bloom: 0xff_c8_1e,
    bloomSeed: 0xc8_96_4a,
    leaf,
    bee: 0xf0_b0_1e,
    hat: 0xf6_dc_96,
    hatBand: 0xff_c4_b8,
    sleeve: 0xc8_dc_f6,
    hive: 0xa0_6a_14,
    hiveBand: 0x7a_4c_0c,
    hiveDoor: 0x2a_1a_0a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  meadow: palette(
    [0x16_3e_1e, 0x26_6a_26, 0x5e_86_22],
    0x12_36_1a,
    0xb8_cc_a8,
    0x5a_a8_3a,
  ),
  gold: palette(
    [0x4a_2a_0a, 0x96_5e_0e, 0xb0_8c_1a],
    0x44_26_08,
    0xdc_cc_9c,
    0x5a_a0_32,
  ),
  flame: palette(
    [0x52_16_0e, 0xa8_30_14, 0xb8_5e_16],
    0x4c_14_0c,
    0xe0_bc_a8,
    0x5a_a0_32,
  ),
  cocoa: palette(
    [0x2e_1a_12, 0x56_30_1c, 0x80_52_26],
    0x28_16_0e,
    0xd0_c0_ac,
    0x5a_a0_32,
  ),
  sky: palette(
    [0x14_2e_5e, 0x1a_52_8a, 0x1c_76_92],
    0x10_26_4c,
    0xb0_c4_dc,
    0x4a_a8_4a,
  ),
  dusk: palette(
    [0x30_1a_52, 0x54_2a_7e, 0x74_3c_86],
    0x28_14_44,
    0xc8_b8_d8,
    0x5a_a8_4a,
  ),
};

const WIDE_PETALS = flatShape(starPoints(12, 0.93, 0.6), 0.08);
const WIDE_SEEDS = new THREE.CylinderGeometry(0.5, 0.56, 0.2, 10);
const PETALS = flatShape(starPoints(9, 0.46, 0.28), 0.07);
const SEEDS = new THREE.CylinderGeometry(0.22, 0.24, 0.14, 7);
const LEAF = flatShape(
  [
    [0, 0.46],
    [0.26, 0.1],
    [0.16, -0.3],
    [0, -0.44],
    [-0.16, -0.3],
    [-0.26, 0.1],
  ],
  0.05,
);
const BEE = new THREE.IcosahedronGeometry(0.2, 0).scale(0.9, 0.8, 1.4);
const WING = new THREE.OctahedronGeometry(1, 0).scale(0.2, 0.02, 0.12);
const BRIM = new THREE.CylinderGeometry(0.93, 0.93, 0.08, 14);
const CROWN = new THREE.CylinderGeometry(0.44, 0.52, 0.5, 10);
const HAT_BAND = new THREE.CylinderGeometry(0.54, 0.54, 0.14, 10);
const ARMS = new THREE.BoxGeometry(1.8, 0.22, 0.22);
const HIVE_RINGS = [1.42, 1.34, 1.12, 0.8, 0.42].map((r) =>
  new THREE.TorusGeometry(r - 0.28, 0.3, 5, 12).rotateX(Math.PI / 2),
);
const HIVE_DOOR = new THREE.BoxGeometry(0.5, 0.4, 0.2);

/** A straw beehive filling the eye's middle. */
function hive(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  for (const [i, ring] of HIVE_RINGS.entries()) {
    group.add(
      pixelPart(ring, (i % 2 === 0 ? m.hive : m.hiveBand) as THREE.Material, [
        0,
        0.3 + i * 0.5,
        0,
      ]),
    );
  }
  group.add(
    pixelPart(HIVE_DOOR, m.hiveDoor as THREE.Material, [0.9, 0.24, 0.9]),
  );
  return group;
}

/** A sunflower's head over a block of four modules. */
const head =
  (petals: string, seeds: string) =>
  (m: PixelMaterials, rand: () => number): THREE.Object3D => {
    const group = new THREE.Group();
    group.add(
      pixelPart(WIDE_PETALS, m[petals] as THREE.Material, [0, 0, 0]),
      pixelPart(WIDE_SEEDS, m[seeds] as THREE.Material, [0, 0.16, 0]),
    );
    group.rotation.y = rand() * Math.PI;
    return group;
  };

/** A single small flower in one module. */
function bloom(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(PETALS, m.bloom as THREE.Material, [0, 0, 0]),
    pixelPart(SEEDS, m.bloomSeed as THREE.Material, [0, 0.12, 0]),
  );
  group.rotation.y = rand() * Math.PI;
  return group;
}

/** A bee in one module. */
function bee(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  const tone = m.bee as THREE.Material;
  group.add(
    pixelPart(BEE, tone, [0, 0.3, 0]),
    pixelPart(WING, tone, [-0.2, 0.44, 0]),
    pixelPart(WING, tone, [0.2, 0.44, 0]),
  );
  group.rotation.y = rand() * Math.PI * 2;
  return group;
}

/** The scarecrow, from above its straw hat, over four light modules. */
function scarecrow(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(ARMS, m.sleeve as THREE.Material, [0, -0.9, 0]),
    pixelPart(BRIM, m.hat as THREE.Material, [0, 0.04, 0]),
    pixelPart(HAT_BAND, m.hatBand as THREE.Material, [0, 0.15, 0]),
    pixelPart(CROWN, m.hat as THREE.Material, [0, 0.33, 0]),
  );
  return group;
}

/** The great flower's reach and height for a code's size. */
const reachOf = (size: number) => (size / 2) * 0.44;
const tallOf = (size: number) => 5.6 * (size / 29) ** 0.8;
const stems = (base: number) => (size: number) => base * (size / 29) ** 0.6;

export const sunflowerSubject: PixelSubject = {
  id: "sunflower",
  palettes: PALETTES,
  lift: 0,
  angled: { yaw: 45, pitch: 36, fov: 24, zoom: 1, targetY: 0 },
  motif: starPoints(8, 0.32, 0.18),
  slots: {
    petalLight: "pale",
    petalDark: "bright",
    innerLight: "pale",
    innerDark: "bright",
    seedLight: "pale",
    seedDark: "base",
    coreLight: "pale",
    coreDark: "base",
    stalk: "free",
    head: "pale",
    headSeed: "pale",
    headDeep: "bright",
    headDeepSeed: "base",
    bloom: "light",
    bloomSeed: "light",
    leaf: "dark",
    bee: "light",
    hat: "pale",
    hatBand: "pale",
    sleeve: "pale",
    hive: "base",
    hiveBand: "base",
    hiveDoor: "base",
  },
  plan: (size) => {
    const reach = reachOf(size);
    const row = Math.max(2, size * 0.09);
    return ({ dx, dz, r }) => {
      // The field: rows running away from you, each a ridge and a furrow
      const ridge = 0.5 + 0.5 * Math.cos(((dx + dz * 0.2) / row) * Math.PI * 2);
      return {
        h: 0.3 + 1.1 * ridge,
        inside: r < reach,
        t: 0.25 + 0.7 * ridge,
        v: r < reach * 1.12 ? 0.7 + 0.3 * ridge : 0.56 + 0.4 * ridge,
        zone: r < reach ? "great" : "field",
      };
    };
  },
  inlays: (size) => {
    const reach = reachOf(size);
    const tall = tallOf(size);
    return [
      // The great flower: two rings of petals, cupped, on its stalk
      {
        at: [0, 0],
        dark: "petalDark",
        light: "petalLight",
        outline: starPoints(16, reach, reach * 0.7),
        height: (r) => tall + 0.9 * (r / reach) ** 2,
        post: "stalk",
      },
      {
        at: [0, 0],
        dark: "innerDark",
        light: "innerLight",
        outline: starPoints(16, reach * 0.74, reach * 0.56).map(
          ([x, y]) =>
            [
              x * Math.cos(0.2) - y * Math.sin(0.2),
              x * Math.sin(0.2) + y * Math.cos(0.2),
            ] as const,
        ),
        height: (r) => tall + 0.3 + 0.5 * (r / reach) ** 2,
      },
      // Its head of seeds, deeper at the heart
      {
        at: [0, 0],
        dark: "seedDark",
        light: "seedLight",
        outline: discPoints(reach * 0.5, 28),
        height: (r) => tall + 0.6 + 0.5 * (1 - (r / (reach * 0.5)) ** 2),
      },
      {
        at: [0, 0],
        dark: "coreDark",
        light: "coreLight",
        outline: discPoints(reach * 0.24, 16),
        height: (r) => tall + 0.7 + 0.5 * (1 - (r / (reach * 0.5)) ** 2),
      },
    ];
  },
  eyePiece: hive,
  things: [
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: () => 1,
      rise: { by: stems(4.4), slot: "stalk" },
      make: scarecrow,
    },
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.34),
      rise: { by: stems(3.6), slot: "stalk" },
      make: head("head", "headSeed"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.3),
      rise: { by: stems(2.8), slot: "stalk" },
      make: head("headDeep", "headDeepSeed"),
    },
    {
      on: "light",
      where: "outside",
      share: 1,
      rise: { by: stems(2), slot: "stalk" },
      make: bloom,
    },
    {
      on: "dark",
      where: "any",
      share: 0.6,
      make: (m, rand) => {
        const mesh = pixelPart(LEAF, m.leaf as THREE.Material, [0, 0.02, 0]);
        mesh.rotation.y = rand() * Math.PI * 2;
        return mesh;
      },
    },
    { on: "light", where: "outside", share: 0.3, make: bee },
  ],
};

export const sunflower = pixelScene(sunflowerSubject);

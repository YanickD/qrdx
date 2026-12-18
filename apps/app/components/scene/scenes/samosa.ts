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
} from "./pixel-kit";

/**
 * Samosa plate: a brass plate of samosas seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one warm family, the
 * cloth round the plate deepest. Three samosas lie on the plate, each a
 * puffed triangle toned by the modules it crosses, round a bowl of green
 * chutney and inside the plate's unbroken rim; fried chillies and lemon lie between them, marigolds and
 * tumblers of chai stand on the cloth, and a bowl of chutney sits in each
 * finder eye. At an angle the samosas stand as tall pyramids round the
 * bowl (see pixel-kit.ts).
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
    samosa: 0xff_e4_a8,
    samosaDeep: 0xc0_78_14,
    edge: 0xf0_b8_60,
    dip: 0xb8_e8_90,
    dipDeep: 0x2a_7a_1e,
    bowlPale: 0xe8_e4_dc,
    bowlDeep: 0x5a_52_4a,
    edgeDeep: 0x6a_38_08,
    plate: 0xfa_ec_c4,
    brass: 0xf0_d0_7a,
    brassDeep: 0x9a_6a_0e,
    brassWall: 0xc8_9a_2a,
    chilli: 0x2a_8a_2a,
    lemon: 0xff_e0_4a,
    marigold: 0xff_b0_3a,
    marigoldHeart: 0xff_d0_5a,
    marigoldDeep: 0xc8_5a_0a,
    marigoldDeepHeart: 0xa0_3a_08,
    steel: 0x5a_62_70,
    chai: 0x8a_4a_1e,
    bowl: 0x5a_52_4a,
    chutney0: 0x1e_6a_22,
    chutney1: 0x8a_22_14,
    chutney2: 0x6a_3a_0c,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  brass: palette([0x4a_2c_0c, 0x7a_4a_10, 0xa0_6a_14], 0x3e_24_0a, 0xdc_c8_9c),
  chutney: palette(
    [0x1e_44_20, 0x34_64_28, 0x62_80_2a],
    0x18_38_1a,
    0xc0_cc_a4,
  ),
  tamarind: palette(
    [0x4a_14_20, 0x7a_22_28, 0x9a_42_26],
    0x3e_10_1a,
    0xdc_b8_b0,
  ),
  indigo: palette([0x1c_24_58, 0x2c_38_8a, 0x4a_4a_9a], 0x16_1c_48, 0xbc_c0_dc),
  masala: palette([0x6a_24_08, 0xa0_3c_0c, 0xb0_66_1a], 0x58_1e_06, 0xe0_c4_a0),
  plum: palette([0x3e_18_48, 0x66_22_60, 0x8a_34_60], 0x32_12_3c, 0xd0_b8_d0),
};

/** A puffed triangle: three tips at `reach`, turned by `turn`. */
const puffed = (reach: number, turn: number) =>
  Array.from({ length: 12 }, (_, i) => {
    const a = turn + (i / 12) * Math.PI * 2;
    const r = reach * [1, 0.8, 0.66, 0.8][i % 4];
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });

const CHILLI = new THREE.ConeGeometry(0.13, 0.84, 5).rotateX(Math.PI / 2);
const LEMON = new THREE.CylinderGeometry(0.34, 0.34, 0.16, 3);
const MARIGOLD = flatShape(
  Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.92 : 0.76;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }),
  0.3,
);
const MARIGOLD_HEART = new THREE.CylinderGeometry(0.5, 0.56, 0.5, 10);
const TUMBLER = new THREE.CylinderGeometry(0.84, 0.66, 2.1, 12);
const CHAI = new THREE.CylinderGeometry(0.72, 0.72, 0.06, 12);
const BOWL = new THREE.CylinderGeometry(1.42, 0.9, 1.3, 12);
const CHUTNEY = new THREE.CylinderGeometry(1.24, 1.24, 0.1, 12);
const SPOON = new THREE.BoxGeometry(0.22, 0.12, 1.5);

/** A bowl of chutney with its spoon, filling a finder eye's middle. */
function chutney(m: PixelMaterials, index: number): THREE.Object3D {
  const group = new THREE.Group();
  const spoon = pixelPart(SPOON, m.bowl as THREE.Material, [0.5, 1.5, 0.3]);
  spoon.rotation.set(0.5, 0.7, 0);
  group.add(
    pixelPart(BOWL, m.bowl as THREE.Material, [0, 0.65, 0]),
    pixelPart(
      CHUTNEY,
      m[`chutney${index % 3}`] as THREE.Material,
      [0, 1.32, 0],
    ),
    spoon,
  );
  return group;
}

const marigold =
  (petals: string, heart: string) =>
  (m: PixelMaterials, rand: () => number) => {
    const group = new THREE.Group();
    group.add(
      pixelPart(MARIGOLD, m[petals] as THREE.Material, [0, 0.02, 0]),
      pixelPart(MARIGOLD_HEART, m[heart] as THREE.Material, [0, 0.3, 0]),
    );
    group.rotation.y = rand() * Math.PI * 2;
    return group;
  };

/** The plate's reach and its rim's width for a code's size. */
const plateReach = (size: number) => (size / 2) * 0.68;
const rimWidth = (size: number) => Math.max(1.5, size * 0.055);

export const samosaSubject: PixelSubject = {
  id: "samosa",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 38, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.32],
    [0.3, -0.2],
    [-0.3, -0.2],
  ],
  slots: {
    samosa: "pale",
    samosaDeep: "bright",
    edge: "pale",
    dip: "pale",
    dipDeep: "bright",
    bowlPale: "pale",
    bowlDeep: "bright",
    edgeDeep: "base",
    plate: "pale",
    brass: "pale",
    brassDeep: "bright",
    brassWall: "free",
    chilli: "dark",
    lemon: "light",
    marigold: "pale",
    marigoldHeart: "pale",
    marigoldDeep: "bright",
    marigoldDeepHeart: "bright",
    steel: "bright",
    chai: "base",
    bowl: "base",
    chutney0: "base",
    chutney1: "base",
    chutney2: "base",
  },
  plan: (size) => {
    const radius = plateReach(size);
    const rim = rimWidth(size);
    return ({ r }) => {
      // The cloth round the plate, deepest
      if (r > radius) return { h: 0.14, t: 0, v: 0.6 };
      if (r > radius - rim) {
        // The plate's raised rim
        return {
          h: 1.1,
          inside: true,
          peak: 0.2,
          t: 1,
          v: 1,
          wall: "brassWall",
          zone: "rim",
        };
      }
      // The plate under the samosas
      const f = r / (radius - rim);
      return { h: 0.6, inside: true, t: 0.75 - 0.3 * f, v: 0.9 - 0.2 * f };
    };
  },
  inlays: (size) => {
    const radius = plateReach(size);
    const inner = radius - rimWidth(size);
    const reach = inner * 0.47;
    const out = inner * 0.52;
    const dip = Math.max(1.3, inner * 0.2);
    const pyramid = (
      x: number,
      z: number,
      turn: number,
      peak: number,
      foot: number,
      scale = 1,
    ): PixelInlay[] => {
      // A pyramid: highest at its middle, down to its three tips
      const height = (r: number) =>
        Math.max(foot, peak - (peak - foot) * (r / (reach * scale)));
      return [
        // Its crimped edge, a shade deeper, and the pastry inside it
        {
          at: [x, z],
          dark: "edgeDeep",
          light: "edge",
          outline: puffed(reach * scale, turn),
          height,
        },
        {
          at: [x, z],
          dark: "samosaDeep",
          light: "samosa",
          outline: puffed(reach * scale * 0.74, turn),
          height: (r) => height(r) + 0.02,
        },
      ];
    };
    return [
      // The plate, where its modules are light
      { at: [0, 0], light: "plate", outline: discPoints(inner, 40) },
      // Three samosas in a ring, a tip of each towards the rim
      ...[0, 1, 2].flatMap((i) => {
        const a = 0.5 + (i / 3) * Math.PI * 2;
        return pyramid(
          Math.cos(a) * out,
          -Math.sin(a) * out,
          a,
          0.75 + size * 0.17,
          0.75,
        );
      }),
      // A bowl of green chutney between them
      {
        at: [0, 0],
        dark: "bowlDeep",
        light: "bowlPale",
        outline: discPoints(dip + 0.5, 16),
        height: (r) => 1.1 + 1.2 * (r / (dip + 0.5)) ** 2,
        post: "brassWall",
      },
      {
        at: [0, 0],
        dark: "dipDeep",
        light: "dip",
        outline: discPoints(dip, 16),
        height: () => 1.9,
      },
      // The rim: an unbroken ring
      {
        at: [0, 0],
        dark: "brassDeep",
        light: "brass",
        outline: discPoints(radius, 40),
        hole: discPoints(inner, 40),
      },
    ];
  },
  eyePiece: chutney,
  things: [
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: marigold("marigold", "marigoldHeart"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      make: marigold("marigoldDeep", "marigoldDeepHeart"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(2, Math.round(size * 0.05)),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(TUMBLER, m.steel as THREE.Material, [0, 1.05, 0]),
          pixelPart(CHAI, m.chai as THREE.Material, [0, 2.12, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 1,
      make: (m, rand) => {
        const chilli = pixelPart(
          CHILLI,
          m.chilli as THREE.Material,
          [0, 0.16, 0],
        );
        chilli.rotation.y = rand() * Math.PI * 2;
        return chilli;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 0.4,
      make: (m, rand) => {
        const lemon = pixelPart(LEMON, m.lemon as THREE.Material, [0, 0.1, 0]);
        lemon.rotation.y = rand() * Math.PI * 2;
        return lemon;
      },
    },
  ],
};

export const samosa = pixelScene(samosaSubject);

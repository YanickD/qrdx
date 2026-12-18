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
 * Diwali lamps: a rangoli seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family, and the rangoli is
 * the picture: eight long petals to its edge and eight short ones between
 * them on a deeper ground, each toned by the modules it crosses, round a
 * lotus of flame colours. A clay lamp stands on every petal's tip, larger
 * ones lie over blocks of four light modules, with marigolds and paper
 * lanterns on stands round it and a large clay lamp in each finder eye.
 * At an angle a tall brass lamp stands at the middle with its flame on
 * top, inside two rings of small lamps (see pixel-kit.ts). No figures.
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  petals: [number, number, number],
  lanterns: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    petal0: petals[0],
    petal1: petals[1],
    petal2: petals[2],
    lotus: 0xff_d0_60,
    lotusDeep: 0xc0_5a_08,
    heart: 0xff_e8_90,
    heartDeep: 0x9a_3a_08,
    brass: 0xf0_d4_80,
    brassDeep: 0x9a_6a_0e,
    brassWall: 0xc8_9a_2a,
    clayWall: 0xb8_5a_2a,
    tipClay: 0x9a_42_1a,
    tipFlame: 0xd8_7a_00,
    flame: 0xff_d0_3a,
    clay: 0xf0_b0_8a,
    clayFlame: 0xff_d8_40,
    clayDeep: 0x8a_3a_1a,
    emberDeep: 0xe0_6a_00,
    bigClay: 0xf4_c4_a4,
    bigFlame: 0xff_d8_40,
    marigold: 0xc8_5a_0a,
    marigoldHeart: 0xa0_3a_08,
    lantern0: lanterns[0],
    lantern1: lanterns[1],
    stand: 0x6a_4a_1a,
    eyeClay: 0x8a_3a_1a,
    eyeOil: 0x5a_3a_0a,
    eyeFlame: 0xc8_5a_08,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  kumkum: palette(
    [0x5a_0e_1e, 0x9a_1a_2a, 0xb8_42_1e],
    0x4a_0c_18,
    0xe0_b8_b0,
    [0xff_b8_c4, 0xff_e0_80, 0xc8_ec_d4],
    [0x1e_4a_a0, 0x1e_6a_3a],
  ),
  peacock: palette(
    [0x0e_3a_5a, 0x0e_5e_72, 0x1e_7a_5e],
    0x0c_30_4a,
    0xa8_c8_cc,
    [0xb0_e4_e0, 0xff_e0_90, 0xc0_d4_ff],
    [0xb0_1e_4a, 0xc8_6a_0a],
  ),
  marigold: palette(
    [0x6a_2a_08, 0xa0_4a_0a, 0xb0_74_14],
    0x58_22_06,
    0xe0_c8_a0,
    [0xff_dc_80, 0xff_bc_a0, 0xc8_e8_f0],
    [0x8a_1e_5a, 0x1e_5a_8a],
  ),
  jewel: palette(
    [0x3a_1a_6a, 0x6a_22_8a, 0x9a_2a_7a],
    0x2e_14_56,
    0xd0_b8_dc,
    [0xe0_bc_ff, 0xff_e0_90, 0xc8_f0_d8],
    [0xc8_6a_0a, 0x0e_6a_6a],
  ),
  indigo: palette(
    [0x1a_1e_5a, 0x2a_2e_8a, 0x4a_3a_9a],
    0x14_18_48,
    0xbc_bc_dc,
    [0xc4_cc_ff, 0xff_e0_90, 0xff_c0_d0],
    [0xb0_1e_4a, 0xc8_6a_0a],
  ),
  emerald: palette(
    [0x0e_4a_34, 0x14_6a_3e, 0x3e_86_2e],
    0x0c_3c_2a,
    0xb0_cc_b4,
    [0xc4_ec_c4, 0xff_e0_90, 0xff_c4_c4],
    [0xb0_1e_4a, 0x5a_2a_9a],
  ),
};

/** A star of petals: `count` tips at `outer`, turned by `turn`. */
const rosette = (count: number, outer: number, inner: number, turn: number) =>
  Array.from({ length: count * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = turn + (i * Math.PI) / count;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });

/** A lamp's bowl with a spout, and its flame. */
const bowlShape = (reach: number) =>
  Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const r = reach * (i === 3 ? 1 : 0.8);
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
const BOWL = flatShape(bowlShape(0.46), 0.2);
const FLAME = new THREE.ConeGeometry(0.15, 0.62, 6);
const BIG_BOWL = flatShape(bowlShape(0.94), 0.42);
const BIG_FLAME = new THREE.ConeGeometry(0.3, 1.5, 6);
const MARIGOLD = flatShape(rosette(10, 0.92, 0.76, 0), 0.3);
const MARIGOLD_HEART = new THREE.CylinderGeometry(0.5, 0.56, 0.5, 10);
const LANTERN = new THREE.CylinderGeometry(0.7, 0.7, 1.5, 6);
const LANTERN_CAP = new THREE.ConeGeometry(0.86, 0.5, 6);
const EYE_BOWL = new THREE.CylinderGeometry(1.42, 0.7, 1.1, 12);
const EYE_OIL = new THREE.CylinderGeometry(1.24, 1.24, 0.08, 12);
const EYE_FLAME = new THREE.ConeGeometry(0.42, 1.9, 6);
const TIP_BOWL = flatShape(bowlShape(0.46), 0.34);
const TIP_FLAME = new THREE.ConeGeometry(0.2, 0.95, 6);
const TOP_FLAME = new THREE.ExtrudeGeometry(
  new THREE.Shape(
    [
      [0, 0.46],
      [0.17, 0.14],
      [0.24, -0.14],
      [0.14, -0.38],
      [0, -0.44],
      [-0.14, -0.38],
      [-0.24, -0.14],
      [-0.17, 0.14],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  ),
  { depth: 0.1, bevelEnabled: false },
).translate(0, 0, -0.05);

/** A large clay lamp alight, filling a finder eye's middle. */
function eyeLamp(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_BOWL, m.eyeClay as THREE.Material, [0, 0.55, 0]),
    pixelPart(EYE_OIL, m.eyeOil as THREE.Material, [0, 1.12, 0]),
    pixelPart(EYE_FLAME, m.eyeFlame as THREE.Material, [0, 2.05, 0]),
  );
  return group;
}

const lamp =
  (
    bowl: THREE.BufferGeometry,
    flame: THREE.BufferGeometry,
    clay: string,
    fire: string,
    y: number,
  ) =>
  (m: PixelMaterials, rand: () => number) => {
    const group = new THREE.Group();
    group.add(
      pixelPart(bowl, m[clay] as THREE.Material, [0, 0.02, 0]),
      pixelPart(flame, m[fire] as THREE.Material, [0, y, 0]),
    );
    group.rotation.y = rand() * Math.PI * 2;
    return group;
  };

/** The rangoli's reach, its rings, and the brass lamp's size for a code's size. */
const reach = (size: number) => (size / 2) * 0.66;
const PETALS = 8;
const STEP = (Math.PI * 2) / PETALS;
/** How far round an angle lies from the nearest petal's middle, the petals turned by `turn`. */
const offPetal = (theta: number, turn: number) => {
  const d = (((theta - turn) % STEP) + STEP) % STEP;
  return Math.min(d, STEP - d);
};
/** A petal's half width (an angle) by how far along it: pointed at its tip, full before its middle. */
const petalHalf = (f: number) => 0.37 * Math.sin(Math.PI * f ** 0.7);
/** One petal's outline: from `r0` out to its tip at `r1`, along `angle`. */
const petalOutline = (r0: number, r1: number, angle: number) => {
  const side = Array.from({ length: 13 }, (_, i) => {
    const f = i / 12;
    return [r0 + (r1 - r0) * f, petalHalf(f)] as const;
  });
  return [
    ...side.map(([r, w]) => [r, angle - w] as const),
    ...side.reverse().map(([r, w]) => [r, angle + w] as const),
  ].map(([r, a]) => [Math.cos(a) * r, Math.sin(a) * r] as [number, number]);
};
/**
 * The rangoli's two rounds of petals: the long ones to its edge, the short
 * ones between them. Each with where it starts, its tip and its turn.
 */
const roundsOf = (size: number) => {
  const outer = reach(size);
  return [
    { r0: outer * 0.34, r1: outer, turn: 0 },
    { r0: outer * 0.34, r1: outer * 0.78, turn: STEP / 2 },
  ];
};
/** Which round's petal a point lies on (0 the long, 1 the short), or -1. */
const petalAt = (size: number, r: number, theta: number) => {
  const rounds = roundsOf(size);
  for (const k of [1, 0]) {
    const round = rounds[k] as (typeof rounds)[number];
    if (
      r >= round.r0 &&
      r <= round.r1 &&
      offPetal(theta, round.turn) <=
        petalHalf((r - round.r0) / (round.r1 - round.r0))
    ) {
      return k;
    }
  }
  return -1;
};
/** Whether a point is at a petal's tip, where a lamp stands. */
const atTip = (size: number, dx: number, dz: number) =>
  roundsOf(size).some((round) =>
    Array.from({ length: PETALS }, (_, i) => round.turn + i * STEP).some(
      (a) =>
        Math.hypot(
          dx - Math.cos(a) * (round.r1 - 0.7),
          dz - Math.sin(a) * (round.r1 - 0.7),
        ) < 0.72,
    ),
  );
const lampRadius = (size: number) => Math.max(1.3, size * 0.045);
const lampHeight = (size: number) => size * 0.42;

export const diwaliSubject: PixelSubject = {
  id: "diwali",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [0, 0.34],
    [0.16, 0.06],
    [0.22, -0.2],
    [-0.22, -0.2],
    [-0.16, 0.06],
  ],
  slots: {
    petal0: "pale",
    petal1: "pale",
    petal2: "pale",
    lotus: "pale",
    lotusDeep: "bright",
    heart: "pale",
    heartDeep: "bright",
    brass: "pale",
    brassDeep: "bright",
    brassWall: "free",
    clayWall: "free",
    tipClay: "bright",
    tipFlame: "bright",
    flame: "light",
    clay: "light",
    clayFlame: "light",
    clayDeep: "dark",
    emberDeep: "dark",
    bigClay: "pale",
    bigFlame: "pale",
    marigold: "bright",
    marigoldHeart: "bright",
    lantern0: "bright",
    lantern1: "bright",
    stand: "base",
    eyeClay: "base",
    eyeOil: "base",
    eyeFlame: "base",
  },
  plan: (size) => {
    const stem = lampRadius(size);
    const height = lampHeight(size);
    return ({ dx, dz, r, theta }) => {
      // The brass lamp: a tall stem on a wide foot
      if (r <= stem) {
        return {
          h: height,
          inside: true,
          peak: 0.05,
          t: 1,
          v: 1,
          wall: "brassWall",
        };
      }
      if (r <= stem + Math.max(1.2, size * 0.04)) {
        return {
          h: Math.max(1.6, height * 0.16),
          inside: true,
          peak: 0.05,
          t: 0.9,
          v: 0.8,
          wall: "brassWall",
        };
      }
      // The rangoli: a lamp's low stand at each petal's tip
      if (atTip(size, dx, dz)) {
        return {
          h: 1.5,
          inside: true,
          lift: 1,
          peak: 0.05,
          t: 1,
          v: 1,
          wall: "clayWall",
          zone: "tip",
        };
      }
      // Its petals, the short round over the long, on a ground a shade deeper
      const petal = petalAt(size, r, theta);
      if (petal >= 0 || r <= reach(size) * 0.84) {
        return {
          h: petal === 1 ? 0.62 : petal === 0 ? 0.48 : 0.34,
          inside: true,
          lift: 0,
          t: petal === 1 ? 0.62 : petal === 0 ? 1 : 0.22,
          v: petal === 1 ? 0.8 : petal === 0 ? 1 : 0.56,
          zone: "rangoli",
        };
      }
      // The floor round it
      return { h: 0.14, t: 0.04, v: 0.5 };
    };
  },
  inlays: (size) => {
    const stem = lampRadius(size);
    const foot = stem + Math.max(1.2, size * 0.04);
    const bloom = foot + Math.max(2.2, size * 0.085);
    return [
      // The rangoli's ground on the light modules, then its two rounds of petals
      {
        at: [0, 0],
        light: "petal2",
        outline: discPoints(reach(size) * 0.84, 40),
      },
      ...roundsOf(size).flatMap((round, k) =>
        Array.from({ length: PETALS }, (_, i) => ({
          at: [0, 0] as const,
          light: `petal${k}`,
          outline: petalOutline(round.r0, round.r1, round.turn + i * STEP),
        })),
      ),
      // A lotus of flame colours round the lamp's foot
      {
        at: [0, 0],
        dark: "lotusDeep",
        light: "lotus",
        outline: rosette(8, bloom, bloom * 0.62, 0),
      },
      {
        at: [0, 0],
        dark: "heartDeep",
        light: "heart",
        outline: rosette(8, bloom * 0.7, bloom * 0.46, Math.PI / 8),
      },
      // The lamp's foot and its dish on top
      {
        at: [0, 0],
        dark: "brassDeep",
        light: "brass",
        outline: discPoints(foot, 24),
      },
      {
        at: [0, 0],
        dark: "brassDeep",
        light: "brass",
        outline: discPoints(stem + 1.3, 16),
        height: (r) => lampHeight(size) + 0.04 + 0.5 * (r / (stem + 1.3)) ** 2,
      },
    ];
  },
  eyePiece: eyeLamp,
  things: [
    // A clay lamp on every petal's tip
    {
      on: "light",
      where: "any",
      zone: "tip",
      share: 0,
      count: () => 4 * PETALS,
      make: lamp(TIP_BOWL, TIP_FLAME, "bigClay", "bigFlame", 0.74),
    },
    {
      on: "dark",
      where: "any",
      zone: "tip",
      share: 0,
      count: () => 4 * PETALS,
      make: lamp(TIP_BOWL, TIP_FLAME, "tipClay", "tipFlame", 0.74),
    },
    {
      on: "light",
      where: "any",
      zone: "rangoli",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.12),
      make: lamp(BIG_BOWL, BIG_FLAME, "bigClay", "bigFlame", 1.1),
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.17),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(MARIGOLD, m.marigold as THREE.Material, [0, 0.02, 0]),
          pixelPart(
            MARIGOLD_HEART,
            m.marigoldHeart as THREE.Material,
            [0, 0.3, 0],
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
      count: (size) => Math.max(3, Math.round(size * 0.08)),
      rise: { by: (size) => 3.2 * (size / 29) ** 0.6, slot: "stand" },
      make: (m, rand) => {
        // A paper lantern on its stand
        const group = new THREE.Group();
        const tone = m[`lantern${Math.floor(rand() * 2)}`] as THREE.Material;
        group.add(
          pixelPart(LANTERN, tone, [0, 0.75, 0]),
          pixelPart(LANTERN_CAP, m.stand as THREE.Material, [0, 1.75, 0]),
        );
        return group;
      },
    },
    {
      on: "light",
      where: "any",
      share: 1,
      make: lamp(BOWL, FLAME, "clay", "clayFlame", 0.5),
    },
    {
      on: "dark",
      where: "any",
      share: 0.8,
      make: lamp(BOWL, FLAME, "clayDeep", "emberDeep", 0.5),
    },
  ],
  topper: {
    slot: "flame",
    size: (codeSize) => Math.max(2.8, codeSize * 0.1),
    make: (m) => pixelPart(TOP_FLAME, m.flame as THREE.Material),
  },
};

export const diwali = pixelScene(diwaliSubject);

import * as THREE from "three";
import {
  discPoints,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  rectPoints,
  starPoints,
} from "./pixel-kit";

/**
 * Burger: a burger on its board seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (the board's browns
 * by default). The seeded bun is a round shape toned by each module it
 * crosses, with the corners of a slice of cheese and a frill of lettuce
 * showing round it; a carton of fries stands at the free corner, slices of
 * pickle, tomato and onion lie on the board, and a small burger stands in
 * each finder eye. At an angle the bun is a dome over the cheese, the
 * lettuce and the patty (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  carton: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    bunDark: 0xa8_5e_14,
    bunLight: 0xf8_d6_a2,
    bunWall: 0xd8_92_3a,
    patty: 0x4a_26_14,
    cheeseDark: 0xb0_7a_08,
    cheeseLight: 0xff_d8_1e,
    lettuceDark: 0x2e_7a_22,
    lettuceLight: 0xd2_f0_a8,
    seed: 0xf0_c8_7a,
    seedDeep: 0xff_f6_e0,
    fryLight: 0xff_e0_6a,
    fryDark: 0xb0_7e_0a,
    carton,
    pickle: 0x5a_8a_22,
    tomato: 0xe8_3a_2a,
    onion: 0xc8_8a_d0,
    miniBun: 0x9a_52_14,
    miniPatty: 0x3e_20_12,
    miniCheese: 0xa8_76_0a,
    miniSeed: 0xb8_7a_2a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  classic: palette(
    [0x38_1e_10, 0x7a_42_1a, 0xa0_6e_2a],
    0x36_1c_0e,
    0xd8_c4_a8,
    0xd0_2a_22,
  ),
  ketchup: palette(
    [0x46_12_10, 0xa4_22_1a, 0xb0_50_1c],
    0x4a_14_10,
    0xdc_b8_a8,
    0xf0_f0_f0,
  ),
  garden: palette(
    [0x1c_3c_1e, 0x34_66_24, 0x72_82_22],
    0x18_34_1a,
    0xc0_cc_a8,
    0xd0_2a_22,
  ),
  mustard: palette(
    [0x46_30_0a, 0x86_60_0e, 0xa8_8e_1a],
    0x40_2a_08,
    0xd8_cc_9c,
    0xd0_2a_22,
  ),
  berry: palette(
    [0x44_14_34, 0x82_1e_4c, 0x9a_44_30],
    0x3a_12_2c,
    0xd8_b4_c6,
    0xd0_3a_2a,
  ),
  smoky: palette(
    [0x24_1e_1c, 0x3e_32_2c, 0x5e_48_38],
    0x1e_18_16,
    0xc6_c0_ba,
    0xd0_2a_22,
  ),
};

const SEED = new THREE.OctahedronGeometry(1, 0).scale(0.14, 0.07, 0.24);
const FRY = new THREE.BoxGeometry(0.34, 1, 0.34).translate(0, 0.5, 0);
const PICKLE = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10);
const TOMATO = new THREE.CylinderGeometry(0.44, 0.44, 0.16, 12);
const ONION = new THREE.TorusGeometry(0.32, 0.09, 5, 12).rotateX(Math.PI / 2);
const MINI_BASE = new THREE.CylinderGeometry(1.36, 1.2, 0.5, 12);
const MINI_PATTY = new THREE.CylinderGeometry(1.42, 1.42, 0.5, 12);
const MINI_CHEESE = new THREE.BoxGeometry(2.05, 0.14, 2.05);
const MINI_TOP = new THREE.SphereGeometry(
  1.4,
  12,
  5,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
).scale(1, 0.8, 1);

/** A small burger filling the eye's middle. */
function miniBurger(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const cheese = pixelPart(
    MINI_CHEESE,
    m.miniCheese as THREE.Material,
    [0, 1.08, 0],
  );
  cheese.rotation.y = Math.PI / 4;
  group.add(
    pixelPart(MINI_BASE, m.miniBun as THREE.Material, [0, 0.25, 0]),
    pixelPart(MINI_PATTY, m.miniPatty as THREE.Material, [0, 0.75, 0]),
    cheese,
    pixelPart(MINI_TOP, m.miniBun as THREE.Material, [0, 1.15, 0]),
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const seed = pixelPart(SEED, m.miniSeed as THREE.Material, [
      Math.cos(a) * 0.6,
      2.12,
      Math.sin(a) * 0.6,
    ]);
    seed.rotation.y = a;
    group.add(seed);
  }
  return group;
}

/** Sesame seeds scattered inside one module. */
const seeds =
  (slot: string) =>
  (m: PixelMaterials, rand: () => number): THREE.Object3D => {
    const group = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rand();
      const seed = pixelPart(SEED, m[slot] as THREE.Material, [
        Math.cos(a) * 0.2,
        0.06,
        Math.sin(a) * 0.2,
      ]);
      seed.rotation.y = rand() * Math.PI;
      group.add(seed);
    }
    return group;
  };

/** A few fries standing in one module of the carton. */
const fries =
  (slot: string) =>
  (m: PixelMaterials, rand: () => number, size: number): THREE.Object3D => {
    const group = new THREE.Group();
    for (const [x, z] of [
      [-0.2, -0.2],
      [0.2, -0.18],
      [0, 0.22],
    ] as const) {
      const fry = pixelPart(FRY, m[slot] as THREE.Material, [x, 0, z]);
      fry.scale.y = (1.6 + rand() * 1.6) * (size / 29) ** 0.8;
      group.add(fry);
    }
    return group;
  };

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The bun's reach, the carton and the heights for a code's size. */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  return {
    bun: half * 0.56,
    k,
    // Where the bun's underside is, over the patty
    under: 3.4 * k,
    carton: { at: half * 0.74, reach: half * 0.19 },
  };
}

export const burgerSubject: PixelSubject = {
  id: "burger",
  palettes: PALETTES,
  lift: 1,
  motif: discPoints(0.2, 8),
  slots: {
    bunDark: "base",
    bunLight: "pale",
    bunWall: "free",
    patty: "free",
    cheeseDark: "bright",
    cheeseLight: "pale",
    lettuceDark: "base",
    lettuceLight: "pale",
    seed: "dark",
    seedDeep: "pale",
    fryLight: "pale",
    fryDark: "bright",
    carton: "free",
    pickle: "dark",
    tomato: "light",
    onion: "light",
    miniBun: "base",
    miniPatty: "base",
    miniCheese: "base",
    miniSeed: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      if (r <= l.bun) {
        // The top bun: a dome floating over the patty
        const dome = Math.sqrt(1 - (r / l.bun) ** 2);
        return {
          h: l.under + (1.2 + 2.6 * dome) * l.k,
          from: l.under,
          inside: true,
          peak: 0.14,
          stem: { slot: "patty", w: r > l.bun - 1.2 ? 0.8 : 1 },
          t: 0.9,
          v: 1,
          wall: "bunWall",
          zone: "bun",
        };
      }
      const q = Math.max(
        Math.abs(dx - l.carton.at),
        Math.abs(dz - l.carton.at),
      );
      if (q <= l.carton.reach) {
        // The carton of fries
        return {
          h: 2.2 * l.k,
          inside: true,
          peak: 0.06,
          t: 0.4,
          v: 0.8,
          wall: "carton",
          zone: "fries",
        };
      }
      // The board: planks, deeper under the burger
      const plank = Math.floor((dz + size) / Math.max(3, size * 0.12)) % 2;
      return {
        h: 0.16,
        t: 0.25 + 0.3 * plank,
        v: r < l.bun * 1.25 ? 0.72 : 0.8 + 0.1 * plank,
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const frill = starPoints(14, l.bun * 1.2, l.bun * 1.06);
    const slice = rectPoints(l.bun * 1.62, l.bun * 1.62).map(
      ([x, y]) => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2] as const,
    );
    return [
      // The lettuce: a frill out past the bun, under the cheese
      {
        at: [0, 0],
        light: "lettuceLight",
        dark: "lettuceDark",
        outline: frill,
        height: () => l.under - 0.5 * l.k,
      },
      // The slice of cheese, its corners out past the bun
      {
        at: [0, 0],
        dark: "cheeseDark",
        light: "cheeseLight",
        outline: slice,
        height: (r) => l.under - 0.2 * l.k - Math.max(0, r - l.bun) * 0.5,
      },
      // The bun
      {
        at: [0, 0],
        dark: "bunDark",
        light: "bunLight",
        outline: discPoints(l.bun, 40),
      },
    ];
  },
  eyePiece: miniBurger,
  things: [
    {
      on: "light",
      where: "inside",
      zone: "bun",
      share: 0,
      count: (size) => Math.round(size * 0.9),
      make: seeds("seedDeep"),
    },
    {
      on: "light",
      where: "inside",
      zone: "fries",
      share: 0,
      count: (size) => size * 2,
      make: fries("fryLight"),
    },
    {
      on: "dark",
      where: "inside",
      zone: "fries",
      share: 0,
      count: (size) => size * 2,
      make: fries("fryDark"),
    },
    {
      on: "dark",
      where: "inside",
      zone: "bun",
      share: 0.8,
      make: seeds("seed"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.7,
      make: single(PICKLE, "pickle", 0.07),
    },
    {
      on: "light",
      where: "outside",
      share: 0.7,
      make: single(TOMATO, "tomato", 0.08),
    },
    {
      on: "light",
      where: "outside",
      share: 0.5,
      make: single(ONION, "onion", 0.09),
    },
  ],
};

export const burger = pixelScene(burgerSubject);

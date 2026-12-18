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
 * Pixel pizza: a round pie seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one warm family: sauce and
 * cheese in patches, the crust a thick raised rim at the family's baked
 * end, the board round the pie deepest. On top stand toppings a module
 * wide, and wide slices over blocks of four dark modules; a tomato sits in
 * each finder eye (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  toppings: [number, number, number],
  tomato: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    slice: toppings[0],
    wide: toppings[0],
    fleck: 0x6a_10_14,
    leaf: toppings[1],
    olive: 0x22_1e_26,
    corn: toppings[2],
    cap: 0xe8_d2_b0,
    stalkPale: 0xf4_e6_cc,
    tomato,
    stalk: 0x1e_5a_22,
    crustDark: 0xb0_6a_22,
    crustLight: 0xf0_c8_8a,
    crustWall: 0xa8_68_2a,
    cheese: 0xff_e6_a0,
    cut: 0x4a_1a_10,
    cutLight: 0xe6_c2_82,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  tomato: palette(
    [0x3a_16_12, 0xb0_28_18, 0xa8_62_18],
    0x52_1a_14,
    0xdc_b8_a4,
    [0xd0_24_30, 0x2a_8a_3a, 0xff_d0_40],
    0xa8_1e_1e,
  ),
  pesto: palette(
    [0x2a_42_1a, 0x4a_72_1e, 0x8a_7a_1c],
    0x22_38_16,
    0xc4_cc_a0,
    [0xc8_2a_2a, 0x1e_6a_3a, 0xff_e0_8a],
    0x9a_22_1e,
  ),
  paprika: palette(
    [0x6a_2c_10, 0xb8_4a_0e, 0xb0_78_14],
    0x58_24_0c,
    0xdc_c0_9c,
    [0xc8_24_1e, 0x3a_7a_2a, 0xff_d8_5a],
    0xa0_2a_14,
  ),
  beet: palette(
    [0x4a_16_38, 0x8e_1c_4a, 0x9a_4a_2a],
    0x3e_12_30,
    0xd8_b4_c4,
    [0xc8_2a_5a, 0x2a_7a_4a, 0xff_c8_d0],
    0x90_1a_3a,
  ),
  truffle: palette(
    [0x36_22_18, 0x5e_3a_22, 0x8a_5e_2a],
    0x2c_1c_14,
    0xd0_c0_ac,
    [0x9a_2a_1e, 0x4a_6a_2a, 0xf4_e0_b0],
    0x8a_24_1a,
  ),
  charcoal: palette(
    [0x26_20_1e, 0x3c_34_30, 0x5a_48_3a],
    0x1e_1a_18,
    0xc4_c0_bc,
    [0xc8_24_24, 0x2a_8a_3a, 0xff_d0_40],
    0xa8_1e_1e,
  ),
};

const SLICE = new THREE.CylinderGeometry(0.46, 0.42, 0.3, 10);
const WIDE = new THREE.CylinderGeometry(0.93, 0.86, 0.42, 14);
const FLECK = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 6);
const LEAF = flatShape(
  [
    [0, 0.46],
    [0.24, 0.16],
    [0.2, -0.2],
    [0, -0.44],
    [-0.2, -0.2],
    [-0.24, 0.16],
  ],
  0.05,
);
const OLIVE = new THREE.TorusGeometry(0.27, 0.15, 6, 10).rotateX(Math.PI / 2);
const CORN = new THREE.BoxGeometry(0.42, 0.3, 0.42);
const CAP = new THREE.SphereGeometry(
  0.42,
  8,
  4,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);
const TOMATO = new THREE.IcosahedronGeometry(1.45, 1).scale(1, 0.86, 1);
const STALK = flatShape(starPoints(5, 0.9, 0.3), 0.1);
const STUB = new THREE.CylinderGeometry(0.1, 0.13, 0.44, 5);

/** A tomato filling the eye's middle, with its star of a stalk. */
function tomato(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const stalk = m.stalk as THREE.Material;
  group.add(
    pixelPart(TOMATO, m.tomato as THREE.Material, [0, 1.24, 0]),
    pixelPart(STALK, stalk, [0, 2.44, 0]),
    pixelPart(STUB, stalk, [0, 2.7, 0]),
  );
  return group;
}

const turned =
  (geometry: THREE.BufferGeometry, slot: string, y: number, tilt = 0) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = rand() * Math.PI * 2;
    mesh.rotation.x = tilt;
    return mesh;
  };

/** A wide slice of pepperoni over a block of four dark modules, flecked. */
function wideSlice(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(pixelPart(WIDE, m.wide as THREE.Material, [0, 0.21, 0]));
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2;
    const at = 0.2 + rand() * 0.5;
    group.add(
      pixelPart(FLECK, m.fleck as THREE.Material, [
        Math.cos(a) * at,
        0.44,
        Math.sin(a) * at,
      ]),
    );
  }
  return group;
}

const frac = (v: number) => v - Math.floor(v);
/** A slow patchwork from 0 to 1: the cheese and the sauce. */
const patch = (x: number, y: number, period: number) => {
  const cell = (cx: number, cy: number) =>
    frac(Math.sin(cx * 127.1 + cy * 311.7) * 43_758.545_3);
  const fx = x / period;
  const fy = y / period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const u = fx - x0;
  const v = fy - y0;
  return (
    (cell(x0, y0) * (1 - u) + cell(x0 + 1, y0) * u) * (1 - v) +
    (cell(x0, y0 + 1) * (1 - u) + cell(x0 + 1, y0 + 1) * u) * v
  );
};

/** The pie's reach and its crust's width for a code's size. */
const pieReach = (size: number) => (size / 2) * 0.72;
const crustWidth = (size: number) => Math.max(2, size * 0.075);

export const pizzaSubject: PixelSubject = {
  id: "pizza-pixel",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 38, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.34],
    [0.18, -0.24],
    [-0.18, -0.24],
  ],
  slots: {
    slice: "dark",
    wide: "bright",
    fleck: "base",
    leaf: "dark",
    olive: "dark",
    corn: "light",
    cap: "light",
    stalkPale: "pale",
    tomato: "base",
    stalk: "base",
    crustDark: "bright",
    crustLight: "pale",
    crustWall: "free",
    cheese: "pale",
    cut: "base",
    cutLight: "pale",
  },
  plan: (size) => {
    const radius = pieReach(size);
    const crust = crustWidth(size);
    return ({ r, x, y }) => {
      // The board round the pie, deepest
      if (r > radius) return { h: 0.14, t: 0, v: 0.6 };
      if (r > radius - crust) {
        // The crust: a thick raised rim, round on top, baked darker in patches
        const f = (r - (radius - crust)) / crust;
        return {
          h: 1.1 + 1.5 * Math.sin(f * Math.PI) ** 0.7,
          inside: true,
          peak: 0.3,
          t: 1,
          v: 1,
          wall: "crustWall",
        };
      }
      // Sauce just inside the crust and in patches, cheese between
      const cheese =
        r < radius - crust - 1 &&
        patch(x, y, Math.max(2.4, size * 0.08)) > 0.46;
      return cheese
        ? { h: 0.8, inside: true, t: 0.8, v: 0.96 }
        : { h: 0.55, inside: true, t: 0.48, v: 0.72 };
    };
  },
  inlays: (size) => {
    const radius = pieReach(size);
    const inner = radius - crustWidth(size);
    const half = 0.16 * (size / 29) ** 0.5;
    return [
      // The cheese, where the modules are light
      { at: [0, 0], light: "cheese", outline: discPoints(inner, 40) },
      // Four cuts through the middle: eight slices
      ...[0, 1, 2, 3].map((k) => {
        const a = (k * Math.PI) / 4 + Math.PI / 8;
        const along = [Math.cos(a) * inner * 0.97, Math.sin(a) * inner * 0.97];
        const across = [-Math.sin(a) * half, Math.cos(a) * half];
        return {
          at: [0, 0] as const,
          dark: "cut",
          light: "cutLight",
          outline: [
            [along[0] + across[0], along[1] + across[1]],
            [-along[0] + across[0], -along[1] + across[1]],
            [-along[0] - across[0], -along[1] - across[1]],
            [along[0] - across[0], along[1] - across[1]],
          ] as [number, number][],
        };
      }),
      // The crust: an unbroken ring, baked brown on dark modules, pale on light
      {
        at: [0, 0],
        dark: "crustDark",
        light: "crustLight",
        outline: discPoints(radius, 40),
        hole: discPoints(inner, 40),
      },
    ];
  },
  eyePiece: tomato,
  things: [
    {
      on: "dark",
      where: "inside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.3),
      make: wideSlice,
    },
    {
      on: "dark",
      where: "inside",
      share: 1,
      make: turned(SLICE, "slice", 0.15),
    },
    {
      on: "dark",
      where: "inside",
      share: 0.5,
      make: turned(LEAF, "leaf", 0.16, 0.5),
    },
    {
      on: "dark",
      where: "inside",
      share: 0.45,
      make: turned(OLIVE, "olive", 0.15),
    },
    {
      on: "light",
      where: "inside",
      share: 0.4,
      rise: { by: () => 0.45, slot: "stalkPale" },
      make: turned(CAP, "cap", 0),
    },
    {
      on: "light",
      where: "inside",
      share: 0.35,
      make: turned(CORN, "corn", 0.15),
    },
  ],
};

export const pizzaPixel = pixelScene(pizzaSubject);

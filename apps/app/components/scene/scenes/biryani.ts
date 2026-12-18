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
 * Biryani: a copper handi seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family of fried onion and
 * masala, the light modules inside the pot are its saffron rice, and the
 * copper rim is an unbroken ring. Halves of boiled egg and sprigs of mint
 * lie over blocks of modules, with curls of onion, whole spices and
 * cashews between; a bowl of raita stands at the free corner and a small
 * lidded handi in each finder eye. At an angle the pot stands with its
 * rice heaped above the rim (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  onion: number,
  mint: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    rice: 0xff_f2_c8,
    saffron: 0xff_d2_5a,
    copperDark: 0xb8_5a_22,
    copperLight: 0xf2_c0_96,
    copperWall: 0xb8_62_2c,
    eggWhite: 0xff_fd_f4,
    yolk: 0xff_c8_3a,
    sprig: mint,
    mintLeaf: mint,
    curl: onion,
    spice: 0x6a_32_12,
    cashew: 0xf0_d8_a8,
    lemon: 0xf4_d8_3a,
    ring: 0xd8_8a_c0,
    steelDark: 0x5a_62_6e,
    steelLight: 0xe4_e8_ee,
    steelWall: 0xa8_b0_ba,
    raita: 0xf8_fa_ee,
    pot: 0xa8_4a_1e,
    lid: 0x8a_3a_16,
    knob: 0x6a_2a_10,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  saffron: palette(
    [0x4a_22_0e, 0xa0_52_12, 0xc0_70_1a],
    0x4a_20_0c,
    0xdc_c4_9c,
    0xd0_7a_22,
    0x2e_8a_3a,
  ),
  masala: palette(
    [0x42_14_10, 0xa0_2a_18, 0xb0_5a_18],
    0x4a_16_10,
    0xdc_b8_a8,
    0xc8_52_22,
    0x2a_8a_3a,
  ),
  mint: palette(
    [0x1e_3e_1c, 0x3a_6a_22, 0x7a_82_1e],
    0x1c_36_18,
    0xc0_cc_a4,
    0xc8_6a_22,
    0x3a_9a_4a,
  ),
  kokum: palette(
    [0x42_14_32, 0x86_1c_48, 0x9a_42_2e],
    0x3a_12_2c,
    0xd8_b4_c4,
    0xc8_5a_4a,
    0x2a_82_4a,
  ),
  clove: palette(
    [0x30_1e_16, 0x5a_36_20, 0x86_5a_28],
    0x2a_1a_12,
    0xd0_c0_ac,
    0xb8_6a_2a,
    0x4a_7a_2e,
  ),
  coal: palette(
    [0x24_1e_1e, 0x3c_32_30, 0x5a_46_3a],
    0x1e_18_18,
    0xc4_c0_bc,
    0xd0_7a_22,
    0x2e_8a_3a,
  ),
};

const EGG = new THREE.CylinderGeometry(0.9, 0.84, 0.3, 14).scale(1, 1, 0.78);
const YOLK = new THREE.SphereGeometry(
  0.42,
  10,
  4,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);
const LEAF_OUTLINE: [number, number][] = [
  [0, 0.46],
  [0.22, 0.14],
  [0.18, -0.22],
  [0, -0.44],
  [-0.18, -0.22],
  [-0.22, 0.14],
];
const LEAF = flatShape(LEAF_OUTLINE, 0.05);
const BIG_LEAF = flatShape(
  LEAF_OUTLINE.map(([x, y]) => [x * 1.05, y * 1.05 + 0.44] as const),
  0.06,
);
const CURL = new THREE.TorusGeometry(0.27, 0.11, 5, 10, Math.PI * 1.5).rotateX(
  Math.PI / 2,
);
const ANISE = flatShape(starPoints(8, 0.45, 0.16), 0.1);
const CASHEW = new THREE.TorusGeometry(0.2, 0.13, 5, 8, Math.PI).rotateX(
  Math.PI / 2,
);
const WEDGE = new THREE.CylinderGeometry(0.42, 0.42, 0.22, 8, 1, false, 0, 2.2);
const RING = new THREE.TorusGeometry(0.31, 0.08, 5, 12).rotateX(Math.PI / 2);
const POT = new THREE.CylinderGeometry(1.3, 1.05, 1.5, 12);
const POT_RIM = new THREE.TorusGeometry(1.3, 0.16, 6, 14).rotateX(Math.PI / 2);
const LID = new THREE.SphereGeometry(
  1.2,
  12,
  4,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
).scale(1, 0.5, 1);
const KNOB = new THREE.IcosahedronGeometry(0.26, 0);

/** A small lidded handi filling the eye's middle. */
function handi(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(POT, m.pot as THREE.Material, [0, 0.75, 0]),
    pixelPart(POT_RIM, m.lid as THREE.Material, [0, 1.5, 0]),
    pixelPart(LID, m.lid as THREE.Material, [0, 1.56, 0]),
    pixelPart(KNOB, m.knob as THREE.Material, [0, 2.3, 0]),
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

/** Half a boiled egg, cut side up, over a block of four light modules. */
function egg(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EGG, m.eggWhite as THREE.Material, [0, 0.15, 0]),
    pixelPart(YOLK, m.yolk as THREE.Material, [0, 0.28, 0]),
  );
  group.rotation.y = rand() * Math.PI;
  return group;
}

/** A sprig of mint: three leaves from one point, over four dark modules. */
function sprig(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const leaf = pixelPart(BIG_LEAF, m.sprig as THREE.Material, [0, 0.1, 0]);
    leaf.rotation.order = "YXZ";
    leaf.rotation.y = (i / 3) * Math.PI * 2;
    leaf.rotation.x = -0.35;
    group.add(leaf);
  }
  group.rotation.y = rand() * Math.PI * 2;
  return group;
}

const frac = (v: number) => v - Math.floor(v);
/** A slow patchwork from 0 to 1: the masala under the onions. */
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

/** The pot's reach, its rim's width and the scene's heights for a code's size. */
const potReach = (size: number) => (size / 2) * 0.68;
const rimWidth = (size: number) => Math.max(1.6, size * 0.06);
const tall = (size: number) => (size / 29) ** 0.8;
/** The bowl of raita at the free corner: its middle and its reach. */
const bowlAt = (size: number) => (size / 2) * 0.73;
const bowlReach = (size: number) => (size / 2) * 0.21;

export const biryaniSubject: PixelSubject = {
  id: "biryani",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 36, fov: 24, zoom: 1, targetY: 0 },
  motif: starPoints(4, 0.32, 0.12),
  slots: {
    rice: "pale",
    saffron: "pale",
    copperDark: "bright",
    copperLight: "pale",
    copperWall: "free",
    eggWhite: "pale",
    yolk: "pale",
    sprig: "bright",
    mintLeaf: "light",
    curl: "dark",
    spice: "dark",
    cashew: "light",
    lemon: "light",
    ring: "light",
    steelDark: "bright",
    steelLight: "pale",
    steelWall: "free",
    raita: "pale",
    pot: "base",
    lid: "base",
    knob: "base",
  },
  plan: (size) => {
    const radius = potReach(size);
    const rim = rimWidth(size);
    const inner = radius - rim;
    const k = tall(size);
    const corner = bowlAt(size);
    const bowl = bowlReach(size);
    return ({ dx, dz, r, x, y }) => {
      if (r > radius) {
        const q = Math.hypot(dx - corner, dz - corner);
        if (q <= bowl) {
          // The bowl of raita: a steel rim, the curd lower inside it
          const edge = q > bowl - Math.max(1, rim * 0.6);
          return {
            h: (edge ? 1.5 : 1.1) * k,
            inside: true,
            peak: 0.1,
            t: 0.3,
            v: edge ? 0.6 : 0.8,
            wall: "steelWall",
            zone: "raita",
          };
        }
        // The cloth round the pot, deepest
        return { h: 0.14, t: 0, v: 0.6 };
      }
      if (r > inner) {
        // The copper rim: the pot's wall, straight up
        return {
          h: 3 * k,
          inside: true,
          peak: 0.12,
          t: 0.3,
          v: 0.7,
          wall: "copperWall",
          zone: "rim",
        };
      }
      // The rice, heaped above the rim towards the middle: fried onions
      // over it in patches, masala between
      const heap = 2.7 + 3.8 * (1 - (r / inner) ** 2);
      const onion = patch(x, y, Math.max(2.4, size * 0.08)) > 0.44;
      return {
        h: (heap + (onion ? 0.25 : 0)) * k,
        inside: true,
        peak: 0.3,
        t: onion ? 0.95 : 0.45,
        v: onion ? 1 : 0.7,
        wall: "copperWall",
        zone: "rice",
      };
    };
  },
  inlays: (size, rand) => {
    const radius = potReach(size);
    const inner = radius - rimWidth(size);
    const corner = bowlAt(size);
    const bowl = bowlReach(size);
    const bowlRim = Math.max(1, rimWidth(size) * 0.6);
    // Streaks of saffron through the rice
    const streaks = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 + rand() * 0.8;
      const out = inner * (0.3 + 0.38 * rand());
      return {
        at: [Math.cos(a) * out, Math.sin(a) * out] as const,
        light: "saffron",
        outline: discPoints(inner * (0.2 + 0.1 * rand()), 14),
      };
    });
    return [
      // The rice, where the modules are light
      { at: [0, 0], light: "rice", outline: discPoints(inner, 40) },
      ...streaks,
      // The rim: an unbroken ring of copper
      {
        at: [0, 0],
        dark: "copperDark",
        light: "copperLight",
        outline: discPoints(radius, 44),
        hole: discPoints(inner, 44),
      },
      // The raita and its steel bowl
      {
        at: [corner, corner],
        light: "raita",
        outline: discPoints(bowl - bowlRim, 24),
      },
      {
        at: [corner, corner],
        dark: "steelDark",
        light: "steelLight",
        outline: discPoints(bowl, 28),
        hole: discPoints(bowl - bowlRim, 28),
      },
    ];
  },
  eyePiece: handi,
  things: [
    {
      on: "light",
      where: "inside",
      zone: "rice",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: egg,
    },
    {
      on: "dark",
      where: "inside",
      zone: "rice",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      make: sprig,
    },
    {
      on: "dark",
      where: "inside",
      zone: "rice",
      share: 1,
      make: turned(CURL, "curl", 0.14),
    },
    {
      on: "dark",
      where: "inside",
      zone: "rice",
      share: 0.5,
      make: turned(ANISE, "spice", 0.05),
    },
    {
      on: "light",
      where: "inside",
      zone: "rice",
      share: 0.6,
      make: turned(LEAF, "mintLeaf", 0.12, 0.4),
    },
    {
      on: "light",
      where: "inside",
      zone: "rice",
      share: 0.5,
      make: turned(CASHEW, "cashew", 0.14),
    },
    {
      on: "light",
      where: "outside",
      share: 0.35,
      make: turned(WEDGE, "lemon", 0.11),
    },
    {
      on: "light",
      where: "outside",
      share: 0.3,
      make: turned(RING, "ring", 0.09),
    },
  ],
};

export const biryani = pixelScene(biryaniSubject);

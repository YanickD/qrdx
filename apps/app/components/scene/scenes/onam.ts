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
  starPoints,
} from "./pixel-kit";

/**
 * Onam flower carpet: a pookalam seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (marigold browns by
 * default); inside the carpet each module takes the colour of the ring of
 * petals it lies in: a scalloped edge of leaves, then purple, a white star,
 * red, an orange star and yellow round a brass lamp. Loose flowers lie on
 * the floor round it and a basket of flowers stands in each finder eye. At
 * an angle the carpet is a low mound of petals, ring over ring, and the
 * lamp stands in the middle with its two dishes and a flame (see
 * pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  heap: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    leafDark: 0x2a_76_2a,
    leafLight: 0xc8_f0_a8,
    leafWall: 0x3a_9a_3a,
    violetDark: 0x66_2a_96,
    violetLight: 0xdc_c4_fa,
    violetWall: 0x8a_3a_c8,
    whiteLight: 0xff_ff_ff,
    whiteWall: 0xf4_f0_e8,
    redDark: 0xa8_1e_2a,
    redLight: 0xff_bc_c0,
    redWall: 0xd8_2a_3a,
    orangeDark: 0xb4_50_0c,
    orangeLight: 0xff_d0_96,
    orangeWall: 0xf0_8a_1c,
    yellowDark: 0x9a_76_08,
    yellowLight: 0xff_ee_8a,
    yellowWall: 0xf2_c8_2a,
    brassDark: 0x8a_5e_0a,
    brassLight: 0xff_e0_7a,
    brass: 0xc8_9a_2a,
    flame: 0xf2_8a_1e,
    looseLight: 0xf0_9a_1e,
    looseDark: 0xd0_2a_3a,
    petal: 0xf4_7a_b0,
    basket: 0x5a_3a_1a,
    heap,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  marigold: palette(
    [0x56_26_0a, 0x96_4a_10, 0xae_72_18],
    0x4c_20_08,
    0xe0_c8_a8,
    0x9a_52_0a,
  ),
  chethi: palette(
    [0x5e_10_22, 0x9e_1e_36, 0xb8_3e_3e],
    0x52_0e_1c,
    0xe4_c0_c4,
    0x9a_1e_2a,
  ),
  leaf: palette(
    [0x16_3e_1e, 0x22_66_2a, 0x4a_82_26],
    0x12_36_1a,
    0xb4_cc_ac,
    0x9a_52_0a,
  ),
  vadamalli: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    0x66_26_86,
  ),
  lotus: palette(
    [0x5e_12_3e, 0x9a_26_66, 0xb8_46_82],
    0x52_10_36,
    0xe4_c0_d4,
    0x9a_26_66,
  ),
  peacock: palette(
    [0x10_32_52, 0x12_5a_76, 0x1a_7a_7e],
    0x0e_2a_46,
    0xac_c8_d0,
    0x9a_52_0a,
  ),
};

const LOOSE = flatShape(starPoints(8, 0.4, 0.27), 0.14);
const PETAL = flatShape(starPoints(5, 0.3, 0.14), 0.1);
const BUD = new THREE.IcosahedronGeometry(0.24, 0);
const BASKET = new THREE.CylinderGeometry(1.4, 1.1, 1, 10);
const HEAP = new THREE.IcosahedronGeometry(1.3, 1).scale(1, 0.62, 1);
const FLAME = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.46);
  shape.quadraticCurveTo(0.34, 0, 0.2, -0.3);
  shape.quadraticCurveTo(0, -0.5, -0.2, -0.3);
  shape.quadraticCurveTo(-0.34, 0, 0, 0.46);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: false,
  }).translate(0, 0, -0.04);
})();

/** A basket heaped with flowers, filling the eye's middle. */
function basket(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(BASKET, m.basket as THREE.Material, [0, 0.5, 0]),
    pixelPart(HEAP, m.heap as THREE.Material, [0, 1.05, 0]),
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

/** The rings for a code's size, from the edge inwards. */
function layout(size: number) {
  const half = size / 2;
  return {
    half,
    k: (size / 29) ** 0.8,
    edge: half * 0.72,
    violet: half * 0.63,
    white: half * 0.6,
    red: half * 0.46,
    orange: half * 0.42,
    yellow: half * 0.2,
    dish: half * 0.105,
    cup: half * 0.065,
  };
}

/** Whether a point lies inside an outline. */
function within(
  outline: readonly (readonly [number, number])[],
  x: number,
  y: number,
): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i] as readonly [number, number];
    const [xj, yj] = outline[j] as readonly [number, number];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export const onamSubject: PixelSubject = {
  id: "onam",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(6, 0.24, 0.12),
  slots: {
    leafDark: "bright",
    leafLight: "pale",
    leafWall: "free",
    violetDark: "bright",
    violetLight: "pale",
    violetWall: "free",
    whiteLight: "pale",
    whiteWall: "free",
    redDark: "bright",
    redLight: "pale",
    redWall: "free",
    orangeDark: "bright",
    orangeLight: "pale",
    orangeWall: "free",
    yellowDark: "bright",
    yellowLight: "pale",
    yellowWall: "free",
    brassDark: "bright",
    brassLight: "pale",
    brass: "free",
    flame: "light",
    looseLight: "light",
    looseDark: "dark",
    petal: "light",
    basket: "base",
    heap: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const edge = starPoints(16, l.edge, l.edge * 0.92);
    const white = starPoints(12, l.white, l.white * 0.84);
    const orange = starPoints(8, l.orange, l.orange * 0.62);
    const ring = (h: number, wall: string, t: number, v: number) => ({
      h: h * l.k,
      inside: true,
      peak: 0.22,
      t,
      v,
      wall,
      zone: "carpet",
    });
    return ({ dx, dz, r }) => {
      if (r < 0.6) {
        // The lamp's stem
        return {
          h: 7 * l.k,
          inside: true,
          peak: 0,
          t: 0.5,
          wall: "brass",
          zone: "lamp",
        };
      }
      if (r <= l.yellow) return ring(1.9, "yellowWall", 0.9, 1);
      if (within(orange, dx, -dz)) return ring(1.55, "orangeWall", 0.7, 0.9);
      if (r <= l.red) return ring(1.25, "redWall", 0.4, 0.75);
      if (within(white, dx, -dz)) return ring(1, "whiteWall", 0.8, 1);
      if (r <= l.violet) return ring(0.75, "violetWall", 0.2, 0.7);
      if (within(edge, dx, -dz)) return ring(0.5, "leafWall", 0.6, 0.85);
      return { h: 0.14, t: 0.1, v: 0.58, zone: "floor" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const dish = (radius: number, at: number): PixelInlay => ({
      at: [0, 0],
      dark: "brassDark",
      light: "brassLight",
      outline: discPoints(radius, 14),
      height: (r) => (at + 0.5 * (r / radius) ** 2) * l.k,
    });
    return [
      {
        at: [0, 0],
        dark: "leafDark",
        light: "leafLight",
        outline: starPoints(16, l.edge, l.edge * 0.92),
      },
      {
        at: [0, 0],
        dark: "violetDark",
        light: "violetLight",
        outline: discPoints(l.violet, 48),
      },
      {
        at: [0, 0],
        light: "whiteLight",
        outline: starPoints(12, l.white, l.white * 0.84),
      },
      {
        at: [0, 0],
        dark: "redDark",
        light: "redLight",
        outline: discPoints(l.red, 40),
      },
      {
        at: [0, 0],
        dark: "orangeDark",
        light: "orangeLight",
        outline: starPoints(8, l.orange, l.orange * 0.62),
      },
      {
        at: [0, 0],
        dark: "yellowDark",
        light: "yellowLight",
        outline: discPoints(l.yellow, 28),
      },
      // The lamp's two dishes, the wider below
      dish(l.dish, 3.6),
      dish(l.cup, 6.2),
    ];
  },
  eyePiece: basket,
  topper: {
    slot: "flame",
    size: (codeSize) => Math.max(1.6, codeSize * 0.06),
    make: (m) => pixelPart(FLAME, m.flame as THREE.Material),
  },
  things: [
    {
      on: "light",
      where: "outside",
      zone: "floor",
      share: 0.8,
      make: single(LOOSE, "looseLight", 0.03),
    },
    {
      on: "light",
      where: "outside",
      zone: "floor",
      share: 0.5,
      make: single(PETAL, "petal", 0.03),
    },
    {
      on: "dark",
      where: "outside",
      zone: "floor",
      share: 0.5,
      make: single(BUD, "looseDark", 0.22),
    },
  ],
};

export const onam = pixelScene(onamSubject);

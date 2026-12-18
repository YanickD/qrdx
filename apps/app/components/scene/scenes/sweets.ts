import * as THREE from "three";
import {
  discPoints,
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
 * Thali of sweets: a silver thali seen from above, drawn with the code's
 * own modules. Every dark module is a tile in one family (saffron ambers
 * by default). A heap of laddoos stands in the middle, toned by each
 * module it crosses, and the thali is shared out in three parts round it:
 * jalebis, gulab jamuns and diamonds of barfi with silver leaf, each over
 * a block of modules, with rose petals and pistachios between. A laddoo
 * stands in each finder eye. At an angle the laddoos are a stepped heap
 * inside the thali's raised rim (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  petal: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    thaliLight: 0xf2_f4_f8,
    silverDark: 0x56_5e_6c,
    silverLight: 0xdc_e0_e8,
    silverWall: 0xb0_b6_c0,
    heapDark: 0xb0_6a_0a,
    heapLight: 0xff_d8_78,
    heapPale: 0xff_ea_b4,
    heapWall: 0xe8_9a_1e,
    partDark: 0x48_50_5e,
    partLight: 0xd4_d8_e2,
    jalebi: 0xb8_56_0a,
    jalebiPale: 0xff_b0_52,
    jamun: 0x5a_22_10,
    syrup: 0x8a_3e_16,
    barfi: 0xe6_f4_c8,
    barfiRose: 0xff_dc_e4,
    leaf: 0xf6_f8_fc,
    petal,
    petalDeep: petal,
    pista: 0x7a_b8_4a,
    laddoo: 0xb0_62_0c,
    nut: 0x3e_6a_1e,
    cup: 0x7a_1e_2a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  kesar: palette(
    [0x4a_24_0c, 0xa0_54_10, 0xb8_86_1a],
    0x48_20_0a,
    0xdc_c6_9c,
    0xf0_4a_7a,
  ),
  rose: palette(
    [0x4a_12_2c, 0x96_1e_46, 0xa8_46_36],
    0x42_10_26,
    0xdc_b6_c4,
    0xf0_5a_8a,
  ),
  pista: palette(
    [0x1e_3c_1c, 0x38_68_22, 0x78_84_20],
    0x1a_34_18,
    0xc0_cc_a6,
    0xf0_4a_7a,
  ),
  chocolate: palette(
    [0x2e_1a_12, 0x58_30_1c, 0x86_54_26],
    0x28_16_0e,
    0xd0_c0_ac,
    0xf0_5a_7a,
  ),
  jamun: palette(
    [0x2c_16_4a, 0x52_22_7a, 0x7a_2a_6e],
    0x26_12_40,
    0xc8_b8_d8,
    0xf0_6a_9a,
  ),
  midnight: palette(
    [0x14_1e_48, 0x1c_34_78, 0x1c_56_86],
    0x10_18_3c,
    0xb4_bc_d8,
    0xf0_4a_7a,
  ),
};

const COIL = new THREE.TorusGeometry(0.66, 0.13, 5, 16).rotateX(Math.PI / 2);
const COIL_IN = new THREE.TorusGeometry(0.34, 0.12, 5, 12).rotateX(Math.PI / 2);
const COIL_DOT = new THREE.CylinderGeometry(0.12, 0.12, 0.2, 6);
const JAMUN = new THREE.IcosahedronGeometry(0.78, 1);
const SYRUP = new THREE.CylinderGeometry(0.92, 0.92, 0.08, 12);
const DIAMOND: [number, number][] = [
  [0, 0.92],
  [0.6, 0],
  [0, -0.92],
  [-0.6, 0],
];
const BARFI = new THREE.ExtrudeGeometry(
  new THREE.Shape(DIAMOND.map(([x, y]) => new THREE.Vector2(x, y))),
  { depth: 0.42, bevelEnabled: false },
).rotateX(-Math.PI / 2);
const LEAF = new THREE.ExtrudeGeometry(
  new THREE.Shape(DIAMOND.map(([x, y]) => new THREE.Vector2(x * 0.5, y * 0.5))),
  { depth: 0.03, bevelEnabled: false },
).rotateX(-Math.PI / 2);
const PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.26, 0.06, 0.4);
const PISTA = new THREE.OctahedronGeometry(1, 0).scale(0.14, 0.1, 0.24);
const BALL = new THREE.IcosahedronGeometry(1.36, 1);
const NUT = new THREE.OctahedronGeometry(1, 0).scale(0.3, 0.2, 0.44);
const CUP = new THREE.CylinderGeometry(1.4, 1.1, 0.6, 12);

/** A laddoo in its paper cup, filling the eye's middle. */
function laddoo(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(CUP, m.cup as THREE.Material, [0, 0.3, 0]),
    pixelPart(BALL, m.laddoo as THREE.Material, [0, 1.6, 0]),
    pixelPart(NUT, m.nut as THREE.Material, [0, 2.96, 0]),
  );
  return group;
}

/** A jalebi: two coils and its middle, over a block of four modules. */
const jalebi =
  (slot: string) =>
  (m: PixelMaterials, rand: () => number): THREE.Object3D => {
    const tone = m[slot] as THREE.Material;
    const group = new THREE.Group();
    group.add(
      pixelPart(COIL, tone, [0, 0.14, 0]),
      pixelPart(COIL_IN, tone, [0, 0.16, 0]),
      pixelPart(COIL_DOT, tone, [0, 0.1, 0]),
    );
    group.rotation.y = rand() * Math.PI * 2;
    return group;
  };

/** A gulab jamun in its syrup, over four dark modules. */
function jamun(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(SYRUP, m.syrup as THREE.Material, [0, 0.04, 0]),
    pixelPart(JAMUN, m.jamun as THREE.Material, [0, 0.74, 0]),
  );
  return group;
}

/** A diamond of barfi with silver leaf, over four light modules. */
const barfi =
  (slot: string) =>
  (m: PixelMaterials, rand: () => number): THREE.Object3D => {
    const group = new THREE.Group();
    group.add(
      pixelPart(BARFI, m[slot] as THREE.Material, [0, 0, 0]),
      pixelPart(LEAF, m.leaf as THREE.Material, [0, 0.43, 0]),
    );
    group.rotation.y = rand() < 0.5 ? 0 : Math.PI / 2;
    return group;
  };

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The thali, its rim and the heap of laddoos for a code's size. */
function layout(size: number) {
  const half = size / 2;
  return {
    thali: half * 0.72,
    rim: Math.max(1.5, size * 0.055),
    heap: half * 0.27,
    k: (size / 29) ** 0.8,
  };
}

/** The thali's three parts, by the angle round its middle. */
const PARTS = ["jalebi", "jamun", "barfi"] as const;
const partAt = (theta: number) =>
  PARTS[
    Math.floor((((theta + Math.PI * 2.5) % (Math.PI * 2)) / (Math.PI * 2)) * 3)
  ] as string;

export const sweetsSubject: PixelSubject = {
  id: "sweets",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 35, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.34],
    [0.2, 0],
    [0, -0.34],
    [-0.2, 0],
  ],
  slots: {
    thaliLight: "pale",
    silverDark: "bright",
    silverLight: "pale",
    silverWall: "free",
    heapDark: "bright",
    heapLight: "pale",
    heapPale: "pale",
    heapWall: "free",
    partDark: "base",
    partLight: "pale",
    jalebi: "bright",
    jalebiPale: "pale",
    jamun: "base",
    syrup: "bright",
    barfi: "pale",
    barfiRose: "pale",
    leaf: "pale",
    petal: "light",
    petalDeep: "dark",
    pista: "light",
    laddoo: "base",
    nut: "base",
    cup: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const step = Math.max(1.4, l.heap / 3);
    return ({ r, theta }) => {
      // The cloth round the thali, deepest
      if (r > l.thali) return { h: 0.14, t: 0, v: 0.58 };
      if (r > l.thali - l.rim) {
        // The thali's rim: silver, raised
        return {
          h: 1.3 * l.k,
          inside: true,
          peak: 0.1,
          t: 0.3,
          v: 0.66,
          wall: "silverWall",
          zone: "rim",
        };
      }
      if (r <= l.heap) {
        // The heap of laddoos: three steps, each a laddoo high
        const tier = 3 - Math.min(2, Math.floor(r / step));
        return {
          h: (0.6 + 1.9 * tier) * l.k,
          inside: true,
          peak: 0.42,
          t: 0.7 + 0.1 * tier,
          v: 0.8 + 0.066 * tier,
          wall: "heapWall",
          zone: "heap",
        };
      }
      // The thali's floor, in its three parts
      const zone = partAt(theta);
      return {
        h: 0.42 * l.k,
        inside: true,
        lift: 0,
        t: zone === "jamun" ? 0.25 : zone === "jalebi" ? 0.95 : 0.6,
        v: zone === "barfi" ? 0.8 : 1,
        zone,
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const floor = l.thali - l.rim;
    const step = Math.max(1.4, l.heap / 3);
    // The lines between the thali's three parts
    const lines: PixelInlay[] = [0, 1, 2].map((i) => {
      const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
      const mid = (l.heap + floor) / 2;
      return {
        at: [Math.cos(a) * mid, Math.sin(a) * mid],
        dark: "partDark",
        light: "partLight",
        outline: rectPoints(floor - l.heap, Math.max(0.3, size * 0.011)).map(
          ([x, y]) =>
            [
              x * Math.cos(a) + y * Math.sin(a),
              -x * Math.sin(a) + y * Math.cos(a),
            ] as const,
        ),
      };
    });
    return [
      // The thali, where the modules are light
      { at: [0, 0], light: "thaliLight", outline: discPoints(floor, 40) },
      ...lines,
      // The rim: an unbroken ring of silver
      {
        at: [0, 0],
        dark: "silverDark",
        light: "silverLight",
        outline: discPoints(l.thali, 44),
        hole: discPoints(floor, 44),
      },
      // The heap of laddoos, step by step
      ...[l.heap, step * 2, step].map(
        (reach, i): PixelInlay => ({
          at: [0, 0],
          dark: "heapDark",
          light: i === 1 ? "heapPale" : "heapLight",
          outline: starPoints(10 - i * 2, reach, reach * 0.9),
        }),
      ),
    ];
  },
  eyePiece: laddoo,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "jamun",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: jamun,
    },
    {
      on: "dark",
      where: "inside",
      zone: "jalebi",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: jalebi("jalebi"),
    },
    {
      on: "light",
      where: "inside",
      zone: "jalebi",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      make: jalebi("jalebiPale"),
    },
    {
      on: "light",
      where: "inside",
      zone: "barfi",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      make: barfi("barfi"),
    },
    {
      on: "light",
      where: "inside",
      zone: "jamun",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.1),
      make: barfi("barfiRose"),
    },
    {
      on: "light",
      where: "any",
      share: 0.8,
      make: single(PETAL, "petal", 0.07),
    },
    {
      on: "dark",
      where: "any",
      share: 0.6,
      make: single(PETAL, "petalDeep", 0.07),
    },
    {
      on: "light",
      where: "inside",
      share: 0.4,
      make: single(PISTA, "pista", 0.1),
    },
  ],
};

export const sweets = pixelScene(sweetsSubject);

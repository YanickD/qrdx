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
 * by default). Seven sweets are laid out in it, each toned by the modules
 * it crosses: a big laddoo in the middle and, round it, a jalebi, a
 * diamond of pistachio barfi, a gulab jamun, a square of coconut barfi, a
 * peda and a diamond of kaju katli, with rose petals and pistachios
 * between. A laddoo stands in each finder eye. At an angle each sweet
 * stands at its own height in its own colour inside the thali's raised
 * rim (see pixel-kit.ts).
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
    laddooDark: 0xa8_5e_08,
    laddooLight: 0xff_cf_6e,
    laddooWall: 0xee_9a_1a,
    jalebiDark: 0xb0_46_06,
    jalebiLight: 0xff_b4_5c,
    jalebiWall: 0xf0_7a_14,
    jamunDark: 0x4a_1c_0e,
    jamunLight: 0xea_b0_8c,
    jamunWall: 0x7a_30_16,
    barfiDark: 0x2e_62_1e,
    barfiLight: 0xd2_f0_b0,
    barfiWall: 0x8a_c4_5a,
    pinkDark: 0x9a_1e_52,
    pinkLight: 0xff_c6_dc,
    pinkWall: 0xf0_7a_a8,
    pedaDark: 0x8a_5e_0a,
    pedaLight: 0xff_ee_a8,
    pedaWall: 0xf2_d2_6a,
    katliDark: 0x7a_4e_12,
    katliLight: 0xff_e2_a6,
    katliWall: 0xee_e4_cc,
    leafDark: 0x4a_52_62,
    leaf: 0xf6_f8_fc,
    pistaDark: 0x2a_56_14,
    pistaLight: 0xc4_ec_96,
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

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

type Piece = {
  /** Its middle, from the thali's middle */
  x: number;
  z: number;
  /** Its outline round its own middle (y away from you) */
  outline: [number, number][];
  /** A part left open (the jalebi's coil) */
  hole?: [number, number][];
  /** Its height at its middle, and how far it falls to its edge (a ball) */
  tall: number;
  dome: number;
  reach: number;
  tone: string;
  /** What lies on top of it, at its middle */
  top?: { tone: string; outline: [number, number][] };
};

/** A square stood on its corner, `w` across and `d` deep. */
const lozenge = (w: number, d: number): [number, number][] => [
  [w, 0],
  [0, d],
  [-w, 0],
  [0, -d],
];

/** The thali, its rim and the seven sweets laid out in it, for a code's size. */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  const thali = half * 0.72;
  const rim = Math.max(1.5, size * 0.055);
  const r = half * 0.165;
  const ring = half * 0.4;
  const at = (i: number) => {
    const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
    return { x: Math.cos(a) * ring, z: Math.sin(a) * ring };
  };
  const pieces: Piece[] = [
    // A big laddoo in the middle
    {
      x: 0,
      z: 0,
      outline: discPoints(r * 1.12, 20),
      tall: 4.4 * k,
      dome: 0.5,
      reach: r * 1.12,
      tone: "laddoo",
      top: { tone: "pista", outline: lozenge(r * 0.2, r * 0.34) },
    },
    // Round it: a jalebi, barfi, a gulab jamun, coconut barfi, a peda, kaju katli
    {
      ...at(0),
      outline: discPoints(r, 18),
      hole: discPoints(r * 0.42, 12),
      tall: 0.95 * k,
      dome: 0,
      reach: r,
      tone: "jalebi",
    },
    {
      ...at(1),
      outline: lozenge(r * 1.12, r * 0.86),
      tall: 1.7 * k,
      dome: 0,
      reach: r * 1.12,
      tone: "barfi",
      top: { tone: "leaf", outline: lozenge(r * 0.5, r * 0.38) },
    },
    {
      ...at(2),
      outline: discPoints(r * 0.94, 18),
      tall: 3 * k,
      dome: 0.5,
      reach: r * 0.94,
      tone: "jamun",
    },
    {
      ...at(3),
      outline: rectPoints(r * 1.7, r * 1.7),
      tall: 1.9 * k,
      dome: 0,
      reach: r * 1.25,
      tone: "pink",
      top: { tone: "leaf", outline: rectPoints(r * 0.8, r * 0.8) },
    },
    {
      ...at(4),
      outline: discPoints(r * 0.98, 18),
      tall: 1.5 * k,
      dome: 0.2,
      reach: r * 0.98,
      tone: "peda",
      top: { tone: "pista", outline: discPoints(r * 0.3, 8) },
    },
    {
      ...at(5),
      outline: lozenge(r * 0.86, r * 1.12),
      tall: 1.2 * k,
      dome: 0,
      reach: r * 1.12,
      tone: "katli",
      top: { tone: "leaf", outline: lozenge(r * 0.38, r * 0.5) },
    },
  ];
  return { thali, rim, k, pieces };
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
    laddooDark: "base",
    laddooLight: "pale",
    laddooWall: "free",
    jalebiDark: "base",
    jalebiLight: "pale",
    jalebiWall: "free",
    jamunDark: "base",
    jamunLight: "pale",
    jamunWall: "free",
    barfiDark: "base",
    barfiLight: "pale",
    barfiWall: "free",
    pinkDark: "base",
    pinkLight: "pale",
    pinkWall: "free",
    pedaDark: "base",
    pedaLight: "pale",
    pedaWall: "free",
    katliDark: "base",
    katliLight: "pale",
    katliWall: "free",
    leafDark: "base",
    leaf: "pale",
    pistaDark: "base",
    pistaLight: "pale",
    petal: "light",
    petalDeep: "dark",
    pista: "light",
    laddoo: "base",
    nut: "base",
    cup: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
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
      for (const piece of l.pieces) {
        const px = dx - piece.x;
        const pz = dz - piece.z;
        if (
          within(piece.outline, px, -pz) &&
          !(piece.hole && within(piece.hole, px, -pz))
        ) {
          // One sweet: its own height, its own colour down its sides
          const out = Math.min(1, Math.hypot(px, pz) / piece.reach);
          return {
            h: piece.tall * (1 - piece.dome * out ** 2),
            inside: true,
            peak: piece.dome > 0 ? 0.3 : 0.06,
            t: 0.7,
            v: 0.9,
            wall: `${piece.tone}Wall`,
            zone: "sweet",
          };
        }
      }
      // The thali's floor
      return { h: 0.42 * l.k, inside: true, lift: 0, t: 0.5, zone: "floor" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const floor = l.thali - l.rim;
    return [
      // The thali, where the modules are light
      { at: [0, 0], light: "thaliLight", outline: discPoints(floor, 40) },
      // The rim: an unbroken ring of silver
      {
        at: [0, 0],
        dark: "silverDark",
        light: "silverLight",
        outline: discPoints(l.thali, 44),
        hole: discPoints(floor, 44),
      },
      // The sweets, each in its own two tones, and what lies on top of each
      ...l.pieces.flatMap((piece): PixelInlay[] => [
        {
          at: [piece.x, piece.z],
          dark: `${piece.tone}Dark`,
          light: `${piece.tone}Light`,
          outline: piece.outline,
          hole: piece.hole,
        },
        ...(piece.top
          ? [
              {
                at: [piece.x, piece.z] as const,
                dark: `${piece.top.tone}Dark`,
                light: piece.top.tone === "leaf" ? "leaf" : "pistaLight",
                outline: piece.top.outline,
              },
            ]
          : []),
      ]),
    ];
  },
  eyePiece: laddoo,
  things: [
    {
      on: "light",
      where: "any",
      zone: "floor",
      share: 0.8,
      make: single(PETAL, "petal", 0.07),
    },
    {
      on: "dark",
      where: "any",
      zone: "floor",
      share: 0.6,
      make: single(PETAL, "petalDeep", 0.07),
    },
    {
      on: "light",
      where: "inside",
      zone: "floor",
      share: 0.4,
      make: single(PISTA, "pista", 0.1),
    },
  ],
};

export const sweets = pixelScene(sweetsSubject);

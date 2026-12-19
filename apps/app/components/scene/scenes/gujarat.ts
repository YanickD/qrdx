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
 * Gujarat stepwell: a stepwell seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (sandstone by default)
 * and the light modules of the well are pale stone. Square inside square,
 * the flights of steps go down to green water at the middle; an embroidered
 * band set with small round mirrors runs round the top, and kites fly over
 * the ground outside. At an angle the well is a stone block cut down in
 * tall steps to its water, the side nearest you cut low so the flights
 * across it show, a kiosk at each corner, and the kites stand on their
 * strings (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  band: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    stepDark: 0xa8_4e_10,
    stepLight: 0xff_f2_d4,
    treadDark: 0x4a_22_08,
    treadLight: 0xf8_dc_ae,
    stone: 0xe0_a0_5a,
    stoneDeep: 0xc0_7a_3a,
    waterDark: 0x0e_6a_5a,
    waterLight: 0xa0_ee_d8,
    bandDark: band[0],
    bandLight: band[1],
    mirrorDark: 0x1e_4a_7a,
    mirror: 0xff_ff_ff,
    kioskDark: 0x7a_5a_0a,
    kioskLight: 0xff_ee_a8,
    kitePink: 0xf0_4a_8a,
    kiteGold: 0xf2_b0_1e,
    kiteGreen: 0x3a_b8_6a,
    kiteBlue: 0x3a_8a_e0,
    string: 0xf4_f0_e4,
    paperRose: 0xff_b0_cc,
    paperSun: 0xff_e0_7a,
    kiteStick: 0xf0_c8_9a,
    dot: 0xd0_3a_2a,
    spool: 0x7a_42_14,
    thread: 0xa8_1e_62,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  sandstone: palette(
    [0x56_2c_0a, 0x92_54_0e, 0xae_7a_1a],
    0x4c_26_08,
    0xe0_cc_a4,
    [0xa8_1e_62, 0xff_c0_dc],
  ),
  indigo: palette(
    [0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2],
    0x14_1a_4e,
    0xb4_bc_dc,
    [0xa8_1e_62, 0xff_c0_dc],
  ),
  rose: palette(
    [0x5e_14_26, 0x9e_26_42, 0xb8_46_52],
    0x52_10_20,
    0xe4_c0_c6,
    [0x1e_4a_8a, 0xc8_dc_ff],
  ),
  emerald: palette(
    [0x12_3e_26, 0x1a_66_36, 0x3e_82_32],
    0x0e_36_20,
    0xb0_cc_b0,
    [0xa8_1e_62, 0xff_c0_dc],
  ),
  saffron: palette(
    [0x5e_22_0a, 0xa4_42_0e, 0xbc_6a_16],
    0x52_1c_08,
    0xe4_c8_a8,
    [0x5a_1e_8a, 0xe0_c8_ff],
  ),
  dusk: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    [0xa8_1e_62, 0xff_c0_dc],
  ),
};

const KITE = flatShape(
  [
    [0, 0.46],
    [0.34, 0.08],
    [0, -0.46],
    [-0.34, 0.08],
  ],
  0.05,
);
const BIG_KITE = flatShape(
  [
    [0, 0.92],
    [0.7, 0.16],
    [0, -0.92],
    [-0.7, 0.16],
  ],
  0.06,
);
const BIG_SPINE = new THREE.BoxGeometry(0.1, 0.03, 1.7);
const BIG_BOW = new THREE.BoxGeometry(1.2, 0.03, 0.1);
const DOT = flatShape(discPoints(0.2, 8), 0.1);
const SPOOL_DISC = new THREE.CylinderGeometry(1.35, 1.35, 0.26, 12);
const SPOOL_CORE = new THREE.CylinderGeometry(0.78, 0.78, 1.5, 10);
const SPOOL_ROD = new THREE.CylinderGeometry(0.16, 0.16, 3.4, 6);

/** A kite reel wound with thread, standing on end in the eye's middle. */
function spool(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const wood = m.spool as THREE.Material;
  group.add(
    pixelPart(SPOOL_ROD, wood, [0, 1.7, 0]),
    pixelPart(SPOOL_DISC, wood, [0, 0.5, 0]),
    pixelPart(SPOOL_CORE, m.thread as THREE.Material, [0, 1.38, 0]),
    pixelPart(SPOOL_DISC, wood, [0, 2.26, 0]),
  );
  return group;
}

/** A kite: flat, tipped towards you, turned a little. */
const kite = (slot: string) => (m: PixelMaterials, rand: () => number) => {
  const mesh = pixelPart(KITE, m[slot] as THREE.Material, [0, 0.1, 0]);
  mesh.rotation.order = "YXZ";
  mesh.rotation.y = (rand() - 0.5) * 0.9;
  mesh.rotation.x = 0.3;
  return mesh;
};

/** A large paper kite over a block of four light modules, its two sticks showing. */
const bigKite = (slot: string) => (m: PixelMaterials, rand: () => number) => {
  const group = new THREE.Group();
  const stick = m.kiteStick as THREE.Material;
  group.add(
    pixelPart(BIG_KITE, m[slot] as THREE.Material, [0, 0, 0]),
    pixelPart(BIG_SPINE, stick, [0, 0.08, 0]),
    pixelPart(BIG_BOW, stick, [0, 0.08, -0.16]),
  );
  group.rotation.y = (rand() - 0.5) * 0.7;
  return group;
};

/** A square stood on its corner: `r` from its middle to each corner. */
const diamond = (r: number): [number, number][] => [
  [r, 0],
  [0, r],
  [-r, 0],
  [0, -r],
];

const RINGS = 7;

/** The well for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const reach = half * 0.72;
  return {
    half,
    k: (size / 29) ** 0.8,
    reach,
    w: reach / RINGS,
    water: (reach / RINGS) * 1.7,
  };
}

export const gujaratSubject: PixelSubject = {
  id: "gujarat",
  palettes: PALETTES,
  lift: 1,
  side: 0.85,
  motif: [
    [0, 0.28],
    [0.2, 0],
    [0, -0.28],
    [-0.2, 0],
  ],
  slots: {
    stepDark: "base",
    stepLight: "pale",
    treadDark: "bright",
    treadLight: "pale",
    stone: "free",
    stoneDeep: "free",
    waterDark: "bright",
    waterLight: "pale",
    bandDark: "base",
    bandLight: "pale",
    mirrorDark: "bright",
    mirror: "pale",
    kioskDark: "bright",
    kioskLight: "pale",
    kitePink: "light",
    kiteGold: "light",
    kiteGreen: "light",
    kiteBlue: "light",
    string: "free",
    paperRose: "pale",
    paperSun: "pale",
    kiteStick: "pale",
    dot: "dark",
    spool: "base",
    thread: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const rise = 1.35;
    const top = 1 + (RINGS - 2) * rise;
    // The side nearest you is cut low, so the flights across the well show
    const far = l.reach / Math.SQRT2;
    const open = (dx: number, dz: number) =>
      1 - 0.74 * Math.min(1, Math.max(0, (dx + dz) / Math.SQRT2 / far) ** 0.8);
    return ({ dx, dz }) => {
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      const m = ax + az;
      if (m > l.reach) {
        return { h: 0.16, t: 0.3, v: 0.7 };
      }
      if (m <= l.water) {
        return {
          h: 0.2,
          inside: true,
          peak: 0.08,
          t: 0.9,
          v: 0.9,
          wall: "stoneDeep",
          zone: "water",
        };
      }
      const ring = Math.min(RINGS - 1, Math.floor(m / l.w));
      const cut = (top + 0.4) * open(dx, dz);
      if (ring === RINGS - 1) {
        // The top terrace, a kiosk at each corner
        const kiosk = Math.min(ax, az) < l.w * 0.6;
        return {
          h: (Math.min(top + 0.4, cut) + (kiosk ? 2.4 : 0)) * l.k,
          inside: true,
          peak: kiosk ? 0.6 : 0.06,
          t: 0.5,
          v: 0.85,
          wall: "stone",
          zone: kiosk ? "kiosk" : "band",
        };
      }
      // A flight of steps: each ring a tall step lower towards the water
      return {
        h: Math.min(1 + (ring - 1) * rise, cut) * l.k,
        inside: true,
        peak: 0.05,
        t: ring % 2 === 0 ? 0.25 : 0.7,
        v: ring % 2 === 0 ? 0.65 : 0.95,
        wall: ring % 2 === 0 ? "stoneDeep" : "stone",
        zone: "steps",
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const rings: PixelInlay[] = [];
    for (let ring = RINGS - 2; ring >= 1; ring--) {
      rings.push({
        at: [0, 0],
        dark: ring % 2 === 0 ? "treadDark" : "stepDark",
        light: ring % 2 === 0 ? "treadLight" : "stepLight",
        outline: diamond((ring + 1) * l.w),
        hole: diamond(Math.max(l.water, ring * l.w)),
      });
    }
    const mirrors: PixelInlay[] = [];
    const mid = l.reach - l.w / 2;
    const perSide = 5;
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      for (let i = 0; i < perSide; i++) {
        // Along one side of the band, corner to corner
        const f = (i + 0.5) / perSide;
        const x = mid * (1 - f);
        const z = mid * f;
        mirrors.push({
          at: [
            x * Math.cos(a) - z * Math.sin(a),
            x * Math.sin(a) + z * Math.cos(a),
          ],
          dark: "mirrorDark",
          light: "mirror",
          outline: discPoints(l.w * 0.3, 10),
        });
      }
    }
    return [
      {
        at: [0, 0],
        dark: "bandDark",
        light: "bandLight",
        outline: diamond(l.reach),
        hole: diamond(l.reach - l.w),
      },
      ...rings,
      {
        at: [0, 0],
        dark: "waterDark",
        light: "waterLight",
        outline: diamond(l.water),
      },
      ...mirrors,
      ...diamond(l.reach - l.w * 0.55).map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "kioskDark",
          light: "kioskLight",
          outline: diamond(l.w * 0.6),
        }),
      ),
    ];
  },
  eyePiece: spool,
  things: [
    ...(["paperRose", "paperSun"] as const).map((slot, i) => ({
      on: "light" as const,
      where: "outside" as const,
      share: 0,
      span: 2,
      count: (size: number) => size * 0.07,
      rise: {
        by: (size: number) => (5 + i * 1.6) * (size / 29) ** 0.8,
        slot: "string",
      },
      make: bigKite(slot),
    })),
    ...(["kitePink", "kiteGold", "kiteGreen", "kiteBlue"] as const).map(
      (slot, i) => ({
        on: "light" as const,
        where: "outside" as const,
        share: 0.1,
        rise: {
          by: (size: number) => (2.4 + i * 0.9) * (size / 29) ** 0.8,
          slot: "string",
        },
        make: kite(slot),
      }),
    ),
    ...(["kitePink", "kiteGold"] as const).map((slot) => ({
      on: "light" as const,
      where: "outside" as const,
      share: 0.3,
      make: (m: PixelMaterials) =>
        pixelPart(DOT, m[slot] as THREE.Material, [0, 0.03, 0]),
    })),
    {
      on: "dark",
      where: "outside",
      share: 0.12,
      make: (m) => pixelPart(DOT, m.dot as THREE.Material, [0, 0.03, 0]),
    },
  ],
};

export const gujarat = pixelScene(gujaratSubject);

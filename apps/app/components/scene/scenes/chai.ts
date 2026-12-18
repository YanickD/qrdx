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
 * Chai: a round brass tray seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (the browns of
 * strong tea by default). A kettle stands in the middle of the tray, its
 * lid, spout and handle toned by each module they cross; glasses of chai
 * and round biscuits lie over blocks of modules, with marigolds and
 * cardamom between, and a clay cup stands in each finder eye. At an angle
 * the kettle stands tall over the glasses (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  marigold: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    trayLight: 0xfa_ee_c8,
    brassDark: 0x9a_6a_12,
    brassLight: 0xf4_d8_8a,
    brassWall: 0xc8_96_2a,
    kettleDark: 0x4a_56_66,
    kettleLight: 0xe4_e9_f0,
    kettleWall: 0x9a_a6_b4,
    lidDark: 0x36_40_50,
    lidLight: 0xcf_d6_e0,
    knobDark: 0x1e_1a_18,
    knobLight: 0xd8_c8_b8,
    handleDark: 0x2a_22_1e,
    handleLight: 0xdc_cc_bc,
    glass: 0x9a_56_1c,
    chaiTop: 0xb0_6a_26,
    small: 0xc8_7a_2a,
    biscuit: 0xf4_d6_96,
    dot: 0xe8_c4_7e,
    crumb: 0xe8_c0_70,
    marigold,
    pod: 0x6a_8a_3a,
    cup: 0xa0_4a_22,
    cupRim: 0x86_3a_18,
    tea: 0x6a_32_12,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  masala: palette(
    [0x3a_1e_10, 0x8a_4a_16, 0xb0_7a_22],
    0x38_1c_0e,
    0xd8_c4_a4,
    0xff_a0_1e,
  ),
  elaichi: palette(
    [0x1e_3a_20, 0x3a_62_26, 0x76_80_22],
    0x1a_32_1a,
    0xc0_cc_a8,
    0xff_a0_1e,
  ),
  kulhad: palette(
    [0x4a_18_10, 0xa0_3a_1c, 0xb0_62_22],
    0x48_16_0e,
    0xdc_ba_a8,
    0xff_b0_2a,
  ),
  monsoon: palette(
    [0x16_2c_4e, 0x1c_4e_72, 0x1e_72_7a],
    0x12_24_42,
    0xb0_c4_d4,
    0xff_a8_2a,
  ),
  rose: palette(
    [0x4a_14_30, 0x8e_22_4a, 0xa0_4a_32],
    0x40_12_2a,
    0xdc_b8_c6,
    0xff_b0_3a,
  ),
  coal: palette(
    [0x24_1e_1c, 0x3e_32_2c, 0x5e_48_38],
    0x1e_18_16,
    0xc6_c0_ba,
    0xff_a0_1e,
  ),
};

const GLASS = new THREE.CylinderGeometry(0.84, 0.66, 1.7, 12);
const CHAI_TOP = new THREE.CylinderGeometry(0.7, 0.7, 0.06, 12);
const SMALL = new THREE.CylinderGeometry(0.4, 0.32, 0.9, 8);
const BISCUIT = new THREE.CylinderGeometry(0.9, 0.9, 0.24, 14);
const DOT = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 5);
const CRUMB = new THREE.CylinderGeometry(0.4, 0.4, 0.16, 8);
const MARIGOLD = new THREE.IcosahedronGeometry(0.4, 0).scale(1, 0.6, 1);
const POD = new THREE.OctahedronGeometry(1, 0).scale(0.16, 0.12, 0.4);
const CUP = new THREE.CylinderGeometry(1.36, 0.9, 2, 12);
const CUP_RIM = new THREE.TorusGeometry(1.32, 0.13, 5, 14).rotateX(Math.PI / 2);
const TEA = new THREE.CylinderGeometry(1.2, 1.2, 0.1, 12);

/** A clay cup of chai filling the eye's middle. */
function clayCup(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(CUP, m.cup as THREE.Material, [0, 1, 0]),
    pixelPart(CUP_RIM, m.cupRim as THREE.Material, [0, 2, 0]),
    pixelPart(TEA, m.tea as THREE.Material, [0, 1.96, 0]),
  );
  return group;
}

/** A glass of chai over a block of four dark modules. */
function glass(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(GLASS, m.glass as THREE.Material, [0, 0.85, 0]),
    pixelPart(CHAI_TOP, m.chaiTop as THREE.Material, [0, 1.72, 0]),
  );
  return group;
}

/** A round biscuit with its pricked holes, over four light modules. */
function biscuit(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(pixelPart(BISCUIT, m.biscuit as THREE.Material, [0, 0.12, 0]));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    group.add(
      pixelPart(DOT, m.dot as THREE.Material, [
        Math.cos(a) * 0.5,
        0.25,
        Math.sin(a) * 0.5,
      ]),
    );
  }
  group.rotation.y = rand() * Math.PI;
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The tray, the kettle and its spout for a code's size. */
function layout(size: number) {
  const half = size / 2;
  return {
    tray: half * 0.72,
    rim: Math.max(1.5, size * 0.055),
    kettle: half * 0.3,
    lid: half * 0.2,
    k: (size / 29) ** 0.8,
    // The spout points to the back right, so the angled view sees the
    // kettle side on: spout to the right, the handle arching over the lid
    spout: { ux: Math.SQRT1_2, uz: -Math.SQRT1_2, long: half * 0.2 },
  };
}

export const chaiSubject: PixelSubject = {
  id: "chai",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 34, fov: 24, zoom: 1, targetY: 0 },
  motif: starPoints(6, 0.3, 0.16),
  slots: {
    trayLight: "pale",
    brassDark: "bright",
    brassLight: "pale",
    brassWall: "free",
    kettleDark: "bright",
    kettleLight: "pale",
    kettleWall: "free",
    lidDark: "base",
    lidLight: "pale",
    knobDark: "base",
    knobLight: "pale",
    handleDark: "base",
    handleLight: "pale",
    glass: "bright",
    chaiTop: "bright",
    small: "dark",
    biscuit: "pale",
    dot: "pale",
    crumb: "light",
    marigold: "light",
    pod: "dark",
    cup: "base",
    cupRim: "base",
    tea: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const body = 5.2 * l.k;
    return ({ dx, dz, r }) => {
      // The table round the tray, deepest
      if (r > l.tray) return { h: 0.14, t: 0, v: 0.58 };
      if (r > l.tray - l.rim) {
        // The tray's rim: brass, raised
        return {
          h: 1 * l.k,
          inside: true,
          peak: 0.1,
          t: 0.6,
          v: 0.7,
          wall: "brassWall",
          zone: "rim",
        };
      }
      if (r <= l.kettle) {
        // The kettle: a round body, its lid a low dome on top
        const dome =
          r < l.lid ? 0.6 + 1.7 * Math.sqrt(1 - (r / l.lid) ** 2) : 0;
        return {
          h: body + dome * l.k,
          inside: true,
          peak: 0.1,
          t: 0.2,
          v: r < l.lid ? 0.6 : 0.8,
          wall: "kettleWall",
          zone: "kettle",
        };
      }
      // The spout: it leaves the body low and rises outwards
      const along = dx * l.spout.ux + dz * l.spout.uz - l.kettle;
      const across = Math.abs(-dx * l.spout.uz + dz * l.spout.ux);
      if (along > -1 && along <= l.spout.long && across <= 0.75) {
        const f = Math.max(0, along / l.spout.long);
        const top = body * (0.55 + 0.4 * f);
        return {
          h: top,
          from: top * (0.2 + 0.5 * f),
          inside: true,
          peak: 0.1,
          stem: { slot: "kettleWall", w: 0.4 },
          t: 0.2,
          v: 0.7,
          wall: "kettleWall",
          zone: "spout",
        };
      }
      // The tray's floor
      const ring = 0.5 + 0.5 * Math.sin(r * 1.5);
      return {
        h: 0.45 * l.k,
        inside: true,
        lift: 0,
        t: 0.45 + 0.5 * ring,
        v: 0.78 + 0.22 * ring,
        zone: "tray",
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const body = 5.2 * l.k;
    const reach = l.kettle + l.spout.long;
    const tip = [l.spout.ux * reach, -l.spout.uz * reach] as const;
    const root = [l.spout.ux * l.kettle * 0.8, -l.spout.uz * l.kettle * 0.8];
    const side = [-l.spout.uz, -l.spout.ux] as const;
    return [
      // The tray, where the modules are light
      {
        at: [0, 0],
        light: "trayLight",
        outline: discPoints(l.tray - l.rim, 40),
      },
      // Its rim: an unbroken ring of brass
      {
        at: [0, 0],
        dark: "brassDark",
        light: "brassLight",
        outline: discPoints(l.tray, 44),
        hole: discPoints(l.tray - l.rim, 44),
      },
      // The spout, tapering away from the body
      {
        at: [0, 0],
        dark: "kettleDark",
        light: "kettleLight",
        outline: [
          [root[0] + side[0] * 0.9, root[1] + side[1] * 0.9],
          [tip[0] + side[0] * 0.45, tip[1] + side[1] * 0.45],
          [tip[0] - side[0] * 0.45, tip[1] - side[1] * 0.45],
          [root[0] - side[0] * 0.9, root[1] - side[1] * 0.9],
        ] as [number, number][],
      },
      // The kettle's body and its lid
      {
        at: [0, 0],
        dark: "kettleDark",
        light: "kettleLight",
        outline: discPoints(l.kettle, 36),
      },
      {
        at: [0, 0],
        dark: "lidDark",
        light: "lidLight",
        outline: discPoints(l.lid, 28),
      },
      // The handle: an arch over the lid, from side to side
      {
        at: [0, 0],
        dark: "handleDark",
        light: "handleLight",
        outline: rectPoints(l.kettle * 1.9, Math.max(0.7, l.kettle * 0.2)).map(
          ([x, y]) =>
            [
              x * l.spout.ux - y * l.spout.uz,
              -(x * l.spout.uz + y * l.spout.ux),
            ] as const,
        ),
        height: (r) =>
          body +
          0.4 +
          l.kettle * 0.9 * Math.sqrt(Math.max(0, 1 - (r / l.kettle) ** 2)),
      },
      // The lid's knob
      {
        at: [0, 0],
        dark: "knobDark",
        light: "knobLight",
        outline: discPoints(Math.max(0.7, l.lid * 0.3), 10),
        height: () => body + 3.1 * l.k,
        post: "kettleWall",
      },
    ];
  },
  eyePiece: clayCup,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "tray",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.24),
      make: glass,
    },
    {
      on: "light",
      where: "inside",
      zone: "tray",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: biscuit,
    },
    {
      on: "dark",
      where: "inside",
      zone: "tray",
      share: 1,
      make: single(SMALL, "small", 0.45),
    },
    {
      on: "light",
      where: "inside",
      zone: "tray",
      share: 0.5,
      make: single(CRUMB, "crumb", 0.08),
    },
    {
      on: "light",
      where: "outside",
      share: 0.7,
      make: single(MARIGOLD, "marigold", 0.22),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.35,
      make: single(POD, "pod", 0.12),
    },
  ],
};

export const chai = pixelScene(chaiSubject);

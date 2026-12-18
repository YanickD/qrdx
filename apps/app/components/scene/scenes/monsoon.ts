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
 * Monsoon: a wet street seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (rain blues by
 * default). An open umbrella stands in the middle, its eight panels toned
 * by each module they cross; puddles with their rings lie round it, with
 * paper boats over blocks of modules, drops of rain and small frogs
 * between; a street lamp stands at the free corner and a frog sits in each
 * finder eye. At an angle the umbrella is a canopy on its handle and the
 * lamp a tall post (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  canopy: [number, number, number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    panelDark: canopy[0],
    panelDeep: canopy[1],
    panelLight: canopy[2],
    panelPale: canopy[3],
    canopyWall: canopy[4],
    tipDark: 0x1e_1a_18,
    tipLight: 0xe0_d8_d0,
    handle: 0x5a_3a_22,
    puddleLight: 0xdc_ee_fa,
    rippleLight: 0xee_f6_fc,
    puddleDark: 0x14_3a_60,
    boat: 0xff_fd_f6,
    sail: 0xf0_ec_e0,
    drop: 0x6a_b4_e8,
    frog: 0x4a_9a_2a,
    lampDark: 0x5a_42_06,
    lampLight: 0xff_e8_9a,
    iron: 0x2a_2e_36,
    eyeFrog: 0x3a_7a_22,
    eyeFrogEye: 0x1e_1a_10,
    stone: 0x4a_50_5a,
  },
});

const RED = [
  0xb4_1e_1e, 0x7a_12_16, 0xff_de_da, 0xff_ee_ec, 0xd0_2a_2a,
] as const;
const YELLOW = [
  0x6e_4e_04, 0x56_3a_03, 0xff_ec_8e, 0xff_f4_be, 0xf0_c0_1e,
] as const;

const PALETTES: Record<string, PixelPalette> = {
  rain: palette([0x14_2a_52, 0x18_4c_7a, 0x1a_72_86], 0x10_22_44, 0xb0_c4_d8, [
    ...RED,
  ]),
  emerald: palette(
    [0x12_3e_2e, 0x16_66_44, 0x3a_86_3a],
    0x0e_34_26,
    0xb0_cc_b8,
    [...RED],
  ),
  indigo: palette(
    [0x1e_1c_5a, 0x30_30_8e, 0x3a_52_a8],
    0x18_16_4a,
    0xb8_bc_dc,
    [...YELLOW],
  ),
  slate: palette([0x1e_2a_38, 0x30_44_56, 0x3e_62_6e], 0x18_22_2e, 0xb8_c4_cc, [
    ...YELLOW,
  ]),
  plum: palette([0x38_16_4a, 0x62_26_76, 0x7a_3a_8e], 0x2e_12_3e, 0xcc_b8_d8, [
    ...YELLOW,
  ]),
  dusk: palette([0x3a_18_2a, 0x66_22_3c, 0x7a_38_40], 0x30_14_22, 0xd4_b8_c0, [
    ...RED,
  ]),
};

const HULL = flatShape(
  [
    [-0.9, 0.12],
    [0.9, 0.12],
    [0.5, -0.42],
    [-0.5, -0.42],
  ],
  0.3,
);
const SAIL = new THREE.ConeGeometry(0.42, 0.9, 4);
const DROP = new THREE.OctahedronGeometry(1, 0).scale(0.2, 0.12, 0.3);
const FROG = new THREE.IcosahedronGeometry(0.3, 0).scale(1, 0.6, 1.2);
const FROG_EYE = new THREE.IcosahedronGeometry(0.1, 0);
const EYE_STONE = new THREE.CylinderGeometry(1.4, 1.45, 0.5, 9);
const EYE_FROG = new THREE.IcosahedronGeometry(1.1, 1).scale(1, 0.72, 1.16);
const EYE_BUMP = new THREE.IcosahedronGeometry(0.34, 0);
const EYE_PUPIL = new THREE.IcosahedronGeometry(0.16, 0);
const EYE_LEG = new THREE.IcosahedronGeometry(0.5, 0).scale(0.7, 0.5, 1.2);

/** A frog on its stone, filling the eye's middle. */
function eyeFrog(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const skin = m.eyeFrog as THREE.Material;
  group.add(
    pixelPart(EYE_STONE, m.stone as THREE.Material, [0, 0.25, 0]),
    pixelPart(EYE_FROG, skin, [0, 1.2, 0]),
    pixelPart(EYE_LEG, skin, [-0.95, 0.76, 0.1]),
    pixelPart(EYE_LEG, skin, [0.95, 0.76, 0.1]),
  );
  for (const x of [-0.5, 0.5]) {
    group.add(
      pixelPart(EYE_BUMP, skin, [x, 1.96, 0.62]),
      pixelPart(EYE_PUPIL, m.eyeFrogEye as THREE.Material, [x, 2.06, 0.86]),
    );
  }
  group.rotation.y = Math.PI / 4;
  return group;
}

/** A paper boat on a puddle, over four light modules. */
function boat(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(HULL, m.boat as THREE.Material, [0, 0.02, -0.15]),
    pixelPart(SAIL, m.sail as THREE.Material, [0, 0.75, 0]),
  );
  group.rotation.y = rand() * 0.5 - 0.25;
  return group;
}

/** A small frog in one module. */
function frog(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  const skin = m.frog as THREE.Material;
  group.add(
    pixelPart(FROG, skin, [0, 0.18, 0]),
    pixelPart(FROG_EYE, skin, [-0.14, 0.4, 0.2]),
    pixelPart(FROG_EYE, skin, [0.14, 0.4, 0.2]),
  );
  group.rotation.y = rand() * Math.PI * 2;
  return group;
}

/** The umbrella, the puddles and the lamp for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  return {
    k,
    canopy: half * 0.42,
    // How high the canopy's rim and its tip stand
    rim: 4.2 * k,
    top: 6.6 * k,
    puddles: [
      { x: half * 0.04, z: -half * 0.74, r: half * 0.2 },
      { x: -half * 0.74, z: half * 0.02, r: half * 0.19 },
      { x: half * 0.3, z: half * 0.73, r: half * 0.2 },
      { x: half * 0.72, z: half * 0.08, r: half * 0.16 },
    ],
    lamp: { at: half * 0.78, reach: Math.max(1.5, half * 0.1), tall: 8.5 * k },
  };
}

export const monsoonSubject: PixelSubject = {
  id: "monsoon",
  palettes: PALETTES,
  lift: 1,
  side: 0.7,
  motif: [
    [0, 0.36],
    [0.18, -0.02],
    [0.1, -0.24],
    [-0.1, -0.24],
    [-0.18, -0.02],
  ],
  slots: {
    panelDark: "base",
    panelDeep: "base",
    panelLight: "pale",
    panelPale: "pale",
    canopyWall: "free",
    tipDark: "base",
    tipLight: "pale",
    handle: "free",
    puddleLight: "pale",
    rippleLight: "pale",
    puddleDark: "base",
    boat: "pale",
    sail: "pale",
    drop: "light",
    frog: "dark",
    lampDark: "base",
    lampLight: "pale",
    iron: "free",
    eyeFrog: "base",
    eyeFrogEye: "base",
    stone: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, x, y }) => {
      if (r <= l.canopy) {
        // The umbrella: a thin canopy over its handle, highest at the tip
        const h = l.rim + (l.top - l.rim) * (1 - (r / l.canopy) ** 2);
        return {
          h,
          from: h - 0.7,
          inside: true,
          peak: 0.3,
          stem: r < 0.8 ? { slot: "handle", w: 0.3 } : undefined,
          t: 0.6,
          v: 0.9,
          wall: "canopyWall",
          zone: "canopy",
        };
      }
      for (const puddle of l.puddles) {
        const q = Math.hypot(dx - puddle.x, dz - puddle.z) / puddle.r;
        // A puddle: its edge wanders
        if (q < 0.86 + 0.14 * Math.sin(x * 1.9 + y * 2.3)) {
          return {
            h: 0.1,
            t: 0.9 + 0.1 * Math.sin(q * 9),
            v: 1,
            zone: "puddle",
          };
        }
      }
      if (Math.hypot(dx - l.lamp.at, dz - l.lamp.at) <= 0.75) {
        // The lamp's post
        return {
          h: l.lamp.tall - 0.4,
          inside: true,
          peak: 0,
          t: 0.1,
          v: 0.5,
          wall: "iron",
          zone: "lamp",
        };
      }
      // The wet street: paving in courses, deepest
      const course =
        (Math.floor(y / 2) + Math.floor((x + (y % 4 < 2 ? 0 : 1)) / 2)) % 2;
      return { h: 0.16, t: 0.15 + 0.2 * course, v: 0.84 + 0.1 * course };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    // Eight panels, alternately deep and bright
    const panels: PixelInlay[] = Array.from({ length: 8 }, (_, i) => {
      const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
      const am = (a0 + a1) / 2;
      // Each panel's edge is scalloped a little between its ribs
      const edge = l.canopy * 0.93;
      return {
        at: [0, 0],
        dark: i % 2 === 0 ? "panelDark" : "panelDeep",
        light: i % 2 === 0 ? "panelLight" : "panelPale",
        outline: [
          [0, 0],
          [Math.cos(a0) * l.canopy, Math.sin(a0) * l.canopy],
          [Math.cos(am) * edge, Math.sin(am) * edge],
          [Math.cos(a1) * l.canopy, Math.sin(a1) * l.canopy],
        ],
      };
    });
    const puddles: PixelInlay[] = l.puddles.flatMap((puddle) => [
      {
        at: [puddle.x, puddle.z] as const,
        dark: "puddleDark",
        light: "puddleLight",
        outline: discPoints(puddle.r * 1.02, 20),
      },
      {
        at: [puddle.x, puddle.z] as const,
        light: "rippleLight",
        outline: discPoints(puddle.r * 0.62, 16),
        hole: discPoints(puddle.r * 0.44, 16),
      },
    ]);
    return [
      ...puddles,
      ...panels,
      // The umbrella's tip
      {
        at: [0, 0],
        dark: "tipDark",
        light: "tipLight",
        outline: discPoints(Math.max(0.5, l.canopy * 0.09), 8),
        height: () => l.top + 0.9 * l.k,
        post: "handle",
      },
      // The street lamp: a round shade on its post
      {
        at: [l.lamp.at, l.lamp.at],
        dark: "lampDark",
        light: "lampLight",
        outline: discPoints(l.lamp.reach, 12),
        height: (r) => l.lamp.tall + 0.5 * (1 - r / l.lamp.reach),
        post: "iron",
      },
    ];
  },
  eyePiece: eyeFrog,
  things: [
    {
      on: "light",
      where: "outside",
      zone: "puddle",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      make: boat,
    },
    {
      on: "light",
      where: "outside",
      share: 0.8,
      make: (m, rand) => {
        const mesh = pixelPart(DROP, m.drop as THREE.Material, [0, 0.12, 0]);
        mesh.rotation.y = rand() * Math.PI * 2;
        return mesh;
      },
    },
    { on: "dark", where: "outside", share: 0.5, make: frog },
  ],
};

export const monsoon = pixelScene(monsoonSubject);

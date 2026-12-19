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
} from "./pixel-kit";

/**
 * Rocket: a rocket on its pad seen from above, drawn with the code's own
 * modules. The round pad with a striped rim and a ring marked on it, the
 * rocket in the middle as a white round with a red nose and four fins,
 * the gantry beside it with its arm reaching across, and the flame trench
 * running out from under the pad to one side. At an angle the rocket
 * stands tall over everything, red-nosed on its white body, the gantry's
 * frame beside it, and a round fuel tank stands in each finder eye (see
 * pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  nose: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    pad: 0xd6_dc_e8,
    rimDark: 0x7a_5c_04,
    rimLight: 0xff_e4_5e,
    markDark: 0x8a_3c_08,
    markLight: 0xff_cc_96,
    trenchDark: 0x7a_2a_0a,
    trenchLight: 0xff_d6_a8,
    whiteDark: 0x4a_50_70,
    whiteLight: 0xff_ff_ff,
    white: 0xf6_f4_ee,
    noseDark: nose[0],
    noseLight: nose[1],
    nose: nose[2],
    gantryDark: 0x4e_46_40,
    gantryLight: 0xe6_e0_d8,
    gantry: 0xc8_4a_2a,
    deck: 0x8a_86_82,
    tankCap: nose[0],
    tank: 0xf2_ee_e6,
    leg: 0x8a_86_82,
    ember: 0xff_b0_3a,
    lamp: 0xff_f2_b0,
    drum: 0x2a_5a_8a,
  },
});

const RED: [number, number, number] = [0x92_1e_1a, 0xff_b4_a8, 0xdc_32_28];
const ORANGE: [number, number, number] = [0x8a_3c_06, 0xff_cc_96, 0xf2_7a_1e];
const BLUE: [number, number, number] = [0x1e_3e_92, 0xb8_d0_fa, 0x32_62_d8];

const PALETTES: Record<string, PixelPalette> = {
  night: palette(
    [0x16_20_52, 0x24_3a_7e, 0x32_56_92],
    0x12_1a_46,
    0xb4_c0_d8,
    RED,
  ),
  steel: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    ORANGE,
  ),
  mars: palette(
    [0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18],
    0x50_20_08,
    0xe0_c8_a8,
    BLUE,
  ),
  nebula: palette(
    [0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e],
    0x40_1a_52,
    0xc8_bc_dc,
    ORANGE,
  ),
  ember: palette(
    [0x66_10_22, 0xa2_26_3a, 0xbc_48_52],
    0x58_0e_1e,
    0xe4_c0_c4,
    BLUE,
  ),
  field: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    RED,
  ),
};

const EMBER = new THREE.ConeGeometry(0.2, 0.5, 5);
const LAMP = new THREE.BoxGeometry(0.26, 0.3, 0.26);
const DRUM = new THREE.CylinderGeometry(0.26, 0.26, 0.5, 8);
const EYE_CAP = new THREE.SphereGeometry(
  1.36,
  14,
  6,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);
const EYE_BOWL = new THREE.SphereGeometry(
  1.3,
  14,
  6,
  0,
  Math.PI * 2,
  Math.PI / 2,
  Math.PI / 2,
);
const EYE_LEG = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 5);

/**
 * A round fuel tank on its legs, filling the eye's middle: deep above
 * (all that shows from above), pale below.
 */
function eyeTank(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_BOWL, m.tank as THREE.Material, [0, 1.75, 0]),
    pixelPart(EYE_CAP, m.tankCap as THREE.Material, [0, 1.75, 0]),
  );
  for (const [x, z] of [
    [0.7, 0.7],
    [-0.7, 0.7],
    [0.7, -0.7],
    [-0.7, -0.7],
  ] as const) {
    group.add(pixelPart(EYE_LEG, m.leg as THREE.Material, [x, 0.55, z]));
  }
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

type Box = { x0: number; x1: number; z0: number; z1: number };
const inBox = (b: Box, dx: number, dz: number) =>
  dx >= b.x0 - 0.01 &&
  dx <= b.x1 + 0.01 &&
  dz >= b.z0 - 0.01 &&
  dz <= b.z1 + 0.01;
const boxInlay = (b: Box, inset = 0) => ({
  at: [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const,
  outline: rectPoints(b.x1 - b.x0 + 1 - 2 * inset, b.z1 - b.z0 + 1 - 2 * inset),
});

/**
 * The launch site for a code's size, in whole modules from the subject's
 * middle (x right, z towards you).
 */
function layout(size: number) {
  const u = size / 29;
  const c = (n: number) => Math.round(n * u);
  const step = Math.max(1, c(1));
  const body = Math.max(2, c(2)) + 0.3;
  const fin = Math.ceil(body);
  const wide = Math.max(2, c(2));
  // The gantry stands to the left, its arm reaching in to the rocket
  const gantry = {
    x0: -(fin + step + wide),
    x1: -(fin + step + 1),
    z0: 1,
    z1: wide,
  };
  const arm = { x0: gantry.x1 + 1, x1: -fin, z0: 1, z1: step };
  const trench = { x0: fin, x1: c(11), z0: -step, z1: step };
  return {
    u,
    k: u ** 0.8,
    size,
    step,
    body,
    fin,
    gantry,
    arm,
    trench,
    pad: 7.7 * u,
    shaft: size * 0.42,
    cone: size * 0.2,
    mast: size * 0.36,
    reach: size * 0.3,
  };
}

const RIM_PARTS = 24;

export const rocketSubject: PixelSubject = {
  id: "rocket",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [0, 0.3],
    [0.12, 0.08],
    [0.12, -0.14],
    [0.24, -0.3],
    [-0.24, -0.3],
    [-0.12, -0.14],
    [-0.12, 0.08],
  ],
  slots: {
    pad: "pale",
    rimDark: "bright",
    rimLight: "pale",
    markDark: "bright",
    markLight: "pale",
    trenchDark: "bright",
    trenchLight: "pale",
    whiteDark: "bright",
    whiteLight: "pale",
    white: "free",
    noseDark: "bright",
    noseLight: "pale",
    nose: "free",
    gantryDark: "base",
    gantryLight: "pale",
    gantry: "free",
    deck: "free",
    tankCap: "base",
    tank: "free",
    leg: "free",
    ember: "light",
    lamp: "light",
    drum: "dark",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      // The rocket: a white body under a red nose drawn in to a point
      if (r <= l.body) {
        return {
          h: l.shaft + l.cone * (1 - (r / (l.body + 0.4)) ** 1.3),
          from: l.shaft - 0.2,
          stem: { slot: "white", w: 0.97 },
          inside: true,
          peak: 0.6,
          t: 0.5,
          v: 0.8,
          wall: "nose",
          zone: "rocket",
        };
      }
      // Its four fins
      if (
        (dz === 0 && Math.abs(dx) <= l.fin + l.step) ||
        (dx === 0 && Math.abs(dz) <= l.fin + l.step)
      ) {
        return {
          h: l.size * 0.16 * (1 - (r - l.body) / (2.6 * l.step)),
          inside: true,
          peak: 1,
          t: 0.5,
          v: 0.8,
          wall: "nose",
          zone: "fin",
        };
      }
      // The gantry: an open frame of posts under a deck, and its arm
      if (inBox(l.gantry, dx, dz)) {
        return {
          h: l.mast,
          from: l.mast - 0.7,
          stem: { slot: "gantry", w: 0.42 },
          inside: true,
          peak: 0.05,
          t: 0.3,
          v: 0.75,
          wall: "deck",
          zone: "gantry",
        };
      }
      if (inBox(l.arm, dx, dz)) {
        return {
          h: l.reach,
          from: l.reach - 0.6,
          inside: true,
          peak: 0.05,
          t: 0.3,
          v: 0.75,
          wall: "gantry",
          zone: "arm",
        };
      }
      // The flame trench, cut into the pad and running out to one side
      if (inBox(l.trench, dx, dz)) {
        return { h: 0.1, t: 0.2, v: 0.7, zone: "trench" };
      }
      if (r <= l.pad) {
        const rim = r > l.pad - 1.1 * l.u;
        return {
          h: (rim ? 0.75 : 0.5) * l.k,
          t: 0.4,
          v: 0.8,
          zone: rim ? "rim" : "pad",
        };
      }
      return { h: 0.18, t: 0.15, v: 0.65, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const inner = l.pad - 1.1 * l.u;
    const inlays: PixelInlay[] = [
      { at: [0, 0], light: "pad", outline: discPoints(l.pad + 0.2, 40) },
    ];
    // The rim: every other part of it painted
    for (let i = 0; i < RIM_PARTS; i += 2) {
      const outline: [number, number][] = [];
      const back: [number, number][] = [];
      for (let s = 0; s <= 3; s++) {
        const a = ((i + s / 3) / RIM_PARTS) * Math.PI * 2;
        outline.push([
          Math.cos(a) * (l.pad + 0.2),
          Math.sin(a) * (l.pad + 0.2),
        ]);
        back.unshift([Math.cos(a) * inner, Math.sin(a) * inner]);
      }
      inlays.push({
        at: [0, 0],
        dark: "rimDark",
        light: "rimLight",
        outline: [...outline, ...back],
      });
    }
    const fins = 2 * (l.fin + l.step) + 1;
    inlays.push(
      // The ring marked on the pad
      {
        at: [0, 0],
        dark: "markDark",
        light: "markLight",
        outline: discPoints(5.7 * l.u, 32),
        hole: discPoints(5 * l.u, 32),
      },
      { ...boxInlay(l.trench), dark: "trenchDark", light: "trenchLight" },
      { ...boxInlay(l.gantry), dark: "gantryDark", light: "gantryLight" },
      { ...boxInlay(l.arm), dark: "gantryDark", light: "gantryLight" },
      // The fins, the body and the nose
      {
        at: [0, 0],
        dark: "noseDark",
        light: "noseLight",
        outline: rectPoints(fins, 0.7),
      },
      {
        at: [0, 0],
        dark: "noseDark",
        light: "noseLight",
        outline: rectPoints(0.7, fins),
      },
      {
        at: [0, 0],
        dark: "whiteDark",
        light: "whiteLight",
        outline: discPoints(l.body + 0.3, 24),
      },
      {
        at: [0, 0],
        dark: "noseDark",
        light: "noseLight",
        outline: discPoints(l.body * 0.5, 16),
      },
    );
    return inlays;
  },
  eyePiece: eyeTank,
  things: [
    {
      on: "light",
      where: "outside",
      zone: "trench",
      share: 1,
      make: single(EMBER, "ember", 0.25),
    },
    {
      on: "light",
      where: "outside",
      zone: "rim",
      share: 0.6,
      make: single(LAMP, "lamp", 0.15),
    },
    {
      on: "dark",
      where: "outside",
      zone: "ground",
      share: 0.2,
      make: single(DRUM, "drum", 0.25),
    },
  ],
};

export const rocket = pixelScene(rocketSubject);

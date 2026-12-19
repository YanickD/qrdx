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
 * Rocket: a rocket in flight seen in plan, drawn with the code's own
 * modules. Its red nose points up the code, a round window sits in a red
 * ring on the white body, a red band crosses it, two swept fins stand out
 * at the tail and the flame streams behind, orange round a yellow heart.
 * At an angle the rocket climbs on a slant, a round white body with its
 * nose highest, the tail fin standing over the engine and the flame
 * falling away behind it, and a round fuel tank stands in each finder eye
 * (see pixel-kit.ts).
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
    whiteDark: 0x4a_50_70,
    whiteLight: 0xff_ff_ff,
    white: 0xf6_f4_ee,
    noseDark: nose[0],
    noseLight: nose[1],
    nose: nose[2],
    glassDark: 0x0e_5a_86,
    glassLight: 0xa8_e2_fa,
    bellDark: 0x2e_2c_34,
    bellLight: 0xd8_d8_e0,
    bell: 0x5a_5a_66,
    flameDark: 0xc8_4e_06,
    flameLight: 0xff_b2_4e,
    flame: 0xff_8a_1e,
    coreDark: 0x9a_72_04,
    coreLight: 0xff_ea_6e,
    core: 0xff_d2_3a,
    tankCap: nose[0],
    tank: 0xf2_ee_e6,
    leg: 0x8a_86_82,
    ember: 0xff_f2_b0,
    lamp: 0xff_d2_4a,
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
const LAMP = flatShape(starPoints(4, 0.34, 0.13), 0.06);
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

/**
 * The rocket for a code's size, in modules from the subject's middle (x
 * right, z towards you): its nose points away, up the code, and it stays
 * clear of the timing row above it and the alignment square beside its tail.
 */
function layout(size: number) {
  const u = size / 29;
  const wide = 3 * u;
  const nose = -8 * u;
  const shoulder = -3.5 * u;
  const tail = 5 * u;
  const bell = 6 * u;
  const end = 11.2 * u;
  /** Half the body's width at `z`: an ogive nose, a straight body, a narrower engine. */
  const half = (z: number) => {
    if (z < nose || z > bell) return 0;
    if (z < shoulder) {
      return (
        wide *
        Math.sin(((z - nose) / (shoulder - nose)) * (Math.PI / 2)) ** 0.75
      );
    }
    return z <= tail ? wide : wide * 0.62;
  };
  /** How far a side fin reaches at `z`: swept back from the body to its tip. */
  const fin = (z: number) =>
    z < 1.5 * u || z > bell ? 0 : Math.min(5 * u, wide + (z - 1.5 * u) * 0.75);
  /** Half the flame's width at `z`: full at the engine, drawn to a point. */
  const flame = (z: number) =>
    z <= bell || z > end
      ? 0
      : 2.3 * u * (1 - (z - bell) / (end - bell)) ** 0.75 + 0.25 * u;
  /** The height of the rocket's middle line at `z`: it climbs towards the nose. */
  const middle = (z: number) => Math.max(0.5 * u, 3.4 * u + 1 * (tail - z));
  return { u, wide, nose, shoulder, tail, bell, end, half, fin, flame, middle };
}

/** An outline from a half-width by `z`, both sides, between two rows (y runs away from you). */
function profilePoints(
  width: (z: number) => number,
  from: number,
  to: number,
  scale = 1,
): [number, number][] {
  const right: [number, number][] = [];
  const left: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const z = from + ((to - from) * i) / 24;
    const w = width(z) * scale;
    right.push([w, -z]);
    left.unshift([-w, -z]);
  }
  return [...right, ...left];
}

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
    whiteDark: "bright",
    whiteLight: "pale",
    white: "free",
    noseDark: "bright",
    noseLight: "pale",
    nose: "free",
    glassDark: "bright",
    glassLight: "pale",
    bellDark: "base",
    bellLight: "pale",
    bell: "free",
    flameDark: "bright",
    flameLight: "pale",
    flame: "free",
    coreDark: "bright",
    coreLight: "pale",
    core: "free",
    tankCap: "base",
    tank: "free",
    leg: "free",
    ember: "light",
    lamp: "light",
    drum: "dark",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz }) => {
      const ax = Math.abs(dx);
      const c = l.middle(dz);
      const w = l.half(dz);
      // The tail fin: it stands over the engine, higher towards the back
      if (ax <= 0.6 * l.u && dz >= 2 * l.u && dz <= l.bell) {
        return {
          h: c + l.wide + 0.6 * l.u + (dz - 2 * l.u) * 0.85,
          from: Math.max(0, c - l.wide),
          inside: true,
          peak: 0.3,
          t: 0.5,
          v: 0.8,
          wall: "nose",
          zone: "fin",
        };
      }
      if (w > 0 && ax <= w + 0.05) {
        // The body: round in section, so each column runs from under the
        // middle line to over it
        const round = Math.max(
          0.5 * l.u,
          Math.sqrt(Math.max(0, w * w - ax * ax)),
        );
        const engine = dz > l.tail;
        const red =
          dz < l.shoulder || (dz >= 0.5 * l.u && dz <= 1.5 * l.u && !engine);
        return {
          h: c + round,
          from: Math.max(0, c - round),
          inside: true,
          peak: 0.15,
          t: 0.5,
          v: 0.8,
          wall: engine ? "bell" : red ? "nose" : "white",
          zone: "rocket",
        };
      }
      // The two side fins: thin wings level with the middle line
      if (ax <= l.fin(dz) + 0.05 && l.fin(dz) > 0) {
        return {
          h: c + 0.5 * l.u,
          from: Math.max(0, c - 0.5 * l.u),
          inside: true,
          peak: 0.1,
          t: 0.5,
          v: 0.8,
          wall: "nose",
          zone: "fin",
        };
      }
      const f = l.flame(dz);
      if (f > 0 && ax <= f + 0.05) {
        // The flame: round too, falling away behind the engine
        const round = Math.max(
          0.4 * l.u,
          0.8 * Math.sqrt(Math.max(0, f * f - ax * ax)),
        );
        return {
          h: c + round,
          from: Math.max(0, c - round),
          inside: true,
          peak: 0.5,
          t: 0.6,
          v: 0.9,
          wall: ax < f * 0.45 ? "core" : "flame",
          zone: "flame",
        };
      }
      return { h: 0.18, t: 0.15, v: 0.65, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { u } = l;
    const red = { dark: "noseDark", light: "noseLight" };
    const band = (z0: number, z1: number, w: number): [number, number][] => [
      [-w, -z0],
      [w, -z0],
      [w, -z1],
      [-w, -z1],
    ];
    const inlays: PixelInlay[] = [
      // The body, then the nose over its front
      {
        at: [0, 0],
        dark: "whiteDark",
        light: "whiteLight",
        outline: profilePoints(l.half, l.nose, l.tail),
      },
      {
        at: [0, 0],
        ...red,
        outline: profilePoints(l.half, l.nose, l.shoulder),
      },
      // The band across the body
      { at: [0, 0], ...red, outline: band(0.5 * u, 1.5 * u, l.wide) },
      // The window in its ring
      { at: [0, 1.6 * -u], ...red, outline: discPoints(1.7 * u, 24) },
      {
        at: [0, 1.6 * -u],
        dark: "glassDark",
        light: "glassLight",
        outline: discPoints(1.05 * u, 20),
      },
      // The side fins and the tail fin's line
      ...[-1, 1].map(
        (side): PixelInlay => ({
          at: [0, 0],
          ...red,
          outline: [
            [side * l.wide, -1.5 * u],
            [side * 5 * u, -(1.5 * u + (5 * u - l.wide) / 0.75)],
            [side * 5 * u, -l.bell],
            [side * l.wide, -l.bell],
          ],
        }),
      ),
      { at: [0, 0], ...red, outline: band(2 * u, l.bell, 0.6 * u) },
      // The engine
      {
        at: [0, 0],
        dark: "bellDark",
        light: "bellLight",
        outline: band(l.tail, l.bell, l.wide * 0.62),
      },
      // The flame and its heart
      {
        at: [0, 0],
        dark: "flameDark",
        light: "flameLight",
        outline: profilePoints(l.flame, l.bell + 0.01, l.end),
      },
      {
        at: [0, 0],
        dark: "coreDark",
        light: "coreLight",
        outline: profilePoints(
          l.flame,
          l.bell + 0.01,
          l.bell + (l.end - l.bell) * 0.7,
          0.45,
        ),
      },
    ];
    return inlays;
  },
  eyePiece: eyeTank,
  things: [
    {
      on: "light",
      where: "inside",
      zone: "flame",
      share: 1,
      make: single(EMBER, "ember", 0.25),
    },
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.5,
      make: single(LAMP, "lamp", 0.03),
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

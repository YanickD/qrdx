import * as THREE from "three";
import {
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  rectPoints,
} from "./pixel-kit";

/**
 * Halloween pumpkins: a great pumpkin seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family, the
 * pumpkin's ribs running light and deep by turns from its stalk; the
 * light modules on it carry its pale orange, with the ribs' lines drawn
 * across. Small pumpkins and cauldrons stand over blocks of four dark
 * modules and ghosts over blocks of four light ones, bats fly over them,
 * candles and sweets lie between, and a carved pumpkin sits in each
 * finder eye. At an angle the great pumpkin stands as a round dome with
 * orange sides (see pixel-kit.ts). No figures.
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    pumpkinWall: 0xe0_6a_10,
    pumpkinPale: 0xff_c8_8a,
    rib: 0x5a_22_06,
    ribPale: 0xf8_b0_6a,
    stalk: 0xc8_e0_a0,
    stalkDeep: 0x2a_5a_1e,
    stalkPost: 0x3a_6a_22,
    small: 0xc8_5a_0a,
    smallStalk: 0x2a_4a_16,
    ghost: 0xdc_d4_f0,
    ghostEye: 0x1a_14_20,
    bat: 0x22_14_30,
    batSmall: 0x5a_2a_8a,
    wire: 0x3a_32_40,
    candle: 0xff_f0_d8,
    flame: 0xff_c8_30,
    sweet0: 0xd0_2a_6a,
    sweet1: 0x2a_9a_3a,
    cauldron: 0x2a_22_34,
    brew: 0x3a_8a_1e,
    eyePumpkin: 0xa8_48_08,
    eyeStalk: 0x2a_4a_16,
    eyeGlow: 0xff_c8_30,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  pumpkin: palette(
    [0x5a_24_06, 0x8a_3c_08, 0x9a_56_0e],
    0x4c_1e_04,
    0xe0_c4_a0,
  ),
  midnight: palette(
    [0x24_1a_56, 0x3c_2a_82, 0x5a_3a_9a],
    0x1c_14_46,
    0xc0_b8_dc,
  ),
  moss: palette([0x24_42_1e, 0x3e_62_26, 0x66_80_2a], 0x1c_36_18, 0xc0_cc_a4),
  blood: palette([0x52_0e_16, 0x8a_1a_1e, 0xa8_3a_1e], 0x44_0c_12, 0xe0_b8_b0),
  plum: palette([0x3e_18_48, 0x66_22_60, 0x8a_34_60], 0x32_12_3c, 0xd0_b8_d0),
  ink: palette([0x1a_22_38, 0x28_36_52, 0x34_50_6a], 0x14_1a_2c, 0xb8_c0_cc),
};

/** A bat, wings spread, inside a circle of radius `reach`. */
const batShape = (reach: number) =>
  (
    [
      [0, 0.22],
      [0.1, 0.36],
      [0.16, 0.2],
      [0.5, 0.42],
      [1, 0.1],
      [0.74, 0.04],
      [0.6, -0.2],
      [0.4, -0.06],
      [0.2, -0.3],
      [0, -0.12],
      [-0.2, -0.3],
      [-0.4, -0.06],
      [-0.6, -0.2],
      [-0.74, 0.04],
      [-1, 0.1],
      [-0.5, 0.42],
      [-0.16, 0.2],
      [-0.1, 0.36],
    ] as const
  ).map(([x, y]) => [x * reach, y * reach] as const);
const BAT = flatShape(batShape(0.92), 0.06);
const SMALL_BAT = flatShape(batShape(0.46), 0.05);
const SMALL = new THREE.IcosahedronGeometry(0.9, 1).scale(1, 0.78, 1);
const SMALL_STALK = new THREE.CylinderGeometry(0.1, 0.16, 0.44, 5);
const GHOST_HEAD = new THREE.IcosahedronGeometry(0.8, 1);
const GHOST_SKIRT = new THREE.CylinderGeometry(0.78, 0.92, 1.5, 10);
const GHOST_EYE = new THREE.BoxGeometry(0.16, 0.24, 0.1);
const CANDLE = new THREE.CylinderGeometry(0.2, 0.22, 0.7, 6);
const FLAME = new THREE.ConeGeometry(0.12, 0.36, 5);
const SWEET = new THREE.IcosahedronGeometry(0.24, 0);
const TWIST = new THREE.ConeGeometry(0.16, 0.22, 4).rotateZ(Math.PI / 2);
const CAULDRON = new THREE.IcosahedronGeometry(0.92, 1).scale(1, 0.8, 1);
const CAULDRON_RIM = new THREE.CylinderGeometry(0.8, 0.8, 0.16, 10);
const BREW = new THREE.CylinderGeometry(0.66, 0.66, 0.06, 10);
const EYE_PUMPKIN = new THREE.IcosahedronGeometry(1.45, 1).scale(1, 0.8, 1);
const EYE_STALK = new THREE.CylinderGeometry(0.16, 0.26, 0.7, 5);
const EYE_SLOT = new THREE.BoxGeometry(0.44, 0.44, 0.08);
const EYE_MOUTH = new THREE.BoxGeometry(1.3, 0.26, 0.08);

/** A carved pumpkin, its face lit, filling a finder eye's middle. */
function carved(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const glow = m.eyeGlow as THREE.Material;
  group.add(
    pixelPart(EYE_PUMPKIN, m.eyePumpkin as THREE.Material, [0, 1.16, 0]),
    pixelPart(EYE_STALK, m.eyeStalk as THREE.Material, [0, 2.6, 0]),
  );
  // The face looks at the viewer of the angled scene, under the pumpkin's
  // widest round so it never shows from above
  const face = new THREE.Group();
  face.add(
    pixelPart(EYE_SLOT, glow, [-0.42, 1.0, 1.28]),
    pixelPart(EYE_SLOT, glow, [0.42, 1.0, 1.28]),
    pixelPart(EYE_MOUTH, glow, [0, 0.5, 1.12]),
  );
  face.rotation.y = Math.PI / 4;
  group.add(face);
  return group;
}

/** The great pumpkin's reach and height for a code's size. */
const reach = (size: number) => (size / 2) * 0.46;
const pumpkinHeight = (size: number) => size * 0.27;
const RIBS = 5;

export const halloweenSubject: PixelSubject = {
  id: "halloween",
  palettes: PALETTES,
  lift: 0.96,
  side: 0.8,
  motif: batShape(0.34),
  slots: {
    pumpkinWall: "free",
    pumpkinPale: "pale",
    rib: "base",
    ribPale: "pale",
    stalk: "pale",
    stalkDeep: "bright",
    stalkPost: "free",
    small: "bright",
    smallStalk: "base",
    ghost: "pale",
    ghostEye: "free",
    bat: "base",
    batSmall: "dark",
    wire: "base",
    candle: "light",
    flame: "light",
    sweet0: "dark",
    sweet1: "dark",
    cauldron: "base",
    brew: "bright",
    eyePumpkin: "base",
    eyeStalk: "base",
    eyeGlow: "free",
  },
  plan: (size) => {
    const radius = reach(size);
    const height = pumpkinHeight(size);
    return ({ r, theta, x, y }) => {
      if (r <= radius) {
        // The great pumpkin: a squat dome, its ribs light and deep by turns
        const rib = Math.abs(Math.cos(theta * RIBS - 0.3));
        const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.15;
        return {
          h:
            1.4 +
            height * (1 - (r / radius) ** 2.6) * (0.9 + 0.1 * rib) +
            wobble,
          inside: true,
          peak: 0.3,
          t: 0.45 + 0.55 * rib,
          v: 0.62 + 0.38 * rib,
          wall: "pumpkinWall",
        };
      }
      // The ground, deeper in the pumpkin's shadow, in a faint web of rings
      const ring = 0.5 + 0.5 * Math.sin(r * 1.3);
      return {
        h: 0.14,
        t: 0.04 + 0.1 * ring,
        v: r < radius * 1.3 ? 0.42 : 0.5 + 0.12 * ring,
      };
    };
  },
  inlays: (size) => {
    const radius = reach(size);
    const top = 1.4 + pumpkinHeight(size);
    const half = 0.14 * (size / 29) ** 0.5;
    const stalk = Math.max(1.2, size * 0.045);
    return [
      // The pumpkin's pale orange on its light modules, lobed at the ribs
      {
        at: [0, 0],
        light: "pumpkinPale",
        outline: Array.from({ length: RIBS * 16 }, (_, n) => {
          const theta = (n / (RIBS * 16)) * Math.PI * 2;
          const r =
            radius * (0.95 + 0.05 * Math.abs(Math.cos(theta * RIBS - 0.3)));
          return [Math.cos(theta) * r, -Math.sin(theta) * r] as const;
        }),
      },
      // The lines between its ribs, through the stalk
      ...Array.from({ length: RIBS }, (_, k) => {
        const a = ((k + 0.5) * Math.PI) / RIBS + 0.06;
        const along = [
          Math.cos(a) * radius * 0.95,
          Math.sin(a) * radius * 0.95,
        ];
        const across = [-Math.sin(a) * half, Math.cos(a) * half];
        return {
          at: [0, 0] as const,
          dark: "rib",
          light: "ribPale",
          outline: [
            [along[0] + across[0], along[1] + across[1]],
            [-along[0] + across[0], -along[1] + across[1]],
            [-along[0] - across[0], -along[1] - across[1]],
            [along[0] - across[0], along[1] - across[1]],
          ] as [number, number][],
        };
      }),
      // Its stalk, standing up from the middle
      {
        at: [0, 0],
        dark: "stalkDeep",
        light: "stalk",
        outline: rectPoints(stalk, stalk),
        height: () => top + Math.max(1.2, size * 0.05),
        post: "stalkPost",
      },
    ];
  },
  eyePiece: carved,
  things: [
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(SMALL, m.small as THREE.Material, [0, 0.7, 0]),
          pixelPart(SMALL_STALK, m.smallStalk as THREE.Material, [0, 1.56, 0]),
        );
        return group;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.17),
      make: (m) => {
        // A ghost: its eyes under the round of its head, towards the viewer
        const group = new THREE.Group();
        const eyes = new THREE.Group();
        const tone = m.ghostEye as THREE.Material;
        eyes.add(
          pixelPart(GHOST_EYE, tone, [-0.24, 1.6, 0.68]),
          pixelPart(GHOST_EYE, tone, [0.24, 1.6, 0.68]),
        );
        eyes.rotation.y = Math.PI / 4;
        group.add(
          pixelPart(GHOST_SKIRT, m.ghost as THREE.Material, [0, 0.75, 0]),
          pixelPart(GHOST_HEAD, m.ghost as THREE.Material, [0, 1.74, 0]),
          eyes,
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "any",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      rise: { by: (size) => 6.5 * (size / 29) ** 0.7, slot: "wire" },
      make: (m, rand) => {
        const bat = pixelPart(BAT, m.bat as THREE.Material);
        bat.rotation.y = (rand() - 0.5) * 0.5;
        return bat;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(2, Math.round(size * 0.05)),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(CAULDRON, m.cauldron as THREE.Material, [0, 0.74, 0]),
          pixelPart(CAULDRON_RIM, m.cauldron as THREE.Material, [0, 1.36, 0]),
          pixelPart(BREW, m.brew as THREE.Material, [0, 1.46, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "any",
      share: 0.7,
      rise: { by: (size) => 3.6 * (size / 29) ** 0.7, slot: "wire" },
      make: (m, rand) => {
        const bat = pixelPart(SMALL_BAT, m.batSmall as THREE.Material);
        bat.rotation.y = (rand() - 0.5) * 0.5;
        return bat;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 1,
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(CANDLE, m.candle as THREE.Material, [0, 0.35, 0]),
          pixelPart(FLAME, m.flame as THREE.Material, [0, 0.88, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 0.5,
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m[`sweet${Math.floor(rand() * 2)}`] as THREE.Material;
        group.add(
          pixelPart(SWEET, tone, [0, 0.2, 0]),
          pixelPart(TWIST, tone, [0.28, 0.2, 0]),
          pixelPart(TWIST, tone, [-0.28, 0.2, 0]),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
  ],
};

export const halloween = pixelScene(halloweenSubject);

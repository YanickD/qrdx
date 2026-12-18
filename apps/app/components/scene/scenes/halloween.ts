import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Halloween pumpkins: a great pumpkin seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family, and the
 * pumpkin's ten lobes run out from its stalk light and deep by turns, on
 * the dark modules and the light ones alike, to a scalloped edge; a green
 * stalk stands in the hollow at the middle with a leaf beside it. Small
 * pumpkins and cauldrons stand over blocks of four dark modules and
 * ghosts over blocks of four light ones, bats fly over them, candles and
 * sweets lie between, and a carved pumpkin sits in each finder eye. At an
 * angle the great pumpkin stands as a round dome ribbed in two oranges
 * (see pixel-kit.ts). No figures.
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
    pumpkinWall: 0xe8_74_14,
    pumpkinDeep: 0xc8_58_0a,
    hollow: 0xf0_c0_70,
    pumpkinPale: 0xff_d8_a4,
    rib: 0x5a_22_06,
    ribPale: 0xff_a8_50,
    stalk: 0xb0_e0_80,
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
  moss: palette([0x1e_38_1a, 0x30_50_20, 0x48_60_22], 0x18_2e_14, 0xc0_cc_a4),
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
/** A leaf lying out from its stem end, along the diagonal. */
const leafPoints = (long: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const f = i / 16;
    const a = f * Math.PI * 2;
    const along = (0.5 - 0.5 * Math.cos(a)) * long;
    const across = Math.sin(a) * long * 0.3 * (1 + 0.15 * Math.sin(a * 5));
    return [
      (along - across) * Math.SQRT1_2,
      (along + across) * Math.SQRT1_2,
    ] as [number, number];
  });
const RIBS = 5;
/** Which of the pumpkin's ten lobes an angle lies in, and where that lobe starts. */
const lobeOf = (theta: number) =>
  Math.floor((theta * RIBS - 0.3 + Math.PI / 2) / Math.PI);
const lobeStart = (k: number) => (k * Math.PI - Math.PI / 2 + 0.3) / RIBS;

export const halloweenSubject: PixelSubject = {
  id: "halloween",
  palettes: PALETTES,
  lift: 0.96,
  side: 0.8,
  motif: batShape(0.34),
  slots: {
    pumpkinWall: "free",
    pumpkinDeep: "free",
    hollow: "pale",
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
        const deep = ((lobeOf(theta) % 2) + 2) % 2 === 1;
        return {
          h:
            1.4 +
            height * (1 - (r / radius) ** 2.6) * (0.9 + 0.1 * rib) +
            wobble,
          inside: true,
          peak: 0.3,
          t: (deep ? 0.3 : 0.75) + 0.25 * rib,
          v: (deep ? 0.6 : 0.82) + 0.18 * rib,
          wall: deep ? "pumpkinDeep" : "pumpkinWall",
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
    const stalk = Math.max(1.5, size * 0.055);
    return [
      // The pumpkin's pale orange on its light modules, lobed at the ribs
      {
        at: [0, 0],
        light: "pumpkinPale",
        outline: Array.from({ length: RIBS * 16 }, (_, n) => {
          const theta = (n / (RIBS * 16)) * Math.PI * 2;
          const r =
            radius *
            (0.88 + 0.12 * Math.abs(Math.cos(theta * RIBS - 0.3)) ** 0.6);
          return [Math.cos(theta) * r, -Math.sin(theta) * r] as const;
        }),
      },
      // Every other lobe a deeper orange, so the ribs run out from the stalk
      ...Array.from({ length: RIBS }, (_, k) => ({
        at: [0, 0] as const,
        light: "ribPale",
        outline: [
          [0, 0] as [number, number],
          ...Array.from({ length: 9 }, (_unused, n) => {
            const theta =
              lobeStart(k * 2 + 1) + (n / 8) * (lobeStart(1) - lobeStart(0));
            const r =
              radius *
              (0.88 + 0.12 * Math.abs(Math.cos(theta * RIBS - 0.3)) ** 0.6);
            return [Math.cos(theta) * r, -Math.sin(theta) * r] as [
              number,
              number,
            ];
          }),
        ],
      })),
      // The hollow round the stalk, a leaf beside it, and the stalk standing up
      {
        at: [0, 0],
        dark: "rib",
        light: "hollow",
        outline: discPoints(stalk * 1.5, 14),
      },
      {
        at: [stalk * 1.2, -stalk * 1.1],
        dark: "stalkDeep",
        light: "stalk",
        outline: leafPoints(Math.max(2.6, size * 0.1)),
      },
      {
        at: [0, 0],
        dark: "stalkDeep",
        light: "stalk",
        outline: discPoints(stalk * 0.8, 8),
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

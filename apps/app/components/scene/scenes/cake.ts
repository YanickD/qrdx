import * as THREE from "three";
import {
  discPoints,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Celebration cake: three round tiers seen from above, drawn with the
 * code's own modules. Every dark module is a tile of glaze in one family,
 * lighter on each higher tier; the light modules on the cake are its
 * icing, and a piped ring runs round each tier's edge. On top stand
 * berries, sugar pearls and candles, with strawberries over blocks of four
 * dark modules; macarons stand on the cloth round the cake and a small
 * iced cake with a cherry sits in each finder eye. At an angle the tiers
 * stand one on another with fondant sides (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  fondant: number,
  icing: number,
  berry: number,
  macarons: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    fondant,
    icing,
    pipe: 0xff_f4_e0,
    pipeDeep: family[2],
    stand: 0xe8_e0_d0,
    standDeep: 0x6a_60_56,
    standWall: 0xc8_bc_a8,
    berry,
    berryBig: berry,
    berryLeaf: 0x1e_5a_22,
    pearl: 0xff_e0_a0,
    candle: 0xff_f0_f4,
    flame: 0xff_d0_3a,
    mac0: macarons[0],
    mac1: macarons[1],
    mac2: macarons[2],
    macPale0: macarons[0],
    macPale1: macarons[1],
    macPale2: macarons[2],
    four: family[1],
    fourIcing: berry,
    cherry: 0xa8_14_24,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  chocolate: palette(
    [0x3a_1e_12, 0x6a_34_18, 0x8a_52_22],
    0x30_18_0e,
    0xd8_c4_b0,
    0xf8_c8_d0,
    0xff_dc_e0,
    0xc8_1e_3a,
    [0xd0_3a_6a, 0x4a_8a_3a, 0xc8_8a_10],
  ),
  berry: palette(
    [0x5a_12_28, 0x8e_1c_3a, 0xa8_3a_4a],
    0x4a_0e_20,
    0xdc_b4_bc,
    0xff_ee_d8,
    0xff_f0_dc,
    0xb8_14_4a,
    [0xc0_2a_5a, 0x6a_3a_b0, 0xc8_7a_10],
  ),
  blueberry: palette(
    [0x1e_24_58, 0x34_38_8a, 0x5a_4a_9a],
    0x18_1c_48,
    0xbc_bc_dc,
    0xdc_d8_fa,
    0xe6_e2_ff,
    0x3a_3a_b0,
    [0x4a_5a_d0, 0xc0_3a_8a, 0x0e_86_96],
  ),
  pistachio: palette(
    [0x24_48_2a, 0x3e_6a_2e, 0x6e_82_30],
    0x1c_3a_22,
    0xc0_cc_a8,
    0xdc_ee_c8,
    0xe8_f6_d8,
    0xc8_24_4a,
    [0x5a_9a_2a, 0xd0_3a_6a, 0xc8_8a_10],
  ),
  caramel: palette(
    [0x6a_34_08, 0x9a_5a_0c, 0xb0_7a_1a],
    0x56_2a_06,
    0xdc_c8_a0,
    0xff_e8_c0,
    0xff_f0_d0,
    0xb8_2a_1e,
    [0xc8_7a_10, 0x8a_4a_1a, 0xc8_3a_3a],
  ),
  plum: palette(
    [0x3e_1a_4a, 0x66_24_6a, 0x8a_34_66],
    0x32_14_3e,
    0xd0_b8_d0,
    0xf0_d4_f4,
    0xf8_e2_fa,
    0xa8_1e_6a,
    [0x9a_3a_c0, 0xd0_3a_6a, 0xc8_8a_10],
  ),
};

const BERRY = new THREE.IcosahedronGeometry(0.4, 0);
const PEARL = new THREE.IcosahedronGeometry(0.24, 0);
const CANDLE = new THREE.CylinderGeometry(0.13, 0.13, 1.7, 6);
const FLAME = new THREE.ConeGeometry(0.17, 0.5, 6);
const STRAWBERRY = new THREE.ConeGeometry(0.86, 1.5, 7).rotateX(Math.PI);
const HULL = new THREE.CylinderGeometry(0.5, 0.3, 0.16, 5);
const MACARON = new THREE.CylinderGeometry(0.9, 0.9, 0.3, 12);
const FILLING = new THREE.CylinderGeometry(0.8, 0.8, 0.16, 12);
const FOUR = new THREE.BoxGeometry(2.7, 1.5, 2.7);
const FOUR_ICING = new THREE.BoxGeometry(2.86, 0.4, 2.86);
const CHERRY = new THREE.IcosahedronGeometry(0.6, 1);

/** A small iced cake with a cherry, filling a finder eye's middle. */
function petitFour(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(FOUR, m.four as THREE.Material, [0, 0.75, 0]),
    pixelPart(FOUR_ICING, m.fourIcing as THREE.Material, [0, 1.6, 0]),
    pixelPart(CHERRY, m.cherry as THREE.Material, [0, 2.3, 0]),
  );
  return group;
}

/** A stack of three macarons over a block of four modules. */
const macarons =
  (slots: readonly [string, string, string], filling: string) =>
  (m: PixelMaterials, rand: () => number) => {
    const group = new THREE.Group();
    const first = Math.floor(rand() * 3);
    for (let i = 0; i < 3; i++) {
      const y = i * 0.76;
      const shell = m[slots[(first + i) % 3] as string] as THREE.Material;
      group.add(
        pixelPart(MACARON, shell, [0, y + 0.15, 0]),
        pixelPart(FILLING, m[filling] as THREE.Material, [0, y + 0.38, 0]),
        pixelPart(MACARON, shell, [0, y + 0.61, 0]),
      );
    }
    return group;
  };

/** A ring of piped shells: a round edge of small lobes, each about `lobe` wide. */
const scallops = (radius: number, lobe: number) => {
  const lobes = Math.max(8, Math.round((radius * Math.PI) / lobe / 2));
  return Array.from({ length: lobes * 6 }, (_, i) => {
    const a = (i / (lobes * 6)) * Math.PI * 2;
    const r = radius - lobe * 0.5 * (1 - Math.abs(Math.sin((a * lobes) / 2)));
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
};

/** The cake's reach, its tiers' edges (from the top) and its height for a code's size. */
const reach = (size: number) => (size / 2) * 0.62;
const TIERS = [0.4, 0.7, 1] as const;
const cakeHeight = (size: number) => size * 0.42;
const standWidth = (size: number) => Math.max(1.4, size * 0.045);

export const cakeSubject: PixelSubject = {
  id: "cake",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [0, 0.3],
    [0.22, 0.08],
    [0.14, -0.22],
    [-0.14, -0.22],
    [-0.22, 0.08],
  ],
  slots: {
    fondant: "free",
    icing: "pale",
    pipe: "pale",
    pipeDeep: "bright",
    stand: "pale",
    standDeep: "bright",
    standWall: "free",
    berry: "dark",
    berryBig: "bright",
    berryLeaf: "base",
    pearl: "light",
    candle: "pale",
    flame: "pale",
    mac0: "bright",
    mac1: "bright",
    mac2: "bright",
    macPale0: "pale",
    macPale1: "pale",
    macPale2: "pale",
    four: "base",
    fourIcing: "base",
    cherry: "base",
  },
  plan: (size) => {
    const radius = reach(size);
    const height = cakeHeight(size);
    const stand = standWidth(size);
    return ({ r }) => {
      for (const [k, edge] of TIERS.entries()) {
        if (r <= radius * edge) {
          return {
            h: 0.6 + (height * (TIERS.length - k)) / TIERS.length,
            inside: true,
            peak: 0.07,
            // The glaze, lighter on each higher tier
            t: 1 - k * 0.42,
            v: 1 - k * 0.18,
            wall: "fondant",
            zone: k === 0 ? "top" : "tier",
          };
        }
      }
      // The stand's edge under the cake
      if (r <= radius + stand) {
        return {
          h: 0.6,
          inside: true,
          peak: 0.05,
          t: 0,
          v: 0.6,
          wall: "standWall",
          zone: "stand",
        };
      }
      // The cloth, deeper in the cake's shadow
      return { h: 0.14, t: 0.04, v: r < radius * 1.5 ? 0.46 : 0.6 };
    };
  },
  inlays: (size) => {
    const radius = reach(size);
    const pipe = Math.max(0.7, size * 0.026);
    return [
      // The stand's edge, unbroken round the cake
      {
        at: [0, 0],
        dark: "standDeep",
        light: "stand",
        outline: discPoints(radius + standWidth(size), 40),
        hole: discPoints(radius, 40),
      },
      // The icing, where the cake's modules are light
      { at: [0, 0], light: "icing", outline: discPoints(radius, 40) },
      // A piped ring round each tier's edge
      ...TIERS.map((edge) => ({
        at: [0, 0] as const,
        dark: "pipeDeep",
        light: "pipe",
        outline: scallops(radius * edge + pipe * 0.4, pipe * 0.5),
        hole: discPoints(radius * edge - pipe, 40),
      })),
    ];
  },
  eyePiece: petitFour,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "tier",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(STRAWBERRY, m.berryBig as THREE.Material, [0, 0.75, 0]),
          pixelPart(HULL, m.berryLeaf as THREE.Material, [0, 1.56, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(3, Math.round(size * 0.1)),
      make: macarons(["mac0", "mac1", "mac2"], "pipeDeep"),
    },
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(3, Math.round(size * 0.12)),
      make: macarons(["macPale0", "macPale1", "macPale2"], "pipe"),
    },
    {
      on: "dark",
      where: "inside",
      share: 1,
      make: (m) => pixelPart(BERRY, m.berry as THREE.Material, [0, 0.3, 0]),
    },
    {
      on: "light",
      where: "inside",
      share: 0.5,
      make: (m) => pixelPart(PEARL, m.pearl as THREE.Material, [0, 0.2, 0]),
    },
    {
      on: "light",
      where: "inside",
      zone: "top",
      share: 0,
      count: (size) => Math.max(5, Math.round(size * 0.24)),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(CANDLE, m.candle as THREE.Material, [0, 0.85, 0]),
          pixelPart(FLAME, m.flame as THREE.Material, [0, 1.98, 0]),
        );
        return group;
      },
    },
  ],
};

export const cake = pixelScene(cakeSubject);

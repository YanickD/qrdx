import * as THREE from "three";
import { finderOrigins } from "../qr-layout";
import {
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Pixel lotus: a pond seen from above, drawn with the code's own modules.
 * Every dark module is a tile of water in one family of teals, with rings
 * spreading from the lily pads, which are the family's green end and stand
 * a little higher. A large lotus lies open on the middle pad, toned by
 * each module it crosses; open flowers stand on stems over blocks of
 * modules of one tone, with buds and small fish between, and a lotus in
 * bloom sits in each finder eye (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  petal: number,
  bloom: number,
  fish: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    petal,
    heart: 0xff_cc_3a,
    bud: bloom,
    fish,
    pad: family[2],
    bloom,
    seed: 0x8a_62_08,
    open: petal,
    openHeart: 0xff_cc_3a,
    openStem: 0xc4_e0_b4,
    deep: bloom,
    deepHeart: 0xc8_86_08,
    stem: 0x1e_5a_32,
    lotusLight: petal,
    lotusDark: bloom,
    innerLight: 0xff_dc_e6,
    innerDark: 0xd8_3a_4a,
    heartLight: 0xff_cc_3a,
    heartDark: 0xc8_86_08,
    reed: 0x2a_6a_2a,
    reedHead: 0x5a_32_14,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  teal: palette(
    [0x14_4e_72, 0x12_70_7a, 0x2e_86_52],
    0x0e_46_56,
    0xa8_c8_c6,
    0xff_a4_c4,
    0xc0_24_6e,
    0xe0_52_14,
  ),
  jade: palette(
    [0x16_5c_58, 0x1c_78_56, 0x56_8e_2c],
    0x10_4a_3c,
    0xb0_cc_b0,
    0xff_b4_cc,
    0xb8_2a_5a,
    0xe0_52_14,
  ),
  lagoon: palette(
    [0x1c_3c_8a, 0x16_5e_9a, 0x12_82_8a],
    0x14_30_6a,
    0xa8_bc_dc,
    0xff_b4_a4,
    0xc8_3a_3a,
    0xd8_8a_0a,
  ),
  dusk: palette(
    [0x3a_2c_7a, 0x4a_3e_96, 0x2e_62_9a],
    0x2a_20_5e,
    0xc0_b8_dc,
    0xff_b0_d8,
    0xb8_2a_8a,
    0xe0_62_3a,
  ),
  moss: palette(
    [0x2a_52_3e, 0x48_66_2a, 0x7a_7a_1e],
    0x20_40_2a,
    0xc4_c8_9c,
    0xff_c8_a0,
    0xb8_4a_1e,
    0xc8_3a_2a,
  ),
  ink: palette(
    [0x1a_22_34, 0x22_32_4a, 0x2a_4a_5e],
    0x12_18_28,
    0xb8_bc_c8,
    0xff_9c_b8,
    0xc0_24_6e,
    0xe0_52_14,
  ),
};

const PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.12, 0.07, 0.25);
const HEART = new THREE.IcosahedronGeometry(0.1, 0);
const BUD = new THREE.OctahedronGeometry(1, 0).scale(0.22, 0.4, 0.22);
const FISH = new THREE.OctahedronGeometry(1, 0).scale(0.15, 0.08, 0.3);
const TAIL = new THREE.OctahedronGeometry(1, 0).scale(0.15, 0.04, 0.1);
const PAD = new THREE.CylinderGeometry(1.45, 1.45, 0.2, 10);
const BIG_PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.34, 0.16, 0.68);
const SEED = new THREE.IcosahedronGeometry(0.3, 0);
const WIDE_PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.24, 0.1, 0.44);
const WIDE_HEART = new THREE.IcosahedronGeometry(0.2, 0);
const REED_HEAD = new THREE.CylinderGeometry(0.15, 0.15, 1.1, 6);
const REED_BLADE = new THREE.BoxGeometry(0.07, 1, 0.2);

/** A ring of petals round the origin, their tips lifted. */
function petals(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
  at: number,
  y: number,
  lift: number,
  turn = 0,
): THREE.Object3D[] {
  return Array.from({ length: count }, (_, i) => {
    const a = turn + (i / count) * Math.PI * 2;
    const petal = pixelPart(geometry, material, [
      Math.sin(a) * at,
      y,
      Math.cos(a) * at,
    ]);
    petal.rotation.order = "YXZ";
    petal.rotation.y = a;
    petal.rotation.x = -lift;
    return petal;
  });
}

/** A lotus in bloom on its pad, filling a finder eye's middle. */
function bloom(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const tone = m.bloom as THREE.Material;
  group.add(
    pixelPart(PAD, m.pad as THREE.Material, [0, 0.1, 0]),
    ...petals(BIG_PETAL, tone, 8, 0.7, 0.5, 0.3),
    ...petals(BIG_PETAL, tone, 6, 0.4, 0.9, 0.8, Math.PI / 6),
    pixelPart(SEED, m.seed as THREE.Material, [0, 1.2, 0]),
  );
  return group;
}

/** An open flower a module and a half across, for a block of four modules. */
const open =
  (tone: string, heart: string) => (m: PixelMaterials, rand: () => number) => {
    const group = new THREE.Group();
    const petal = m[tone] as THREE.Material;
    group.add(
      ...petals(WIDE_PETAL, petal, 8, 0.46, 0.1, 0.25, rand() * 6),
      ...petals(WIDE_PETAL, petal, 6, 0.26, 0.3, 0.8, rand() * 6),
      pixelPart(WIDE_HEART, m[heart] as THREE.Material, [0, 0.46, 0]),
    );
    return group;
  };

/** A star of petals: `count` tips at `outer`, turned by `turn`. */
const rosette = (count: number, outer: number, inner: number, turn: number) =>
  Array.from({ length: count * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = turn + (i * Math.PI) / count;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });

/** The big pad's reach at the pond's middle, for a code's size. */
const middlePad = (size: number) => size * 0.2;

export const lotusSubject: PixelSubject = {
  id: "lotus-pixel",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 38, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.32],
    [0.2, 0],
    [0, -0.2],
    [-0.2, 0],
  ],
  slots: {
    petal: "light",
    heart: "light",
    bud: "dark",
    fish: "dark",
    pad: "base",
    bloom: "base",
    seed: "base",
    open: "pale",
    openHeart: "pale",
    openStem: "pale",
    deep: "bright",
    deepHeart: "bright",
    stem: "base",
    lotusLight: "pale",
    lotusDark: "bright",
    innerLight: "pale",
    innerDark: "bright",
    heartLight: "pale",
    heartDark: "bright",
    reed: "base",
    reedHead: "base",
  },
  plan: (size, rand) => {
    const half = size / 2;
    // Lily pads: a large one in the middle, smaller ones round it, each with
    // its notch, clear of the finder eyes and of each other
    const pads: { notch: number; r: number; x: number; z: number }[] = [
      { notch: rand() * Math.PI * 2, r: middlePad(size), x: 0, z: 0 },
    ];
    const eyes = finderOrigins(size).map((o) => [
      o.x + 3.5 - half,
      o.y + 3.5 - half,
    ]);
    const want = 8;
    for (let i = 0; i < 600 && pads.length < want; i++) {
      const r = size * (0.062 + 0.03 * rand());
      const x = (rand() * 2 - 1) * (half - r - 0.5);
      const z = (rand() * 2 - 1) * (half - r - 0.5);
      const clear =
        eyes.every(([ex, ez]) => Math.hypot(x - ex, z - ez) > r + 5.4) &&
        pads.every((p) => Math.hypot(x - p.x, z - p.z) > r + p.r + 1.4);
      if (clear) pads.push({ notch: rand() * Math.PI * 2, r, x, z });
    }
    return ({ dx, dz }) => {
      let nearest = Number.POSITIVE_INFINITY;
      for (const pad of pads) {
        const d = Math.hypot(dx - pad.x, dz - pad.z);
        const a = Math.atan2(dz - pad.z, dx - pad.x) - pad.notch;
        const inNotch =
          d > pad.r * 0.45 &&
          Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.26;
        if (d <= pad.r && !inNotch) {
          const f = d / pad.r;
          // A pad: the family's green end, its rim a shade deeper; every
          // other pad stands higher out of the water
          return {
            h: pads.indexOf(pad) % 2 === 1 ? 1.7 : 0.7,
            inside: true,
            t: 0.86 + 0.14 * f,
            v: f > 0.78 ? 0.78 : 1,
          };
        }
        nearest = Math.min(nearest, d - pad.r);
      }
      // Water, deep, with rings spreading from the pads
      const ring = 0.5 + 0.5 * Math.sin(nearest * 1.7);
      // Reeds stand in the free corner and on the far bank
      const reedy =
        Math.hypot(dx - half * 0.78, dz - half * 0.78) < size * 0.13 ||
        Math.hypot(dx + half * 0.1, dz + half * 0.86) < size * 0.11;
      return {
        zone: reedy ? "reeds" : undefined,
        h: 0.14 + 0.06 * ring,
        t: 0.08 + 0.22 * ring,
        v: 0.5 + 0.16 * ring,
      };
    };
  },
  inlays: (size) => {
    const reach = size * 0.135;
    return [
      // The lotus stands open over the middle pad: two cups of petals
      // rising outwards and its heart, on a stalk
      {
        at: [0, 0],
        dark: "lotusDark",
        light: "lotusLight",
        outline: rosette(8, reach, reach * 0.56, 0),
        height: (r) => 1.7 + 1.5 * (r / reach) ** 1.6,
        post: "stem",
      },
      {
        at: [0, 0],
        dark: "innerDark",
        light: "innerLight",
        outline: rosette(8, reach * 0.62, reach * 0.34, Math.PI / 8),
        height: (r) => 2.1 + 2.4 * (r / reach) ** 1.3,
      },
      {
        at: [0, 0],
        dark: "heartDark",
        light: "heartLight",
        outline: rosette(8, reach * 0.24, reach * 0.2, 0),
        height: () => 2.5,
      },
    ];
  },
  eyePiece: bloom,
  things: [
    {
      on: "light",
      where: "any",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      rise: { by: (size) => 4.2 * (size / 29) ** 0.6, slot: "openStem" },
      make: open("open", "openHeart"),
    },
    {
      on: "dark",
      where: "any",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.17),
      rise: { by: (size) => 3.4 * (size / 29) ** 0.6, slot: "stem" },
      make: open("deep", "deepHeart"),
    },
    {
      on: "light",
      where: "any",
      share: 0.8,
      rise: { by: () => 3, slot: "openStem" },
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m.petal as THREE.Material;
        group.add(
          ...petals(PETAL, tone, 7, 0.22, 0.07, 0.3, rand() * 6),
          ...petals(PETAL, tone, 5, 0.12, 0.16, 0.8, rand() * 6),
          pixelPart(HEART, m.heart as THREE.Material, [0, 0.26, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "inside",
      share: 1,
      rise: { by: () => 3.8, slot: "stem" },
      make: (m) => pixelPart(BUD, m.bud as THREE.Material, [0, 0.4, 0]),
    },
    {
      on: "dark",
      where: "outside",
      zone: "reeds",
      share: 0,
      count: (size) => Math.round(size * 0.45),
      make: (m, rand) => {
        const group = new THREE.Group();
        const tall = 3.6 + rand() * 2.2;
        const blade = pixelPart(REED_BLADE, m.reed as THREE.Material, [
          0.12,
          tall * 0.3,
          0,
        ]);
        blade.scale.y = tall * 0.6;
        group.add(
          pixelPart(
            new THREE.CylinderGeometry(0.06, 0.08, tall, 5),
            m.reed as THREE.Material,
            [0, tall / 2, 0],
          ),
          pixelPart(REED_HEAD, m.reedHead as THREE.Material, [0, tall, 0]),
          blade,
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 0.4,
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m.fish as THREE.Material;
        group.add(
          pixelPart(FISH, tone, [0, 0.08, 0.06]),
          pixelPart(TAIL, tone, [0, 0.07, -0.33]),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
  ],
};

export const lotusPixel = pixelScene(lotusSubject);

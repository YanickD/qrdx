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
 * Holi colours: brass plates heaped with coloured powder seen from above,
 * drawn with the code's own modules. Every dark module is a tile in one
 * family, lighter at each heap's top; the light modules on a heap carry a
 * pale tint of its powder, each plate has an unbroken brass rim, and pale
 * splashes of colour lie on the floor between them. Water balloons and
 * pails stand round the plates, puffs of colour hang over them, and a
 * heap on a plate sits in each finder eye. At an angle the heaps stand as
 * cones, each with sides in its own powder's colour (see pixel-kit.ts).
 */

const POWDERS = [
  0xe0_30_7a, 0xf8_c0_20, 0x3a_a8_3a, 0x2a_6a_e0, 0xf0_7a_1a, 0x8a_3a_d0,
] as const;
const PASTELS = [
  0xff_c0_dc, 0xff_ec_a0, 0xc4_f0_c0, 0xc0_d8_ff, 0xff_d4_b0, 0xe0_c8_ff,
] as const;

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    ...Object.fromEntries(POWDERS.map((hex, i) => [`powder${i}`, hex])),
    ...Object.fromEntries(PASTELS.map((hex, i) => [`pale${i}`, hex])),
    ...Object.fromEntries(POWDERS.map((hex, i) => [`deep${i}`, hex])),
    ...Object.fromEntries(POWDERS.map((hex, i) => [`puff${i}`, hex])),
    brass: 0xf0_d4_80,
    brassDeep: 0x9a_6a_0e,
    brassWall: 0xc8_9a_2a,
    string: 0xe8_e0_d0,
    pail: 0x5a_62_70,
    eyePlate: 0x7a_52_0c,
    eye0: 0xb0_1e_5a,
    eye1: 0x1e_4a_a0,
    eye2: 0x1e_6a_2a,
    dab0: 0xe0_30_7a,
    dab1: 0x2a_6a_e0,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  gulal: palette([0x5a_0e_3e, 0x9a_1a_5a, 0xb8_3a_6a], 0x4a_0c_32, 0xe0_b8_cc),
  sunshine: palette(
    [0x6a_32_06, 0xa0_56_0a, 0xb0_80_0e],
    0x58_28_04,
    0xe0_cc_a0,
  ),
  teal: palette([0x0e_42_50, 0x0e_64_68, 0x1e_82_66], 0x0c_36_42, 0xa8_cc_c8),
  violet: palette([0x34_18_6a, 0x5a_2a_9a, 0x7a_3a_b0], 0x2a_12_56, 0xcc_bc_e0),
  indigo: palette([0x1a_20_5a, 0x2a_34_8a, 0x3a_52_a0], 0x14_1a_48, 0xb8_c0_dc),
  leaf: palette([0x1c_4a_24, 0x2e_6a_28, 0x5e_8a_22], 0x16_3c_1c, 0xb8_cc_a8),
};

/** A splash: a blob of uneven points, the same for a given `seed`. */
const splash = (reach: number, seed: number) =>
  Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const wave = Math.sin(seed * 7.3 + i * 2.1) * 0.5 + 0.5;
    const r = reach * (i % 2 === 0 ? 0.74 + 0.26 * wave : 0.4 + 0.2 * wave);
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });

const BALLOON = new THREE.IcosahedronGeometry(0.88, 1).scale(1, 1.1, 1);
const KNOT = new THREE.ConeGeometry(0.16, 0.3, 5);
const PUFF = new THREE.IcosahedronGeometry(0.4, 0);
const DAB = flatShape(splash(0.46, 1), 0.05);
const PAIL = new THREE.CylinderGeometry(0.9, 0.7, 1.5, 10);
const WATER = new THREE.CylinderGeometry(0.78, 0.78, 0.06, 10);
const EYE_PLATE = new THREE.CylinderGeometry(1.44, 1.1, 0.5, 12);
const EYE_HEAP = new THREE.ConeGeometry(1.2, 2.3, 9);

/** A plate heaped with powder, filling a finder eye's middle. */
function plate(m: PixelMaterials, index: number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_PLATE, m.eyePlate as THREE.Material, [0, 0.25, 0]),
    pixelPart(EYE_HEAP, m[`eye${index % 3}`] as THREE.Material, [0, 1.65, 0]),
  );
  return group;
}

/** The heaps: a tall one in the middle and five round it, each with its powder. */
const heapsOf = (size: number) => {
  const half = size / 2;
  const heaps = [{ h: size * 0.36, powder: 0, r: half * 0.27, x: 0, z: 0 }];
  for (let i = 0; i < 5; i++) {
    const a = 0.94 + (i / 5) * Math.PI * 2;
    heaps.push({
      h: size * 0.2,
      powder: i + 1,
      r: half * 0.15,
      x: Math.cos(a) * half * 0.5,
      z: Math.sin(a) * half * 0.5,
    });
  }
  return heaps;
};
const plateWidth = (size: number) => Math.max(1, size * 0.034);

export const holiSubject: PixelSubject = {
  id: "holi",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [0, 0.3],
    [0.26, 0.1],
    [0.16, -0.22],
    [-0.16, -0.22],
    [-0.26, 0.1],
  ],
  slots: {
    ...Object.fromEntries(POWDERS.map((_, i) => [`powder${i}`, "free"])),
    ...Object.fromEntries(POWDERS.map((_, i) => [`pale${i}`, "pale"])),
    ...Object.fromEntries(POWDERS.map((_, i) => [`deep${i}`, "bright"])),
    ...Object.fromEntries(POWDERS.map((_, i) => [`puff${i}`, "light"])),
    eye0: "base",
    eye1: "base",
    eye2: "base",
    dab0: "dark",
    dab1: "dark",
    brass: "pale",
    brassDeep: "bright",
    brassWall: "free",
    string: "pale",
    pail: "bright",
    eyePlate: "base",
  } as PixelSubject["slots"],
  plan: (size) => {
    const heaps = heapsOf(size);
    const rim = plateWidth(size);
    return ({ dx, dz, r, x, y }) => {
      for (const heap of heaps) {
        const d = Math.hypot(dx - heap.x, dz - heap.z);
        if (d <= heap.r) {
          const f = 1 - d / heap.r;
          const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.18;
          // A heap of powder: a cone, lighter towards its top
          return {
            h: 0.9 + heap.h * f ** 1.1 + wobble,
            inside: true,
            peak: 0.35,
            t: 0.3 + 0.7 * f,
            v: 0.62 + 0.38 * f,
            wall: `powder${heap.powder}`,
          };
        }
        if (d <= heap.r + rim) {
          // Its plate's rim
          return {
            h: 0.7,
            inside: true,
            peak: 0.1,
            t: 0.1,
            v: 0.6,
            wall: "brassWall",
          };
        }
      }
      // The floor round the plates
      return { h: 0.14, t: 0.04, v: r < (size / 2) * 0.76 ? 0.46 : 0.58 };
    };
  },
  inlays: (size) => {
    const half = size / 2;
    const heaps = heapsOf(size);
    const rim = plateWidth(size);
    const splashes: PixelInlay[] = Array.from({ length: 5 }, (_, i) => {
      // Between the outer plates, and a larger one in the free corner
      const a = 0.94 + ((i + 0.5) / 5) * Math.PI * 2;
      return {
        at: [Math.cos(a) * half * 0.6, Math.sin(a) * half * 0.6],
        light: `pale${(i + 3) % 6}`,
        outline: splash(half * 0.13, i),
      };
    });
    splashes.push({
      at: [half * 0.66, half * 0.66],
      light: "pale5",
      outline: splash(half * 0.2, 9),
    });
    return [
      ...splashes,
      ...heaps.flatMap((heap): PixelInlay[] => [
        {
          at: [heap.x, heap.z],
          dark: "brassDeep",
          light: "brass",
          outline: discPoints(heap.r + rim, 28),
          hole: discPoints(heap.r, 28),
        },
        {
          at: [heap.x, heap.z],
          light: `pale${heap.powder}`,
          outline: discPoints(heap.r, 28),
        },
      ]),
    ];
  },
  eyePiece: plate,
  things: [
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.17),
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m[`deep${Math.floor(rand() * 6)}`] as THREE.Material;
        group.add(
          pixelPart(BALLOON, tone, [0, 0.92, 0]),
          pixelPart(KNOT, tone, [0, 1.98, 0]),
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
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m[`pale${Math.floor(rand() * 6)}`] as THREE.Material;
        group.add(
          pixelPart(BALLOON, tone, [0, 0.92, 0]),
          pixelPart(KNOT, tone, [0, 1.98, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(2, Math.round(size * 0.05)),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(PAIL, m.pail as THREE.Material, [0, 0.75, 0]),
          pixelPart(
            WATER,
            m[`deep${Math.floor(rand() * 6)}`] as THREE.Material,
            [0, 1.52, 0],
          ),
        );
        return group;
      },
    },
    {
      on: "light",
      where: "any",
      share: 1,
      rise: { by: (size) => 2.4 * (size / 29) ** 0.6, slot: "string" },
      make: (m, rand) =>
        pixelPart(PUFF, m[`puff${Math.floor(rand() * 6)}`] as THREE.Material),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.8,
      make: (m, rand) => {
        const dab = pixelPart(
          DAB,
          m[`dab${Math.floor(rand() * 2)}`] as THREE.Material,
          [0, 0.02, 0],
        );
        dab.rotation.y = rand() * Math.PI * 2;
        return dab;
      },
    },
  ],
};

export const holi = pixelScene(holiSubject);

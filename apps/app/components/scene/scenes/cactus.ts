import * as THREE from "three";
import {
  discPoints,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Cactus garden: terracotta pots on gravel seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family (desert
 * browns by default). A saguaro stands in the wide bowl in the middle and
 * round barrel cacti in the pots about it, each a ribbed star toned by the
 * modules it crosses inside the ring of its pot; flowers sit on the
 * cacti, pebbles and seedlings lie on the gravel, and a small potted
 * cactus stands in each finder eye. At an angle the saguaro is a tall
 * column with its arms up and the barrels are domes (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  flower: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    ribDark: 0x12_46_20,
    ribLight: 0xd4_f2_c8,
    grooveDark: 0x0c_30_18,
    grooveLight: 0xe4_f6_d8,
    cactusWall: 0x2e_8a_42,
    potDark: 0x6a_2e_12,
    potLight: 0xfa_d6_bc,
    potWall: 0xc8_62_32,
    soilLight: 0xf2_e4_d0,
    flower: flower[0],
    flowerDeep: flower[1],
    flowerHeart: 0xff_d0_3a,
    flowerDeepHeart: 0xd8_9a_0a,
    pebble: 0xc8_c0_b4,
    sprout: 0x4a_9a_3a,
    eyePot: 0x9a_44_1c,
    eyeCactus: 0x1e_62_2e,
    eyeFlower: 0xa8_1e_5a,
  },
});

const PINK: [number, number] = [0xff_7a_b0, 0xd8_2a_7a];
const GOLD: [number, number] = [0xff_c4_3a, 0xd0_7a_0a];

const PALETTES: Record<string, PixelPalette> = {
  desert: palette(
    [0x4a_22_10, 0x96_4a_1c, 0xb0_78_2a],
    0x44_1e_0e,
    0xdc_c4_a4,
    PINK,
  ),
  sage: palette(
    [0x1e_3a_2a, 0x34_60_3e, 0x5e_7e_3a],
    0x1a_32_24,
    0xbc_cc_b4,
    PINK,
  ),
  sunset: palette(
    [0x52_16_22, 0xa0_2a_3a, 0xb8_52_3a],
    0x4a_12_1e,
    0xe0_bc_b8,
    GOLD,
  ),
  dusk: palette(
    [0x2e_1a_52, 0x52_2c_7e, 0x70_40_8a],
    0x26_14_44,
    0xc8_b8_d8,
    GOLD,
  ),
  slate: palette(
    [0x1c_2a_3c, 0x2c_44_5c, 0x3a_62_72],
    0x16_22_30,
    0xb8_c4_cc,
    PINK,
  ),
  coal: palette(
    [0x24_1e_1c, 0x3e_32_2c, 0x5e_48_38],
    0x1e_18_16,
    0xc6_c0_ba,
    PINK,
  ),
};

const PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.12, 0.08, 0.24);
const HEART = new THREE.IcosahedronGeometry(0.11, 0);
const PEBBLE = new THREE.IcosahedronGeometry(0.3, 0).scale(1.2, 0.5, 0.9);
const SPROUT = new THREE.IcosahedronGeometry(0.3, 0).scale(1, 1.3, 1);
const EYE_POT = new THREE.CylinderGeometry(1.4, 1.05, 1.3, 10);
const EYE_RIM = new THREE.CylinderGeometry(1.45, 1.45, 0.3, 10);
const EYE_CACTUS = new THREE.IcosahedronGeometry(1.12, 1).scale(1, 1.1, 1);
const EYE_RIB = new THREE.TorusGeometry(1.14, 0.08, 4, 14);
const EYE_FLOWER = new THREE.IcosahedronGeometry(0.34, 0).scale(1, 0.6, 1);

/** A round cactus in its pot, in flower, filling the eye's middle. */
function pottedCactus(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_POT, m.eyePot as THREE.Material, [0, 0.65, 0]),
    pixelPart(EYE_RIM, m.eyePot as THREE.Material, [0, 1.3, 0]),
    pixelPart(EYE_CACTUS, m.eyeCactus as THREE.Material, [0, 2.3, 0]),
    pixelPart(EYE_FLOWER, m.eyeFlower as THREE.Material, [0, 3.56, 0]),
  );
  for (let i = 0; i < 3; i++) {
    const rib = pixelPart(EYE_RIB, m.eyeCactus as THREE.Material, [0, 2.3, 0]);
    rib.scale.y = 1.1;
    rib.rotation.y = (i / 3) * Math.PI;
    group.add(rib);
  }
  return group;
}

/** A cactus flower in one module. */
const flower =
  (slot: string, heart: string) =>
  (m: PixelMaterials, rand: () => number): THREE.Object3D => {
    const group = new THREE.Group();
    const turn = rand() * Math.PI;
    for (let i = 0; i < 6; i++) {
      const a = turn + (i / 6) * Math.PI * 2;
      const petal = pixelPart(PETAL, m[slot] as THREE.Material, [
        Math.sin(a) * 0.2,
        0.1,
        Math.cos(a) * 0.2,
      ]);
      petal.rotation.order = "YXZ";
      petal.rotation.y = a;
      petal.rotation.x = -0.4;
      group.add(petal);
    }
    group.add(pixelPart(HEART, m[heart] as THREE.Material, [0, 0.16, 0]));
    return group;
  };

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The pots and what grows in them for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  const small = half * 0.19;
  return {
    k,
    rim: Math.max(1, size * 0.04),
    bowl: half * 0.34,
    // The saguaro: its trunk's reach and how far out its arms stand
    trunk: Math.max(1.5, size * 0.055),
    arm: Math.max(2.6, size * 0.1),
    pots: [
      { x: 0, z: -half * 0.72, r: small, ribs: 10, tall: 2.6 },
      { x: -half * 0.72, z: 0, r: small, ribs: 12, tall: 3.2 },
      { x: half * 0.72, z: half * 0.02, r: small * 0.94, ribs: 8, tall: 2.2 },
      { x: half * 0.02, z: half * 0.73, r: small, ribs: 12, tall: 2.8 },
      { x: half * 0.74, z: half * 0.74, r: small * 1.1, ribs: 7, tall: 3.8 },
    ],
  };
}

export const cactusSubject: PixelSubject = {
  id: "cactus",
  palettes: PALETTES,
  lift: 1,
  motif: starPoints(4, 0.34, 0.1),
  slots: {
    ribDark: "base",
    ribLight: "pale",
    grooveDark: "base",
    grooveLight: "pale",
    cactusWall: "free",
    potDark: "base",
    potLight: "pale",
    potWall: "free",
    soilLight: "pale",
    flower: "light",
    flowerDeep: "dark",
    flowerHeart: "light",
    flowerDeepHeart: "dark",
    pebble: "light",
    sprout: "dark",
    eyePot: "base",
    eyeCactus: "base",
    eyeFlower: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, x, y }) => {
      if (r <= l.bowl) {
        const ax = Math.abs(dx);
        if (r <= l.trunk) {
          // The saguaro's trunk
          return {
            h: (9.5 - 0.6 * (r / l.trunk) ** 2) * l.k,
            inside: true,
            peak: 0.3,
            t: 0.8,
            v: 0.9,
            wall: "cactusWall",
            zone: "cactus",
          };
        }
        if (Math.abs(dz) <= 0.9 && ax <= l.arm + 0.9) {
          // Its arms: out from the trunk, then up
          const up = ax > l.arm - 0.9;
          const h = (up ? (dx > 0 ? 7.4 : 6.2) : 4.4) * l.k;
          return {
            h,
            from: 3.2 * l.k,
            inside: true,
            peak: 0.3,
            t: 0.8,
            v: 0.9,
            wall: "cactusWall",
            zone: "cactus",
          };
        }
        // The bowl: its rim, and the soil inside
        const edge = r > l.bowl - l.rim;
        return {
          h: (edge ? 1.7 : 1.2) * l.k,
          inside: true,
          peak: 0.1,
          t: 0.4,
          v: edge ? 0.7 : 0.56,
          wall: "potWall",
          zone: edge ? "rim" : "soil",
        };
      }
      for (const pot of l.pots) {
        const q = Math.hypot(dx - pot.x, dz - pot.z);
        if (q > pot.r) continue;
        if (q > pot.r - l.rim) {
          return {
            h: 1.5 * l.k,
            inside: true,
            peak: 0.1,
            t: 0.4,
            v: 0.7,
            wall: "potWall",
            zone: "rim",
          };
        }
        // A barrel cactus: a dome inside its pot
        const f = q / (pot.r - l.rim);
        return {
          h: (1.4 + pot.tall * Math.sqrt(1 - f * f * 0.8)) * l.k,
          inside: true,
          peak: 0.3,
          t: 0.8,
          v: 0.9,
          wall: "cactusWall",
          zone: "cactus",
        };
      }
      // The gravel, deepest
      const grit = Math.sin(x * 12.9 + y * 78.2);
      return { h: 0.14 + 0.05 * grit, t: 0.1 + 0.1 * grit, v: 0.6 };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const pots: PixelInlay[] = l.pots.flatMap((pot) => {
      const inner = pot.r - l.rim;
      return [
        {
          at: [pot.x, pot.z] as const,
          dark: "grooveDark",
          light: "grooveLight",
          outline: discPoints(inner, 20),
        },
        {
          at: [pot.x, pot.z] as const,
          dark: "ribDark",
          light: "ribLight",
          outline: starPoints(pot.ribs, inner, inner * 0.5),
        },
        {
          at: [pot.x, pot.z] as const,
          dark: "potDark",
          light: "potLight",
          outline: discPoints(pot.r, 24),
          hole: discPoints(inner, 24),
        },
      ];
    });
    const armWide = 1.8;
    return [
      ...pots,
      // The bowl: soil inside an unbroken ring of terracotta
      {
        at: [0, 0],
        light: "soilLight",
        outline: discPoints(l.bowl - l.rim, 32),
      },
      {
        at: [0, 0],
        dark: "potDark",
        light: "potLight",
        outline: discPoints(l.bowl, 36),
        hole: discPoints(l.bowl - l.rim, 36),
      },
      // The saguaro from above: its arms and its ribbed trunk
      {
        at: [0, 0],
        dark: "ribDark",
        light: "ribLight",
        outline: [
          [-l.arm - 0.9, -armWide / 2],
          [l.arm + 0.9, -armWide / 2],
          [l.arm + 0.9, armWide / 2],
          [-l.arm - 0.9, armWide / 2],
        ],
      },
      {
        at: [0, 0],
        dark: "grooveDark",
        light: "grooveLight",
        outline: discPoints(l.trunk, 16),
      },
      {
        at: [0, 0],
        dark: "ribDark",
        light: "ribLight",
        outline: starPoints(8, l.trunk, l.trunk * 0.5),
      },
    ];
  },
  eyePiece: pottedCactus,
  things: [
    {
      on: "light",
      where: "inside",
      zone: "cactus",
      share: 1,
      make: flower("flower", "flowerHeart"),
    },
    {
      on: "dark",
      where: "inside",
      zone: "cactus",
      share: 1,
      make: flower("flowerDeep", "flowerDeepHeart"),
    },
    {
      on: "light",
      where: "outside",
      share: 0.3,
      make: single(PEBBLE, "pebble", 0.1),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.25,
      make: single(SPROUT, "sprout", 0.3),
    },
  ],
};

export const cactus = pixelScene(cactusSubject);

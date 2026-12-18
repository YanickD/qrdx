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
 * Spring blossom: a cherry tree in full bloom seen from above, drawn with
 * the code's own modules. Every dark module is a tile in one family (deep
 * pinks by default); the crown is five boughs of blossom round a middle
 * one, with large five-petalled flowers toned by each module they cross
 * and paper lanterns over blocks of modules. A picnic rug with its basket
 * lies at the free corner, tulips stand along the near edge, petals lie on
 * the ground, and a paper lantern stands in each finder eye. At an angle
 * the crown is a broad pink cloud on its trunk (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  bloom: [number, number],
  lantern: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    bloomLight: bloom[0],
    bloomDark: bloom[1],
    heartLight: 0xff_e0_6a,
    heartDark: 0xa8_6a_0a,
    lantern,
    lanternCap: 0x2a_1a_14,
    bark: 0x4a_2a_1e,
    rugLight: 0xff_e4_e0,
    rugCheck: 0xff_c2_c0,
    rugDark: 0xa8_2a_2a,
    basket: 0x8a_52_1c,
    basketLid: 0x6a_3c_12,
    tulip: 0xff_8a_9a,
    tulipPale: 0xff_c0_cc,
    tulipDeep: 0xc8_2a_4a,
    tulipStem: 0x3a_8a_3a,
    petal: bloom[0],
    petalDeep: bloom[1],
    eyeLantern: lantern,
    eyeBand: 0x3a_1e_14,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  sakura: palette(
    [0x5a_14_34, 0xa4_26_5a, 0xc0_4a_72],
    0x52_12_30,
    0xe0_bc_cc,
    [0xff_c4_d8, 0xc8_2a_6a],
    0xd0_2a_2a,
  ),
  plum: palette(
    [0x3a_14_4a, 0x72_22_7a, 0x9a_32_7a],
    0x32_10_40,
    0xd0_b8_d8,
    [0xf4_c8_f0, 0xa8_2a_9a],
    0xe0_8a_1e,
  ),
  peach: palette(
    [0x5a_1e_14, 0xb0_3e_2a, 0xc8_62_3a],
    0x52_1a_12,
    0xe4_c4_b4,
    [0xff_d0_b8, 0xd0_4a_2a],
    0xd0_2a_4a,
  ),
  leaf: palette(
    [0x1c_3e_22, 0x2e_6a_2e, 0x62_86_26],
    0x18_36_1c,
    0xbc_cc_a8,
    [0xff_c4_d8, 0xc8_2a_6a],
    0xd0_2a_2a,
  ),
  wisteria: palette(
    [0x26_1e_5a, 0x44_32_8e, 0x5a_4a_a8],
    0x20_18_4c,
    0xc0_bc_dc,
    [0xe0_d0_ff, 0x6a_3a_c8],
    0xe0_8a_1e,
  ),
  ink: palette(
    [0x18_1e_30, 0x22_2e_48, 0x2e_44_5a],
    0x12_16_26,
    0xb8_bc_c8,
    [0xff_c4_d8, 0xc8_2a_6a],
    0xd0_2a_2a,
  ),
};

/** A five-petalled flower's outline, each petal notched at its tip. */
const flowerPoints = (reach: number, turn: number): [number, number][] => {
  const points: [number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2;
    for (const [da, f] of [
      [-0.62, 0.36],
      [-0.4, 0.86],
      [-0.14, 1],
      [0, 0.84],
      [0.14, 1],
      [0.4, 0.86],
    ] as const) {
      points.push([Math.cos(a + da) * reach * f, Math.sin(a + da) * reach * f]);
    }
  }
  return points;
};

const LANTERN = new THREE.IcosahedronGeometry(0.84, 1).scale(1, 0.86, 1);
const LANTERN_CAP = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 8);
const BASKET = new THREE.BoxGeometry(1.5, 0.9, 1.1);
const BASKET_LID = new THREE.BoxGeometry(1.6, 0.14, 1.2);
const HANDLE = new THREE.TorusGeometry(0.5, 0.07, 4, 10, Math.PI);
const TULIP = new THREE.OctahedronGeometry(1, 0).scale(0.26, 0.4, 0.26);
const PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.2, 0.04, 0.3);
const EYE_LANTERN = new THREE.IcosahedronGeometry(1.4, 1).scale(1, 0.9, 1);
const EYE_BAND = new THREE.CylinderGeometry(0.7, 0.7, 0.24, 10);
const EYE_RIB = new THREE.TorusGeometry(1.42, 0.05, 4, 16).rotateX(Math.PI / 2);

/** A round paper lantern filling the eye's middle. */
function eyeLantern(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const band = m.eyeBand as THREE.Material;
  group.add(
    pixelPart(EYE_LANTERN, m.eyeLantern as THREE.Material, [0, 1.5, 0]),
    pixelPart(EYE_BAND, band, [0, 0.24, 0]),
    pixelPart(EYE_BAND, band, [0, 2.78, 0]),
    pixelPart(EYE_RIB, band, [0, 1.5, 0]),
  );
  return group;
}

/** A paper lantern in the boughs, over four dark modules. */
function lantern(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(LANTERN, m.lantern as THREE.Material, [0, 0.8, 0]),
    pixelPart(LANTERN_CAP, m.lanternCap as THREE.Material, [0, 1.56, 0]),
  );
  return group;
}

/** The picnic basket, over four dark modules of the rug. */
function basket(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(BASKET, m.basket as THREE.Material, [0, 0.45, 0]),
    pixelPart(BASKET_LID, m.basketLid as THREE.Material, [0, 0.97, 0]),
    pixelPart(HANDLE, m.basketLid as THREE.Material, [0, 1.04, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The crown's boughs, the trunk and the rug for a code's size. */
function layout(size: number) {
  const half = size / 2;
  const reach = half * 0.64;
  // One bough towards you, the others clear of the rug
  const turn = Math.PI / 2;
  // One bough in the middle and five round it
  const boughs = [{ r: reach * 0.5, x: 0, z: 0 }];
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2;
    boughs.push({
      r: reach * 0.42,
      x: Math.cos(a) * reach * 0.58,
      z: Math.sin(a) * reach * 0.58,
    });
  }
  return {
    boughs,
    reach,
    turn,
    height: size * 0.42,
    trunk: Math.max(1.5, size * 0.05),
    rug: { at: half * 0.76, reach: half * 0.19 },
  };
}

export const blossomSubject: PixelSubject = {
  id: "blossom",
  palettes: PALETTES,
  lift: 0.94,
  side: 0.9,
  motif: flowerPoints(0.3, 0),
  slots: {
    bloomLight: "pale",
    bloomDark: "bright",
    heartLight: "pale",
    heartDark: "bright",
    lantern: "bright",
    lanternCap: "base",
    bark: "free",
    rugLight: "pale",
    rugCheck: "pale",
    rugDark: "bright",
    basket: "bright",
    basketLid: "base",
    tulip: "light",
    tulipPale: "pale",
    tulipDeep: "dark",
    tulipStem: "free",
    petal: "light",
    petalDeep: "dark",
    eyeLantern: "base",
    eyeBand: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const half = size / 2;
    return ({ dx, dz, r, x, y }) => {
      let dome = 0;
      let heart = 0;
      for (const [i, bough] of l.boughs.entries()) {
        const q = Math.hypot(dx - bough.x, dz - bough.z) / bough.r;
        if (q < 1) {
          const lift = (i === 0 ? 1 : 0.7) * Math.sqrt(1 - q * q);
          if (lift > dome) {
            dome = lift;
            heart = 1 - q;
          }
        }
      }
      if (dome > 0) {
        // The crown: a broad, low cloud, each bough paler at its heart
        const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.2;
        const h = l.height * (0.62 + 0.38 * dome) + wobble;
        return {
          h,
          from: Math.min(l.height * (0.5 + 0.1 * (r / l.reach) ** 2), h - 1),
          inside: true,
          peak: 0.36,
          stem: r < l.trunk ? { slot: "bark", w: 1 } : undefined,
          t: 0.3 + 0.7 * heart ** 0.8,
          v: 0.56 + 0.44 * heart ** 0.7,
          zone: "crown",
        };
      }
      if (
        Math.max(Math.abs(dx - l.rug.at), Math.abs(dz - l.rug.at)) <=
        l.rug.reach
      ) {
        // The picnic rug
        return { h: 0.24, t: 0.5, v: 0.9, zone: "rug" };
      }
      // The grass, deeper under the crown; tulips along the near edge
      return {
        h: 0.16,
        t: 0.05,
        v: r < l.reach * 1.12 ? 0.46 : 0.62,
        zone: dz > half * 0.74 && dx < half * 0.4 ? "tulips" : undefined,
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const check = (l.rug.reach * 2) / 4;
    const flowers: PixelInlay[] = l.boughs.map((bough, i) => ({
      at: [bough.x, bough.z],
      dark: "bloomDark",
      light: "bloomLight",
      outline: flowerPoints(bough.r * (i === 0 ? 0.86 : 0.74), i * 0.7),
    }));
    const hearts: PixelInlay[] = l.boughs.map((bough, i) => ({
      at: [bough.x, bough.z],
      dark: "heartDark",
      light: "heartLight",
      outline: discPoints(bough.r * (i === 0 ? 0.2 : 0.17), 8),
    }));
    // The rug's checks, where the modules are light
    const checks: PixelInlay[] = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2 === 1) continue;
        checks.push({
          at: [
            l.rug.at - l.rug.reach + (i + 0.5) * check,
            l.rug.at - l.rug.reach + (j + 0.5) * check,
          ],
          light: "rugCheck",
          outline: rectPoints(check, check),
        });
      }
    }
    return [
      {
        at: [l.rug.at, l.rug.at],
        dark: "rugDark",
        light: "rugLight",
        outline: rectPoints(l.rug.reach * 2, l.rug.reach * 2),
      },
      ...checks,
      ...flowers,
      ...hearts,
    ];
  },
  eyePiece: eyeLantern,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "crown",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: lantern,
    },
    {
      on: "dark",
      where: "outside",
      zone: "rug",
      share: 0,
      span: 2,
      count: () => 1,
      make: basket,
    },
    {
      on: "light",
      where: "outside",
      zone: "tulips",
      share: 0,
      count: (size) => Math.round(size * 0.3),
      rise: { by: (size) => 2.2 * (size / 29) ** 0.5, slot: "tulipStem" },
      make: (m) => pixelPart(TULIP, m.tulipPale as THREE.Material, [0, 0.4, 0]),
    },
    {
      on: "dark",
      where: "outside",
      zone: "tulips",
      share: 1,
      rise: { by: (size) => 2.6 * (size / 29) ** 0.5, slot: "tulipStem" },
      make: (m) => pixelPart(TULIP, m.tulipDeep as THREE.Material, [0, 0.4, 0]),
    },
    {
      on: "light",
      where: "outside",
      share: 0.8,
      make: single(PETAL, "petal", 0.05),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.5,
      make: single(PETAL, "petalDeep", 0.05),
    },
    {
      on: "light",
      where: "inside",
      share: 0.3,
      make: single(PETAL, "tulip", 0.05),
    },
  ],
};

export const blossom = pixelScene(blossomSubject);

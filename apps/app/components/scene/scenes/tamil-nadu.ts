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
  rectPoints,
  starPoints,
} from "./pixel-kit";

/**
 * Tamil Nadu tank and tower: a kolam seen from above, drawn with the code's
 * own modules. Every dark module is a tile in one family (red earth by
 * default) and the light modules of the round picture are swept ground. The
 * kolam's white lines make an eight-pointed star round a square tank whose
 * steps go down to the water; a tall gateway tower in plain stone stands at
 * its head and banana trees spread their leaves at the sides. At an angle
 * the tower rises tier on tier, the tank is cut down in steps and the trees
 * stand on their trunks (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  ground: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    ground,
    line: 0xff_ff_ff,
    lineDark: 0xb4_ac_a4,
    groundDark: 0xc8_40_1e,
    rimDark: 0x4a_36_22,
    rimLight: 0xf4_ec_dc,
    stepDark: 0x7a_4a_1a,
    stepLight: 0xe6_cc_a0,
    stone: 0xd8_c8_a8,
    stoneDeep: 0xb0_9a_78,
    waterDark: 0x14_5a_8a,
    waterLight: 0xa8_dc_f4,
    towerDark: 0x7a_62_3a,
    towerLight: 0xf6_ea_cc,
    tierDark: 0x56_42_26,
    tierLight: 0xe0_c8_98,
    capDark: 0x8a_6a_0a,
    capLight: 0xff_e8_8a,
    cap: 0xe4_c4_7a,
    leafDark: 0x1e_6a_1e,
    leafLight: 0xc4_f0_9a,
    leafWall: 0x4a_a8_3a,
    trunk: 0x8a_a0_4a,
    marigold: 0xf2_9a_1e,
    gold: 0xf4_c8_2a,
    hibiscus: 0xd0_2a_3a,
    steel: 0x9a_72_10,
    coffee: 0x5a_32_14,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  earth: palette(
    [0x5e_1e_0e, 0x9e_3a_16, 0xb8_5a_22],
    0x52_1a_0c,
    0xe4_c4_b0,
    0xf4_b8_98,
  ),
  indigo: palette(
    [0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2],
    0x14_1a_4e,
    0xb4_bc_dc,
    0xc4_cc_f4,
  ),
  leaf: palette(
    [0x12_3e_26, 0x1a_66_36, 0x3e_82_32],
    0x0e_36_20,
    0xb0_cc_b0,
    0xf4_d8_a0,
  ),
  plum: palette(
    [0x4a_14_4a, 0x7e_26_72, 0x9a_42_82],
    0x40_10_40,
    0xd8_bc_d4,
    0xf0_c4_e0,
  ),
  teal: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    0xf4_d0_a8,
  ),
  saffron: palette(
    [0x5e_22_0a, 0xa4_42_0e, 0xbc_6a_16],
    0x52_1c_08,
    0xe4_c8_a8,
    0xf6_d8_9a,
  ),
};

const DOT = flatShape(discPoints(0.24, 8), 0.1);
const BLOOM = flatShape(starPoints(5, 0.36, 0.16), 0.12);
const BOWL = new THREE.CylinderGeometry(1.35, 1, 0.8, 12);
const TUMBLER = new THREE.CylinderGeometry(0.85, 0.7, 2, 12);
const LIP = new THREE.CylinderGeometry(1, 1, 0.12, 12);
const COFFEE = new THREE.CylinderGeometry(0.76, 0.76, 0.08, 12);

/** A steel tumbler of coffee standing in its bowl, in the eye's middle. */
function tumbler(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const steel = m.steel as THREE.Material;
  group.add(
    pixelPart(BOWL, steel, [0, 0.4, 0]),
    pixelPart(TUMBLER, steel, [0, 1.3, 0]),
    pixelPart(LIP, steel, [0, 2.3, 0]),
    pixelPart(COFFEE, m.coffee as THREE.Material, [0, 2.4, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, 0.03, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** Whether a point lies inside an outline. */
function within(
  outline: readonly (readonly [number, number])[],
  x: number,
  y: number,
): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i] as readonly [number, number];
    const [xj, yj] = outline[j] as readonly [number, number];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** The picture for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const reach = half * 0.17;
  return {
    half,
    k: (size / 29) ** 0.8,
    round: half * 0.72,
    line: Math.max(0.8, half * 0.07),
    tank: half * 0.25,
    tower: { z: -half * 0.4, w: half * 0.27, d: half * 0.14 },
    top: size * 0.46,
    reach,
    leaves: starPoints(6, reach, reach * 0.46),
    // Each banana tree: where it stands and how tall
    trees: [
      [-half * 0.8, -half * 0.2, size * 0.2],
      [-half * 0.8, half * 0.2, size * 0.16],
      [-half * 0.18, -half * 0.8, size * 0.17],
      [half * 0.18, -half * 0.8, size * 0.21],
      [half * 0.76, -half * 0.14, size * 0.13],
      [-half * 0.14, half * 0.76, size * 0.11],
    ] as [number, number, number][],
  };
}

export const tamilNaduSubject: PixelSubject = {
  id: "tamil-nadu",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: discPoints(0.2, 8),
  slots: {
    ground: "pale",
    line: "pale",
    lineDark: "bright",
    groundDark: "bright",
    rimDark: "bright",
    rimLight: "pale",
    stepDark: "bright",
    stepLight: "pale",
    stone: "free",
    stoneDeep: "free",
    waterDark: "bright",
    waterLight: "pale",
    towerDark: "bright",
    towerLight: "pale",
    tierDark: "bright",
    tierLight: "pale",
    capDark: "bright",
    capLight: "pale",
    cap: "free",
    leafDark: "bright",
    leafLight: "pale",
    leafWall: "free",
    trunk: "free",
    marigold: "light",
    gold: "light",
    hibiscus: "dark",
    steel: "base",
    coffee: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const t = l.tower;
    return ({ dx, dz, r }) => {
      const ax = Math.abs(dx);
      const tz = Math.abs(dz - t.z);
      if (ax <= t.w && tz <= t.d) {
        // The tower: tier on tier, each drawn in from the one below, up
        // to a barrel roof along its ridge
        const tier = Math.min(
          3,
          Math.floor((t.w - ax) / (t.w / 4)),
          Math.floor((t.d - tz) / (t.d / 2)) + 2,
        );
        const ridge = tier === 3 && tz < t.d / 2;
        return {
          h: l.top * (0.34 + 0.17 * tier + (ridge ? 0.1 : 0)),
          inside: true,
          peak: ridge ? 0.8 : 0.08,
          t: 0.5,
          v: 0.8,
          wall: ridge ? "cap" : tier % 2 === 0 ? "stone" : "stoneDeep",
          zone: "tower",
        };
      }
      for (const [tx, tzz, top] of l.trees) {
        const d = Math.hypot(dx - tx, dz - tzz);
        if (d <= l.reach && within(l.leaves, dx - tx, -(dz - tzz))) {
          // A banana tree: long leaves drooping from the top of its stem
          const h = top * (1 - 0.5 * (d / l.reach) ** 1.2);
          return {
            h,
            from: h - 0.7,
            inside: true,
            peak: 0.4,
            stem: d < 0.71 ? { slot: "trunk", w: 0.45 } : undefined,
            t: 0.8,
            v: 0.9,
            wall: "leafWall",
            zone: "leaves",
          };
        }
      }
      const c = Math.max(ax, Math.abs(dz));
      if (c <= l.tank) {
        // The tank: a stone rim, then steps down to the water
        const ring = Math.min(3, Math.floor(((l.tank - c) / l.tank) * 4.2));
        return {
          h: (ring === 3 ? 0.25 : 2.2 - ring * 0.65) * l.k,
          inside: true,
          peak: 0.05,
          t: ring === 3 ? 0.9 : 0.4,
          v: 0.8,
          wall: ring % 2 === 0 ? "stone" : "stoneDeep",
          zone: ring === 3 ? "water" : "tank",
        };
      }
      if (r < l.round) return { h: 0.14, t: 0.6, v: 0.9, zone: "ground" };
      return { h: 0.16, t: 0.15, v: 0.6, zone: "far" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const t = l.tower;
    const line = { dark: "lineDark", light: "line" } as const;
    const tiers: PixelInlay[] = [];
    for (let tier = 0; tier <= 3; tier++) {
      const tone = tier % 2 === 0 ? "tower" : "tier";
      tiers.push({
        at: [0, t.z],
        dark: `${tone}Dark`,
        light: `${tone}Light`,
        outline: rectPoints(
          t.w * 2 * (1 - tier / 4),
          t.d * 2 * (tier < 2 ? 1 : 0.5),
        ),
      });
    }
    tiers.push({
      at: [0, t.z],
      dark: "capDark",
      light: "capLight",
      outline: rectPoints(t.w * 0.5, t.d * 0.5),
    });
    return [
      {
        at: [0, 0],
        dark: "groundDark",
        light: "ground",
        outline: discPoints(l.round, 48),
      },
      // The kolam: a broad white line drawn as an eight-pointed star, a
      // second star inside it and a dot between each pair of points
      {
        at: [0, 0],
        ...line,
        outline: starPoints(8, l.half * 0.69, l.half * 0.5),
        hole: starPoints(8, l.half * 0.57, l.half * 0.41),
      },
      {
        at: [0, 0],
        ...line,
        outline: starPoints(8, l.half * 0.46, l.half * 0.34),
      },
      ...discPoints(l.half * 0.63, 8).map(
        ([x, z]): PixelInlay => ({
          at: [
            x * Math.cos(Math.PI / 8) - z * Math.sin(Math.PI / 8),
            x * Math.sin(Math.PI / 8) + z * Math.cos(Math.PI / 8),
          ],
          ...line,
          outline: discPoints(l.line * 0.7, 10),
        }),
      ),
      // The tank: rim, two steps, water
      {
        at: [0, 0],
        dark: "rimDark",
        light: "rimLight",
        outline: rectPoints(l.tank * 2, l.tank * 2),
      },
      {
        at: [0, 0],
        dark: "stepDark",
        light: "stepLight",
        outline: rectPoints(l.tank * 1.52, l.tank * 1.52),
      },
      {
        at: [0, 0],
        dark: "rimDark",
        light: "rimLight",
        outline: rectPoints(l.tank * 1.05, l.tank * 1.05),
      },
      {
        at: [0, 0],
        dark: "waterDark",
        light: "waterLight",
        outline: rectPoints(l.tank * 0.58, l.tank * 0.58),
      },
      ...tiers,
      ...l.trees.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "leafDark",
          light: "leafLight",
          outline: l.leaves,
        }),
      ),
    ];
  },
  eyePiece: tumbler,
  things: [
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.5,
      make: single(DOT, "marigold"),
    },
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.4,
      make: single(BLOOM, "gold"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.3,
      make: single(BLOOM, "hibiscus"),
    },
  ],
};

export const tamilNadu = pixelScene(tamilNaduSubject);

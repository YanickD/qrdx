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
 * Kashmir lake: a mountain lake seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (lake blues by
 * default) and the light modules of the round picture are pale water. A
 * small boat with a yellow canopy crosses the middle among lotus flowers
 * and pads, a carved houseboat is moored beyond it, snow peaks close the
 * far side and red-leafed trees stand on the near bank. At an angle the
 * peaks rise white over the water, the trees stand on their trunks and the
 * boat carries its canopy on four posts (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  lotus: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    water: 0xc4_e4_f6,
    rockDark: 0x2a_36_54,
    rockLight: 0xd4_d8_ec,
    rock: 0x7a_86_a8,
    snowDark: 0x36_42_62,
    snowLight: 0xff_ff_ff,
    snow: 0xf4_f6_fc,
    bankDark: 0x2c_52_18,
    bankLight: 0xd8_ee_a8,
    bankWall: 0x6a_9a_3a,
    leafDark: 0x8a_2c_0c,
    leafLight: 0xff_c4_9c,
    leafWall: 0xe0_52_1c,
    trunk: 0x5a_3a_22,
    hullDark: 0x4a_2a_14,
    hullLight: 0xf0_d4_a4,
    hullWall: 0x7a_4a_22,
    canopyDark: 0x76_5c_06,
    canopyLight: 0xff_e4_62,
    canopyWall: 0xf0_c0_1e,
    trimDark: 0x9a_1e_2a,
    trimLight: 0xff_bc_c0,
    post: 0xc8_3a_3a,
    houseDark: 0x5a_32_14,
    houseLight: 0xf6_dc_b0,
    houseWall: 0x8a_56_2a,
    deckDark: 0x62_44_0a,
    deckLight: 0xff_ee_c0,
    bloomDark: 0xa8_1e_5e,
    bloomLight: 0xff_c0_dc,
    stem: 0x3a_7a_3a,
    pad: 0x7a_cc_5a,
    lily: 0xf4_7a_b0,
    bud: 0xc8_2a_6a,
    padBase: 0x1e_5a_2a,
    petal: lotus[0],
    heart: lotus[1],
  },
});

const PALETTES: Record<string, PixelPalette> = {
  lake: palette(
    [0x14_26_5e, 0x1a_46_8e, 0x1a_6a_9e],
    0x10_1e_4e,
    0xb0_c0_dc,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  dawn: palette(
    [0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e],
    0x52_10_2a,
    0xe4_c0_cc,
    [0x8a_5a_0a, 0x7a_22_12],
  ),
  pine: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  saffron: palette(
    [0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18],
    0x50_20_08,
    0xe0_c8_a8,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  dusk: palette(
    [0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e],
    0x40_1a_52,
    0xc8_bc_dc,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  teal: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
};

const PAD = flatShape([...discPoints(0.4, 9).slice(1), [0, 0]], 0.06);
const LILY = flatShape(starPoints(6, 0.32, 0.14), 0.14);
const BUD = new THREE.ConeGeometry(0.2, 0.5, 5);
const EYE_PAD = new THREE.CylinderGeometry(1.42, 1.42, 0.2, 12);
const EYE_OUTER = new THREE.CylinderGeometry(1.25, 0.45, 0.9, 8);
const EYE_INNER = new THREE.CylinderGeometry(0.8, 0.3, 1.5, 8);
const EYE_HEART = new THREE.CylinderGeometry(0.34, 0.34, 1.7, 6);

/** A lotus on its pad, filling the eye's middle. */
function eyeLotus(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_PAD, m.padBase as THREE.Material, [0, 0.1, 0]),
    pixelPart(EYE_OUTER, m.petal as THREE.Material, [0, 0.65, 0]),
    pixelPart(EYE_INNER, m.petal as THREE.Material, [0, 0.95, 0]),
    pixelPart(EYE_HEART, m.heart as THREE.Material, [0, 1.05, 0]),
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

/** A boat's hull from above: full amidships, drawn in to a point at each end. */
function hullPoints(long: number, wide: number): [number, number][] {
  const points: [number, number][] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const x = -long + (2 * long * i) / steps;
    points.push([x, wide * (1 - Math.abs(x / long) ** 2.2) ** 0.8]);
  }
  for (let i = steps; i >= 0; i--) {
    const [x, y] = points[i] as [number, number];
    points.push([x, -y]);
  }
  return points;
}

/** The lake for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const round = half * 0.72;
  const reach = half * 0.19;
  const near = (dx: number) => half * (0.47 + 0.04 * Math.sin(dx * 0.42 + 2));
  const bank: [number, number][] = [];
  const arc: [number, number][] = [];
  for (let i = 0; i <= 36; i++) {
    const x = -round + (2 * round * i) / 36;
    const rim = Math.sqrt(Math.max(0, round * round - x * x));
    if (rim <= near(x)) continue;
    bank.push([x, -near(x)]);
    arc.unshift([x, -rim]);
  }
  const boat = {
    z: half * 0.1,
    long: half * 0.34,
    wide: Math.max(1.3, half * 0.085),
  };
  const house = {
    x: half * 0.22,
    z: -half * 0.2,
    long: half * 0.24,
    wide: half * 0.085,
  };
  return {
    half,
    k: (size / 29) ** 0.8,
    round,
    reach,
    near,
    bank: [...bank, ...arc],
    boat,
    hull: hullPoints(boat.long, boat.wide),
    canopy: { long: boat.long * 0.42, wide: boat.wide * 0.9 },
    house,
    // Each peak: where it stands, how wide at the foot, how high
    peaks: [
      [-half * 0.32, -half * 0.43, half * 0.23, size * 0.25],
      [half * 0.03, -half * 0.46, half * 0.26, size * 0.34],
      [half * 0.35, -half * 0.41, half * 0.2, size * 0.2],
    ] as [number, number, number, number][],
    // Each tree: where it stands and how tall
    trees: [
      [-half * 0.33, half * 0.53, size * 0.17],
      [half * 0.08, half * 0.62, size * 0.13],
      [half * 0.54, half * 0.42, size * 0.2],
    ] as [number, number, number][],
    leaves: starPoints(7, reach, reach * 0.74),
    blooms: [
      [-half * 0.44, -half * 0.08, half * 0.1],
      [-half * 0.22, half * 0.3, half * 0.085],
      [half * 0.44, half * 0.14, half * 0.09],
    ] as [number, number, number][],
  };
}

export const kashmirSubject: PixelSubject = {
  id: "kashmir",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(5, 0.26, 0.14),
  slots: {
    water: "pale",
    rockDark: "bright",
    rockLight: "pale",
    rock: "free",
    snowDark: "bright",
    snowLight: "pale",
    snow: "free",
    bankDark: "bright",
    bankLight: "pale",
    bankWall: "free",
    leafDark: "bright",
    leafLight: "pale",
    leafWall: "free",
    trunk: "free",
    hullDark: "base",
    hullLight: "pale",
    hullWall: "free",
    canopyDark: "bright",
    canopyLight: "pale",
    canopyWall: "free",
    trimDark: "bright",
    trimLight: "pale",
    post: "free",
    houseDark: "base",
    houseLight: "pale",
    houseWall: "free",
    deckDark: "bright",
    deckLight: "pale",
    bloomDark: "bright",
    bloomLight: "pale",
    stem: "free",
    pad: "light",
    lily: "light",
    bud: "dark",
    padBase: "base",
    petal: "base",
    heart: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      for (const [tx, tz, top] of l.trees) {
        const d = Math.hypot(dx - tx, dz - tz);
        if (d <= l.reach && within(l.leaves, dx - tx, -(dz - tz))) {
          // A tree's crown of red leaves on its trunk
          const h = top * (1 - 0.3 * (d / l.reach) ** 1.5);
          return {
            h,
            from: h - 1.2,
            inside: true,
            peak: 0.35,
            stem: d < 1 ? { slot: "trunk", w: 0.7 } : undefined,
            t: 0.8,
            v: 0.9,
            wall: "leafWall",
            zone: "leaves",
          };
        }
      }
      let rise = 0;
      let share = 0;
      for (const [px, pz, wide, high] of l.peaks) {
        const up = 1 - Math.hypot(dx - px, dz - pz) / wide;
        if (up * high > rise) {
          rise = up * high;
          share = up;
        }
      }
      if (rise > 0) {
        // A mountain: rock below, snow above
        return {
          h: 0.5 + rise,
          inside: true,
          peak: 0.5,
          t: 0.3,
          v: 0.7,
          wall: share > 0.42 ? "snow" : "rock",
          zone: "peaks",
        };
      }
      const ax = Math.abs(dx);
      const bz = Math.abs(dz - l.boat.z);
      if (within(l.hull, dx, -(dz - l.boat.z))) {
        if (ax <= l.canopy.long && bz <= l.canopy.wide) {
          // The canopy over the seat, on four posts
          const corner =
            ax > l.canopy.long - 1 && (bz > l.canopy.wide - 1 || bz < 0.5);
          return {
            h: 3 * l.k,
            from: 3 * l.k - 0.6,
            inside: true,
            peak: 0.3,
            stem: corner ? { slot: "post", w: 0.24 } : undefined,
            t: 0.5,
            wall: "canopyWall",
            zone: "boat",
          };
        }
        const curl = Math.max(
          0,
          (ax - l.boat.long * 0.6) / (l.boat.long * 0.4),
        );
        return {
          h: (0.7 + 1.1 * curl ** 2) * l.k,
          inside: true,
          peak: 0.1,
          t: 0.3,
          v: 0.7,
          wall: "hullWall",
          zone: "boat",
        };
      }
      if (
        Math.abs(dx - l.house.x) <= l.house.long &&
        Math.abs(dz - l.house.z) <= l.house.wide
      ) {
        // The houseboat: a flat roof with a deck at one end
        const deck = dx - l.house.x > l.house.long * 0.6;
        return {
          h: (deck ? 0.9 : 2.3) * l.k,
          inside: true,
          peak: 0.06,
          t: 0.4,
          v: 0.75,
          wall: "houseWall",
          zone: "boat",
        };
      }
      if (r < l.round && dz > l.near(dx)) {
        return {
          h: 0.55 * l.k,
          inside: true,
          peak: 0.15,
          t: 0.7,
          v: 0.8,
          wall: "bankWall",
          zone: "bank",
        };
      }
      if (r < l.round) {
        const ripple = 0.5 + 0.5 * Math.sin(dz * 1.7 + dx * 0.3);
        return {
          h: 0.12 + 0.1 * ripple,
          t: 0.6 + 0.3 * ripple,
          v: 0.86 + 0.14 * ripple,
          zone: "water",
        };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "deep" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { boat, house } = l;
    const line = Math.max(0.3, size * 0.011);
    return [
      { at: [0, 0], light: "water", outline: discPoints(l.round, 48) },
      { at: [0, 0], dark: "bankDark", light: "bankLight", outline: l.bank },
      // The peaks: rock, then a cap of snow on each
      ...l.peaks.map(
        ([x, z, wide]): PixelInlay => ({
          at: [x, z],
          dark: "rockDark",
          light: "rockLight",
          outline: starPoints(6, wide, wide * 0.8),
        }),
      ),
      ...l.peaks.map(
        ([x, z, wide]): PixelInlay => ({
          at: [x, z],
          dark: "snowDark",
          light: "snowLight",
          outline: starPoints(5, wide * 0.6, wide * 0.3),
        }),
      ),
      // The houseboat, its roof rail and its deck
      {
        at: [house.x, house.z],
        dark: "houseDark",
        light: "houseLight",
        outline: rectPoints(house.long * 2, house.wide * 2),
      },
      {
        at: [house.x - house.long * 0.2, house.z],
        dark: "deckDark",
        light: "deckLight",
        outline: rectPoints(house.long * 1.4, house.wide * 1.2),
      },
      {
        at: [house.x + house.long * 0.8, house.z],
        dark: "trimDark",
        light: "trimLight",
        outline: rectPoints(house.long * 0.3, house.wide * 1.5),
      },
      // The small boat and its canopy
      {
        at: [0, boat.z],
        dark: "hullDark",
        light: "hullLight",
        outline: l.hull,
      },
      {
        at: [0, boat.z],
        dark: "canopyDark",
        light: "canopyLight",
        outline: rectPoints(l.canopy.long * 2, l.canopy.wide * 2),
      },
      ...[-1, 1].map(
        (s): PixelInlay => ({
          at: [s * (l.canopy.long - line / 2), boat.z],
          dark: "trimDark",
          light: "trimLight",
          outline: rectPoints(line, l.canopy.wide * 2),
        }),
      ),
      // Lotus flowers standing over the water
      ...l.blooms.map(
        ([x, z, wide]): PixelInlay => ({
          at: [x, z],
          dark: "bloomDark",
          light: "bloomLight",
          outline: starPoints(8, wide, wide * 0.45),
          height: (d) => (0.9 + 0.9 * (d / wide) ** 1.5) * l.k,
          post: "stem",
        }),
      ),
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
  eyePiece: eyeLotus,
  things: [
    {
      on: "light",
      where: "outside",
      zone: "water",
      share: 1,
      make: single(PAD, "pad", 0.02),
    },
    {
      on: "light",
      where: "outside",
      zone: "water",
      share: 0.5,
      make: single(LILY, "lily", 0.02),
    },
    {
      on: "dark",
      where: "outside",
      zone: "water",
      share: 0.35,
      make: single(BUD, "bud", 0.25),
    },
  ],
};

export const kashmir = pixelScene(kashmirSubject);

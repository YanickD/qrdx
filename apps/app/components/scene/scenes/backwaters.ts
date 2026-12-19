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
 * Kerala backwaters: a canal seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (monsoon teals by
 * default) and the light modules of the round picture are pale water. A
 * long houseboat lies along the middle (a wooden hull under a ribbed
 * thatch roof), a canoe follows it, coconut palms spread their fronds over
 * the two green banks, and lily pads float between. At an angle the boat
 * stands on the water under its barrel roof and the palms rise on their
 * trunks (see pixel-kit.ts).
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
    water: 0xc6_ec_f0,
    bankDark: 0x62_5a_1a,
    bankLight: 0xf0_e4_b0,
    bankWall: 0xb8_a2_5a,
    hullDark: 0x4a_2a_14,
    hullLight: 0xf0_d4_a4,
    hullWall: 0x6a_3e_1e,
    thatchDark: 0x9a_62_10,
    thatchLight: 0xff_e4_96,
    thatchWall: 0xd8_a8_4a,
    ribDark: 0x5a_36_0c,
    ribLight: 0xf4_c8_6a,
    canoeDark: 0x5a_30_16,
    canoeLight: 0xf2_cc_a0,
    frondDark: 0x2a_82_2e,
    frondLight: 0xb0_ec_8e,
    frondWall: 0x3a_9a_3a,
    trunk: 0x7a_52_2a,
    nut: 0x4a_2c_12,
    pad: 0x7a_cc_5a,
    lily: 0xf4_7a_b0,
    bud: 0xc8_2a_6a,
    shrub: 0x1e_5a_26,
    padBase: 0x1e_5a_2a,
    petal: lotus[0],
    heart: lotus[1],
  },
});

const PALETTES: Record<string, PixelPalette> = {
  monsoon: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  paddy: palette(
    [0x1a_3e_1e, 0x2a_66_26, 0x56_82_22],
    0x16_36_1a,
    0xb8_cc_a4,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  lagoon: palette(
    [0x14_26_5e, 0x1a_46_8e, 0x1a_6a_9e],
    0x10_1e_4e,
    0xb0_c0_dc,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  lotus: palette(
    [0x5a_12_3e, 0x96_22_62, 0xb0_42_7a],
    0x50_10_36,
    0xe4_c0_d2,
    [0x8a_5a_0a, 0x7a_22_12],
  ),
  dusk: palette(
    [0x30_1c_56, 0x54_2e_86, 0x76_42_92],
    0x28_16_48,
    0xc8_bc_dc,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
  coir: palette(
    [0x4e_26_10, 0x8a_4a_16, 0xa0_6e_1e],
    0x44_20_0c,
    0xdc_c8_a8,
    [0xa8_1e_5a, 0x8a_62_0a],
  ),
};

const PAD = flatShape([...discPoints(0.4, 9).slice(1), [0, 0]], 0.06);
const LILY = flatShape(starPoints(6, 0.32, 0.14), 0.14);
const BUD = new THREE.ConeGeometry(0.2, 0.5, 5);
const SHRUB = new THREE.ConeGeometry(0.4, 0.9, 6);
const NUT = new THREE.IcosahedronGeometry(0.4, 0);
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

/** The boat, the banks and the palms for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const round = half * 0.72;
  const long = half * 0.56;
  const wide = half * 0.17;
  const reach = half * 0.2;
  // The hull from above: full amidships, drawn in to a point at bow and stern
  const hull: [number, number][] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const x = -long + (2 * long * i) / steps;
    hull.push([x, wide * (1 - Math.abs(x / long) ** 2.6) ** 0.7]);
  }
  for (let i = steps; i >= 0; i--) {
    const [x, y] = hull[i] as [number, number];
    hull.push([x, -y]);
  }
  const far = (dx: number) => -half * (0.39 + 0.035 * Math.sin(dx * 0.5));
  const near = (dx: number) => half * (0.4 + 0.035 * Math.sin(dx * 0.45 + 1));
  // A bank: the part of the round picture beyond its waterline
  const bank = (edge: (dx: number) => number, sign: number) => {
    const points: [number, number][] = [];
    const arc: [number, number][] = [];
    const cuts = 36;
    for (let i = 0; i <= cuts; i++) {
      const x = -round + (2 * round * i) / cuts;
      const rim = Math.sqrt(Math.max(0, round * round - x * x));
      const line = Math.abs(edge(x));
      if (rim <= line) continue;
      points.push([x, -sign * line]);
      arc.unshift([x, -sign * rim]);
    }
    return [...points, ...arc];
  };
  const canoe = { x: half * 0.3, z: half * 0.27, long: half * 0.17 };
  return {
    half,
    k: (size / 29) ** 0.8,
    round,
    long,
    wide,
    reach,
    hull,
    roofLong: long * 0.6,
    roofWide: wide * 0.82,
    far,
    near,
    farBank: bank(far, -1),
    nearBank: bank(near, 1),
    canoe,
    canoeHull: discPoints(1, 14).map(
      ([x, y]) => [x * canoe.long, y * canoe.long * 0.24] as [number, number],
    ),
    fronds: starPoints(7, reach, reach * 0.36),
    // Each palm: where it stands and how tall (the near ones lower, off to the sides)
    palms: [
      [-half * 0.26, -half * 0.56, size * 0.3],
      [half * 0.3, -half * 0.55, size * 0.27],
      [-half * 0.34, half * 0.56, size * 0.17],
      [half * 0.54, half * 0.4, size * 0.19],
    ] as [number, number, number][],
  };
}

export const backwatersSubject: PixelSubject = {
  id: "backwaters",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [-0.3, 0],
    [-0.1, 0.14],
    [0.1, 0],
    [0.3, 0.14],
    [0.3, -0.06],
    [0.1, -0.2],
    [-0.1, -0.06],
    [-0.3, -0.2],
  ],
  slots: {
    water: "pale",
    bankDark: "bright",
    bankLight: "pale",
    bankWall: "free",
    hullDark: "base",
    hullLight: "pale",
    hullWall: "free",
    thatchDark: "bright",
    thatchLight: "pale",
    thatchWall: "free",
    ribDark: "base",
    ribLight: "pale",
    canoeDark: "base",
    canoeLight: "pale",
    frondDark: "bright",
    frondLight: "pale",
    frondWall: "free",
    trunk: "free",
    nut: "base",
    pad: "light",
    lily: "light",
    bud: "dark",
    shrub: "base",
    padBase: "base",
    petal: "base",
    heart: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      for (const [px, pz, top] of l.palms) {
        const d = Math.hypot(dx - px, dz - pz);
        if (d <= l.reach && within(l.fronds, dx - px, -(dz - pz))) {
          // A palm's crown: fronds drooping from the top of the trunk
          const h = top * (1 - 0.32 * (d / l.reach) ** 1.6);
          return {
            h,
            from: h - 0.8,
            inside: true,
            peak: 0.3,
            stem: d < 0.9 ? { slot: "trunk", w: 0.45 } : undefined,
            t: 0.8,
            v: 0.9,
            wall: "frondWall",
            zone: d < l.reach * 0.4 ? "heart" : "fronds",
          };
        }
      }
      if (within(l.hull, dx, -dz)) {
        const ax = Math.abs(dx);
        const az = Math.abs(dz);
        if (ax <= l.roofLong && az <= l.roofWide) {
          // The thatch: a barrel roof over the cabin
          return {
            h: (1.9 + 1.7 * Math.sqrt(1 - (az / l.roofWide) ** 2)) * l.k,
            inside: true,
            peak: 0.3,
            t: 0.5,
            v: 0.8,
            wall: "thatchWall",
            zone: "boat",
          };
        }
        // The hull: its bow and stern curl up
        const curl = Math.max(0, (ax - l.roofLong) / (l.long - l.roofLong));
        return {
          h: (0.9 + 1.5 * curl ** 2) * l.k,
          inside: true,
          peak: 0.1,
          t: 0.3,
          v: 0.7,
          wall: "hullWall",
          zone: "boat",
        };
      }
      if (within(l.canoeHull, dx - l.canoe.x, -(dz - l.canoe.z))) {
        return {
          h: 0.6 * l.k,
          inside: true,
          peak: 0.1,
          t: 0.3,
          v: 0.7,
          wall: "hullWall",
          zone: "boat",
        };
      }
      if (r < l.round && (dz < l.far(dx) || dz > l.near(dx))) {
        // A bank: a low green shelf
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
        // The canal: ripples along its length
        const ripple = 0.5 + 0.5 * Math.sin(dz * 1.9 + dx * 0.25);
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
    const line = Math.max(0.2, size * 0.008);
    const ribs: PixelInlay[] = [];
    const bays = Math.max(4, Math.round(l.roofLong / 1.1));
    for (let i = -bays; i <= bays; i++) {
      ribs.push({
        at: [(i / bays) * l.roofLong, 0],
        dark: "ribDark",
        light: "ribLight",
        outline: rectPoints(line, l.roofWide * 2),
      });
    }
    return [
      { at: [0, 0], light: "water", outline: discPoints(l.round, 48) },
      { at: [0, 0], dark: "bankDark", light: "bankLight", outline: l.farBank },
      { at: [0, 0], dark: "bankDark", light: "bankLight", outline: l.nearBank },
      { at: [0, 0], dark: "hullDark", light: "hullLight", outline: l.hull },
      {
        at: [0, 0],
        dark: "thatchDark",
        light: "thatchLight",
        outline: rectPoints(l.roofLong * 2, l.roofWide * 2),
      },
      ...ribs,
      {
        at: [0, 0],
        dark: "ribDark",
        light: "ribLight",
        outline: rectPoints(l.roofLong * 2, line),
      },
      {
        at: [l.canoe.x, l.canoe.z],
        dark: "canoeDark",
        light: "canoeLight",
        outline: l.canoeHull,
      },
      ...l.palms.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "frondDark",
          light: "frondLight",
          outline: l.fronds,
        }),
      ),
    ];
  },
  eyePiece: eyeLotus,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "heart",
      share: 0,
      count: () => 6,
      make: (m) => pixelPart(NUT, m.nut as THREE.Material, [0, 0.34, 0]),
    },
    {
      on: "dark",
      where: "inside",
      zone: "bank",
      share: 0,
      count: (size) => size * 0.3,
      make: (m) => pixelPart(SHRUB, m.shrub as THREE.Material, [0, 0.45, 0]),
    },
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

export const backwaters = pixelScene(backwatersSubject);

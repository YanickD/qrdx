import * as THREE from "three";
import {
  flatShape,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Bonsai: one small tree in its tray seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family (juniper
 * greens by default); the light modules under the tree are its pale
 * leaves. Three pads of foliage spread from one trunk over a glazed tray
 * of soil and moss, the roots showing at its foot, with pebbles on the
 * floor round it and a stack of river stones in each finder eye. At an
 * angle the tray is a glazed dish and the tree stands in it on its one
 * trunk, the three pads at three heights (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  leaf: number,
  bloom: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    leaf,
    leafLow: new THREE.Color(leaf)
      .lerp(new THREE.Color(family[2]), 0.3)
      .getHex(),
    leafHi: 0xff_ff_f4,
    leafDark: family[2],
    leafDeep: family[1],
    leafWall: family[2],
    glazeDark: 0x1e_46_8a,
    glazeLight: 0xc4_d8_f8,
    glaze: 0x2e_5e_b0,
    soilDark: 0x5a_3a_1c,
    soilLight: 0xf0_d8_b4,
    mossLight: 0xd4_ee_a4,
    barkDark: 0x4a_2c_14,
    barkLight: 0xf2_cc_9c,
    trunk: 0x6a_42_22,
    bloomDark: bloom[0],
    bloomLight: bloom[1],
    pebble: 0xb8_b0_a4,
    pebbleDark: 0x5a_56_52,
    stone: 0x4e_4a_48,
    stoneDeep: 0x3a_38_3a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  juniper: palette(
    [0x12_3e_2a, 0x1a_62_36, 0x3a_82_32],
    0x0e_36_24,
    0xb0_cc_b0,
    0xc4_f0_ac,
    [0xc8_2a_2a, 0xf0_6a_5a],
  ),
  maple: palette(
    [0x5e_16_0e, 0xa4_2e_14, 0xc0_56_1a],
    0x52_12_0c,
    0xe0_c0_b0,
    0xff_d2_b4,
    [0xb8_7a_08, 0xf2_b0_1e],
  ),
  blossom: palette(
    [0x5e_12_3c, 0x9a_26_62, 0xb8_46_7e],
    0x52_10_34,
    0xe4_c0_d2,
    0xff_d0_e2,
    [0xc8_2a_6a, 0xf4_6a_a4],
  ),
  moss: palette(
    [0x2e_3e_10, 0x52_62_16, 0x7a_82_1e],
    0x28_36_0e,
    0xc8_cc_a4,
    0xe2_ee_a8,
    [0xc8_2a_2a, 0xf0_6a_5a],
  ),
  ginkgo: palette(
    [0x5a_32_0a, 0x96_5e_0e, 0xae_82_16],
    0x50_2c_08,
    0xdc_cc_a4,
    0xff_ec_9c,
    [0xa8_3a_12, 0xf0_7a_3a],
  ),
  wisteria: palette(
    [0x30_20_62, 0x56_36_96, 0x7a_52_aa],
    0x28_1a_54,
    0xc8_bc_e0,
    0xde_d0_fc,
    [0x8a_3a_c8, 0xc8_8a_f0],
  ),
};

const BLOOM = flatShape(starPoints(5, 0.36, 0.17), 0.12);
const BERRY = new THREE.IcosahedronGeometry(0.22, 0);
const PEBBLE = new THREE.IcosahedronGeometry(0.3, 0).scale(1.1, 0.5, 0.9);
const STONE = new THREE.IcosahedronGeometry(1, 1);

/** Three river stones stacked, filling the eye's middle. */
function stones(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  let y = 0;
  for (const [r, slot] of [
    [1.4, "stone"],
    [1.02, "stoneDeep"],
    [0.66, "stone"],
  ] as const) {
    const tall = r * 0.56;
    const stone = pixelPart(STONE, m[slot] as THREE.Material, [0, y + tall, 0]);
    stone.scale.set(r, tall, r);
    group.add(stone);
    y += tall * 1.8;
  }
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

/** A rectangle with rounded corners, round its middle. */
function roundRect(w: number, d: number, radius: number): [number, number][] {
  const points: [number, number][] = [];
  const corners: [number, number, number][] = [
    [w - radius, d - radius, 0],
    [-w + radius, d - radius, Math.PI / 2],
    [-w + radius, -d + radius, Math.PI],
    [w - radius, -d + radius, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, from] of corners) {
    for (let i = 0; i <= 5; i++) {
      const a = from + (i / 5) * (Math.PI / 2);
      points.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
    }
  }
  return points;
}

/** A band from one point to another, `wide` across. */
function band(
  from: readonly [number, number],
  to: readonly [number, number],
  wide: number,
): [number, number][] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const long = Math.hypot(dx, dy) || 1;
  const nx = ((-dy / long) * wide) / 2;
  const ny = ((dx / long) * wide) / 2;
  return [
    [from[0] + nx, from[1] + ny],
    [to[0] + nx, to[1] + ny],
    [to[0] - nx, to[1] - ny],
    [from[0] - nx, from[1] - ny],
  ];
}

/** The tray, the trunk and the tree's three pads for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const f = half / 14.5;
  const wide = half * 0.56;
  const deep = half * 0.36;
  const rim = Math.max(1, half * 0.075);
  const pad = (x: number, z: number, r: number, top: number) => ({
    x: f * x,
    z: f * z,
    r: f * r,
    top: size * top,
    outline: starPoints(9, f * r, f * r * 0.84),
  });
  return {
    half,
    f,
    k: (size / 29) ** 0.8,
    trayZ: f * 0.2,
    tray: roundRect(wide, deep, rim * 1.6),
    bed: roundRect(wide - rim, deep - rim, rim),
    // The one trunk: a square of modules round this point
    trunk: { x: f * 0.5, z: f * 0.5, w: f * 0.75 },
    // The pads from the lowest to the highest: left and low, right and
    // higher, the top one over the trunk
    pads: [
      pad(-3.2, 2.8, 3.0, 0.2),
      pad(3.9, -1.9, 3.0, 0.29),
      pad(-0.6, -1.6, 3.5, 0.4),
    ],
    moss: [
      [f * 5.0, f * 2.6, f * 1.5],
      [f * 1.0, f * 3.7, f * 1.1],
    ] as [number, number, number][],
    roots: [
      [f * 3.4, f * 3.2],
      [f * 0.6, f * 4.1],
      [f * 4.3, f * 0.9],
    ] as [number, number][],
  };
}

type Layout = ReturnType<typeof layout>;
type Pad = Layout["pads"][number];

/** The pad a module of the trunk carries: the trunk goes up through all three. */
function trunkPad(l: Layout, dx: number, dz: number): Pad | undefined {
  const t = l.trunk;
  if (Math.abs(dx - t.x) > t.w || Math.abs(dz - t.z) > t.w) return;
  const right = dx > t.x;
  const near = dz > t.z;
  if (near && !right) return l.pads[0];
  if (right && !near) return l.pads[1];
  return l.pads[2];
}

export const bonsaiSubject: PixelSubject = {
  id: "bonsai",
  palettes: PALETTES,
  lift: 1,
  side: 0.85,
  motif: [
    [0, 0.26],
    [0.24, 0.06],
    [0.14, -0.24],
    [-0.14, -0.24],
    [-0.24, 0.06],
  ],
  slots: {
    leaf: "pale",
    leafLow: "pale",
    leafHi: "pale",
    leafDark: "bright",
    leafDeep: "base",
    leafWall: "free",
    glazeDark: "bright",
    glazeLight: "pale",
    glaze: "free",
    soilDark: "base",
    soilLight: "pale",
    mossLight: "pale",
    barkDark: "base",
    barkLight: "pale",
    trunk: "free",
    bloomDark: "dark",
    bloomLight: "light",
    pebble: "light",
    pebbleDark: "dark",
    stone: "base",
    stoneDeep: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const thick = 1.25 * l.k;
    const leaves = (c: Pad, d: number, stem: boolean) => {
      // A pad of foliage: nearly flat, on the trunk
      const h = c.top * (1 - 0.1 * Math.min(1, d / c.r) ** 2);
      return {
        h,
        from: h - thick,
        inside: true,
        peak: 0.3,
        stem: stem ? { slot: "trunk", w: 1 } : undefined,
        t: c === l.pads[2] ? 0.95 : 0.6,
        v: c === l.pads[2] ? 1 : 0.86,
        wall: "leafWall",
        zone: "cloud",
      };
    };
    return ({ dx, dz }) => {
      const carried = trunkPad(l, dx, dz);
      if (carried) {
        return leaves(
          carried,
          Math.hypot(dx - carried.x, dz - carried.z),
          true,
        );
      }
      for (let i = l.pads.length - 1; i >= 0; i--) {
        const c = l.pads[i] as Pad;
        const d = Math.hypot(dx - c.x, dz - c.z);
        if (d <= c.r && within(c.outline, dx - c.x, -(dz - c.z))) {
          return leaves(c, d, false);
        }
      }
      const foot = Math.max(
        Math.abs(dx - l.trunk.x) - l.trunk.w,
        Math.abs(dz - l.trunk.z) - l.trunk.w,
      );
      if (foot <= l.f) {
        // The roots spreading at the trunk's foot
        return {
          h: 2.6 * l.k,
          inside: true,
          peak: 0.4,
          t: 0.2,
          v: 0.6,
          wall: "trunk",
          zone: "root",
        };
      }
      if (within(l.bed, dx, -(dz - l.trayZ))) {
        return {
          h: 1.5 * l.k,
          inside: true,
          peak: 0.08,
          t: 0.3,
          v: 0.7,
          wall: "glaze",
          zone: "soil",
        };
      }
      if (within(l.tray, dx, -(dz - l.trayZ))) {
        return {
          h: 2 * l.k,
          inside: true,
          peak: 0.05,
          t: 0.3,
          v: 0.7,
          wall: "glaze",
          zone: "rim",
        };
      }
      return { h: 0.14, t: 0.1, v: 0.58, zone: "floor" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const t = l.trunk;
    const foot = t.w + l.f;
    return [
      {
        at: [0, l.trayZ],
        dark: "glazeDark",
        light: "glazeLight",
        outline: l.tray,
        hole: l.bed,
      },
      {
        at: [0, l.trayZ],
        dark: "soilDark",
        light: "soilLight",
        outline: l.bed,
      },
      ...l.moss.map(
        ([x, z, r]): PixelInlay => ({
          at: [x, z],
          light: "mossLight",
          outline: starPoints(7, r, r * 0.8),
        }),
      ),
      // The roots running out over the soil from the trunk's foot
      ...l.roots.map(
        ([x, z]): PixelInlay => ({
          at: [0, 0],
          dark: "barkDark",
          light: "barkLight",
          outline: band([t.x, -t.z], [x, -z], Math.max(0.7, l.half * 0.055)),
        }),
      ),
      {
        at: [t.x, t.z],
        dark: "barkDark",
        light: "barkLight",
        outline: starPoints(6, foot * 1.3, foot),
      },
      ...l.pads.flatMap((c, i): PixelInlay[] => [
        {
          at: [c.x, c.z],
          dark: i === 2 ? "leafDark" : "leafDeep",
          light: i === 2 ? "leaf" : "leafLow",
          outline: c.outline,
        },
        // The top of the pad, catching the light
        {
          at: [c.x - c.r * 0.12, c.z - c.r * 0.12],
          light: i === 2 ? "leafHi" : "leaf",
          outline: starPoints(7, c.r * 0.42, c.r * 0.34),
        },
      ]),
    ];
  },
  eyePiece: stones,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "cloud",
      share: 1,
      make: single(BERRY, "bloomDark", 0.2),
    },
    {
      on: "light",
      where: "inside",
      zone: "cloud",
      share: 1,
      make: single(BLOOM, "bloomLight", 0.03),
    },
    {
      on: "light",
      where: "outside",
      zone: "floor",
      share: 0.3,
      make: single(PEBBLE, "pebble", 0.14),
    },
    {
      on: "dark",
      where: "outside",
      zone: "floor",
      share: 0.2,
      make: single(PEBBLE, "pebbleDark", 0.14),
    },
  ],
};

export const bonsai = pixelScene(bonsaiSubject);

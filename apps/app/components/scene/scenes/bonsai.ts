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
 * Bonsai: a grove of three small trees in one tray seen from above, drawn
 * with the code's own modules. Every dark module is a tile in one family
 * (juniper greens by default); the light modules under the trees are their
 * pale leaves. Three clouds of foliage spread over a glazed tray of soil
 * and moss, the roots showing between them, with pebbles on the floor
 * round it and a stack of river stones in each finder eye. At an angle the
 * tray is a low glazed dish and the three trees stand in it at three
 * heights, each crown on its own trunk (see pixel-kit.ts).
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
    leafHi: 0xff_ff_f4,
    leafDark: family[2],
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

/** The tray and the tree's three clouds for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const wide = half * 0.56;
  const deep = half * 0.36;
  const rim = Math.max(1, half * 0.075);
  const cloud = (x: number, z: number, r: number, top: number) => ({
    x: half * x,
    z: half * z,
    r: half * r,
    top: size * top,
    outline: starPoints(9, half * r, half * r * 0.8),
  });
  return {
    half,
    k: (size / 29) ** 0.8,
    tray: roundRect(wide, deep, rim * 1.6),
    bed: roundRect(wide - rim, deep - rim, rim),
    foot: [half * 0.04, half * 0.2] as const,
    // Two lower trees at either side, the tallest behind
    clouds: [
      cloud(-0.36, 0.1, 0.25, 0.2),
      cloud(0.38, 0.0, 0.23, 0.27),
      cloud(0.0, -0.22, 0.3, 0.4),
    ],
    moss: [
      [-half * 0.2, half * 0.26, half * 0.12],
      [half * 0.34, half * 0.24, half * 0.1],
    ] as [number, number, number][],
  };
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
    leafHi: "pale",
    leafDark: "bright",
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
    return ({ dx, dz }) => {
      for (let i = l.clouds.length - 1; i >= 0; i--) {
        const c = l.clouds[i] as (typeof l.clouds)[number];
        const d = Math.hypot(dx - c.x, dz - c.z);
        if (d <= c.r && within(c.outline, dx - c.x, -(dz - c.z))) {
          // A crown of foliage: domed, on its trunk
          const h = c.top * (1 - 0.22 * (d / c.r) ** 2);
          // A side tree's trunk leans in: it stands under the inner side of its crown
          const lx = c.x + Math.sign(l.foot[0] - c.x) * c.r * 0.45;
          const stem =
            i === 2
              ? d < 1 && { slot: "trunk", w: 0.95 }
              : Math.hypot(dx - lx, dz - c.z) < 0.75 && {
                  slot: "trunk",
                  w: 0.6,
                };
          return {
            h,
            from: h - 1.1,
            inside: true,
            peak: 0.3,
            stem: stem || undefined,
            t: 0.55 + 0.2 * i,
            v: 0.82 + 0.09 * i,
            wall: "leafWall",
            zone: "cloud",
          };
        }
      }
      if (within(l.bed, dx, -dz)) {
        return {
          h: 0.85 * l.k,
          inside: true,
          peak: 0.08,
          t: 0.3,
          v: 0.7,
          wall: "glaze",
          zone: "soil",
        };
      }
      if (within(l.tray, dx, -dz)) {
        return {
          h: 1.2 * l.k,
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
    const top = l.clouds[2] as (typeof l.clouds)[number];
    return [
      {
        at: [0, 0],
        dark: "glazeDark",
        light: "glazeLight",
        outline: l.tray,
        hole: l.bed,
      },
      { at: [0, 0], dark: "soilDark", light: "soilLight", outline: l.bed },
      ...l.moss.map(
        ([x, z, r]): PixelInlay => ({
          at: [x, z],
          light: "mossLight",
          outline: starPoints(7, r, r * 0.8),
        }),
      ),
      // The roots running between the three trees
      {
        at: [0, 0],
        dark: "barkDark",
        light: "barkLight",
        outline: band(
          [l.foot[0], -l.foot[1]],
          [top.x, -top.z],
          Math.max(1, l.half * 0.09),
        ),
      },
      ...l.clouds.slice(0, 2).map(
        (c): PixelInlay => ({
          at: [0, 0],
          dark: "barkDark",
          light: "barkLight",
          outline: band(
            [l.foot[0], -l.foot[1] * 0.4],
            [c.x, -c.z],
            Math.max(0.7, l.half * 0.055),
          ),
        }),
      ),
      ...l.clouds.flatMap((c): PixelInlay[] => [
        { at: [c.x, c.z], dark: "leafDark", light: "leaf", outline: c.outline },
        // The top of the dome, catching the light
        {
          at: [c.x - c.r * 0.12, c.z - c.r * 0.12],
          light: "leafHi",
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

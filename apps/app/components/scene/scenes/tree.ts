import * as THREE from "three";
import {
  discPoints,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Pixel tree: a fir seen from above, drawn with the code's own modules.
 * Every dark module is a tile in one family of greens: the boughs lie in
 * tiers of eight points, deeper under each tier and lighter at its tips,
 * with the ground round the tree at the family's teal end. On top sit
 * ornaments a module across, larger ones over blocks of four dark modules,
 * small warm lights, a star at the middle toned by each module it crosses,
 * and a wrapped gift in each finder eye. At an angle the tiles stand as a
 * tall cone with the star upright on top (see pixel-kit.ts).
 */

const frac = (v: number) => v - Math.floor(v);
/** Points on each tier of boughs, seen from above. */
const POINTS = 8;

/** A colour's hue as a clear pastel of lightness `l`, for shapes on light modules. */
const pastel = (hex: number, l: number, s = 0.62) => {
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(hex).getHSL(hsl);
  return new THREE.Color().setHSL(hsl.h, s, l).getHex();
};

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  ornaments: [number, number, number, number],
  gifts: [number, number, number],
  ribbon: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    orn0: ornaments[0],
    orn1: ornaments[1],
    orn2: ornaments[2],
    orn3: ornaments[3],
    big0: ornaments[0],
    big1: ornaments[1],
    big2: ornaments[2],
    big3: ornaments[3],
    gift0: gifts[0],
    gift1: gifts[1],
    gift2: gifts[2],
    ribbon,
    lamp: 0xff_c4_3a,
    star: 0xff_d2_4a,
    starLight: 0xff_cc_30,
    starDark: 0xc8_86_08,
    shade: 0xeb_e4_d2,
    // A clear tier, then a nearly white one, so each tier's edge shows from above
    bough0: pastel(family[2], 0.7, 0.9),
    bough1: pastel(family[1], 0.93, 0.5),
  },
});

const PALETTES: Record<string, PixelPalette> = {
  forest: palette(
    [0x1c_5e_56, 0x1f_6e_3c, 0x4a_8e_2a],
    0x14_4a_30,
    0xb4_c8_a8,
    [0xd0_22_30, 0x7a_3a_d0, 0x24_58_c8, 0xc0_2a_78],
    [0xa8_1c_28, 0x1e_48_a0, 0x8a_22_70],
    0x10_3a_22,
  ),
  spruce: palette(
    [0x1e_4e_6a, 0x1a_62_62, 0x2a_7c_5c],
    0x12_40_4a,
    0xa8_c4_c8,
    [0x2a_62_d0, 0x8a_8f_9a, 0x6a_3a_c0, 0x0e_86_96],
    [0x1e_48_a0, 0x5a_3a_a8, 0x0c_66_7a],
    0x5a_62_70,
  ),
  holly: palette(
    [0x1a_56_48, 0x1e_6a_34, 0x3e_86_2e],
    0x12_46_28,
    0xd8_b0_a8,
    [0xd0_22_30, 0xb8_18_26, 0xd8_3a_3a, 0xa8_14_2c],
    [0xa8_1c_28, 0x8a_14_20, 0xb0_2a_30],
    0x1a_50_2a,
  ),
  gilded: palette(
    [0x3a_52_2a, 0x4a_62_22, 0x6e_78_1e],
    0x2c_40_1c,
    0xd4_c0_8a,
    [0xc8_8a_10, 0xa8_70_0c, 0xd8_a0_28, 0x8a_5a_10],
    [0x7a_1e_1e, 0x7a_52_0a, 0x5e_2a_0a],
    0x24_36_0f,
  ),
  plum: palette(
    [0x4a_2a_6a, 0x6a_2a_6e, 0x8a_30_5e],
    0x3a_1e_52,
    0xcc_b4_d0,
    [0xd0_3a_8a, 0xe0_8a_10, 0x7a_4a_e0, 0xc0_2a_50],
    [0x8a_1e_50, 0x4a_2a_a0, 0x0e_6a_6a],
    0x2a_16_40,
  ),
  midnight: palette(
    [0x1e_2a_5e, 0x22_3e_7a, 0x2a_5a_8e],
    0x16_20_48,
    0xb0_b8_d4,
    [0xe0_8a_10, 0x4a_6a_e0, 0xc0_2a_78, 0x8a_8f_9a],
    [0x8a_1e_3a, 0x6a_2a_8a, 0x0e_6a_6a],
    0x10_18_38,
  ),
};

const ORNAMENT = new THREE.IcosahedronGeometry(0.48, 0);
const BAUBLE = new THREE.IcosahedronGeometry(0.92, 1);
const CAP = new THREE.CylinderGeometry(0.2, 0.24, 0.22, 6);
const BOX = new THREE.BoxGeometry(2.9, 2.3, 2.9);
const BAND_X = new THREE.BoxGeometry(0.62, 2.33, 2.93);
const BAND_Z = new THREE.BoxGeometry(2.93, 2.33, 0.62);
const LOOP = new THREE.OctahedronGeometry(0.62, 0).scale(1, 0.5, 0.6);
const KNOT = new THREE.BoxGeometry(0.44, 0.4, 0.44);
const STAR = new THREE.ExtrudeGeometry(
  new THREE.Shape(
    starPoints(5, 0.46, 0.2).map(([x, y]) => new THREE.Vector2(x, y)),
  ),
  { depth: 0.1, bevelEnabled: false },
).translate(0, 0, -0.05);

/** A wrapped gift filling the eye's middle: a box, a ribbon both ways, a bow. */
function gift(m: PixelMaterials, index: number): THREE.Object3D {
  const group = new THREE.Group();
  const ribbon = m.ribbon as THREE.Material;
  group.add(
    pixelPart(BOX, m[`gift${index % 3}`] as THREE.Material, [0, 1.15, 0]),
    pixelPart(BAND_X, ribbon, [0, 1.165, 0]),
    pixelPart(BAND_Z, ribbon, [0, 1.165, 0]),
    pixelPart(KNOT, ribbon, [0, 2.5, 0]),
  );
  for (const side of [-1, 1]) {
    const loop = pixelPart(LOOP, ribbon, [side * 0.62, 2.58, 0]);
    loop.rotation.z = side * 0.5;
    group.add(loop);
  }
  return group;
}

/** How far the tree reaches, and how tall it stands, for a code's size. */
const reach = (size: number) => (size / 2) * 0.66;
const tiersOf = (size: number) => (size <= 33 ? 4 : 5);
/** How far tier `k` (0 at the top) reaches at `theta`: a star of eight points. */
const tierReach = (size: number, k: number, theta: number) => {
  const tiers = tiersOf(size);
  const tip =
    1 -
    2 *
      Math.abs(
        frac((theta * POINTS) / (2 * Math.PI) + (tiers - k) * 0.5) - 0.5,
      );
  return ((reach(size) * (k + 1)) / tiers) * (0.72 + 0.28 * tip);
};

/** The star's reach from above: about three modules across on a short link. */
const starReach = (size: number) => 2 * (size / 29);

export const treeSubject: PixelSubject = {
  id: "tree",
  palettes: PALETTES,
  lift: 0.93,
  motif: [
    [0, 0.34],
    [0.26, -0.22],
    [-0.26, -0.22],
  ],
  slots: {
    orn0: "dark",
    orn1: "dark",
    orn2: "dark",
    orn3: "dark",
    big0: "bright",
    big1: "bright",
    big2: "bright",
    big3: "bright",
    gift0: "base",
    gift1: "base",
    gift2: "base",
    ribbon: "base",
    lamp: "pale",
    star: "light",
    starLight: "pale",
    starDark: "bright",
    shade: "pale",
    bough0: "pale",
    bough1: "pale",
  },
  plan: (size) => {
    const radius = reach(size);
    const tiers = tiersOf(size);
    const height = size * 0.58;
    return ({ r, theta, x, y }) => {
      // Tiers of boughs, each a star of eight points, every other one
      // turned half a point, the upper ones lying over the lower: from
      // above, rings that run from deep under a tier to light at its tips
      let inner = 0;
      for (let k = 0; k < tiers; k++) {
        const outer = tierReach(size, k, theta);
        if (r <= outer) {
          const f = Math.min(1, Math.max(0, (r - inner) / (outer - inner)));
          const wobble = frac(Math.sin(x * 12.9 + y * 78.2) * 437.5) - 0.5;
          return {
            h: Math.max(
              1,
              height * (1 - (k + 0.85 * f ** 1.3) / tiers) + 0.3 * wobble,
            ),
            inside: true,
            peak: 0.45,
            // Tier by tier a light ring, then a deep one, the outermost light
            ...((tiers - 1 - k) % 2 === 0
              ? { t: 0.86 + 0.14 * f, v: 0.9 + 0.1 * f }
              : { t: 0.42 + 0.1 * f, v: 0.5 + 0.08 * f }),
            // The garland hangs along each tier's edge
            zone: f > 0.62 ? "edge" : undefined,
          };
        }
        inner = Math.max(inner, outer);
      }
      // The ground round the tree, deeper in the tree's shadow
      return { h: 0.16, t: 0.04, v: r < radius * 1.22 ? 0.4 : 0.52 };
    };
  },
  inlays: (size) => {
    const radius = reach(size);
    const star = starReach(size);
    const tiers = tiersOf(size);
    // Each tier's boughs on the light modules too, pale, light and deeper
    // by turns like the tiles, the lower tiers under the upper
    const boughs = Array.from({ length: tiers }, (_, i) => {
      const k = tiers - 1 - i;
      return {
        at: [0, 0] as const,
        light: i % 2 === 0 ? "bough0" : "bough1",
        outline: Array.from({ length: POINTS * 4 }, (_unused, n) => {
          const theta = (n / (POINTS * 4)) * Math.PI * 2;
          const r = tierReach(size, k, theta);
          return [Math.cos(theta) * r, -Math.sin(theta) * r] as const;
        }),
      };
    });
    return [
      {
        at: [0, 0],
        light: "shade",
        outline: discPoints(radius * 1.22, 32),
        hole: discPoints(radius * 1.0, 32),
      },
      ...boughs,
      {
        at: [0, 0],
        dark: "starDark",
        light: "starLight",
        outline: starPoints(5, star, star * 0.42),
      },
    ];
  },
  eyePiece: gift,
  things: [
    {
      on: "dark",
      where: "inside",
      share: 1,
      make: (m, rand) =>
        pixelPart(
          ORNAMENT,
          m[`orn${Math.floor(rand() * 4)}`] as THREE.Material,
          [0, 0.34, 0],
        ),
    },
    {
      on: "dark",
      where: "inside",
      share: 0,
      span: 2,
      count: (size) => (size <= 33 ? 5 : Math.round(size * 0.6)),
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m[`big${Math.floor(rand() * 4)}`] as THREE.Material;
        group.add(
          pixelPart(BAUBLE, tone, [0, 0.8, 0]),
          pixelPart(CAP, tone, [0, 1.76, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "inside",
      share: 0,
      count: (size) => Math.round(size * 0.55),
      make: (m, rand) =>
        pixelPart(
          ORNAMENT,
          m[`big${Math.floor(rand() * 4)}`] as THREE.Material,
          [0, 0.34, 0],
        ),
    },
    {
      on: "light",
      where: "inside",
      zone: "edge",
      share: 0,
      count: (size) => Math.round(size * 2.4),
      make: (m, _rand, size) => {
        const lamp = pixelPart(
          new THREE.CircleGeometry(0.18 * Math.sqrt(size / 29), 10).rotateX(
            -Math.PI / 2,
          ),
          m.lamp as THREE.Material,
          [0, 0.07, 0],
        );
        lamp.castShadow = false;
        return lamp;
      },
    },
  ],
  topper: {
    slot: "star",
    size: (codeSize) => Math.max(3.4, codeSize * 0.12),
    make: (m) => pixelPart(STAR, m.star as THREE.Material),
  },
};

export const tree = pixelScene(treeSubject);

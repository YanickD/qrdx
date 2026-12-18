import * as THREE from "three";
import {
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
 * with the ground round the tree at the family's teal end. On top sit a
 * few faceted ornaments, small warm lights, a star at the middle and a
 * wrapped gift in each finder eye. At an angle the tiles stand at the
 * tree's height (see pixel-kit.ts).
 */

const frac = (v: number) => v - Math.floor(v);
/** Points on each tier of boughs, seen from above. */
const POINTS = 8;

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
    gift0: gifts[0],
    gift1: gifts[1],
    gift2: gifts[2],
    ribbon,
    lamp: 0xf8_b0_30,
    star: 0xff_d2_4a,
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

const ORNAMENT = new THREE.IcosahedronGeometry(0.27, 0);
const LAMP = new THREE.CircleGeometry(0.19, 12).rotateX(-Math.PI / 2);
const BOX = new THREE.BoxGeometry(2.7, 1.5, 2.7);
const BAND_X = new THREE.BoxGeometry(0.5, 1.53, 2.73);
const BAND_Z = new THREE.BoxGeometry(2.73, 1.53, 0.5);
const LOOP = new THREE.OctahedronGeometry(0.5, 0).scale(1, 0.5, 0.55);
const KNOT = new THREE.BoxGeometry(0.34, 0.34, 0.34);
const STAR = new THREE.ExtrudeGeometry(
  new THREE.Shape(
    starPoints(5, 0.46, 0.2).map(([x, y]) => new THREE.Vector2(x, y)),
  ),
  { depth: 0.1, bevelEnabled: false },
).translate(0, 0, -0.05);

/** A wrapped gift: a box, a ribbon both ways, a bow. */
function gift(m: PixelMaterials, index: number): THREE.Object3D {
  const group = new THREE.Group();
  const ribbon = m.ribbon as THREE.Material;
  group.add(
    pixelPart(BOX, m[`gift${index % 3}`] as THREE.Material, [0, 0.75, 0]),
    pixelPart(BAND_X, ribbon, [0, 0.765, 0]),
    pixelPart(BAND_Z, ribbon, [0, 0.765, 0]),
    pixelPart(KNOT, ribbon, [0, 1.66, 0]),
  );
  for (const side of [-1, 1]) {
    const loop = pixelPart(LOOP, ribbon, [side * 0.5, 1.72, 0]);
    loop.rotation.z = side * 0.5;
    group.add(loop);
  }
  return group;
}

export const treeSubject: PixelSubject = {
  id: "tree-pixel",
  palettes: PALETTES,
  lift: 0.86,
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
    gift0: "base",
    gift1: "base",
    gift2: "base",
    ribbon: "base",
    lamp: "light",
    star: "light",
  },
  plan: (size) => {
    const radius = (size / 2) * 0.7;
    const tiers = size <= 29 ? 3 : size <= 45 ? 4 : 5;
    const height = radius * 1.08;
    return ({ r, theta, x, y }) => {
      // Tiers of boughs, each a star of eight points, every other one
      // turned half a point, the upper ones lying over the lower
      let inner = 0;
      for (let k = 0; k < tiers; k++) {
        const tip =
          1 -
          2 *
            Math.abs(
              frac((theta * POINTS) / (2 * Math.PI) + (tiers - k) * 0.5) - 0.5,
            );
        const outer = ((radius * (k + 1)) / tiers) * (0.66 + 0.34 * tip);
        if (r <= outer) {
          const f = Math.min(1, Math.max(0, (r - inner) / (outer - inner)));
          const wobble = frac(Math.sin(x * 12.9 + y * 78.2) * 437.5) - 0.5;
          return {
            h: Math.max(
              0.7,
              height * (1 - (k + 0.9 * f ** 1.2) / tiers) + 0.3 * wobble,
            ),
            inside: true,
            t: 0.5 + 0.5 * f,
            v: 0.68 + 0.32 * f,
          };
        }
        inner = Math.max(inner, outer);
      }
      // The ground round the tree
      return { h: 0.16, t: 0.08, v: 0.9 };
    };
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
          [0, 0.22, 0],
        ),
    },
    {
      on: "light",
      where: "inside",
      share: 0.7,
      make: (m) => {
        const lamp = pixelPart(LAMP, m.lamp as THREE.Material, [0, 0.02, 0]);
        lamp.castShadow = false;
        return lamp;
      },
    },
  ],
  topper: {
    slot: "star",
    size: (codeSize) => Math.max(3, codeSize * 0.11),
    make: (m) => pixelPart(STAR, m.star as THREE.Material),
  },
};

export const treePixel = pixelScene(treeSubject);

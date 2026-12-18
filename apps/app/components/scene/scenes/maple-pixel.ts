import * as THREE from "three";
import {
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Pixel maple: an autumn canopy seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family of rusts: amber at the
 * crown's middle, rust and maroon towards its lobed edge, the fallen
 * leaves on the ground deepest. On top lie a few bright leaves, and a
 * pumpkin sits in each finder eye. At an angle the tiles stand as the
 * crown's dome (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  leaves: [number, number, number],
  pumpkin: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    leaf0: leaves[0],
    leaf1: leaves[1],
    ember: leaves[2],
    pumpkin,
    stem: 0x3a_4a_1a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  rust: palette(
    [0x6e_1e_1c, 0xa8_3a_14, 0xc0_72_0c],
    0x5a_1c_14,
    0xdc_be_a4,
    [0xf8_92_30, 0xf8_c0_3a, 0xd8_3a_1a],
    0x9a_46_08,
  ),
  amber: palette(
    [0x7a_42_0c, 0xa8_66_08, 0xb8_8a_0c],
    0x5e_36_0a,
    0xdc_c8_9a,
    [0xf8_b0_30, 0xf4_d8_5a, 0xc8_52_0c],
    0x8a_3a_0a,
  ),
  crimson: palette(
    [0x5e_14_2a, 0x9a_1a_22, 0xb8_3a_18],
    0x4e_10_20,
    0xdc_b4_b0,
    [0xf8_7a_5a, 0xf8_a8_3a, 0xd8_22_3a],
    0x9a_3a_0c,
  ),
  plum: palette(
    [0x4a_1e_4e, 0x7a_22_4a, 0x9a_30_30],
    0x3c_18_40,
    0xd4_b8_c8,
    [0xf8_8a_a0, 0xf8_b8_5a, 0xc8_2a_6a],
    0x8a_3a_10,
  ),
  olive: palette(
    [0x4a_4a_14, 0x76_62_0e, 0xa8_6e_0c],
    0x3a_3c_12,
    0xd0_cc_a0,
    [0xf4_c0_3a, 0xf8_9a_3a, 0xc8_4a_14],
    0x9a_46_08,
  ),
  umber: palette(
    [0x42_26_1a, 0x66_38_1c, 0x8a_52_1c],
    0x34_1e_14,
    0xd4_c2_b0,
    [0xf0_a8_5a, 0xf4_cc_7a, 0xc0_4a_1a],
    0x8a_42_10,
  ),
};

/** A leaf with seven points and a stem. */
const LEAF = flatShape(
  [
    ...starPoints(7, 0.44, 0.22),
    [0.04, -0.2],
    [0.02, -0.47],
    [-0.02, -0.47],
  ].map(([x, y]) => [x as number, y as number] as const),
  0.03,
);
const PUMPKIN = new THREE.IcosahedronGeometry(1.32, 1).scale(1, 0.7, 1);
const STEM = new THREE.CylinderGeometry(0.13, 0.2, 0.5, 5);

function pumpkin(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(PUMPKIN, m.pumpkin as THREE.Material, [0, 0.9, 0]),
    pixelPart(STEM, m.stem as THREE.Material, [0, 1.95, 0]),
  );
  return group;
}

const leaf = (slot: string) => (m: PixelMaterials, rand: () => number) => {
  const mesh = pixelPart(LEAF, m[slot] as THREE.Material, [0, 0.02, 0]);
  mesh.rotation.y = rand() * Math.PI * 2;
  return mesh;
};

export const mapleSubject: PixelSubject = {
  id: "maple-pixel",
  palettes: PALETTES,
  lift: 0.9,
  motif: [
    [0, 0.34],
    [0.2, 0.04],
    [0, -0.26],
    [-0.2, 0.04],
  ],
  slots: {
    leaf0: "light",
    leaf1: "light",
    ember: "dark",
    pumpkin: "base",
    stem: "base",
  },
  plan: (size, rand) => {
    const radius = (size / 2) * 0.72;
    // The crown from above: one clump of leaves in the middle and five round it
    const turn = rand() * Math.PI * 2;
    const clumps = [{ r: radius * 0.6, x: 0, z: 0 }];
    for (let i = 0; i < 5; i++) {
      const a = turn + (i / 5) * Math.PI * 2;
      const out = radius * (0.5 + 0.08 * rand());
      clumps.push({
        r: radius * (0.4 + 0.1 * rand()),
        x: Math.cos(a) * out,
        z: Math.sin(a) * out,
      });
    }
    return ({ dx, dz, x, y }) => {
      let top = 0;
      for (const [i, clump] of clumps.entries()) {
        const q = Math.hypot(dx - clump.x, dz - clump.z) / clump.r;
        if (q < 1) {
          // Each clump a soft dome, the middle one standing highest
          top = Math.max(top, clump.r * (i === 0 ? 0.95 : 0.7) * (1 - q * q));
        }
      }
      if (top > 0) {
        const f = Math.min(1, top / (radius * 0.57));
        const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.18;
        return {
          h: 0.55 + top + wobble,
          inside: true,
          t: 0.3 + 0.7 * f,
          v: 0.8 + 0.2 * f,
        };
      }
      // Fallen leaves on the ground
      return { h: 0.16, t: 0.06, v: 0.88 };
    };
  },
  eyePiece: pumpkin,
  things: [
    { on: "light", where: "any", share: 0.8, make: leaf("leaf0") },
    { on: "light", where: "any", share: 0.5, make: leaf("leaf1") },
    { on: "dark", where: "any", share: 0.55, make: leaf("ember") },
  ],
};

export const maplePixel = pixelScene(mapleSubject);

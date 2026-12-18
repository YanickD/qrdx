import * as THREE from "three";
import { finderOrigins } from "../qr-layout";
import {
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Pixel lotus: a pond seen from above, drawn with the code's own modules.
 * Every dark module is a tile of water in one family of teals, with rings
 * spreading from the lily pads, which are the family's green end and stand
 * a little higher. On top sit a few pale lotus flowers, closed buds and
 * small fish, and a lotus in bloom on a pad in each finder eye (see
 * pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  petal: number,
  bloom: number,
  fish: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    petal,
    heart: 0xff_cc_3a,
    bud: bloom,
    fish,
    pad: family[2],
    bloom,
    seed: 0x8a_62_08,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  teal: palette(
    [0x14_4e_72, 0x12_70_7a, 0x2e_86_52],
    0x0e_46_56,
    0xa8_c8_c6,
    0xff_a4_c4,
    0xc0_24_6e,
    0xe0_52_14,
  ),
  jade: palette(
    [0x16_5c_58, 0x1c_78_56, 0x56_8e_2c],
    0x10_4a_3c,
    0xb0_cc_b0,
    0xff_b4_cc,
    0xb8_2a_5a,
    0xe0_52_14,
  ),
  lagoon: palette(
    [0x1c_3c_8a, 0x16_5e_9a, 0x12_82_8a],
    0x14_30_6a,
    0xa8_bc_dc,
    0xff_b4_a4,
    0xc8_3a_3a,
    0xd8_8a_0a,
  ),
  dusk: palette(
    [0x3a_2c_7a, 0x4a_3e_96, 0x2e_62_9a],
    0x2a_20_5e,
    0xc0_b8_dc,
    0xff_b0_d8,
    0xb8_2a_8a,
    0xe0_62_3a,
  ),
  moss: palette(
    [0x2a_52_3e, 0x48_66_2a, 0x7a_7a_1e],
    0x20_40_2a,
    0xc4_c8_9c,
    0xff_c8_a0,
    0xb8_4a_1e,
    0xc8_3a_2a,
  ),
  ink: palette(
    [0x1a_22_34, 0x22_32_4a, 0x2a_4a_5e],
    0x12_18_28,
    0xb8_bc_c8,
    0xff_9c_b8,
    0xc0_24_6e,
    0xe0_52_14,
  ),
};

const PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.1, 0.06, 0.23);
const HEART = new THREE.IcosahedronGeometry(0.09, 0);
const BUD = new THREE.OctahedronGeometry(1, 0).scale(0.15, 0.27, 0.15);
const FISH = new THREE.OctahedronGeometry(1, 0).scale(0.12, 0.07, 0.3);
const TAIL = new THREE.OctahedronGeometry(1, 0).scale(0.13, 0.04, 0.1);
const PAD = new THREE.CylinderGeometry(1.42, 1.42, 0.16, 10);
const BIG_PETAL = new THREE.OctahedronGeometry(1, 0).scale(0.3, 0.14, 0.62);
const SEED = new THREE.IcosahedronGeometry(0.24, 0);

/** A ring of petals round the origin, their tips lifted. */
function petals(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
  at: number,
  y: number,
  lift: number,
  turn = 0,
): THREE.Object3D[] {
  return Array.from({ length: count }, (_, i) => {
    const a = turn + (i / count) * Math.PI * 2;
    const petal = pixelPart(geometry, material, [
      Math.sin(a) * at,
      y,
      Math.cos(a) * at,
    ]);
    petal.rotation.order = "YXZ";
    petal.rotation.y = a;
    petal.rotation.x = -lift;
    return petal;
  });
}

/** A lotus in bloom on its pad, for a finder eye. */
function bloom(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const tone = m.bloom as THREE.Material;
  group.add(
    pixelPart(PAD, m.pad as THREE.Material, [0, 0.08, 0]),
    ...petals(BIG_PETAL, tone, 8, 0.62, 0.34, 0.3),
    ...petals(BIG_PETAL, tone, 6, 0.36, 0.56, 0.75, Math.PI / 6),
    pixelPart(SEED, m.seed as THREE.Material, [0, 0.74, 0]),
  );
  return group;
}

export const lotusSubject: PixelSubject = {
  id: "lotus-pixel",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 38, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.32],
    [0.2, 0],
    [0, -0.2],
    [-0.2, 0],
  ],
  slots: {
    petal: "light",
    heart: "light",
    bud: "dark",
    fish: "dark",
    pad: "base",
    bloom: "base",
    seed: "base",
  },
  plan: (size, rand) => {
    const half = size / 2;
    // Lily pads: round, each with its notch, clear of the finder eyes and of each other
    const pads: { notch: number; r: number; x: number; z: number }[] = [];
    const eyes = finderOrigins(size).map((o) => [
      o.x + 3.5 - half,
      o.y + 3.5 - half,
    ]);
    const want = Math.round(size / 4.5);
    for (let i = 0; i < 400 && pads.length < want; i++) {
      const r = (size <= 33 ? 2.3 : 3) + rand() * (size <= 33 ? 1.3 : 2.4);
      const x = (rand() * 2 - 1) * (half - r - 0.5);
      const z = (rand() * 2 - 1) * (half - r - 0.5);
      const clear =
        eyes.every(([ex, ez]) => Math.hypot(x - ex, z - ez) > r + 5.4) &&
        pads.every((p) => Math.hypot(x - p.x, z - p.z) > r + p.r + 1.6);
      if (clear) pads.push({ notch: rand() * Math.PI * 2, r, x, z });
    }
    return ({ dx, dz }) => {
      let nearest = Number.POSITIVE_INFINITY;
      for (const pad of pads) {
        const d = Math.hypot(dx - pad.x, dz - pad.z);
        const a = Math.atan2(dz - pad.z, dx - pad.x) - pad.notch;
        const inNotch =
          d > 0.9 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.32;
        if (d <= pad.r && !inNotch) {
          const f = d / pad.r;
          return {
            h: 0.62,
            inside: true,
            t: 0.82 + 0.18 * f,
            v: 0.8 + 0.2 * f,
          };
        }
        nearest = Math.min(nearest, d - pad.r);
      }
      // Water: rings spreading from the pads
      const ring = 0.5 + 0.5 * Math.sin(nearest * 1.7);
      return {
        h: 0.14 + 0.06 * ring,
        t: 0.12 + 0.3 * ring,
        v: 0.82 + 0.18 * ring,
      };
    };
  },
  eyePiece: bloom,
  things: [
    {
      on: "light",
      where: "inside",
      share: 1,
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m.petal as THREE.Material;
        group.add(
          ...petals(PETAL, tone, 7, 0.22, 0.07, 0.3, rand() * 6),
          ...petals(PETAL, tone, 5, 0.12, 0.16, 0.8, rand() * 6),
          pixelPart(HEART, m.heart as THREE.Material, [0, 0.24, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "inside",
      share: 0.6,
      make: (m) => pixelPart(BUD, m.bud as THREE.Material, [0, 0.27, 0]),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.45,
      make: (m, rand) => {
        const group = new THREE.Group();
        const tone = m.fish as THREE.Material;
        group.add(
          pixelPart(FISH, tone, [0, 0.07, 0.06]),
          pixelPart(TAIL, tone, [0, 0.06, -0.33]),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
  ],
};

export const lotusPixel = pixelScene(lotusSubject);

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
  starPoints,
} from "./pixel-kit";

/**
 * Pongal: a clay pot boiling over, seen from above on a kolam, drawn with
 * the code's own modules. Every dark module is a tile in one family
 * (terracotta by default) and the light modules of the round yard are pale
 * earth. The pot stands in the middle, its mouth full of froth that spills
 * over the rim in scallops and runs down in drops; a kolam of two crossed
 * squares, a ring and eight dots is drawn round it in rice flour, with
 * marigolds on it and sugarcane standing at either side. At an angle the
 * pot is a round-shouldered pot under a dome of froth and the cane stands
 * tall (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    yard: 0xf4_c8_a8,
    kolam: 0xff_ff_ff,
    kolamDark: 0xc4_8e_74,
    clayDark: 0xa0_44_1c,
    clayLight: 0xf6_c0_94,
    clay: 0xc8_5a_2a,
    bandDark: 0x7a_5a_08,
    bandLight: 0xff_e0_6a,
    milk: 0xff_ff_ff,
    frothDark: 0xb4_7c_26,
    froth: 0xf6_f0_e4,
    marigold: 0xf0_9a_1e,
    kumkum: 0xd0_2a_2a,
    ember: 0xe0_6a_1a,
    cane: 0x7a_3a_6a,
    caneTop: 0x4a_22_42,
    caneLeaf: 0x2a_6a_26,
    potBase: 0x86_3a_18,
    potRim: 0x6a_2a_10,
    potFroth: 0x7a_6a_5a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  terracotta: palette(
    [0x56_1c_0e, 0x96_3a_18, 0xae_5e_22],
    0x4c_18_0c,
    0xe0_c4_b0,
  ),
  turmeric: palette(
    [0x5a_32_08, 0x96_5e_0c, 0xae_82_14],
    0x50_2c_06,
    0xdc_cc_a4,
  ),
  leaf: palette([0x16_3e_1e, 0x22_66_2a, 0x4a_82_26], 0x12_36_1a, 0xb4_cc_ac),
  kumkum: palette([0x5e_10_26, 0x9e_1e_3e, 0xb8_3a_4e], 0x52_0e_20, 0xe4_c0_c8),
  cane: palette([0x3e_18_4e, 0x6a_2a_7a, 0x86_42_86], 0x34_14_42, 0xd0_bc_d8),
  indigo: palette([0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2], 0x14_1a_4e, 0xb4_bc_dc),
};

const MARIGOLD = flatShape(starPoints(8, 0.4, 0.28), 0.14);
const DOT = flatShape(discPoints(0.24, 8), 0.1);
const EMBER = new THREE.ConeGeometry(0.22, 0.6, 5);
const CANE = new THREE.CylinderGeometry(0.2, 0.2, 1, 6, 1, true);
const CANE_TOP = new THREE.CylinderGeometry(0.21, 0.21, 0.06, 6);
const CANE_RING = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 6);
const CANE_LEAF = new THREE.ConeGeometry(0.4, 1.1, 4);
const POT = new THREE.IcosahedronGeometry(1.4, 1).scale(1, 0.82, 1);
const POT_NECK = new THREE.CylinderGeometry(0.95, 0.8, 0.4, 10);
const POT_FROTH = new THREE.IcosahedronGeometry(0.8, 1).scale(1, 0.6, 1);

/** A small pot of its own, filling the eye's middle. */
function eyePot(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(POT, m.potBase as THREE.Material, [0, 1.12, 0]),
    pixelPart(POT_NECK, m.potRim as THREE.Material, [0, 2.3, 0]),
    pixelPart(POT_FROTH, m.potFroth as THREE.Material, [0, 2.6, 0]),
  );
  return group;
}

/** A stalk of sugarcane: jointed, with a tuft of leaves. */
function cane(m: PixelMaterials, rand: () => number, size: number) {
  const group = new THREE.Group();
  const tall = (5.5 + rand() * 2.5) * (size / 29) ** 0.8;
  const stalk = pixelPart(CANE, m.cane as THREE.Material, [0, tall / 2, 0]);
  stalk.scale.y = tall;
  group.add(
    stalk,
    pixelPart(CANE_TOP, m.caneTop as THREE.Material, [0, tall, 0]),
  );
  for (let y = 0.8; y < tall - 0.3; y += 0.9) {
    group.add(pixelPart(CANE_RING, m.caneTop as THREE.Material, [0, y, 0]));
  }
  const leaf = pixelPart(CANE_LEAF, m.caneLeaf as THREE.Material, [
    0,
    tall + 0.5,
    0,
  ]);
  leaf.rotation.y = rand() * Math.PI;
  group.add(leaf);
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The pot and the kolam for a code's size. */
function layout(size: number) {
  const half = size / 2;
  return {
    half,
    k: (size / 29) ** 0.8,
    mouth: half * 0.21,
    rim: half * 0.27,
    belly: half * 0.35,
    spill: half * 0.45,
    ring: half * 0.54,
    star: half * 0.68,
    yard: half * 0.72,
    line: Math.max(0.5, half * 0.04),
  };
}

export const pongalSubject: PixelSubject = {
  id: "pongal",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: discPoints(0.16, 8),
  slots: {
    yard: "pale",
    kolam: "pale",
    kolamDark: "bright",
    clayDark: "bright",
    clayLight: "pale",
    clay: "free",
    bandDark: "bright",
    bandLight: "pale",
    milk: "pale",
    frothDark: "bright",
    froth: "free",
    marigold: "light",
    kumkum: "dark",
    ember: "dark",
    cane: "free",
    caneTop: "base",
    caneLeaf: "base",
    potBase: "base",
    potRim: "base",
    potFroth: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      if (r <= l.mouth) {
        // The froth standing over the mouth
        return {
          h: (6 + 1.7 * (1 - (r / l.mouth) ** 2)) * l.k,
          inside: true,
          peak: 0.25,
          t: 0.6,
          v: 0.9,
          wall: "froth",
          zone: "froth",
        };
      }
      if (r <= l.rim) {
        return {
          h: 5.6 * l.k,
          inside: true,
          peak: 0.1,
          t: 0.5,
          v: 0.8,
          wall: "clay",
          zone: "rim",
        };
      }
      if (r <= l.belly) {
        // The pot's shoulder, wider than its mouth
        return {
          h: (4.7 - 2.2 * ((r - l.rim) / (l.belly - l.rim)) ** 2) * l.k,
          inside: true,
          peak: 0.3,
          t: 0.5,
          v: 0.8,
          wall: "clay",
          zone: "belly",
        };
      }
      if (
        Math.abs(Math.abs(dx) - l.half * 0.6) <= l.half * 0.07 &&
        Math.abs(dz) <= l.half * 0.16
      ) {
        return { h: 0.2, t: 0.3, v: 0.6, zone: "cane" };
      }
      if (r < l.yard) {
        return {
          h: 0.14,
          t: 0.4,
          v: 0.62,
          zone: r < l.spill ? "hearth" : "yard",
        };
      }
      return { h: 0.18, t: 0.1, v: 0.6, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const square = (turned: boolean): PixelInlay => {
      const corners = (radius: number) =>
        [0, 1, 2, 3].map((i): [number, number] => {
          const a = (i * Math.PI) / 2 + (turned ? Math.PI / 4 : 0);
          return [Math.cos(a) * radius, Math.sin(a) * radius];
        });
      return {
        at: [0, 0],
        dark: "kolamDark",
        light: "kolam",
        outline: corners(l.star),
        hole: corners(l.star - l.line * 1.5),
      };
    };
    const dots: PixelInlay[] = Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4;
      return {
        at: [Math.cos(a) * l.half * 0.585, Math.sin(a) * l.half * 0.585],
        dark: "kolamDark",
        light: "kolam",
        outline: discPoints(l.line * 0.9, 10),
      };
    });
    const drops: PixelInlay[] = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      const far = l.spill * (1 + 0.1 * (i % 3));
      return {
        at: [Math.cos(a) * far, Math.sin(a) * far],
        light: "milk",
        outline: discPoints(l.half * (0.035 + 0.012 * (i % 2)), 9),
      };
    });
    return [
      { at: [0, 0], light: "yard", outline: discPoints(l.yard, 48) },
      square(false),
      square(true),
      {
        at: [0, 0],
        dark: "kolamDark",
        light: "kolam",
        outline: discPoints(l.ring, 40),
        hole: discPoints(l.ring - l.line, 40),
      },
      ...dots,
      // The froth run over on the ground, and its drops
      {
        at: [0, 0],
        light: "milk",
        outline: starPoints(9, l.spill, l.spill * 0.84),
      },
      ...drops,
      // The pot: its shoulder, a turmeric band, the rim, the froth
      {
        at: [0, 0],
        dark: "clayDark",
        light: "clayLight",
        outline: discPoints(l.belly, 36),
      },
      {
        at: [0, 0],
        dark: "bandDark",
        light: "bandLight",
        outline: discPoints((l.belly + l.rim) / 2 + l.line * 0.4, 36),
        hole: discPoints((l.belly + l.rim) / 2 - l.line * 0.4, 36),
      },
      {
        at: [0, 0],
        light: "milk",
        outline: starPoints(7, l.belly * 0.99, l.rim * 0.9),
      },
      {
        at: [0, 0],
        dark: "clayDark",
        light: "clayLight",
        outline: discPoints(l.rim, 32),
        hole: discPoints(l.mouth, 32),
      },
      {
        at: [0, 0],
        dark: "frothDark",
        light: "milk",
        outline: discPoints(l.mouth, 28),
      },
    ];
  },
  eyePiece: eyePot,
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "cane",
      share: 0,
      count: (size) => size * 0.4,
      make: cane,
    },
    {
      on: "light",
      where: "outside",
      zone: "yard",
      share: 1,
      make: single(MARIGOLD, "marigold", 0.03),
    },
    {
      on: "dark",
      where: "outside",
      zone: "yard",
      share: 0.6,
      make: single(DOT, "kumkum", 0.03),
    },
    {
      on: "dark",
      where: "outside",
      zone: "hearth",
      share: 1,
      make: single(EMBER, "ember", 0.3),
    },
  ],
};

export const pongal = pixelScene(pongalSubject);

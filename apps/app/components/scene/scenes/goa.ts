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
 * Goa beach: a beach seen from above, drawn with the code's own modules.
 * Every dark module is a tile in one family (sea blues by default) and the
 * light modules of the round picture are pale water on the far side and
 * pale sand on the near side, with the white surf line between them. A
 * fishing boat with an outrigger lies off the beach, three umbrellas stand
 * in a row on the sand, and behind them are a thatched shack, its tiled
 * terrace and the palms. At an angle the palms stand on their trunks, the
 * umbrellas on their poles and the shack under its roof (see pixel-kit.ts).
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
    water: 0xa8_e4_ec,
    foam: 0xff_ff_ff,
    foamDark: 0x1e_56_6a,
    wetDark: 0x5a_40_12,
    wetLight: 0xf2_d8_a0,
    sandDark: 0x62_44_0a,
    sandLight: 0xff_ec_c0,
    sandWall: 0xe0_c0_7a,
    leafDark: 0x1e_52_18,
    leafLight: 0xd0_f0_a0,
    leafWall: 0x4a_a0_32,
    trunk: 0x8a_62_3a,
    hullDark: 0x4a_2a_14,
    hullLight: 0xf6_dc_b0,
    hullWall: 0x1e_6a_b4,
    deckDark: 0x14_32_6e,
    deckLight: 0xc8_e0_ff,
    trimDark: 0x9a_1e_2a,
    trimLight: 0xff_bc_c0,
    thatchDark: 0x5a_32_14,
    thatchLight: 0xf6_dc_a0,
    thatchWall: 0xc8_9a_4a,
    shackWall: 0xf0_d0_6a,
    ridgeDark: 0x3e_22_0e,
    ridgeLight: 0xff_f0_c8,
    tileDark: 0x14_32_6e,
    tileLight: 0xff_ff_ff,
    tileWall: 0xd8_d0_c0,
    motifDark: 0x76_5c_06,
    motifLight: 0xff_e4_62,
    redDark: 0x9a_1e_2a,
    redLight: 0xff_b0_b4,
    yellowDark: 0x76_5c_06,
    yellowLight: 0xff_e4_62,
    greenDark: 0x16_5a_4a,
    greenLight: 0xa8_f0_d8,
    ribDark: 0x2a_36_54,
    ribLight: 0xff_ff_ff,
    pole: 0xf4_f0_e4,
    starfish: 0xff_9a_6a,
    fleck: 0xff_ff_ff,
    buoy: 0xc8_2a_3a,
    eyeSand: 0x5a_3e_0c,
    eyeShade: 0xa8_1e_3a,
    eyeKnob: 0x8a_62_0a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  sea: palette([0x10_32_5e, 0x14_56_96, 0x16_7a_a6], 0x0e_2a_50, 0xa8_c8_dc),
  sunset: palette([0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18], 0x50_20_08, 0xe0_c8_a8),
  palm: palette([0x10_3e_2e, 0x16_62_42, 0x2e_82_4a], 0x0e_36_28, 0xb0_cc_bc),
  coral: palette([0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e], 0x52_10_2a, 0xe4_c0_cc),
  night: palette([0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e], 0x40_1a_52, 0xc8_bc_dc),
  lagoon: palette([0x10_3a_4a, 0x12_62_6e, 0x1a_80_72], 0x0e_32_40, 0xa8_cc_cc),
};

const STARFISH = flatShape(starPoints(5, 0.36, 0.15), 0.1);
const FLECK = flatShape(
  [
    [-0.4, -0.06],
    [-0.14, 0.1],
    [0.14, 0.1],
    [0.4, -0.06],
    [0.14, 0.02],
    [-0.14, 0.02],
  ],
  0.05,
);
const BUOY = new THREE.ConeGeometry(0.2, 0.5, 5);
const EYE_SAND = new THREE.CylinderGeometry(1.42, 1.42, 0.2, 12);
const EYE_POLE = new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6);
const EYE_SHADE = new THREE.ConeGeometry(1.3, 0.8, 8);
const EYE_KNOB = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 6);

/** A beach umbrella on a round of sand, filling the eye's middle. */
function eyeUmbrella(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_SAND, m.eyeSand as THREE.Material, [0, 0.1, 0]),
    pixelPart(EYE_POLE, m.eyeSand as THREE.Material, [0, 0.8, 0]),
    pixelPart(EYE_SHADE, m.eyeShade as THREE.Material, [0, 1.6, 0]),
    pixelPart(EYE_KNOB, m.eyeKnob as THREE.Material, [0, 2.05, 0]),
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

/**
 * The part of the round picture between two lines across it (each gives z
 * for an x), as an outline.
 */
function band(
  round: number,
  from: (x: number) => number,
  to: (x: number) => number,
): [number, number][] {
  const far: [number, number][] = [];
  const near: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const x = -round + (2 * round * i) / 40;
    const rim = Math.sqrt(Math.max(0, round * round - x * x));
    const clamp = (z: number) => Math.max(-rim, Math.min(rim, z));
    far.push([x, -clamp(from(x))]);
    near.unshift([x, -clamp(to(x))]);
  }
  return [...far, ...near];
}

/** The beach for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const round = half * 0.72;
  const reach = half * 0.18;
  const surf = (dx: number) =>
    half * (-0.07 + 0.035 * Math.sin((dx / half) * 7 + 1));
  const boat = {
    x: -half * 0.04,
    z: -half * 0.36,
    long: half * 0.32,
    wide: Math.max(1.3, half * 0.085),
  };
  const shack = {
    x: half * 0.33,
    z: half * 0.42,
    long: half * 0.19,
    wide: half * 0.12,
  };
  const terrace = {
    x: -half * 0.12,
    z: half * 0.42,
    long: half * 0.2,
    wide: half * 0.13,
  };
  const across = Math.max(2, Math.floor(terrace.long));
  const down = Math.max(2, Math.floor(terrace.wide));
  const motifs: [number, number][] = [];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      motifs.push([
        terrace.x - terrace.long + ((i + 0.5) * 2 * terrace.long) / across,
        terrace.z - terrace.wide + ((j + 0.5) * 2 * terrace.wide) / down,
      ]);
    }
  }
  return {
    half,
    k: (size / 29) ** 0.8,
    round,
    reach,
    surf,
    boat,
    hull: hullPoints(boat.long, boat.wide),
    float: {
      z: boat.z - boat.wide - half * 0.09,
      long: boat.long * 0.62,
      wide: Math.max(0.5, half * 0.03),
    },
    shack,
    terrace,
    motifs,
    motif: Math.min(terrace.long / across, terrace.wide / down) * 0.72,
    // Each umbrella: where it stands and the name of its colour
    umbrellas: [
      [-half * 0.42, half * 0.13, "red"],
      [-half * 0.1, half * 0.11, "yellow"],
      [half * 0.22, half * 0.14, "green"],
    ] as [number, number, string][],
    shade: half * 0.115,
    // Each palm: where it stands and how tall
    palms: [
      [-half * 0.5, half * 0.42, size * 0.24],
      [half * 0.57, half * 0.12, size * 0.2],
      [half * 0.02, half * 0.66, size * 0.16],
    ] as [number, number, number][],
    fronds: starPoints(6, reach, reach * 0.5),
  };
}

export const goaSubject: PixelSubject = {
  id: "goa",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: discPoints(0.2, 4),
  slots: {
    water: "pale",
    foam: "pale",
    foamDark: "bright",
    wetDark: "bright",
    wetLight: "pale",
    sandDark: "bright",
    sandLight: "pale",
    sandWall: "free",
    leafDark: "bright",
    leafLight: "pale",
    leafWall: "free",
    trunk: "free",
    hullDark: "base",
    hullLight: "pale",
    hullWall: "free",
    deckDark: "bright",
    deckLight: "pale",
    trimDark: "bright",
    trimLight: "pale",
    thatchDark: "base",
    thatchLight: "pale",
    thatchWall: "free",
    shackWall: "free",
    ridgeDark: "base",
    ridgeLight: "pale",
    tileDark: "bright",
    tileLight: "pale",
    tileWall: "free",
    motifDark: "bright",
    motifLight: "pale",
    redDark: "bright",
    redLight: "pale",
    yellowDark: "bright",
    yellowLight: "pale",
    greenDark: "bright",
    greenLight: "pale",
    ribDark: "bright",
    ribLight: "pale",
    pole: "free",
    starfish: "light",
    fleck: "light",
    buoy: "dark",
    eyeSand: "base",
    eyeShade: "base",
    eyeKnob: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      for (const [tx, tz, top] of l.palms) {
        const d = Math.hypot(dx - tx, dz - tz);
        if (d <= l.reach && within(l.fronds, dx - tx, -(dz - tz))) {
          // A palm's crown of fronds on its trunk, drooping at the tips
          const h = top * (1 - 0.22 * (d / l.reach) ** 1.5);
          return {
            h,
            from: h - 0.7,
            inside: true,
            peak: 0.35,
            stem: d < 0.8 ? { slot: "trunk", w: 0.5 } : undefined,
            t: 0.8,
            v: 0.9,
            wall: "leafWall",
            zone: "palm",
          };
        }
      }
      const sx = Math.abs(dx - l.shack.x);
      const sz = Math.abs(dz - l.shack.z);
      if (sx <= l.shack.long && sz <= l.shack.wide) {
        // The shack: thatch sloping down from the ridge to both eaves
        return {
          h: (2.9 - 1.1 * (sz / l.shack.wide)) * l.k,
          inside: true,
          peak: 0.3,
          t: 0.4,
          v: 0.75,
          wall: sz > l.shack.wide - 1 ? "shackWall" : "thatchWall",
          zone: "shack",
        };
      }
      if (
        Math.abs(dx - l.terrace.x) <= l.terrace.long &&
        Math.abs(dz - l.terrace.z) <= l.terrace.wide
      ) {
        return {
          h: 0.5 * l.k,
          inside: true,
          peak: 0,
          t: 0.5,
          wall: "tileWall",
          zone: "terrace",
        };
      }
      const ax = Math.abs(dx - l.boat.x);
      if (within(l.hull, dx - l.boat.x, -(dz - l.boat.z))) {
        // The boat: low amidships, rising to the bow and the stern
        const curl = Math.max(
          0,
          (ax - l.boat.long * 0.55) / (l.boat.long * 0.45),
        );
        return {
          h: (0.9 + 1.3 * curl ** 2) * l.k,
          inside: true,
          peak: 0.1,
          t: 0.3,
          v: 0.7,
          wall: "hullWall",
          zone: "boat",
        };
      }
      if (r < l.round && dz > l.surf(dx)) {
        const dune = 0.5 + 0.5 * Math.sin(dx * 0.9 + dz * 1.3);
        return {
          h: (0.3 + 0.2 * dune) * l.k,
          peak: 0.1,
          t: 0.7,
          v: 0.85,
          wall: "sandWall",
          zone: "sand",
        };
      }
      if (r < l.round) {
        const ripple = 0.5 + 0.5 * Math.sin(dz * 1.7 + dx * 0.3);
        return {
          h: 0.12 + 0.1 * ripple,
          t: 0.6 + 0.3 * ripple,
          v: 0.86 + 0.14 * ripple,
          zone: "sea",
        };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "deep" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { boat, shack, terrace, half } = l;
    const line = Math.max(0.3, size * 0.011);
    return [
      { at: [0, 0], light: "water", outline: discPoints(l.round, 48) },
      // A wave running in, the sand, the wet sand and the surf line
      {
        at: [0, 0],
        light: "foam",
        outline: band(
          l.round,
          (x) => l.surf(x + half * 0.3) - half * 0.2,
          (x) => l.surf(x + half * 0.3) - half * 0.165,
        ),
      },
      {
        at: [0, 0],
        dark: "sandDark",
        light: "sandLight",
        outline: band(l.round, l.surf, () => size),
      },
      {
        at: [0, 0],
        dark: "wetDark",
        light: "wetLight",
        outline: band(l.round, l.surf, (x) => l.surf(x) + half * 0.05),
      },
      {
        at: [0, 0],
        dark: "foamDark",
        light: "foam",
        outline: band(l.round, (x) => l.surf(x) - half * 0.07, l.surf),
      },
      // The fishing boat, its deck, its painted ends and its outrigger
      {
        at: [boat.x, boat.z],
        dark: "hullDark",
        light: "hullLight",
        outline: l.hull,
      },
      {
        at: [boat.x, boat.z],
        dark: "deckDark",
        light: "deckLight",
        outline: hullPoints(boat.long * 0.62, boat.wide * 0.55),
      },
      ...[-1, 1].map(
        (s): PixelInlay => ({
          at: [boat.x + s * boat.long * 0.7, boat.z],
          dark: "trimDark",
          light: "trimLight",
          outline: rectPoints(line * 1.4, boat.wide * 1.1),
        }),
      ),
      {
        at: [boat.x, l.float.z],
        dark: "hullDark",
        light: "hullLight",
        outline: hullPoints(l.float.long, l.float.wide),
      },
      ...[-1, 1].map(
        (s): PixelInlay => ({
          at: [boat.x + s * l.float.long * 0.5, (boat.z + l.float.z) / 2],
          dark: "hullDark",
          light: "hullLight",
          outline: rectPoints(line, boat.z - l.float.z),
        }),
      ),
      // The terrace and its tile pattern
      {
        at: [terrace.x, terrace.z],
        dark: "tileDark",
        light: "tileLight",
        outline: rectPoints(terrace.long * 2, terrace.wide * 2),
      },
      ...l.motifs.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "motifDark",
          light: "motifLight",
          outline: discPoints(l.motif, 4),
        }),
      ),
      // The shack's thatch and its ridge
      {
        at: [shack.x, shack.z],
        dark: "thatchDark",
        light: "thatchLight",
        outline: rectPoints(shack.long * 2, shack.wide * 2),
      },
      {
        at: [shack.x, shack.z],
        dark: "ridgeDark",
        light: "ridgeLight",
        outline: rectPoints(shack.long * 2, line * 1.2),
      },
      // The umbrellas on their poles, each with its ribs
      ...l.umbrellas.flatMap(([x, z, name]): PixelInlay[] => [
        {
          at: [x, z],
          dark: `${name}Dark`,
          light: `${name}Light`,
          outline: discPoints(l.shade, 8),
          height: (d) => (2.5 - 0.7 * (d / l.shade) ** 1.5) * l.k,
          post: "pole",
        },
        {
          at: [x, z],
          dark: "ribDark",
          light: "ribLight",
          outline: starPoints(4, l.shade * 0.98, l.shade * 0.16),
          height: (d) => (2.56 - 0.7 * (d / l.shade) ** 1.5) * l.k,
        },
      ]),
      ...l.palms.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "leafDark",
          light: "leafLight",
          outline: l.fronds,
        }),
      ),
    ];
  },
  eyePiece: eyeUmbrella,
  things: [
    {
      on: "light",
      where: "outside",
      zone: "sea",
      share: 0.8,
      make: single(FLECK, "fleck", 0.02),
    },
    {
      on: "light",
      where: "outside",
      zone: "sand",
      share: 0.7,
      make: single(STARFISH, "starfish", 0.02),
    },
    {
      on: "dark",
      where: "outside",
      zone: "sea",
      share: 0.3,
      make: single(BUOY, "buoy", 0.25),
    },
  ],
};

export const goa = pixelScene(goaSubject);

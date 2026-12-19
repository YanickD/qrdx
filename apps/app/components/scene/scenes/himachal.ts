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
 * Himachal valley: a mountain valley seen from above, drawn with the code's
 * own modules. Every dark module is a tile in one family (pine green by
 * default) and the light modules of the round picture are pale meadow. A
 * river comes down from three snow peaks and a railway crosses it on a
 * curving viaduct, its sleepers showing, with a small train on the line (a
 * locomotive and three coaches in another colour) and pines over the
 * meadow. At an angle the peaks rise white at the back, the viaduct stands
 * on its row of piers above the river, the locomotive with its funnel
 * pulls its coaches across it and the pines stand up (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  train: [number, number, number],
  coach: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    meadowDark: 0x2a_6e_1e,
    meadowLight: 0xd4_f0_a8,
    meadow: 0x6a_a8_4a,
    rockDark: 0x2a_36_54,
    rockLight: 0xd4_d8_ec,
    rock: 0x7a_86_a8,
    snowDark: 0x36_42_62,
    snowLight: 0xff_ff_ff,
    snow: 0xf4_f6_fc,
    riverDark: 0x12_5a_9a,
    riverLight: 0xa4_dc_f6,
    deckDark: 0x5a_4a_3a,
    deckLight: 0xf4_ea_d8,
    tieDark: 0x3a_2c_20,
    tieLight: 0xe0_c8_a4,
    stone: 0xd0_bc_9a,
    trainDark: train[0],
    trainLight: train[1],
    train: train[2],
    coachDark: coach[0],
    coachLight: coach[1],
    coach: coach[2],
    coupling: 0x3a_34_30,
    funnel: 0x2a_26_24,
    funnelPale: 0xf0_ec_e4,
    roofDark: 0x4a_4e_5e,
    roofLight: 0xf4_f4_f8,
    pine: 0x14_52_2a,
    trunk: 0x5a_3a_22,
    fir: 0x1e_6a_3a,
    bloom: 0xf0_5a_9a,
    bloomGold: 0xf2_b0_1e,
    apple: 0xa8_1e_1e,
    appleLeaf: 0x2a_6a_1e,
    appleStalk: 0x4a_2e_14,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  pine: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_2a_1e],
    [0x1e_3e_8a, 0xb8_cc_ff, 0x3a_62_c8],
  ),
  sky: palette(
    [0x14_26_5e, 0x1a_46_8e, 0x1a_6a_9e],
    0x10_1e_4e,
    0xb0_c0_dc,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_2a_1e],
    [0x1e_3e_8a, 0xb8_cc_ff, 0x3a_62_c8],
  ),
  apple: palette(
    [0x5e_12_1e, 0x9a_22_32, 0xb4_42_4a],
    0x52_0e_1a,
    0xe4_c0_c4,
    [0x1e_3e_8a, 0xb8_cc_ff, 0x3a_62_c8],
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_2a_1e],
  ),
  earth: palette(
    [0x4e_2a_0c, 0x86_4e_12, 0xa2_72_1e],
    0x44_24_0a,
    0xe0_cc_a4,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_2a_1e],
    [0x1e_3e_8a, 0xb8_cc_ff, 0x3a_62_c8],
  ),
  dusk: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_2a_1e],
    [0x1e_3e_8a, 0xb8_cc_ff, 0x3a_62_c8],
  ),
  teal: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_2a_1e],
    [0x1e_3e_8a, 0xb8_cc_ff, 0x3a_62_c8],
  ),
};

const PINE_TRUNK = new THREE.CylinderGeometry(0.1, 0.12, 0.5, 5);
const PINE_LOW = new THREE.ConeGeometry(0.44, 1.1, 6);
const PINE_MID = new THREE.ConeGeometry(0.34, 0.9, 6);
const PINE_TOP = new THREE.ConeGeometry(0.22, 0.8, 6);
const BLOOM = flatShape(starPoints(5, 0.32, 0.15), 0.1);
const DOT = flatShape(discPoints(0.2, 8), 0.1);
const APPLE = new THREE.SphereGeometry(1.3, 10, 7);
const STALK = new THREE.CylinderGeometry(0.1, 0.1, 0.7, 5);
const LEAF = new THREE.SphereGeometry(0.5, 6, 4);

/** A red apple with its stalk and one leaf, in the eye's middle. */
function apple(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const fruit = pixelPart(APPLE, m.apple as THREE.Material, [0, 1.15, 0]);
  fruit.scale.y = 0.88;
  const leaf = pixelPart(LEAF, m.appleLeaf as THREE.Material, [0.45, 2.5, 0]);
  leaf.scale.set(1, 0.3, 0.6);
  leaf.rotation.z = 0.5;
  group.add(
    fruit,
    pixelPart(STALK, m.appleStalk as THREE.Material, [0, 2.45, 0]),
    leaf,
  );
  return group;
}

/** A pine: three cones on a short trunk, `tall` times the small one. */
const pine =
  (slot: string, tall: number) =>
  (m: PixelMaterials): THREE.Object3D => {
    const group = new THREE.Group();
    const green = m[slot] as THREE.Material;
    group.add(
      pixelPart(PINE_TRUNK, m.trunk as THREE.Material, [0, 0.25, 0]),
      pixelPart(PINE_LOW, green, [0, 0.95, 0]),
      pixelPart(PINE_MID, green, [0, 1.6, 0]),
      pixelPart(PINE_TOP, green, [0, 2.2, 0]),
    );
    group.scale.y = tall;
    return group;
  };

const FUNNEL = new THREE.CylinderGeometry(0.3, 0.22, 1, 8);
const FUNNEL_RIM = new THREE.CylinderGeometry(0.36, 0.36, 0.16, 8);

/** The locomotive's funnel, on the module at its front. */
const funnel = (slot: string) => (m: PixelMaterials) => {
  const group = new THREE.Group();
  const tone = m[slot] as THREE.Material;
  group.add(
    pixelPart(FUNNEL, tone, [0, 0.5, 0]),
    pixelPart(FUNNEL_RIM, tone, [0, 1.06, 0]),
  );
  return group;
};

const single =
  (geometry: THREE.BufferGeometry, slot: string) => (m: PixelMaterials) =>
    pixelPart(geometry, m[slot] as THREE.Material, [0, 0.03, 0]);

/** The valley for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  const wide = Math.max(1, Math.round(size / 29));
  const span = half * 0.6;
  // The line's row in each column: a shallow curve, nearest you in the middle
  const row = (dx: number) =>
    Math.round(half * (0.27 - 0.5 * (dx / half) ** 2));
  const onLine = (dx: number, dz: number) =>
    Math.abs(dx) <= span && dz >= row(dx) - 0.25 && dz <= row(dx) + wide - 0.75;
  // The river's middle at each row
  const river = (dz: number) => half * 0.13 * Math.sin((dz / half) * 3.4 + 0.6);
  return {
    half,
    k,
    wide,
    span,
    row,
    onLine,
    river,
    stream: Math.max(0.75, half * 0.06),
    round: half * 0.72,
    source: -half * 0.34,
    deck: 4.4 * k,
    // The train, by column along the line: a locomotive at the right, its
    // funnel at the front, then three coaches, a coupling between each two
    car: (dx: number) => {
      const i = Math.floor((half * 0.27 - dx) / wide);
      if (i < 0 || i > 10) return;
      if (i < 2) return i === 0 ? "smokebox" : "cab";
      return (i - 2) % 3 === 0 ? "coupling" : "coach";
    },
    // Each peak: where it stands, how wide at the foot, how high
    peaks: [
      [-half * 0.34, -half * 0.44, half * 0.22, size * 0.24],
      [half * 0.02, -half * 0.48, half * 0.25, size * 0.33],
      [half * 0.36, -half * 0.42, half * 0.2, size * 0.2],
    ] as [number, number, number, number][],
  };
}

export const himachalSubject: PixelSubject = {
  id: "himachal",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [-0.22, -0.2],
    [0.22, -0.2],
    [0, 0.26],
  ],
  slots: {
    meadowDark: "bright",
    meadowLight: "pale",
    meadow: "free",
    rockDark: "bright",
    rockLight: "pale",
    rock: "free",
    snowDark: "bright",
    snowLight: "pale",
    snow: "free",
    riverDark: "bright",
    riverLight: "pale",
    deckDark: "bright",
    deckLight: "pale",
    tieDark: "base",
    tieLight: "pale",
    stone: "free",
    trainDark: "bright",
    trainLight: "pale",
    train: "free",
    coachDark: "bright",
    coachLight: "pale",
    coach: "free",
    coupling: "free",
    funnel: "base",
    funnelPale: "pale",
    roofDark: "bright",
    roofLight: "pale",
    pine: "base",
    trunk: "free",
    fir: "dark",
    bloom: "light",
    bloomGold: "light",
    apple: "base",
    appleLeaf: "base",
    appleStalk: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, x }) => {
      if (l.onLine(dx, dz)) {
        // The viaduct: a deck on a row of piers, and the train on it
        const car = l.car(dx);
        const up = { smokebox: 1.5, cab: 2.5, coach: 1.9, coupling: 0.3 };
        const engine = car === "smokebox" || car === "cab";
        return {
          h: l.deck + (car ? up[car] : 0) * l.k,
          from: l.deck - 0.9,
          inside: true,
          peak: car === "coach" || car === "cab" ? 0.3 : 0.05,
          stem:
            Math.floor(x / l.wide) % 2 === 0
              ? { slot: "stone", w: 0.8 }
              : undefined,
          t: 0.4,
          v: 0.75,
          wall: engine
            ? "train"
            : car === "coach"
              ? "coach"
              : car
                ? "coupling"
                : "stone",
          zone: car ?? "line",
        };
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
          wall: share > 0.4 ? "snow" : "rock",
          zone: "peaks",
        };
      }
      if (r < l.round) {
        if (dz > l.source && Math.abs(dx - l.river(dz)) <= l.stream) {
          return { h: 0.14, t: 0.9, v: 0.95, zone: "river" };
        }
        // The meadow falls a little towards the river
        const bank = Math.min(1, Math.abs(dx - l.river(dz)) / (l.half * 0.4));
        return {
          h: (0.3 + 0.7 * bank) * l.k,
          inside: true,
          peak: 0.2,
          t: 0.7,
          v: 0.85,
          wall: "meadow",
          zone: "meadow",
        };
      }
      return { h: 0.16, t: 0.15, v: 0.6, zone: "far" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const water: [number, number][] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const z = l.source + ((l.round - l.source) * i) / steps;
      water.push([l.river(z) + l.stream, -z]);
    }
    for (let i = steps; i >= 0; i--) {
      const z = l.source + ((l.round - l.source) * i) / steps;
      water.push([l.river(z) - l.stream, -z]);
    }
    const line: PixelInlay[] = [];
    for (let column = 0; column < size; column++) {
      const dx = column + 0.5 - l.half;
      if (Math.abs(dx) > l.span) continue;
      const z = l.row(dx) + (l.wide - 1) / 2;
      const car = l.car(dx);
      const engine = car === "smokebox" || car === "cab";
      const tie = Math.floor(column / l.wide) % 2 === 0;
      const sleeper = tie ? "tie" : "deck";
      const tone = engine ? "train" : car === "coach" ? "coach" : sleeper;
      line.push({
        at: [dx, z],
        dark: `${tone}Dark`,
        light: `${tone}Light`,
        outline: rectPoints(1, l.wide),
      });
      if (car === "coach" || car === "cab") {
        line.push({
          at: [dx, z],
          dark: "roofDark",
          light: "roofLight",
          outline: rectPoints(0.5, l.wide * 0.5),
        });
      }
    }
    return [
      {
        at: [0, 0],
        dark: "meadowDark",
        light: "meadowLight",
        outline: discPoints(l.round, 48),
      },
      { at: [0, 0], dark: "riverDark", light: "riverLight", outline: water },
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
      ...line,
    ];
  },
  eyePiece: apple,
  things: [
    ...(
      [
        ["dark", "funnel"],
        ["light", "funnelPale"],
      ] as const
    ).map(([on, slot]) => ({
      on,
      where: "inside" as const,
      zone: "smokebox",
      share: 0,
      count: (size: number) => Math.max(1, Math.round(size / 29)) ** 2,
      make: funnel(slot),
    })),
    {
      on: "dark",
      where: "inside",
      zone: "meadow",
      share: 0,
      count: (size) => size * 0.9,
      make: pine("pine", 1.5),
    },
    { on: "dark", where: "outside", share: 0.6, make: pine("fir", 1) },
    ...(
      [
        ["inside", "meadow"],
        ["outside", "far"],
      ] as const
    ).flatMap(([where, zone]) => [
      {
        on: "light" as const,
        where,
        zone,
        share: 0.5,
        make: single(BLOOM, "bloom"),
      },
      {
        on: "light" as const,
        where,
        zone,
        share: 0.3,
        make: single(DOT, "bloomGold"),
      },
    ]),
  ],
};

export const himachal = pixelScene(himachalSubject);

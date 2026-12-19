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
 * Bengal courtyard: a floor painting seen from above, drawn with the code's
 * own modules. Every dark module is a tile in one family (courtyard green
 * by default) and the light modules of the round floor are pale. The
 * painting is white on a red floor: a ring of eight petals, a flower of
 * eight more inside it, and a terracotta pavilion at its centre. A tram of
 * two cars runs on its track along the near edge and hibiscus flowers lie
 * round the floor. At an angle the pavilion's roof bows up to its ridge and
 * droops to its corners over open eaves, and the tram stands on its track
 * (see pixel-kit.ts).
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
    floorDark: 0xb4_2c_1a,
    floorLight: 0xff_c2_ac,
    floor: 0xc8_3a_22,
    line: 0xff_ff_ff,
    lineDark: 0xb4_ac_a4,
    roofDark: 0xa8_48_16,
    roofLight: 0xff_c8_96,
    roof: 0xc8_5a_22,
    ridgeDark: 0x6e_26_0c,
    ridgeLight: 0xff_e6_c8,
    plaster: 0xf0_d8_b0,
    trackDark: 0x46_4a_56,
    trackLight: 0xdc_e0_e8,
    tramDark: 0x1c_48_a0,
    tramLight: 0xc8_dc_ff,
    tram: 0x24_56_b8,
    creamDark: 0x8a_76_3a,
    creamLight: 0xff_f6_d8,
    hibiscus: 0xe6_1a_30,
    hibiscusPale: 0xff_6a_86,
    leaf: 0x2a_8a_2e,
    bloom: 0xb0_12_24,
    stamen: 0xd8_9a_0a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  leaf: palette([0x12_3e_26, 0x1a_66_36, 0x3e_82_32], 0x0e_36_20, 0xb0_cc_b0),
  indigo: palette([0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2], 0x14_1a_4e, 0xb4_bc_dc),
  plum: palette([0x3a_16_56, 0x66_26_86, 0x86_3e_96], 0x30_12_48, 0xd0_bc_dc),
  teal: palette([0x10_3a_4a, 0x12_62_6e, 0x1a_80_72], 0x0e_32_40, 0xa8_cc_cc),
  mustard: palette(
    [0x52_38_08, 0x8e_62_0c, 0xa8_82_1c],
    0x46_30_06,
    0xe0_d0_a8,
  ),
  slate: palette([0x22_2a_34, 0x3e_4a_58, 0x5a_68_76], 0x1c_22_2c, 0xc4_cc_d4),
};

const FLOWER = flatShape(starPoints(5, 0.34, 0.16), 0.1);
const DOT = flatShape(discPoints(0.2, 8), 0.1);
const PETALS = flatShape(starPoints(5, 1.4, 0.62), 0.3);
const STAMEN = new THREE.CylinderGeometry(0.2, 0.32, 1.3, 8);

/** A hibiscus flower lying open, filling the eye's middle. */
function bloom(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(PETALS, m.bloom as THREE.Material, [0, 0.02, 0]),
    pixelPart(STAMEN, m.stamen as THREE.Material, [0, 0.9, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y = 0.03) =>
  (m: PixelMaterials) =>
    pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);

/** A flower's outline: `count` round petals out to `r`, cut in by `depth` between them. */
const petals = (
  count: number,
  r: number,
  depth: number,
  turn = 0,
): [number, number][] =>
  Array.from({ length: count * 12 }, (_, i) => {
    const theta = (i / (count * 12)) * Math.PI * 2;
    const reach =
      r * (1 - depth + depth * Math.abs(Math.cos((count / 2) * theta + turn)));
    return [Math.cos(theta) * reach, Math.sin(theta) * reach];
  });

/** The courtyard for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const big = size > 40;
  const unit = big ? 2 : 1;
  const round = half * 0.66;
  const wide = unit * 2;
  const car = big ? 9 : 4;
  const first = big ? -6 : -2;
  return {
    half,
    k: (size / 29) ** 0.8,
    unit,
    round,
    // The pavilion: this many modules each way from the middle one
    hall: big ? 5 : 2,
    track: {
      from: -Math.floor(half * 0.34),
      z: big ? 25 : 12,
      wide,
    },
    cars: [first, first + car + unit].map((x) => ({ x, long: car })),
  };
}

type Layout = ReturnType<typeof layout>;

/** The tram car a point is in, if any. */
const carAt = (l: Layout, dx: number, dz: number) =>
  dz >= l.track.z && dz < l.track.z + l.track.wide
    ? l.cars.find((c) => dx >= c.x && dx < c.x + c.long)
    : undefined;

export const westBengalSubject: PixelSubject = {
  id: "west-bengal",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(5, 0.26, 0.12),
  slots: {
    floorDark: "bright",
    floorLight: "pale",
    floor: "free",
    line: "pale",
    lineDark: "bright",
    roofDark: "bright",
    roofLight: "pale",
    roof: "free",
    ridgeDark: "bright",
    ridgeLight: "pale",
    plaster: "free",
    trackDark: "bright",
    trackLight: "pale",
    tramDark: "bright",
    tramLight: "pale",
    tram: "free",
    creamDark: "bright",
    creamLight: "pale",
    hibiscus: "dark",
    hibiscusPale: "light",
    leaf: "light",
    bloom: "base",
    stamen: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const reach = l.hall + 0.5;
    return ({ dx, dz, r }) => {
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      if (ax <= l.hall && az <= l.hall) {
        // The pavilion's roof: it bows up to its ridge and droops to its corners
        const top =
          (3 + 2.6 * (1 - az / reach) + 1.4 * (1 - (ax / reach) ** 2)) * l.k;
        const eave = Math.max(ax, az) > l.hall - l.unit * 0.5 - 0.5;
        return {
          h: top,
          from: top - 1.1 * l.k,
          inside: true,
          peak: az === 0 ? 0.1 : 0.5,
          stem: eave ? undefined : { slot: "plaster", w: 1 },
          t: 0.5,
          v: 0.8,
          wall: "roof",
          zone: "hall",
        };
      }
      if (carAt(l, dx, dz)) {
        return {
          h: 2.7 * l.k,
          inside: true,
          peak: 0.06,
          t: 0.4,
          v: 0.75,
          wall: "tram",
          zone: "tram",
        };
      }
      if (
        dz >= l.track.z &&
        dz < l.track.z + l.track.wide &&
        dx >= l.track.from
      ) {
        return { h: 0.3, t: 0.3, v: 0.7, zone: "track" };
      }
      if (r <= l.round) {
        const band = r > l.round * 0.66;
        return {
          h: (band ? 0.5 : 0.3) * l.k,
          inside: true,
          peak: 0.04,
          t: 0.6,
          v: 0.9,
          wall: "floor",
          zone: "floor",
        };
      }
      return { h: 0.16, t: 0.25, v: 0.65, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const R = l.round;
    const floor = { dark: "floorDark", light: "floorLight" } as const;
    const line = { dark: "lineDark", light: "line" } as const;
    const roof = l.hall * 2 + 1;
    const t = l.track;
    const trackZ = t.z + t.wide / 2 - 0.5;
    const run = l.half - t.from + 0.5;
    return [
      { at: [0, 0], ...floor, outline: discPoints(R, 48) },
      // The painting: a ring of eight petals, and a flower of eight inside it
      { at: [0, 0], ...line, outline: petals(8, R * 0.97, 0.2) },
      { at: [0, 0], ...floor, outline: discPoints(R * 0.68, 40) },
      {
        at: [0, 0],
        ...line,
        outline: petals(8, R * 0.6, 0.3, Math.PI / 2),
      },
      // A red dot in each petal of the ring
      ...Array.from({ length: 8 }, (_, i): PixelInlay => {
        const theta = (i / 8) * Math.PI * 2;
        return {
          at: [Math.cos(theta) * R * 0.83, Math.sin(theta) * R * 0.83],
          ...floor,
          outline: discPoints(0.55 * l.unit, 10),
        };
      }),
      // The pavilion's roof and its ridge
      {
        at: [0, 0],
        dark: "roofDark",
        light: "roofLight",
        outline: rectPoints(roof, roof),
      },
      {
        at: [0, 0],
        dark: "ridgeDark",
        light: "ridgeLight",
        outline: rectPoints(roof, l.unit),
      },
      // The track, and the tram's two cars with a cream stripe down each roof
      {
        at: [t.from - 0.5 + run / 2, trackZ],
        dark: "trackDark",
        light: "trackLight",
        outline: rectPoints(run, t.wide),
      },
      ...l.cars.flatMap((c): PixelInlay[] => [
        {
          at: [c.x + c.long / 2 - 0.5, trackZ],
          dark: "tramDark",
          light: "tramLight",
          outline: rectPoints(c.long, t.wide),
        },
        {
          at: [c.x + c.long / 2 - 0.5, trackZ],
          dark: "creamDark",
          light: "creamLight",
          outline: rectPoints(c.long - l.unit, t.wide * 0.25),
        },
      ]),
    ];
  },
  eyePiece: bloom,
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "ground",
      share: 0.6,
      make: single(FLOWER, "hibiscus"),
    },
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.3,
      make: single(FLOWER, "hibiscusPale"),
    },
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.3,
      make: single(DOT, "leaf"),
    },
  ],
};

export const westBengal = pixelScene(westBengalSubject);

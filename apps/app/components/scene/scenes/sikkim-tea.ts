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
 * Sikkim tea hill: a hill of tea terraces seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family (tea green
 * by default) and the light modules of the hill are pale leaf. The terraces
 * run round the hill as contour rings, two greens turn about, up to a small
 * red-roofed hut at the top; two strings of plain coloured pennants run
 * down from it, and small firs and red flowers stand on the ground below.
 * At an angle the hill rises terrace by terrace to the hut and the
 * pennants hang in the air between it and their poles (see pixel-kit.ts).
 */

const BUNTING = ["Red", "Gold", "Blue", "White", "Pink"] as const;

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  roof: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    teaDark: 0x2e_7e_16,
    teaLight: 0xdc_f4_9a,
    tea: 0x5a_b0_3a,
    shadeDark: 0x0c_4a_36,
    shadeLight: 0x9c_dc_b4,
    shade: 0x2a_7a_4e,
    roofDark: roof[0],
    roofLight: roof[1],
    roof: roof[2],
    hutWall: 0xf4_ec_dc,
    pole: 0x8a_5a_2a,
    buntRedDark: 0xb0_1e_1e,
    buntRedLight: 0xff_9a_8a,
    buntGoldDark: 0x9a_6a_00,
    buntGoldLight: 0xff_e0_4a,
    buntBlueDark: 0x1a_3e_9a,
    buntBlueLight: 0x9a_c4_ff,
    buntWhiteDark: 0x5a_56_6a,
    buntWhiteLight: 0xff_ff_ff,
    buntPinkDark: 0x8a_1e_6a,
    buntPinkLight: 0xff_a8_e0,
    fir: 0x1e_6a_3a,
    bloom: 0xe8_3a_5a,
    bloomGold: 0xf2_b0_1e,
    basket: 0x7a_4a_1a,
    leaves: 0x2a_6a_1e,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  tea: palette(
    [0x10_3e_1e, 0x1a_66_32, 0x3a_8a_2e],
    0x0e_36_1a,
    0xb0_cc_b0,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_3a_2a],
  ),
  mist: palette(
    [0x14_2a_5e, 0x1e_4a_8e, 0x2a_6a_9e],
    0x10_22_4e,
    0xb0_c0_dc,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_3a_2a],
  ),
  earth: palette(
    [0x4e_2a_0c, 0x86_4e_12, 0xa2_72_1e],
    0x44_24_0a,
    0xe0_cc_a4,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_3a_2a],
  ),
  rhododendron: palette(
    [0x5e_12_32, 0x9a_22_56, 0xb4_42_6e],
    0x52_0e_2a,
    0xe4_c0_cc,
    [0x1e_3e_8a, 0xb8_cc_ff, 0x3a_62_c8],
  ),
  dusk: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_3a_2a],
  ),
  teal: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    [0xa8_1e_1e, 0xff_a8_98, 0xd8_3a_2a],
  ),
};

const FIR_LOW = new THREE.ConeGeometry(0.42, 0.9, 6);
const FIR_TOP = new THREE.ConeGeometry(0.3, 0.8, 6);
const BLOOM = flatShape(starPoints(5, 0.34, 0.16), 0.1);
const DOT = flatShape(discPoints(0.22, 8), 0.1);
const BASKET = new THREE.CylinderGeometry(1.3, 0.8, 2, 10);
const HEAP = new THREE.SphereGeometry(
  1.2,
  10,
  4,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);

/** A picker's basket heaped with leaves, in the eye's middle. */
function basket(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const heap = pixelPart(HEAP, m.leaves as THREE.Material, [0, 2, 0]);
  heap.scale.y = 0.6;
  group.add(pixelPart(BASKET, m.basket as THREE.Material, [0, 1, 0]), heap);
  return group;
}

/** A small fir: two cones, one on the other. */
function fir(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const green = m.fir as THREE.Material;
  group.add(
    pixelPart(FIR_LOW, green, [0, 0.45, 0]),
    pixelPart(FIR_TOP, green, [0, 1.1, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string) => (m: PixelMaterials) =>
    pixelPart(geometry, m[slot] as THREE.Material, [0, 0.03, 0]);

const RINGS = 6;

/** The hill for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  const reach = half * 0.66;
  const w = reach / RINGS;
  // The hill's edge wanders: how far out it lies in each direction
  const wander = (theta: number) =>
    1 + 0.09 * Math.sin(3 * theta + 1) + 0.05 * Math.sin(5 * theta + 2.4);
  // A contour's outline, `r` out from the top
  const contour = (r: number): [number, number][] =>
    Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      // The outline's y runs away from you, the plan's z towards you
      const out = r * wander(-a);
      return [Math.cos(a) * out, Math.sin(a) * out];
    });
  const step = 1.15 * k;
  const hut = Math.max(1.5, half * 0.105);
  return {
    half,
    k,
    w,
    wander,
    contour,
    step,
    hut,
    top: 0.5 + (RINGS - 1) * step,
    // Each string of pennants: where its pole stands
    poles: [
      [half * 0.44, half * 0.2],
      [-half * 0.3, half * 0.42],
    ] as [number, number][],
  };
}

export const sikkimTeaSubject: PixelSubject = {
  id: "sikkim-tea",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [-0.22, 0.2],
    [0.22, 0.2],
    [0, -0.24],
  ],
  slots: {
    teaDark: "bright",
    teaLight: "pale",
    tea: "free",
    shadeDark: "bright",
    shadeLight: "pale",
    shade: "free",
    roofDark: "bright",
    roofLight: "pale",
    roof: "free",
    hutWall: "free",
    pole: "free",
    buntRedDark: "bright",
    buntRedLight: "pale",
    buntGoldDark: "bright",
    buntGoldLight: "pale",
    buntBlueDark: "bright",
    buntBlueLight: "pale",
    buntWhiteDark: "bright",
    buntWhiteLight: "pale",
    buntPinkDark: "bright",
    buntPinkLight: "pale",
    fir: "dark",
    bloom: "light",
    bloomGold: "light",
    basket: "base",
    leaves: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, theta }) => {
      if (Math.max(Math.abs(dx), Math.abs(dz)) <= l.hut) {
        // The hut on the hilltop, under its pitched roof
        return {
          h: l.top + (Math.abs(dz) < 0.6 ? 3 : 2.4) * l.k,
          inside: true,
          peak: 0.6,
          t: 0.4,
          v: 0.75,
          wall: "hutWall",
          zone: "hut",
        };
      }
      const ring = Math.floor(r / l.wander(theta) / l.w);
      if (ring < RINGS) {
        // A terrace: each ring a step lower than the one inside it
        const lit = ring % 2 === 0;
        return {
          h: 0.5 + (RINGS - 1 - ring) * l.step,
          inside: true,
          peak: 0.2,
          t: lit ? 0.8 : 0.3,
          v: lit ? 0.95 : 0.7,
          wall: lit ? "tea" : "shade",
          zone: "hill",
        };
      }
      return { h: 0.16, t: 0.2, v: 0.65, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const rings: PixelInlay[] = [];
    for (let ring = RINGS - 1; ring >= 0; ring--) {
      const lit = ring % 2 === 0;
      rings.push({
        at: [0, 0],
        dark: lit ? "teaDark" : "shadeDark",
        light: lit ? "teaLight" : "shadeLight",
        outline: l.contour((ring + 1) * l.w),
      });
    }
    const hutTop = l.top + 3 * l.k;
    const pennants: PixelInlay[] = [];
    const wide = Math.max(0.5, l.half * 0.045);
    for (const [px, pz] of l.poles) {
      const far = Math.hypot(px, pz);
      const ring = Math.min(RINGS - 1, Math.floor(far / l.w));
      const poleTop = 0.5 + (RINGS - 1 - ring) * l.step + 3.4 * l.k;
      const count = 7;
      const a = Math.atan2(pz, px);
      for (let i = 1; i <= count; i++) {
        const f = i / count;
        // The string sags a little between the roof and the pole
        const high =
          hutTop + (poleTop - hutTop) * f - 0.7 * l.k * 4 * f * (1 - f);
        const tone = BUNTING[i % BUNTING.length] as string;
        pennants.push({
          at: [px * f, pz * f],
          dark: `bunt${tone}Dark`,
          light: `bunt${tone}Light`,
          outline: [
            [-wide, wide * 0.7],
            [wide, wide * 0.7],
            [0, -wide],
          ].map(([x, y]) => [
            (x as number) * Math.sin(a) + (y as number) * Math.cos(a),
            (x as number) * Math.cos(a) - (y as number) * Math.sin(a),
          ]) as [number, number][],
          height: () => high,
          post: i === count ? "pole" : undefined,
        });
      }
    }
    return [
      ...rings,
      {
        at: [0, 0],
        dark: "roofDark",
        light: "roofLight",
        outline: rectPoints(l.hut * 2, l.hut * 2),
      },
      ...pennants,
    ];
  },
  eyePiece: basket,
  things: [
    { on: "dark", where: "outside", share: 0.7, make: fir },
    {
      on: "light",
      where: "outside",
      share: 0.5,
      make: single(BLOOM, "bloom"),
    },
    {
      on: "light",
      where: "outside",
      share: 0.3,
      make: single(DOT, "bloomGold"),
    },
  ],
};

export const sikkimTea = pixelScene(sikkimTeaSubject);

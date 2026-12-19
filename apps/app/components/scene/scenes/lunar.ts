import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Lunar New Year: three paper lanterns hanging in a row, seen from above,
 * drawn with the code's own modules. Every dark module is a tile in one
 * family, on a floor laid as a faint lattice; the light modules on each
 * lantern carry its pale red, in gores light and deeper by turns round a
 * gold knot, and the bar they hang from lies across them. Small lanterns
 * stand on posts, plum blossoms lie over blocks of four light modules,
 * gold ingots stand on the floor with mandarins, coins and small blossoms
 * between, and a lantern sits in each finder eye. At an angle the lanterns
 * hang at three heights from a bar on two poles, each an oval of red gores
 * with a dark cap above and below and a tassel under it (see pixel-kit.ts).
 * No figures, no writing.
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
    lanternWall: 0xd0_20_2a,
    lanternPale: 0xff_c2_ba,
    lanternRed: 0xd8_1c_26,
    goreRed: 0x8a_0c_16,
    rimPale: 0xff_dc_70,
    rimDeep: 0xb0_78_0a,
    lanternDeep: 0xa8_14_20,
    capWall: 0x4a_30_0c,
    tassel: 0xe0_a8_20,
    pole: 0x5a_32_14,
    gorePale: 0xff_90_86,
    bar: 0x5a_32_14,
    barPale: 0xf0_d8_a8,
    cap: 0xff_dc_70,
    capDeep: 0xb0_78_0a,
    small: 0xc0_1c_26,
    smallCap: 0x8a_5e_08,
    post: 0x5a_32_14,
    blossom: 0xff_c0_d4,
    blossomHeart: 0xff_e0_80,
    petal: 0xff_a8_c4,
    ingot: 0xb0_78_0a,
    mandarin: 0xe8_6a_08,
    leaf: 0x1e_5a_22,
    coin: 0xff_c8_30,
    eyeLantern: 0xa8_18_20,
    eyeCap: 0x8a_5e_08,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  crimson: palette(
    [0x5a_0e_16, 0x9a_1a_1e, 0xb8_42_1a],
    0x4a_0c_12,
    0xe0_b8_b0,
  ),
  amber: palette([0x52_24_04, 0x70_3a_06, 0x7c_50_08], 0x44_1e_04, 0xe0_cc_a0),
  jade: palette([0x0e_4a_34, 0x12_6a_44, 0x2e_86_50], 0x0c_3c_2a, 0xb0_cc_b8),
  plum: palette([0x3e_18_48, 0x66_22_60, 0x8a_34_60], 0x32_12_3c, 0xd0_b8_d0),
  indigo: palette([0x1a_20_5a, 0x2a_34_8a, 0x3a_52_a0], 0x14_1a_48, 0xb8_c0_dc),
  rosewood: palette(
    [0x4a_1a_1e, 0x7a_2e_2a, 0x9a_4a_34],
    0x3e_14_18,
    0xdc_c0_b8,
  ),
};

/** A blossom of five round petals, inside a circle of radius `reach`. */
const blossomShape = (reach: number) =>
  Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    const r = reach * (0.62 + 0.38 * Math.abs(Math.cos(a * 2.5)));
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
const BLOSSOM = flatShape(blossomShape(0.92), 0.08);
const BLOSSOM_HEART = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 8);
const PETALS = flatShape(blossomShape(0.46), 0.05);
const SMALL = new THREE.IcosahedronGeometry(0.88, 1).scale(1, 0.84, 1);
const SMALL_CAP = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 8);
const TASSEL = new THREE.CylinderGeometry(0.07, 0.12, 0.6, 5);
const INGOT = flatShape(
  [
    [-0.9, 0],
    [-0.6, -0.5],
    [0.6, -0.5],
    [0.9, 0],
    [0.6, 0.5],
    [-0.6, 0.5],
  ],
  0.5,
);
const INGOT_TOP = new THREE.IcosahedronGeometry(0.44, 0).scale(1, 0.7, 1);
const MANDARIN = new THREE.IcosahedronGeometry(0.36, 0);
const MANDARIN_LEAF = new THREE.BoxGeometry(0.22, 0.05, 0.12);
const COIN = new THREE.CylinderGeometry(0.34, 0.34, 0.06, 4).rotateY(
  Math.PI / 4,
);
const EYE_LANTERN = new THREE.IcosahedronGeometry(1.44, 1).scale(1, 0.86, 1);
const EYE_CAP = new THREE.CylinderGeometry(0.7, 0.7, 0.3, 8);
const EYE_LOOP = new THREE.TorusGeometry(0.26, 0.08, 4, 8);

/** A round lantern with its caps, filling a finder eye's middle. */
function eyeLantern(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const cap = m.eyeCap as THREE.Material;
  group.add(
    pixelPart(EYE_CAP, cap, [0, 0.15, 0]),
    pixelPart(EYE_LANTERN, m.eyeLantern as THREE.Material, [0, 1.5, 0]),
    pixelPart(EYE_CAP, cap, [0, 2.85, 0]),
    pixelPart(EYE_LOOP, cap, [0, 3.2, 0]),
  );
  return group;
}

/** A hanging lantern: where it is, how wide, and the heights of its top and its underside. */
interface Hung {
  cx: number;
  gores: number;
  radius: number;
  top: number;
  under: number;
}

/** Three lanterns in a row under one bar: the great one, and a smaller one each side at its own height. */
function lanternsOf(size: number): Hung[] {
  const half = size / 2;
  const big = half * 0.3;
  const small = half * 0.18;
  const off = Math.round(big + small + Math.max(1, size * 0.03));
  return [
    { cx: 0, gores: 12, radius: big, top: size * 0.44, under: size * 0.14 },
    { cx: -off, gores: 8, radius: small, top: size * 0.31, under: size * 0.12 },
    { cx: off, gores: 8, radius: small, top: size * 0.4, under: size * 0.21 },
  ];
}
/** The bar's height, and how far out its two poles stand. */
const barOf = (size: number) => size * 0.52;
const poleOf = (size: number) => {
  const side = lanternsOf(size)[2] as Hung;
  return Math.round(side.cx + side.radius + 1.2);
};
/** Which gore of a lantern a point lies in (y away from you, as the inlays count). */
const goreOf = (lantern: Hung, dx: number, away: number) =>
  Math.floor(
    ((Math.atan2(away, dx - lantern.cx) + Math.PI) / (Math.PI * 2)) *
      lantern.gores,
  ) % lantern.gores;

export const lunarSubject: PixelSubject = {
  id: "lunar",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: blossomShape(0.3),
  slots: {
    lanternWall: "free",
    lanternDeep: "free",
    capWall: "free",
    tassel: "free",
    pole: "free",
    lanternPale: "pale",
    lanternRed: "bright",
    goreRed: "base",
    rimPale: "pale",
    rimDeep: "bright",
    gorePale: "pale",
    cap: "pale",
    capDeep: "base",
    bar: "base",
    barPale: "pale",
    small: "bright",
    smallCap: "base",
    post: "base",
    blossom: "pale",
    blossomHeart: "pale",
    petal: "light",
    ingot: "bright",
    mandarin: "dark",
    leaf: "dark",
    coin: "light",
    eyeLantern: "base",
    eyeCap: "base",
  },
  plan: (size) => {
    const lanterns = lanternsOf(size);
    const bar = barOf(size);
    return ({ dx, dz, x, y }) => {
      for (const lantern of lanterns) {
        const r = Math.hypot(dx - lantern.cx, dz);
        if (r > lantern.radius) continue;
        const mid = (lantern.top + lantern.under) / 2;
        const reach = (lantern.top - lantern.under) / 2;
        if (r < Math.max(1.2, lantern.radius * 0.3)) {
          // Its dark caps, above and below; the middle one runs up to the bar as its cord
          const cord = r < 0.6;
          return {
            h: cord ? bar : lantern.top + 0.7,
            from: Math.max(0.6, lantern.under - 0.9),
            inside: true,
            peak: 0,
            stem: cord ? { slot: "tassel", w: 0.34 } : undefined,
            t: 0.2,
            v: 0.6,
            wall: "capWall",
          };
        }
        // Its paper body: an oval, in gores light and deep by turns
        const bulge = Math.sqrt(Math.max(0.1, 1 - (r / lantern.radius) ** 2));
        const gore = goreOf(lantern, dx, -dz) % 2;
        return {
          h: mid + reach * bulge,
          from: mid - reach * bulge,
          inside: true,
          peak: 0.1,
          t: gore ? 0.9 : 0.35,
          v: gore ? 1 : 0.72,
          wall: gore ? "lanternWall" : "lanternDeep",
        };
      }
      // The floor: a faint lattice
      const lattice = (x + y) % 4 === 0 || (x - y + 400) % 4 === 0 ? 1 : 0;
      return { h: 0.14, t: 0.04 + 0.12 * lattice, v: 0.5 + 0.1 * lattice };
    };
  },
  inlays: (size) => {
    const bar = barOf(size);
    const pole = poleOf(size);
    const wide = Math.max(0.42, size * 0.016);
    const strip = (from: number, to: number): [number, number][] => [
      [from, -wide],
      [to, -wide],
      [to, wide],
      [from, wide],
    ];
    return [
      ...lanternsOf(size).flatMap((lantern) => {
        const knot = Math.max(1.2, lantern.radius * 0.3);
        return [
          // The lantern's paper on its light modules
          {
            at: [lantern.cx, 0] as const,
            dark: "lanternRed",
            light: "lanternPale",
            outline: discPoints(lantern.radius, 40),
          },
          // Every other gore a little deeper, so the disc is ribbed
          ...Array.from({ length: lantern.gores / 2 }, (_, k) => {
            const a0 = ((k * 2 + 1) / lantern.gores) * Math.PI * 2 - Math.PI;
            const a1 = a0 + (Math.PI * 2) / lantern.gores;
            const am = (a0 + a1) / 2;
            return {
              at: [lantern.cx, 0] as const,
              dark: "goreRed",
              light: "gorePale",
              outline: [
                [0, 0],
                [Math.cos(a0) * lantern.radius, Math.sin(a0) * lantern.radius],
                [Math.cos(am) * lantern.radius, Math.sin(am) * lantern.radius],
                [Math.cos(a1) * lantern.radius, Math.sin(a1) * lantern.radius],
              ] as [number, number][],
            };
          }),
          // Its gold hoop round the edge
          {
            at: [lantern.cx, 0] as const,
            dark: "rimDeep",
            light: "rimPale",
            outline: discPoints(lantern.radius, 40),
            hole: discPoints(lantern.radius - Math.max(0.3, size * 0.012), 40),
          },
          // Its knot at the middle
          {
            at: [lantern.cx, 0] as const,
            dark: "capDeep",
            light: "cap",
            outline: discPoints(knot, 12),
          },
        ];
      }),
      // The bar they hang from, on a pole at each end
      {
        at: [0, 0],
        dark: "bar",
        light: "barPale",
        outline: strip(-pole, pole),
        height: () => bar + 0.03,
      },
      ...[-pole, pole].map((px) => ({
        at: [px, 0] as const,
        dark: "bar",
        light: "barPale",
        outline: [
          [-0.46, -0.46],
          [0.46, -0.46],
          [0.46, 0.46],
          [-0.46, 0.46],
        ] as [number, number][],
        height: () => bar + 0.06,
        post: "pole",
      })),
    ];
  },
  eyePiece: eyeLantern,
  things: [
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.1),
      rise: { by: (size) => 3.6 * (size / 29) ** 0.7, slot: "post" },
      make: (m) => {
        const group = new THREE.Group();
        const cap = m.smallCap as THREE.Material;
        group.add(
          pixelPart(TASSEL, cap, [0, -0.3, 0]),
          pixelPart(SMALL_CAP, cap, [0, 0.1, 0]),
          pixelPart(SMALL, m.small as THREE.Material, [0, 0.9, 0]),
          pixelPart(SMALL_CAP, cap, [0, 1.7, 0]),
        );
        return group;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.24),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(BLOSSOM, m.blossom as THREE.Material, [0, 0.02, 0]),
          pixelPart(
            BLOSSOM_HEART,
            m.blossomHeart as THREE.Material,
            [0, 0.12, 0],
          ),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(3, Math.round(size * 0.07)),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(INGOT, m.ingot as THREE.Material, [0, 0, 0]),
          pixelPart(INGOT_TOP, m.ingot as THREE.Material, [0, 0.6, 0]),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
    {
      on: "light",
      where: "any",
      share: 0.8,
      make: (m, rand) => {
        const petals = pixelPart(
          PETALS,
          m.petal as THREE.Material,
          [0, 0.07, 0],
        );
        petals.rotation.y = rand() * Math.PI * 2;
        return petals;
      },
    },
    {
      on: "light",
      where: "outside",
      share: 0.4,
      make: (m) => pixelPart(COIN, m.coin as THREE.Material, [0, 0.05, 0]),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.8,
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(MANDARIN, m.mandarin as THREE.Material, [0, 0.3, 0]),
          pixelPart(MANDARIN_LEAF, m.leaf as THREE.Material, [0.1, 0.64, 0]),
        );
        return group;
      },
    },
  ],
};

export const lunar = pixelScene(lunarSubject);

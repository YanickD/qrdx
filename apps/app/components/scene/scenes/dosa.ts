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
} from "./pixel-kit";

/**
 * Masala dosa: a steel plate lined with a banana leaf, seen from above and
 * drawn with the code's own modules. Every dark module is a tile in one
 * family (the leaf's greens by default); a long golden dosa lies rolled
 * across the plate, toned by each module it crosses, with roasted bands
 * and the potato masala showing at one end, and bowls of sambar and
 * coconut chutney beside it. Vadas lie over blocks of modules, with curry
 * leaves, red chillies and mustard seeds between, and a tumbler of filter
 * coffee stands in each finder eye. At an angle the dosa is a long roll
 * standing over the leaf (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  chilli: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    leafLight: 0xdc_f0_c0,
    steelDark: 0x56_60_6e,
    steelLight: 0xe2_e6_ee,
    steelWall: 0xa6_ae_ba,
    dosaDark: 0xb0_62_14,
    dosaLight: 0xff_d8_8a,
    dosaWall: 0xe0_9a_3a,
    roastDark: 0x7a_3a_0c,
    roastLight: 0xf2_bc_6a,
    potatoDark: 0xa8_7a_0a,
    potatoLight: 0xff_e6_6a,
    sambarDark: 0xa8_3a_10,
    sambarLight: 0xff_c0_8a,
    chutneyDark: 0x4a_6a_3a,
    chutneyLight: 0xfb_fb_f2,
    vada: 0xa8_5a_18,
    vadaHole: 0x4a_22_0a,
    curry: 0x2e_7a_2e,
    chilli,
    seed: 0xd8_a8_2a,
    tumbler: 0x4e_58_66,
    coffee: 0x5a_2e_12,
    froth: 0x8a_56_2a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  leaf: palette(
    [0x16_3e_22, 0x24_6a_2a, 0x5a_86_22],
    0x12_3a_1e,
    0xb8_cc_a8,
    0xd8_2a_1e,
  ),
  ghee: palette(
    [0x4a_26_0c, 0x9a_56_10, 0xb4_86_1c],
    0x46_22_0a,
    0xdc_c6_9c,
    0xd8_2a_1e,
  ),
  chilli: palette(
    [0x46_12_10, 0xa2_24_1a, 0xb0_52_1a],
    0x4a_14_10,
    0xdc_b8_a8,
    0xe0_3a_2a,
  ),
  coffee: palette(
    [0x2e_1c_14, 0x56_32_1e, 0x82_56_28],
    0x28_18_10,
    0xd0_c0_ac,
    0xd0_2a_1e,
  ),
  tamarind: palette(
    [0x40_16_2c, 0x7e_22_3e, 0x96_46_2c],
    0x38_12_26,
    0xd8_b6_c2,
    0xd8_3a_2a,
  ),
  steel: palette(
    [0x1c_26_3c, 0x28_3c_5a, 0x30_56_6e],
    0x16_1e_30,
    0xb8_c0_cc,
    0xd8_2a_1e,
  ),
};

const VADA = new THREE.TorusGeometry(0.56, 0.34, 6, 14).rotateX(Math.PI / 2);
const VADA_HOLE = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8);
const CURRY = flatShape(
  [
    [0, 0.46],
    [0.17, 0.1],
    [0.12, -0.3],
    [0, -0.45],
    [-0.12, -0.3],
    [-0.17, 0.1],
  ],
  0.05,
);
const CHILLI = new THREE.ConeGeometry(0.13, 0.86, 6)
  .rotateX(Math.PI / 2)
  .translate(0, 0, 0.02);
const SEED = new THREE.IcosahedronGeometry(0.1, 0);
const TUMBLER = new THREE.CylinderGeometry(1.2, 0.95, 2.3, 12);
const LIP = new THREE.TorusGeometry(1.24, 0.14, 5, 14).rotateX(Math.PI / 2);
const COFFEE = new THREE.CylinderGeometry(1.08, 1.08, 0.1, 12);
const FROTH = new THREE.IcosahedronGeometry(0.3, 0);

/** A steel tumbler of filter coffee filling the eye's middle. */
function tumbler(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(TUMBLER, m.tumbler as THREE.Material, [0, 1.15, 0]),
    pixelPart(LIP, m.tumbler as THREE.Material, [0, 2.3, 0]),
    pixelPart(COFFEE, m.coffee as THREE.Material, [0, 2.3, 0]),
    pixelPart(FROTH, m.froth as THREE.Material, [0.3, 2.36, 0.2]),
    pixelPart(FROTH, m.froth as THREE.Material, [-0.35, 2.36, -0.1]),
    pixelPart(FROTH, m.froth as THREE.Material, [0.05, 2.36, -0.45]),
  );
  return group;
}

const turned =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** A vada over a block of four dark modules. */
function vada(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(VADA, m.vada as THREE.Material, [0, 0.34, 0]),
    pixelPart(VADA_HOLE, m.vadaHole as THREE.Material, [0, 0.1, 0]),
  );
  return group;
}

/** A pinch of mustard seeds inside one module. */
function seeds(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    const at = 0.1 + rand() * 0.22;
    group.add(
      pixelPart(SEED, m.seed as THREE.Material, [
        Math.cos(a) * at,
        0.1,
        Math.sin(a) * at,
      ]),
    );
  }
  return group;
}

/** The plate, the dosa and the bowls for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  // The dosa lies a little askew across the far half of the plate
  const turn = -0.2;
  return {
    plate: half * 0.72,
    rim: Math.max(1.5, size * 0.055),
    k: (size / 29) ** 0.8,
    dosa: {
      x: 0,
      z: -half * 0.16,
      ux: Math.cos(turn),
      uz: Math.sin(turn),
      long: half * 0.6,
      wide: half * 0.19,
    },
    bowls: [
      { name: "sambar", x: -half * 0.27, z: half * 0.36, r: half * 0.2 },
      { name: "chutney", x: half * 0.27, z: half * 0.33, r: half * 0.18 },
    ],
  };
}
type Layout = ReturnType<typeof layout>;

/** Where a point is on the dosa: along its length and across it, or outside. */
function onDosa({ dosa }: Layout, dx: number, dz: number) {
  const px = dx - dosa.x;
  const pz = dz - dosa.z;
  const along = px * dosa.ux + pz * dosa.uz;
  const across = -px * dosa.uz + pz * dosa.ux;
  // Rounded ends
  const over = Math.max(0, Math.abs(along) - (dosa.long - dosa.wide));
  const d = Math.hypot(over, across) / dosa.wide;
  return d <= 1 ? { along, d } : undefined;
}

/** An outline (y away from you) from points along and across the dosa. */
const dosaOutline = (
  { dosa }: Layout,
  points: readonly (readonly [number, number])[],
): [number, number][] =>
  points.map(([along, across]) => [
    along * dosa.ux - across * dosa.uz,
    -(along * dosa.uz + across * dosa.ux),
  ]);

/** A band with rounded ends: the dosa itself, seen from above. */
function capsule(long: number, wide: number): [number, number][] {
  const points: [number, number][] = [];
  for (const side of [1, -1]) {
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI;
      points.push([
        side * (long - wide + Math.cos(a) * wide),
        side * Math.sin(a) * wide,
      ]);
    }
  }
  return points;
}

export const dosaSubject: PixelSubject = {
  id: "dosa",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 36, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.36],
    [0.16, 0],
    [0, -0.36],
    [-0.16, 0],
  ],
  slots: {
    leafLight: "pale",
    steelDark: "bright",
    steelLight: "pale",
    steelWall: "free",
    dosaDark: "bright",
    dosaLight: "pale",
    dosaWall: "free",
    roastDark: "base",
    roastLight: "pale",
    potatoDark: "bright",
    potatoLight: "pale",
    sambarDark: "bright",
    sambarLight: "pale",
    chutneyDark: "bright",
    chutneyLight: "pale",
    vada: "bright",
    vadaHole: "base",
    curry: "dark",
    chilli: "light",
    seed: "dark",
    tumbler: "base",
    coffee: "base",
    froth: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      // The table round the plate, deepest
      if (r > l.plate) return { h: 0.14, t: 0, v: 0.58 };
      if (r > l.plate - l.rim) {
        // The plate's rim: steel, a little raised
        return {
          h: 0.9 * l.k,
          inside: true,
          peak: 0.1,
          t: 0.2,
          v: 0.66,
          wall: "steelWall",
          zone: "rim",
        };
      }
      const roll = onDosa(l, dx, dz);
      if (roll) {
        // The dosa: a long roll, round across, the ends lower
        return {
          h: (1.1 + 2.5 * Math.sqrt(1 - roll.d * roll.d)) * l.k,
          inside: true,
          peak: 0.14,
          t: 0.9,
          v: 1,
          wall: "dosaWall",
          zone: "dosa",
        };
      }
      for (const bowl of l.bowls) {
        const q = Math.hypot(dx - bowl.x, dz - bowl.z);
        if (q > bowl.r) continue;
        const edge = q > bowl.r - Math.max(1, l.rim * 0.62);
        return {
          h: (edge ? 1.9 : 1.5) * l.k,
          inside: true,
          peak: 0.1,
          t: 0.3,
          v: edge ? 0.62 : 0.82,
          wall: "steelWall",
          zone: bowl.name,
        };
      }
      // The banana leaf: ribs running out from its middle line
      const rib = 0.5 + 0.5 * Math.sin(dx * 1.6 + Math.abs(dz) * 0.5);
      return {
        h: 0.5 * l.k,
        inside: true,
        lift: 0,
        t: 0.5 + 0.4 * rib,
        v: 0.8 + 0.2 * rib,
        zone: "leaf",
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { dosa } = l;
    const band = Math.max(0.5, dosa.wide * 0.22);
    const bowlRim = Math.max(1, l.rim * 0.62);
    const inlays: PixelInlay[] = [
      // The banana leaf, where the modules are light
      {
        at: [0, 0],
        light: "leafLight",
        outline: discPoints(l.plate - l.rim, 40),
      },
      // The plate's rim: an unbroken ring of steel
      {
        at: [0, 0],
        dark: "steelDark",
        light: "steelLight",
        outline: discPoints(l.plate, 44),
        hole: discPoints(l.plate - l.rim, 44),
      },
      // The dosa
      {
        at: [dosa.x, dosa.z],
        dark: "dosaDark",
        light: "dosaLight",
        outline: dosaOutline(l, capsule(dosa.long, dosa.wide)),
      },
      // Roasted bands across it
      ...[-0.56, -0.18, 0.2].map(
        (f): PixelInlay => ({
          at: [dosa.x, dosa.z],
          dark: "roastDark",
          light: "roastLight",
          outline: dosaOutline(l, [
            [f * dosa.long - band, -dosa.wide * 0.86],
            [f * dosa.long + band, -dosa.wide * 0.86],
            [f * dosa.long + band * 1.6, dosa.wide * 0.86],
            [f * dosa.long - band * 0.4, dosa.wide * 0.86],
          ]),
        }),
      ),
      // The potato masala at its open end
      {
        at: [dosa.x, dosa.z],
        dark: "potatoDark",
        light: "potatoLight",
        outline: dosaOutline(
          l,
          discPoints(dosa.wide * 0.82, 12).map(
            ([x, y]) => [x + dosa.long - dosa.wide, y] as const,
          ),
        ),
      },
    ];
    for (const bowl of l.bowls) {
      inlays.push(
        {
          at: [bowl.x, bowl.z],
          dark: `${bowl.name}Dark`,
          light: `${bowl.name}Light`,
          outline: discPoints(bowl.r - bowlRim, 24),
        },
        {
          at: [bowl.x, bowl.z],
          dark: "steelDark",
          light: "steelLight",
          outline: discPoints(bowl.r, 28),
          hole: discPoints(bowl.r - bowlRim, 28),
        },
      );
    }
    return inlays;
  },
  eyePiece: tumbler,
  things: [
    {
      on: "dark",
      where: "any",
      zone: "leaf",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.14),
      make: vada,
    },
    {
      on: "dark",
      where: "inside",
      zone: "leaf",
      share: 1,
      make: turned(CURRY, "curry", 0.03),
    },
    {
      on: "light",
      where: "inside",
      zone: "leaf",
      share: 0.7,
      make: turned(CHILLI, "chilli", 0.14),
    },
    {
      on: "light",
      where: "outside",
      share: 0.3,
      make: turned(CHILLI, "chilli", 0.14),
    },
    { on: "dark", where: "any", share: 0.4, make: seeds },
    {
      on: "dark",
      where: "outside",
      share: 0.3,
      make: turned(CURRY, "curry", 0.03),
    },
  ],
};

export const dosa = pixelScene(dosaSubject);

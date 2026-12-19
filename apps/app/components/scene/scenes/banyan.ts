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
 * Banyan: an ancient banyan seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (forest greens by
 * default). The crown is far wider than it is tall: a great middle mass
 * with boughs reaching out to the sides, each paler at its heart, with
 * figs and parakeets in the leaves. A woven cot stands in the open at the
 * free corner, water pots lie over blocks of modules in the shade, and a
 * water pot stands in each finder eye. At an angle the crown is a low
 * broad roof on a thick trunk, with roots hanging from it to the ground
 * and a brick platform round the trunk (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  leaf: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    leafLight: leaf[0],
    leafPale: leaf[1],
    leafRim: leaf[2],
    boughDark: 0x6a_3c_14,
    boughLight: 0xe2_b8_82,
    trunkDark: 0x3a_20_0c,
    trunkLight: 0xf2_dc_b8,
    bark: 0x5a_3e_2a,
    root: 0x7a_5a_3e,
    brickDark: 0x5a_20_12,
    brickLight: 0xf6_cc_b8,
    weaveDark: 0x5a_3a_12,
    weaveLight: 0xf6_e2_b4,
    weaveBand: 0xe6_c8_8a,
    wood: 0x6a_42_1e,
    pot: 0x90_42_1e,
    potMouth: 0x3a_1a_0c,
    fig: 0xd8_3a_22,
    bird: 0x5a_c8_4a,
    beak: 0xf0_6a_5a,
    fallen: 0xc8_b0_3a,
    eyePot: 0x9a_44_1c,
    eyeNeck: 0x7a_32_14,
    eyeWater: 0x1e_3a_5a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  forest: palette(
    [0x12_36_1e, 0x1c_5e_2a, 0x46_7e_26],
    0x0e_2e_18,
    0xb4_cc_a8,
    [0xcc_ee_b4, 0xe2_f6_d2, 0x8e_d8_6a],
  ),
  olive: palette(
    [0x2c_34_10, 0x52_5e_16, 0x7e_82_1e],
    0x26_2c_0c,
    0xc8_cc_a0,
    [0xe0_ea_a8, 0xee_f4_cc, 0xc4_d4_5a],
  ),
  teal: palette(
    [0x10_36_3a, 0x14_5e_5a, 0x1e_7e_5a],
    0x0c_2e_30,
    0xa8_cc_c4,
    [0xbc_ee_dc, 0xd8_f6_ea, 0x6a_d8_b8],
  ),
  rust: palette(
    [0x4a_1c_0e, 0x96_3e_14, 0xb0_6a_1a],
    0x44_18_0c,
    0xdc_c0_a4,
    [0xff_d8_a8, 0xff_ea_cc, 0xf6_b0_6a],
  ),
  plum: palette(
    [0x36_16_42, 0x60_26_6a, 0x7a_38_76],
    0x2c_12_36,
    0xcc_b8_d4,
    [0xf4_d8_f4, 0xfa_ea_fa, 0xe0_a8_e6],
  ),
  ink: palette(
    [0x16_20_30, 0x20_32_48, 0x2a_4a_56],
    0x10_18_26,
    0xb8_bc_c8,
    [0xd4_ee_d4, 0xe6_f6_e6, 0x9a_d8_a8],
  ),
};

const POT = new THREE.IcosahedronGeometry(0.86, 1).scale(1, 0.84, 1);
const POT_NECK = new THREE.CylinderGeometry(0.4, 0.32, 0.3, 8);
const POT_MOUTH = new THREE.CylinderGeometry(0.3, 0.3, 0.04, 8);
const FIG = new THREE.IcosahedronGeometry(0.26, 0);
const BIRD = new THREE.OctahedronGeometry(1, 0).scale(0.16, 0.14, 0.36);
const BEAK = new THREE.ConeGeometry(0.07, 0.16, 4).rotateX(Math.PI / 2);
const FALLEN = flatShape(
  [
    [0, 0.44],
    [0.24, 0.06],
    [0.12, -0.3],
    [0, -0.44],
    [-0.12, -0.3],
    [-0.24, 0.06],
  ],
  0.04,
);
const EYE_POT = new THREE.IcosahedronGeometry(1.4, 1).scale(1, 0.86, 1);
const EYE_NECK = new THREE.CylinderGeometry(0.7, 0.5, 0.5, 10);
const EYE_LIP = new THREE.TorusGeometry(0.7, 0.12, 5, 12).rotateX(Math.PI / 2);
const EYE_WATER = new THREE.CylinderGeometry(0.6, 0.6, 0.06, 10);

/** A clay water pot filling the eye's middle. */
function waterPot(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_POT, m.eyePot as THREE.Material, [0, 1.2, 0]),
    pixelPart(EYE_NECK, m.eyeNeck as THREE.Material, [0, 2.5, 0]),
    pixelPart(EYE_LIP, m.eyeNeck as THREE.Material, [0, 2.76, 0]),
    pixelPart(EYE_WATER, m.eyeWater as THREE.Material, [0, 2.74, 0]),
  );
  return group;
}

/** A water pot in the shade, over four dark modules. */
function pot(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(POT, m.pot as THREE.Material, [0, 0.72, 0]),
    pixelPart(POT_NECK, m.pot as THREE.Material, [0, 1.52, 0]),
    pixelPart(POT_MOUTH, m.potMouth as THREE.Material, [0, 1.68, 0]),
  );
  return group;
}

/** A parakeet in one module. */
function bird(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(BIRD, m.bird as THREE.Material, [0, 0.2, -0.04]),
    pixelPart(BEAK, m.beak as THREE.Material, [0, 0.22, 0.36]),
  );
  group.rotation.y = rand() * Math.PI * 2;
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

const frac = (v: number) => v - Math.floor(v);
/** A steady number from 0 to 1 for a module: which ones a root hangs from. */
const speck = (x: number, y: number) =>
  frac(Math.sin(x * 91.3 + y * 47.9) * 43_758.545_3);

/** The crown's masses, the trunk and the cot for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  // The middle mass, and boughs out to the four sides (clear of the eyes and the cot)
  const masses = [{ r: half * 0.44, x: 0, z: 0 }];
  for (const [x, z, r] of [
    [0.62, -0.04, 0.3],
    [-0.62, 0.02, 0.32],
    [0.03, -0.64, 0.3],
    [-0.02, 0.63, 0.31],
    [0.34, 0.36, 0.22],
  ] as const) {
    masses.push({ r: half * r, x: half * x, z: half * z });
  }
  return {
    k,
    masses,
    height: size * 0.27,
    trunk: Math.max(1.8, size * 0.065),
    cot: { at: half * 0.78, w: half * 0.3, d: half * 0.2, tall: 1.3 * k },
  };
}

export const banyanSubject: PixelSubject = {
  id: "banyan",
  palettes: PALETTES,
  lift: 0.94,
  side: 0.85,
  angled: { yaw: 45, pitch: 30, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.36],
    [0.22, 0.02],
    [0, -0.3],
    [-0.22, 0.02],
  ],
  slots: {
    leafLight: "pale",
    leafPale: "pale",
    leafRim: "pale",
    boughDark: "bright",
    boughLight: "pale",
    trunkDark: "base",
    trunkLight: "pale",
    bark: "free",
    root: "free",
    brickDark: "bright",
    brickLight: "pale",
    weaveDark: "bright",
    weaveLight: "pale",
    weaveBand: "pale",
    wood: "free",
    pot: "bright",
    potMouth: "base",
    fig: "dark",
    bird: "light",
    beak: "light",
    fallen: "light",
    eyePot: "base",
    eyeNeck: "base",
    eyeWater: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, x, y }) => {
      let dome = 0;
      let heart = 0;
      for (const [i, mass] of l.masses.entries()) {
        const q = Math.hypot(dx - mass.x, dz - mass.z) / mass.r;
        if (q < 1) {
          const lift = (i === 0 ? 1 : 0.62) * Math.sqrt(1 - q * q);
          if (lift > dome) {
            dome = lift;
            heart = 1 - q;
          }
        }
      }
      if (dome > 0) {
        // The crown: a low broad roof of leaves; roots hang from it here
        // and there, and the trunk stands under its middle
        const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.22;
        const h = l.height * (0.72 + 0.28 * dome) + wobble;
        const hang = speck(x, y);
        return {
          h,
          from: Math.min(l.height * 0.66, h - 0.9),
          inside: true,
          peak: 0.4,
          stem:
            r < l.trunk
              ? { slot: "bark", w: 1 }
              : hang < 0.05
                ? { slot: "root", w: 0.5 }
                : hang < 0.3
                  ? { slot: "root", w: 0.16 }
                  : undefined,
          t: 0.2 + 0.8 * heart ** 0.8,
          v: 0.52 + 0.48 * heart ** 0.7,
          zone: "crown",
        };
      }
      if (
        Math.abs(dx - l.cot.at) <= l.cot.w / 2 &&
        Math.abs(dz - l.cot.at) <= l.cot.d / 2
      ) {
        // The cot: a woven bed on four legs
        const corner =
          Math.abs(dx - l.cot.at) > l.cot.w / 2 - 1 &&
          Math.abs(dz - l.cot.at) > l.cot.d / 2 - 1;
        return {
          h: l.cot.tall + 0.6,
          from: l.cot.tall,
          inside: true,
          lift: 1,
          peak: 0.04,
          stem: corner ? { slot: "wood", w: 0.3 } : undefined,
          t: 0.5,
          v: 0.8,
          wall: "wood",
          zone: "cot",
        };
      }
      // The ground, deepest, in the crown's shade
      return { h: 0.16, t: 0.04, v: 0.56, zone: "shade" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { cot } = l;
    // The canopy from above: each mass a rimmed disc where the modules are
    // light (the rims first, so only the crown's outer edge keeps one), a
    // paler heart, boughs running out from the trunk and the trunk's ring
    const rims = l.masses.map(
      (mass): PixelInlay => ({
        at: [mass.x, mass.z],
        light: "leafRim",
        outline: discPoints(mass.r, 20),
      }),
    );
    const fills = l.masses.map(
      (mass): PixelInlay => ({
        at: [mass.x, mass.z],
        light: "leafLight",
        outline: discPoints(mass.r - 0.9 * l.k, 20),
      }),
    );
    const hearts = l.masses.map(
      (mass): PixelInlay => ({
        at: [mass.x, mass.z],
        light: "leafPale",
        outline: starPoints(8, mass.r * 0.5, mass.r * 0.36),
      }),
    );
    const boughs = l.masses.slice(1).map((mass): PixelInlay => {
      const reach = Math.hypot(mass.x, mass.z);
      const ux = mass.x / reach;
      const uz = mass.z / reach;
      const w0 = 0.6 * l.k;
      const w1 = 0.3 * l.k;
      // Outlines are y away from you, so z flips
      return {
        at: [0, 0],
        dark: "boughDark",
        light: "boughLight",
        outline: [
          [-uz * w0, -ux * w0],
          [ux * reach - uz * w1, -uz * reach - ux * w1],
          [ux * reach + uz * w1, -uz * reach + ux * w1],
          [uz * w0, ux * w0],
        ],
      };
    });
    const leaves: PixelInlay[] = [
      ...rims,
      ...fills,
      ...hearts,
      ...boughs,
      {
        at: [0, 0],
        dark: "boughDark",
        light: "boughLight",
        outline: discPoints(l.trunk + 0.6 * l.k, 14),
      },
      {
        at: [0, 0],
        dark: "trunkDark",
        light: "trunkLight",
        outline: discPoints(l.trunk * 0.62, 12),
      },
    ];
    return [
      // The brick platform round the trunk, under the crown
      {
        at: [0, 0],
        dark: "brickDark",
        light: "brickLight",
        outline: discPoints(l.trunk + Math.max(2, size * 0.07), 12),
        height: () => 0.9 * l.k,
      },
      ...leaves,
      // The cot's weave
      {
        at: [cot.at, cot.at],
        dark: "weaveDark",
        light: "weaveLight",
        outline: rectPoints(cot.w, cot.d),
      },
      ...[-0.3, 0, 0.3].map(
        (f): PixelInlay => ({
          at: [cot.at + f * cot.w, cot.at],
          light: "weaveBand",
          outline: rectPoints(cot.w * 0.1, cot.d),
        }),
      ),
    ];
  },
  eyePiece: waterPot,
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "shade",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.1),
      make: pot,
    },
    {
      on: "dark",
      where: "inside",
      zone: "crown",
      share: 1,
      make: single(FIG, "fig", 0.2),
    },
    { on: "light", where: "inside", zone: "crown", share: 0.6, make: bird },
    {
      on: "light",
      where: "outside",
      zone: "shade",
      share: 0.5,
      make: single(FALLEN, "fallen", 0.02),
    },
  ],
};

export const banyan = pixelScene(banyanSubject);

import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  rectPoints,
} from "./pixel-kit";

/**
 * Lighthouse island: a rocky islet in the sea seen from above, drawn with
 * the code's own modules. Every dark module is a tile in one family of sea
 * colours: deep water with rings spreading from the shore, the rock at the
 * family's paler end. The tower's round cap and gallery sit at the middle
 * with its beam lying across the water, the keeper's cottage beside it;
 * pines and sea thrift stand on the rock, boats and buoys on the water,
 * gulls over it, and a buoy in each finder eye. At an angle the tower
 * stands tall in two bands with its lamp on top (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  tower: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    towerBand: tower,
    towerWhite: 0xf4_f0_e6,
    cap: 0xff_e8_80,
    capDeep: tower,
    gallery: 0xff_fb_f0,
    galleryDeep: 0x4a_4e_5a,
    lamp: 0xff_d8_3a,
    beam: 0xff_ec_90,
    beamDeep: 0xb0_8a_1a,
    foam: 0xd4_e8_f6,
    footPale: 0xff_dc_d8,
    sand: 0xf4_e4_b8,
    cottage: 0xf0_ea_dc,
    rockWall: 0xa0_90_78,
    roof: 0xff_cc_c0,
    roofDeep: tower,
    pine: 0x1c_52_2c,
    thrift: 0xd8_3a_8a,
    gull: 0xff_ff_ff,
    boat: 0x8a_3a_1a,
    boatSeat: 0x4a_22_10,
    marker: 0xd0_2a_1e,
    buoy: 0xa8_1c_1c,
    buoyBand: 0x3a_3a_44,
    post: 0xd8_d4_c8,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  classic: palette(
    [0x16_2e_62, 0x1c_48_82, 0x3e_5c_86],
    0x12_26_52,
    0xb0_bc_d8,
    0xc8_24_28,
  ),
  teal: palette(
    [0x0e_3e_52, 0x12_5e_6a, 0x2e_7a_72],
    0x0c_34_44,
    0xa8_c8_c8,
    0xc8_2a_24,
  ),
  navy: palette(
    [0x1c_22_56, 0x2a_32_7a, 0x44_4c_92],
    0x16_1a_44,
    0xb8_bc_dc,
    0x1e_36_8a,
  ),
  sunset: palette(
    [0x4a_1e_4e, 0x7a_2a_5a, 0x9a_46_56],
    0x3c_18_40,
    0xd8_b8_c8,
    0xd8_5a_14,
  ),
  sage: palette(
    [0x1e_44_3a, 0x2e_60_48, 0x52_7a_4e],
    0x18_38_30,
    0xb4_cc_b8,
    0x2a_5e_3e,
  ),
  storm: palette(
    [0x1e_26_40, 0x2c_3a_5c, 0x42_56_76],
    0x18_1e_34,
    0xb8_c0_d0,
    0x2a_2c_36,
  ),
};

const PINE = new THREE.ConeGeometry(0.42, 1.7, 6);
const PINE_TOP = new THREE.ConeGeometry(0.3, 1.1, 6);
const THRIFT = new THREE.IcosahedronGeometry(0.3, 0);
const GULL = [-1, 1].map((side) =>
  flatShape(
    [
      [0, 0.1],
      [side * 0.42, 0.24],
      [side * 0.4, 0.06],
      [0, -0.12],
    ],
    0.04,
  ),
);
const HULL = flatShape(
  [
    [0, 0.9],
    [0.42, 0.4],
    [0.4, -0.7],
    [-0.4, -0.7],
    [-0.42, 0.4],
  ],
  0.42,
);
const SEAT = new THREE.BoxGeometry(0.7, 0.1, 0.22);
const MARKER = new THREE.ConeGeometry(0.28, 0.7, 6);
const BUOY = new THREE.CylinderGeometry(1.2, 1.35, 1.1, 10);
const BUOY_BAND = new THREE.CylinderGeometry(1.0, 1.2, 0.7, 10);
const BUOY_TOP = new THREE.ConeGeometry(0.9, 1.4, 8);
const BUOY_LAMP = new THREE.IcosahedronGeometry(0.34, 0);
/** The lamp room on its gallery: glass under a low roof and a finial, drawn flat. */
const LAMP = new THREE.ExtrudeGeometry(
  new THREE.Shape(
    [
      [-0.34, -0.36],
      [0.34, -0.36],
      [0.34, -0.28],
      [0.26, -0.28],
      [0.26, 0.14],
      [0.1, 0.36],
      [0.03, 0.36],
      [0.03, 0.46],
      [-0.03, 0.46],
      [-0.03, 0.36],
      [-0.1, 0.36],
      [-0.26, 0.14],
      [-0.26, -0.28],
      [-0.34, -0.28],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  ),
  { depth: 0.1, bevelEnabled: false },
).translate(0, 0, -0.05);

/** A buoy with its top mark, filling a finder eye's middle. */
function buoy(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(BUOY, m.buoy as THREE.Material, [0, 0.55, 0]),
    pixelPart(BUOY_BAND, m.buoyBand as THREE.Material, [0, 1.45, 0]),
    pixelPart(BUOY_TOP, m.buoy as THREE.Material, [0, 2.5, 0]),
    pixelPart(BUOY_LAMP, m.buoyBand as THREE.Material, [0, 3.3, 0]),
  );
  return group;
}

/** The islet's reach at `theta`, the tower's radius and height, for a code's size. */
const islet = (size: number, theta: number) =>
  (size / 2) * 0.56 * (0.84 + 0.16 * Math.sin(theta * 3 + 1.2));
const towerRadius = (size: number) => Math.max(1.45, size * 0.05);
const towerHeight = (size: number) => size * 0.56;
/** The cottage's middle and its size, beside the tower. */
const cottageOf = (size: number) => {
  const w = Math.max(3, Math.round(size * 0.12));
  const d = Math.max(2, Math.round(size * 0.09));
  return { d, w, x: towerRadius(size) + 1.6 + w / 2, z: 2.5 };
};

export const lighthouseSubject: PixelSubject = {
  id: "lighthouse",
  palettes: PALETTES,
  lift: 0.9,
  side: 0.7,
  motif: [
    [-0.26, -0.1],
    [-0.08, 0.14],
    [0.08, -0.1],
    [0.26, 0.14],
    [0.26, 0.02],
    [0.08, -0.22],
    [-0.08, 0.02],
    [-0.26, -0.22],
  ],
  slots: {
    towerBand: "free",
    towerWhite: "free",
    cap: "pale",
    capDeep: "bright",
    gallery: "pale",
    galleryDeep: "bright",
    lamp: "light",
    beam: "pale",
    beamDeep: "bright",
    foam: "pale",
    footPale: "pale",
    sand: "pale",
    cottage: "free",
    rockWall: "free",
    roof: "pale",
    roofDeep: "bright",
    pine: "base",
    thrift: "dark",
    gull: "light",
    boat: "bright",
    boatSeat: "base",
    marker: "dark",
    buoy: "base",
    buoyBand: "base",
    post: "pale",
  },
  plan: (size) => {
    const tower = towerRadius(size);
    const height = towerHeight(size);
    const cottage = cottageOf(size);
    return ({ dx, dz, r, theta, x, y }) => {
      if (r <= tower) {
        // The tower's upper half: a coloured band, the gallery, a white band under the lamp
        return {
          h: height,
          from: height * 0.72,
          inside: true,
          lift: 1,
          peak: 0,
          stem: { slot: "towerBand", w: 1 },
          t: 0.6,
          v: 0.8,
          wall: "towerWhite",
        };
      }
      if (r <= tower + 1.25) {
        // Its wider foot: a coloured band on the rock, a white band over it
        return {
          h: height * 0.4,
          from: height * 0.2,
          inside: true,
          lift: 1,
          peak: 0,
          stem: { slot: "towerBand", w: 1 },
          t: 0.3,
          v: 0.7,
          wall: "towerWhite",
        };
      }
      const shore = islet(size, theta);
      if (r <= shore) {
        const f = 1 - r / shore;
        const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.2;
        const rock = 1 + size * 0.12 * f ** 0.8 + wobble;
        if (
          Math.abs(dx - cottage.x) <= cottage.w / 2 &&
          Math.abs(dz - cottage.z) <= cottage.d / 2
        ) {
          // The keeper's cottage: white walls under a pitched roof
          return {
            h: Math.max(rock, 2) + 3.6 - 1.1 * Math.abs(dz - cottage.z),
            inside: true,
            lift: 1,
            peak: 0.5,
            t: 1,
            v: 0.75,
            wall: "cottage",
          };
        }
        // The rock, paler towards its top
        return {
          h: rock,
          inside: true,
          t: 0.82 + 0.18 * f,
          v: 0.82 + 0.18 * f,
          wall: "rockWall",
          zone: "rock",
        };
      }
      // The sea, with rings spreading from the shore
      const ring = 0.5 + 0.5 * Math.sin((r - shore) * 1.5);
      return {
        h: 0.14 + 0.06 * ring,
        t: 0.04 + 0.26 * ring,
        v: 0.5 + 0.18 * ring,
      };
    };
  },
  inlays: (size) => {
    const tower = towerRadius(size);
    const height = towerHeight(size);
    const cottage = cottageOf(size);
    const long = (size / 2) * 0.72;
    const wide = 0.34;
    const aim = 0.2;
    /** The islet's outline, `far` times as large */
    const shore = (far: number) =>
      Array.from({ length: 48 }, (_, i) => {
        const theta = (i / 48) * Math.PI * 2;
        const r = islet(size, theta) * far;
        return [Math.cos(theta) * r, -Math.sin(theta) * r] as [number, number];
      });
    return [
      // The sand and pale rock, where the islet's modules are light
      {
        at: [0, 0],
        light: "sand",
        outline: shore(1),
      },
      // Rings of foam on the water round the islet
      ...[1.2, 1.46].map((far) => ({
        at: [0, 0] as const,
        light: "foam",
        outline: shore(far + 0.09),
        hole: shore(far),
      })),
      // The two beams, lying across the rock and the water to either side
      ...[aim, aim + Math.PI].map((a) => ({
        at: [0, 0] as const,
        dark: "beamDeep",
        light: "beam",
        outline: [
          [0, 0],
          [Math.cos(a - wide) * long, Math.sin(a - wide) * long],
          [Math.cos(a) * long * 1.04, Math.sin(a) * long * 1.04],
          [Math.cos(a + wide) * long, Math.sin(a + wide) * long],
        ] as [number, number][],
      })),
      // The cottage's roof
      {
        at: [cottage.x, cottage.z],
        dark: "roofDeep",
        light: "roof",
        outline: rectPoints(cottage.w, cottage.d),
      },
      // The foot's roof, the gallery round the tower and the lamp room on top
      {
        at: [0, 0],
        dark: "galleryDeep",
        light: "footPale",
        outline: discPoints(tower + 1.25, 20),
        hole: discPoints(tower + 0.05, 20),
      },
      {
        at: [0, 0],
        dark: "galleryDeep",
        light: "gallery",
        outline: discPoints(tower + 1.7, 20),
        hole: discPoints(tower + 0.9, 20),
        height: () => height * 0.72,
      },
      {
        at: [0, 0],
        dark: "capDeep",
        light: "cap",
        outline: discPoints(tower + 0.55, 20),
        height: () => height + 0.03,
      },
    ];
  },
  eyePiece: buoy,
  things: [
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(3, Math.round(size * 0.1)),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(HULL, m.boat as THREE.Material, [0, 0, 0]),
          pixelPart(SEAT, m.boatSeat as THREE.Material, [0, 0.46, 0.1]),
          pixelPart(SEAT, m.boatSeat as THREE.Material, [0, 0.46, -0.4]),
        );
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
    {
      on: "dark",
      where: "inside",
      zone: "rock",
      share: 0,
      count: (size) => Math.round(size * 0.5),
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(PINE, m.pine as THREE.Material, [0, 0.85, 0]),
          pixelPart(PINE_TOP, m.pine as THREE.Material, [0, 1.75, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "inside",
      zone: "rock",
      share: 1,
      make: (m) => pixelPart(THRIFT, m.thrift as THREE.Material, [0, 0.22, 0]),
    },
    {
      on: "dark",
      where: "outside",
      share: 0.35,
      make: (m) => pixelPart(MARKER, m.marker as THREE.Material, [0, 0.35, 0]),
    },
    {
      on: "light",
      where: "any",
      share: 0.3,
      rise: { by: (size) => 4.5 * (size / 29) ** 0.6, slot: "post" },
      make: (m, rand) => {
        // A gull on the wing
        const group = new THREE.Group();
        for (const [i, shape] of GULL.entries()) {
          const wing = pixelPart(shape, m.gull as THREE.Material);
          wing.rotation.z = i === 0 ? -0.35 : 0.35;
          group.add(wing);
        }
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
  ],
  topper: {
    slot: "lamp",
    size: (codeSize) => Math.max(3, codeSize * 0.1),
    make: (m) => pixelPart(LAMP, m.lamp as THREE.Material),
  },
};

export const lighthouse = pixelScene(lighthouseSubject);

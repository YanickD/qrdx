import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Eid lanterns: a floor of star tiles seen from above, drawn with the
 * code's own modules. Every dark module is a tile in one family, in
 * eight-sided bands that run light and deep by turns. A gold crescent lies
 * round the middle, toned by each module it crosses, with the great
 * lantern's cap inside it; small lanterns stand on posts over blocks of
 * four modules, gold stars lie between them, coffee pots stand on the
 * floor and a lantern sits in each finder eye. At an angle the great
 * lantern stands tall, glass over brass, a crescent on top (see
 * pixel-kit.ts). No figures, no buildings.
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  glass: number,
  lanterns: [number, number, number],
  pale: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    glass,
    brassWall: 0xc8_9a_2a,
    stone: 0xd8_cc_b4,
    cap: 0xf4_dc_90,
    capDeep: 0x9a_6a_0e,
    moon: 0xff_dc_70,
    moonDeep: 0xb0_78_0a,
    tile: 0xf0_e6_cc,
    crescent: 0xff_d0_3a,
    star: 0xff_c8_30,
    starDeep: 0xd8_8a_00,
    lan0: lanterns[0],
    lan1: lanterns[1],
    lan2: lanterns[2],
    lanPale0: pale[0],
    lanPale1: pale[1],
    lanPale2: pale[2],
    lanCap: 0x7a_52_0c,
    lanCapPale: 0xf0_d8_90,
    post: 0x6a_4a_1a,
    postPale: 0xe8_dc_c0,
    pot: 0x9a_6a_0e,
    eyeGlass: glass,
    eyeBrass: 0x7a_52_0c,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  sapphire: palette(
    [0x16_28_6a, 0x1e_40_9a, 0x2e_62_a8],
    0x12_20_56,
    0xb4_c0_dc,
    0x2a_6a_e0,
    [0x1e_4a_b0, 0xa8_1e_5a, 0x0e_7a_6a],
    [0xc0_d4_ff, 0xff_c0_dc, 0xb8_ec_e0],
  ),
  turquoise: palette(
    [0x0e_42_50, 0x0e_64_68, 0x1e_82_66],
    0x0c_36_42,
    0xa8_cc_c8,
    0x1e_b0_b0,
    [0x0e_7a_7a, 0xa8_1e_3a, 0x5a_2a_a0],
    [0xb8_ec_e8, 0xff_c0_c8, 0xe0_c8_ff],
  ),
  amethyst: palette(
    [0x3a_1a_6a, 0x5e_2a_92, 0x8a_3a_a0],
    0x2e_14_56,
    0xcc_bc_dc,
    0x9a_4a_e0,
    [0x6a_2a_b0, 0xb0_1e_5a, 0x1e_5a_a0],
    [0xe0_c8_ff, 0xff_c0_dc, 0xc0_d8_ff],
  ),
  rose: palette(
    [0x5a_12_32, 0x8e_1e_4a, 0xb0_3e_62],
    0x4a_0e_28,
    0xdc_b8_c4,
    0xe0_3a_7a,
    [0xb0_1e_5a, 0x6a_2a_b0, 0x0e_7a_6a],
    [0xff_c0_dc, 0xe0_c8_ff, 0xb8_ec_e0],
  ),
  bronze: palette(
    [0x4a_2c_0c, 0x7a_4a_10, 0xa0_6a_14],
    0x3e_24_0a,
    0xdc_c8_9c,
    0xe0_8a_1a,
    [0xa8_5a_0a, 0xa8_1e_3a, 0x0e_6a_5a],
    [0xff_dc_a0, 0xff_c0_c8, 0xb8_ec_d8],
  ),
  slate: palette(
    [0x1e_2c_44, 0x2c_42_64, 0x3e_5c_80],
    0x18_22_36,
    0xb8_c4_d4,
    0x4a_8a_c8,
    [0x2a_5a_9a, 0xa8_1e_5a, 0x0e_7a_6a],
    [0xc0_d8_ff, 0xff_c0_dc, 0xb8_ec_e0],
  ),
};

const STAR = flatShape(starPoints(8, 0.46, 0.3), 0.06);
const LANTERN = new THREE.CylinderGeometry(0.72, 0.6, 1.5, 6);
const LANTERN_FOOT = new THREE.CylinderGeometry(0.7, 0.8, 0.24, 6);
const LANTERN_CAP = new THREE.ConeGeometry(0.88, 0.7, 6);
const RING = new THREE.TorusGeometry(0.2, 0.06, 4, 8);
const POT = new THREE.CylinderGeometry(0.5, 0.86, 1.5, 10);
const POT_LID = new THREE.ConeGeometry(0.5, 0.8, 8);
const SPOUT = new THREE.ConeGeometry(0.2, 0.9, 5);
const EYE_FOOT = new THREE.CylinderGeometry(1.3, 1.42, 0.5, 6);
const EYE_GLASS = new THREE.CylinderGeometry(1.25, 1.1, 2, 6);
const EYE_CAP = new THREE.ConeGeometry(1.44, 1.1, 6);
const EYE_RING = new THREE.TorusGeometry(0.34, 0.1, 4, 8);
/** A crescent, drawn flat: its horns to the right. */
const crescentPoints = (reach: number) => {
  const points: [number, number][] = [];
  const open = 0.64;
  const inner = 0.87;
  for (let i = 0; i <= 20; i++) {
    const a = open + (i / 20) * (Math.PI * 2 - 2 * open);
    points.push([Math.cos(a) * reach, Math.sin(a) * reach]);
  }
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * 2 - inner - (i / 16) * (Math.PI * 2 - 2 * inner);
    points.push([
      (0.3 + Math.cos(a) * 0.78) * reach,
      Math.sin(a) * 0.78 * reach,
    ]);
  }
  return points;
};
const CRESCENT = new THREE.ExtrudeGeometry(
  new THREE.Shape(
    crescentPoints(0.46).map(([x, y]) => new THREE.Vector2(x, y)),
  ),
  { depth: 0.1, bevelEnabled: false },
).translate(0, 0, -0.05);

/** A lantern with its ring, filling a finder eye's middle. */
function eyeLantern(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const brass = m.eyeBrass as THREE.Material;
  group.add(
    pixelPart(EYE_FOOT, brass, [0, 0.25, 0]),
    pixelPart(EYE_GLASS, m.eyeGlass as THREE.Material, [0, 1.5, 0]),
    pixelPart(EYE_CAP, brass, [0, 3.05, 0]),
    pixelPart(EYE_RING, brass, [0, 3.8, 0]),
  );
  return group;
}

const lantern =
  (glass: string, cap: string) => (m: PixelMaterials, rand: () => number) => {
    const group = new THREE.Group();
    const brass = m[cap] as THREE.Material;
    group.add(
      pixelPart(LANTERN_FOOT, brass, [0, 0.12, 0]),
      pixelPart(
        LANTERN,
        m[`${glass}${Math.floor(rand() * 3)}`] as THREE.Material,
        [0, 0.99, 0],
      ),
      pixelPart(LANTERN_CAP, brass, [0, 2.09, 0]),
      pixelPart(RING, brass, [0, 2.6, 0]),
    );
    return group;
  };

/** The floor's reach, the great lantern's radius and height for a code's size. */
const reach = (size: number) => (size / 2) * 0.68;
const towerRadius = (size: number) => Math.max(2.5, size * 0.085);
const towerHeight = (size: number) => size * 0.36;
const moonReach = (size: number) => towerRadius(size) + size * 0.1;

export const eidSubject: PixelSubject = {
  id: "eid",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(4, 0.32, 0.14),
  slots: {
    glass: "free",
    brassWall: "free",
    stone: "free",
    cap: "pale",
    capDeep: "bright",
    moon: "pale",
    moonDeep: "bright",
    tile: "pale",
    crescent: "light",
    star: "light",
    starDeep: "dark",
    lan0: "bright",
    lan1: "bright",
    lan2: "bright",
    lanPale0: "pale",
    lanPale1: "pale",
    lanPale2: "pale",
    lanCap: "base",
    lanCapPale: "pale",
    post: "base",
    postPale: "pale",
    pot: "bright",
    eyeGlass: "base",
    eyeBrass: "base",
  },
  plan: (size) => {
    const radius = reach(size);
    const tower = towerRadius(size);
    const height = towerHeight(size);
    const band = Math.max(2, size * 0.075);
    return ({ dx, dz, r, theta }) => {
      if (r <= tower) {
        // The great lantern: straight glass panes in a brass frame, on a brass foot
        const frame = r > tower - 1.1 && Math.abs(Math.sin(theta * 3)) < 0.3;
        return {
          h: height,
          from: height * 0.24,
          inside: true,
          peak: 0,
          stem: { slot: "brassWall", w: 1 },
          t: 0.8,
          v: 0.9,
          wall: frame ? "brassWall" : "glass",
        };
      }
      // Eight-sided bands round it, as star tiles are laid
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      const s = Math.max(ax, az, (ax + az) / Math.SQRT2);
      if (s <= radius) {
        const k = Math.floor(s / band);
        const step = s <= tower + Math.max(2, size * 0.07);
        return {
          // A stepped plinth under the lantern
          h: step ? 1.3 : 0.5,
          inside: step,
          peak: 0.08,
          t: k % 2 === 0 ? 0.9 : 0.4,
          v: k % 2 === 0 ? 0.95 : 0.6,
          wall: step ? "stone" : undefined,
          zone: "floor",
        };
      }
      return { h: 0.14, t: 0.04, v: 0.5 };
    };
  },
  inlays: (size) => {
    const radius = reach(size);
    const tower = towerRadius(size);
    const height = towerHeight(size);
    const moon = moonReach(size);
    const cap = tower + 0.4;
    return [
      // The tiled floor on the light modules: an eight-pointed star
      {
        at: [0, 0],
        light: "tile",
        outline: starPoints(8, radius, radius * 0.82),
      },
      // The crescent round the lantern
      {
        at: [-moon * 0.12, 0],
        dark: "moonDeep",
        light: "moon",
        outline: crescentPoints(moon),
      },
      // The lantern's pointed cap
      {
        at: [0, 0],
        dark: "capDeep",
        light: "cap",
        outline: discPoints(cap, 8),
        height: (r) => height + 0.03 + tower * 0.7 * (1 - Math.min(1, r / cap)),
      },
    ];
  },
  eyePiece: eyeLantern,
  things: [
    {
      on: "dark",
      where: "any",
      zone: "floor",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      rise: { by: (size) => 3.4 * (size / 29) ** 0.6, slot: "post" },
      make: lantern("lan", "lanCap"),
    },
    {
      on: "light",
      where: "any",
      zone: "floor",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      rise: { by: (size) => 2.2 * (size / 29) ** 0.6, slot: "postPale" },
      make: lantern("lanPale", "lanCapPale"),
    },
    {
      on: "dark",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.max(2, Math.round(size * 0.06)),
      make: (m) => {
        // A coffee pot
        const group = new THREE.Group();
        const tone = m.pot as THREE.Material;
        const spout = pixelPart(SPOUT, tone, [0.62, 1.2, 0]);
        spout.rotation.z = -0.9;
        group.add(
          pixelPart(POT, tone, [0, 0.75, 0]),
          pixelPart(POT_LID, tone, [0, 1.9, 0]),
          spout,
        );
        return group;
      },
    },
    {
      on: "light",
      where: "any",
      share: 1,
      make: (m, rand) => {
        const star = pixelPart(STAR, m.star as THREE.Material, [0, 0.07, 0]);
        star.rotation.y = rand() * Math.PI;
        return star;
      },
    },
    {
      on: "dark",
      where: "any",
      share: 0.7,
      make: (m, rand) => {
        const star = pixelPart(
          STAR,
          m.starDeep as THREE.Material,
          [0, 0.07, 0],
        );
        star.rotation.y = rand() * Math.PI;
        return star;
      },
    },
  ],
  topper: {
    slot: "crescent",
    size: (codeSize) => Math.max(3, codeSize * 0.1),
    make: (m) => pixelPart(CRESCENT, m.crescent as THREE.Material),
  },
};

export const eid = pixelScene(eidSubject);

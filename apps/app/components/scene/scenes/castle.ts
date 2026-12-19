import * as THREE from "three";
import {
  discPoints,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  rectPoints,
} from "./pixel-kit";

/**
 * Castle: a fairy-tale castle's plan seen from above, drawn with the
 * code's own modules. A square curtain wall with a round tower at each
 * corner, each under a pointed roof; a paved courtyard inside it with the
 * square keep in the middle; a ring of water all round, and a drawbridge
 * over it from the gate towards you. At an angle the towers and the keep
 * rise over the wall, plain banners hang on the walls, a pennant flies
 * from the keep, and a small turret stands in each finder eye (see
 * pixel-kit.ts).
 */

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
    court: 0xf2_e6_c8,
    lawn: 0xd2_ee_a2,
    waterDark: 0x16_48_8e,
    waterLight: 0xb4_dc_f8,
    stoneDark: 0x52_4e_58,
    stoneLight: 0xf4_ee_e2,
    stone: 0xe4_dc_cc,
    stoneShade: 0xc4_ba_a8,
    roofDark: roof[0],
    roofLight: roof[1],
    roof: roof[2],
    woodDark: 0x6a_3c_14,
    woodLight: 0xf2_d2_a2,
    wood: 0x9a_62_2a,
    bannerRed: 0xd8_26_2a,
    bannerBlue: 0x2a_5a_d0,
    bannerGold: 0xf2_b8_1e,
    pennant: 0xf2_c2_2a,
    cap: roof[0],
    turret: 0xe4_dc_cc,
    bush: 0x2a_6a_22,
    flower: 0xff_e2_6a,
    lily: 0xff_ff_ff,
  },
});

const RED: [number, number, number] = [0x92_1e_1a, 0xff_b4_a8, 0xd8_3a_2e];
const BLUE: [number, number, number] = [0x1e_3e_92, 0xb8_d0_fa, 0x3a_62_d0];
const VIOLET: [number, number, number] = [0x58_22_86, 0xe2_c6_fa, 0x8e_4a_d0];

const PALETTES: Record<string, PixelPalette> = {
  moss: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    RED,
  ),
  royal: palette(
    [0x16_20_52, 0x24_3a_7e, 0x32_56_92],
    0x12_1a_46,
    0xb4_c0_d8,
    RED,
  ),
  rose: palette(
    [0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e],
    0x52_10_2a,
    0xe4_c0_cc,
    BLUE,
  ),
  amber: palette(
    [0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18],
    0x50_20_08,
    0xe0_c8_a8,
    BLUE,
  ),
  plum: palette(
    [0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e],
    0x40_1a_52,
    0xc8_bc_dc,
    RED,
  ),
  teal: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    VIOLET,
  ),
};

const BUSH = new THREE.IcosahedronGeometry(0.3, 0);
const FLOWER = new THREE.ConeGeometry(0.16, 0.3, 5);
const LILY = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 7);
const EYE_BODY = new THREE.CylinderGeometry(1.05, 1.15, 1.7, 12);
const EYE_RIM = new THREE.CylinderGeometry(1.3, 1.3, 0.3, 12);
const EYE_ROOF = new THREE.ConeGeometry(1.4, 1.6, 12);

/**
 * A small turret, filling the eye's middle: a pale drum under a deep
 * pointed roof wide enough to be all that shows from above.
 */
function eyeTurret(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_BODY, m.turret as THREE.Material, [0, 0.85, 0]),
    pixelPart(EYE_RIM, m.turret as THREE.Material, [0, 1.75, 0]),
    pixelPart(EYE_ROOF, m.cap as THREE.Material, [0, 2.7, 0]),
  );
  return group;
}

const PENNANT = (() => {
  const points: [number, number][] = [
    [-0.03, -0.46],
    [0.03, -0.46],
    [0.03, 0.1],
    [0.42, 0.25],
    [0.03, 0.4],
    [0.03, 0.46],
    [-0.03, 0.46],
  ];
  const shape = new THREE.Shape();
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: false,
  }).translate(-0.15, 0, -0.03);
})();

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/**
 * The castle for a code's size, in whole modules from the subject's
 * middle (x right, z towards you).
 */
function layout(size: number) {
  const u = size / 29;
  const c = (n: number) => Math.round(n * u);
  const wall = Math.max(4, c(4));
  const keep = Math.max(1, c(1));
  const thick = Math.max(1, c(1));
  const lane = Math.max(0, c(0.6));
  return {
    u,
    k: u ** 0.8,
    size,
    wall,
    keep,
    thick,
    lane,
    // The round towers at the wall's four corners
    drum: 1.75 * u,
    cone: 1.2 * u,
    // The water: a ring between these two
    shore: Math.hypot(wall, wall) + 1.75 * u + 0.35,
    bank: Math.hypot(wall, wall) + 1.75 * u + 0.35 + 2.1 * u,
    wallTop: 3 * u ** 0.8,
    towerTop: 6 * u ** 0.8,
    keepTop: 7.4 * u ** 0.8,
  };
}

export const castleSubject: PixelSubject = {
  id: "castle",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [-0.26, -0.24],
    [0.26, -0.24],
    [0.26, 0.24],
    [0.13, 0.24],
    [0.13, 0.08],
    [-0.13, 0.08],
    [-0.13, 0.24],
    [-0.26, 0.24],
  ],
  slots: {
    court: "pale",
    lawn: "pale",
    waterDark: "bright",
    waterLight: "pale",
    stoneDark: "bright",
    stoneLight: "pale",
    stone: "free",
    stoneShade: "free",
    roofDark: "bright",
    roofLight: "pale",
    roof: "free",
    woodDark: "bright",
    woodLight: "pale",
    wood: "free",
    bannerRed: "free",
    bannerBlue: "free",
    bannerGold: "free",
    pennant: "light",
    cap: "base",
    turret: "free",
    bush: "dark",
    flower: "light",
    lily: "light",
  },
  plan: (size) => {
    const l = layout(size);
    const { wall, keep } = l;
    return ({ dx, dz, r }) => {
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      // The four round towers, each under its pointed roof
      const d = Math.hypot(ax - wall, az - wall);
      if (d <= l.drum) {
        if (d <= l.cone) {
          return {
            h: l.towerTop + (3.6 - 2.4 * (d / l.cone)) * l.k,
            from: l.towerTop - 0.3,
            stem: { slot: "stone", w: 0.96 },
            inside: true,
            peak: 0.9,
            t: 0.5,
            v: 0.8,
            wall: "roof",
            zone: "roof",
          };
        }
        return {
          h: l.towerTop,
          inside: true,
          peak: 0.05,
          t: 0.4,
          v: 0.8,
          wall: "stone",
          zone: "tower",
        };
      }
      // The keep: a square tower, its edge notched, a roof in its middle
      if (ax <= keep && az <= keep) {
        const edge = ax === keep || az === keep;
        const merlon = edge && (ax + az) % 2 === 0;
        if (!edge || (dx === 0 && dz === 0)) {
          return {
            h: l.keepTop + 2 * l.k,
            from: l.keepTop - 0.3,
            stem: { slot: "stone", w: 0.96 },
            inside: true,
            peak: 0.6,
            t: 0.5,
            v: 0.8,
            wall: "roof",
            zone: "keepRoof",
          };
        }
        return {
          h: l.keepTop + (merlon ? 0.7 : 0),
          inside: true,
          peak: 0.05,
          t: 0.4,
          v: 0.8,
          wall: az === keep && ax < keep ? "bannerBlue" : "stone",
          zone: "keep",
        };
      }
      // The curtain wall, notched along its top, with a gatehouse towards you
      const onWall =
        (ax > wall - l.thick && ax <= wall && az <= wall) ||
        (az > wall - l.thick && az <= wall && ax <= wall);
      if (onWall) {
        const along = ax > wall - l.thick ? dz : dx;
        const gate = dz > 0 && az > wall - l.thick && ax <= l.lane + l.thick;
        const way = gate && ax <= l.lane;
        const merlon = Math.abs(along) % 2 === 1;
        const middle = Math.abs(along) < l.thick && !gate;
        return {
          h: (gate ? l.wallTop * 1.5 : l.wallTop) + (merlon ? 0.6 : 0),
          from: way ? l.wallTop * 0.75 : undefined,
          inside: true,
          peak: 0.05,
          t: 0.4,
          v: 0.8,
          wall: middle
            ? dz < 0 || dx > 0
              ? "bannerRed"
              : "bannerGold"
            : gate
              ? "stone"
              : "stoneShade",
          zone: "wall",
        };
      }
      // The courtyard
      if (ax < wall && az < wall) {
        return { h: 0.3, t: 0.5, v: 0.8, zone: "court" };
      }
      // The drawbridge, over the water towards you
      if (dz > wall && ax <= l.lane && r <= l.bank + 0.6) {
        return {
          h: 0.9 * l.k,
          from: 0.5 * l.k,
          inside: true,
          peak: 0.05,
          t: 0.3,
          v: 0.75,
          wall: "wood",
          zone: "bridge",
        };
      }
      if (r <= l.shore) return { h: 0.3, t: 0.6, v: 0.8, zone: "green" };
      if (r <= l.bank) {
        const ripple = 0.5 + 0.5 * Math.sin(dx * 1.3 + dz * 0.9);
        return {
          h: 0.1 + 0.08 * ripple,
          t: 0.6 + 0.3 * ripple,
          v: 0.8,
          zone: "water",
        };
      }
      return { h: 0.2, t: 0.15, v: 0.65, zone: "meadow" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { wall, keep } = l;
    const side = 2 * wall + 1;
    const corners: [number, number][] = [
      [-wall, -wall],
      [wall, -wall],
      [-wall, wall],
      [wall, wall],
    ];
    const stone = { dark: "stoneDark", light: "stoneLight" };
    const roof = { dark: "roofDark", light: "roofLight" };
    const lane = 2 * l.lane + 1;
    const reach = l.bank + 0.6 - wall - 0.5;
    const inlays: PixelInlay[] = [
      // The water all round, and the green it closes in
      {
        at: [0, 0],
        dark: "waterDark",
        light: "waterLight",
        outline: discPoints(l.bank + 0.2, 40),
        hole: discPoints(l.shore + 0.2, 40),
      },
      { at: [0, 0], light: "lawn", outline: discPoints(l.shore + 0.2, 40) },
      // The wall's square, and the courtyard inside it
      { at: [0, 0], ...stone, outline: rectPoints(side, side) },
      {
        at: [0, 0],
        light: "court",
        outline: rectPoints(side - 2 * l.thick, side - 2 * l.thick),
      },
      // The drawbridge
      {
        at: [0, wall + 0.5 + reach / 2],
        dark: "woodDark",
        light: "woodLight",
        outline: rectPoints(lane, reach),
      },
      // The keep and its roof
      {
        at: [0, 0],
        ...stone,
        outline: rectPoints(2 * keep + 1, 2 * keep + 1),
      },
      {
        at: [0, 0],
        ...roof,
        outline: rectPoints(2 * keep - 0.3, 2 * keep - 0.3),
      },
    ];
    for (const at of corners) {
      inlays.push(
        { at, ...stone, outline: discPoints(l.drum + 0.45, 24) },
        { at, ...roof, outline: discPoints(l.cone + 0.35, 24) },
      );
    }
    return inlays;
  },
  eyePiece: eyeTurret,
  topper: {
    slot: "pennant",
    size: (codeSize) => 3.6 * (codeSize / 29),
    make: (m) => pixelPart(PENNANT, m.pennant as THREE.Material),
  },
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "green",
      share: 0.7,
      make: single(BUSH, "bush", 0.24),
    },
    {
      on: "dark",
      where: "outside",
      zone: "meadow",
      share: 0.25,
      make: single(BUSH, "bush", 0.24),
    },
    {
      on: "light",
      where: "outside",
      zone: "meadow",
      share: 0.3,
      make: single(FLOWER, "flower", 0.15),
    },
    {
      on: "light",
      where: "outside",
      zone: "water",
      share: 0.5,
      make: single(LILY, "lily", 0.03),
    },
  ],
};

export const castle = pixelScene(castleSubject);

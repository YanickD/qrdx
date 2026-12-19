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
 * Summer beach: a beach seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (lagoon teals by
 * default), the light modules are the sand, and the sea runs down the
 * right side behind a line of foam. A coconut palm spreads its fronds over
 * the middle, toned by each module they cross; a striped parasol stands
 * over a towel, with a sandcastle and a surfboard beyond, starfish and
 * shells on the sand, and a beach ball in each finder eye. At an angle the
 * palm is a crown of fronds on its trunk and the parasol a canopy on its
 * pole (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  stripe: [number, number, number],
  ball: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    seaLight: 0xc4_ec_f2,
    foamLight: 0xff_ff_ff,
    foamDark: 0x2a_7a_8a,
    frondDark: 0x2a_82_2e,
    frondLight: 0xcc_f0_b0,
    heartDark: 0x1a_5a_22,
    heartLight: 0xa4_e0_82,
    frondWall: 0x3a_9a_3a,
    trunk: 0x7a_52_2a,
    nut: 0x4a_2c_12,
    panelDark: stripe[0],
    panelDeep: stripe[1],
    panelLight: stripe[2],
    panelPale: 0xff_ff_fa,
    canopyWall: stripe[0],
    pole: 0xe8_e4_dc,
    towelDark: stripe[1],
    towelLight: stripe[2],
    towelStripe: 0xff_ff_fa,
    castleDark: 0xa8_76_22,
    castleLight: 0xf6_d8_96,
    castleWall: 0xe0_b8_6a,
    boardDark: 0xb0_3a_1e,
    boardLight: 0xff_d0_a8,
    boardStripe: 0xff_fa_f0,
    starfish: 0xf0_6a_2a,
    shell: 0xf0_b8_c0,
    crab: 0xc8_3a_2a,
    ball,
    ballBand: 0x4a_3a_0a,
    ballCap: 0x2a_22_1e,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  lagoon: palette(
    [0x12_3a_5a, 0x12_66_7a, 0x16_86_7a],
    0x0e_32_4a,
    0xa8_c8_cc,
    [0xc8_24_24, 0x8e_18_1c, 0xff_c8_c4],
    0xa8_22_22,
  ),
  coral: palette(
    [0x5a_1a_1e, 0xa8_32_32, 0xc0_5a_3a],
    0x50_16_1a,
    0xe0_c0_b8,
    [0x1a_5a_8a, 0x14_3e_66, 0xc4_e0_f6],
    0x1e_4a_86,
  ),
  sunset: palette(
    [0x5a_22_0e, 0xa8_4a_12, 0xb8_76_1a],
    0x50_1e_0c,
    0xe0_c8_a4,
    [0x8a_1e_5a, 0x62_14_40, 0xf8_c8_e0],
    0x8a_1e_4a,
  ),
  palm: palette(
    [0x16_3e_26, 0x1e_6a_36, 0x4e_86_2a],
    0x12_36_20,
    0xb4_cc_ac,
    [0xc8_24_24, 0x8e_18_1c, 0xff_c8_c4],
    0xa8_22_22,
  ),
  deep: palette(
    [0x14_1e_56, 0x1a_3a_8a, 0x1a_5e_9a],
    0x10_18_46,
    0xb0_bc_dc,
    [0xa8_7a_08, 0x86_5c_06, 0xff_e4_6a],
    0xa8_22_22,
  ),
  dusk: palette(
    [0x34_1a_4e, 0x5a_2a_7a, 0x7a_3a_86],
    0x2a_14_40,
    0xc8_b8_d8,
    [0xb0_52_0a, 0x86_3c_08, 0xff_d8_a8],
    0xa0_4a_0a,
  ),
};

const STARFISH = flatShape(starPoints(5, 0.45, 0.19), 0.1);
const SHELL = new THREE.SphereGeometry(
  0.34,
  7,
  3,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
).scale(1, 0.6, 1.2);
const CRAB = new THREE.IcosahedronGeometry(0.26, 0).scale(1.3, 0.5, 1);
const CLAW = new THREE.IcosahedronGeometry(0.1, 0);
const NUT = new THREE.IcosahedronGeometry(0.42, 0);
const BALL = new THREE.IcosahedronGeometry(1.4, 2);
const BALL_BAND = new THREE.TorusGeometry(1.41, 0.07, 4, 18);
const BALL_CAP = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 8);

/** A beach ball filling the eye's middle. */
function beachBall(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(pixelPart(BALL, m.ball as THREE.Material, [0, 1.42, 0]));
  for (let i = 0; i < 3; i++) {
    const band = pixelPart(
      BALL_BAND,
      m.ballBand as THREE.Material,
      [0, 1.42, 0],
    );
    band.rotation.y = (i / 3) * Math.PI;
    group.add(band);
  }
  group.add(pixelPart(BALL_CAP, m.ballCap as THREE.Material, [0, 2.84, 0]));
  return group;
}

/** A small crab in one module. */
function crab(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  const shell = m.crab as THREE.Material;
  group.add(
    pixelPart(CRAB, shell, [0, 0.13, 0]),
    pixelPart(CLAW, shell, [-0.24, 0.14, 0.22]),
    pixelPart(CLAW, shell, [0.24, 0.14, 0.22]),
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

/** The palm, the parasol and the rest for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const k = (size / 29) ** 0.8;
  const reach = half * 0.62;
  // The palm's crown from above: eight broad fronds, none of them straight
  // down the page, where the parasol stands
  const turn = Math.PI / 8;
  const fronds = starPoints(8, reach, reach * 0.42).map(
    ([x, y]) =>
      [
        x * Math.cos(turn) - y * Math.sin(turn),
        x * Math.sin(turn) + y * Math.cos(turn),
      ] as [number, number],
  );
  return {
    half,
    k,
    reach,
    fronds,
    top: size * 0.42,
    parasol: { x: 0, z: half * 0.78, r: half * 0.17, tall: 3.6 * k },
    castle: { x: -half * 0.02, z: -half * 0.74, reach: half * 0.13 },
    board: { x: -half * 0.74, z: 0, long: half * 0.3, wide: half * 0.085 },
    shore: (dz: number) => half * (0.68 + 0.05 * Math.sin(dz * 0.55)),
  };
}

export const beachSubject: PixelSubject = {
  id: "beach",
  palettes: PALETTES,
  lift: 0.94,
  side: 0.8,
  motif: [
    [-0.3, 0],
    [-0.1, 0.14],
    [0.1, 0],
    [0.3, 0.14],
    [0.3, -0.06],
    [0.1, -0.2],
    [-0.1, -0.06],
    [-0.3, -0.2],
  ],
  slots: {
    seaLight: "pale",
    foamLight: "pale",
    foamDark: "bright",
    frondDark: "bright",
    frondLight: "pale",
    heartDark: "base",
    heartLight: "pale",
    frondWall: "free",
    trunk: "free",
    nut: "base",
    panelDark: "bright",
    panelDeep: "base",
    panelLight: "pale",
    panelPale: "pale",
    canopyWall: "free",
    pole: "free",
    towelDark: "base",
    towelLight: "pale",
    towelStripe: "pale",
    castleDark: "bright",
    castleLight: "pale",
    castleWall: "free",
    boardDark: "bright",
    boardLight: "pale",
    boardStripe: "pale",
    starfish: "light",
    shell: "light",
    crab: "dark",
    ball: "base",
    ballBand: "base",
    ballCap: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      if (within(l.fronds, dx, -dz)) {
        // The palm's crown: fronds drooping from the top of the trunk
        const h = l.top * (1 - 0.3 * (r / l.reach) ** 1.6);
        return {
          h,
          from: h - 0.8,
          inside: true,
          peak: 0.3,
          stem: r < 1.1 * l.k ? { slot: "trunk", w: 0.8 } : undefined,
          t: 0.8,
          v: 0.9,
          wall: "frondWall",
          zone: r < l.reach * 0.3 ? "heart" : "fronds",
        };
      }
      const p = Math.hypot(dx - l.parasol.x, dz - l.parasol.z);
      if (p <= l.parasol.r) {
        // The parasol: a shallow canopy on its pole
        const h = l.parasol.tall + 1.1 * l.k * (1 - (p / l.parasol.r) ** 2);
        return {
          h,
          from: h - 0.6,
          inside: true,
          peak: 0.2,
          stem: p < 0.8 ? { slot: "pole", w: 0.24 } : undefined,
          t: 0.5,
          v: 0.9,
          wall: "canopyWall",
          zone: "parasol",
        };
      }
      const c = Math.max(Math.abs(dx - l.castle.x), Math.abs(dz - l.castle.z));
      if (c <= l.castle.reach) {
        // The sandcastle: a keep on its mound
        return {
          h: (c <= l.castle.reach * 0.45 ? 3.4 : 1.7) * l.k,
          inside: true,
          lift: 1,
          peak: 0.05,
          t: 0.4,
          v: 0.8,
          wall: "castleWall",
          zone: "castle",
        };
      }
      if (dx > l.shore(dz)) {
        // The sea: the family's bright end, in swells
        const swell = 0.5 + 0.5 * Math.sin((dx - l.shore(dz)) * 1.5 + dz * 0.3);
        return {
          h: 0.12 + 0.1 * swell,
          t: 0.75 + 0.25 * swell,
          v: 0.85 + 0.15 * swell,
          zone: "sea",
        };
      }
      // The sand: deepest, with the palm's shadow under its crown
      return {
        h: 0.14,
        t: 0.08,
        v: r < l.reach * 1.1 ? 0.48 : 0.62,
        zone: "sand",
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { parasol, castle, board, half } = l;
    // The sea and its line of foam, down the right side
    const edge: [number, number][] = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const dz = -half + (i / steps) * size;
      edge.push([l.shore(dz), -dz]);
    }
    const sea: [number, number][] = [...edge, [half, -half], [half, half]];
    const foamWide = Math.max(0.5, size * 0.02);
    const foam: [number, number][] = [
      ...edge,
      ...[...edge]
        .reverse()
        .map(([x, y]) => [x + foamWide, y] as [number, number]),
    ];
    const panels: PixelInlay[] = Array.from({ length: 8 }, (_, i) => {
      const a0 = (i / 8) * Math.PI * 2;
      const a1 = ((i + 1) / 8) * Math.PI * 2;
      return {
        at: [parasol.x, parasol.z],
        dark: i % 2 === 0 ? "panelDark" : "panelDeep",
        light: i % 2 === 0 ? "panelLight" : "panelPale",
        outline: [
          [0, 0],
          [Math.cos(a0) * parasol.r, Math.sin(a0) * parasol.r],
          [Math.cos(a1) * parasol.r, Math.sin(a1) * parasol.r],
        ],
      };
    });
    const towel = { x: parasol.x + parasol.r * 1.1, w: parasol.r * 1.1 };
    return [
      { at: [0, 0], light: "seaLight", outline: sea },
      { at: [0, 0], dark: "foamDark", light: "foamLight", outline: foam },
      // The towel beside the parasol, striped
      {
        at: [towel.x, parasol.z],
        dark: "towelDark",
        light: "towelLight",
        outline: rectPoints(towel.w, parasol.r * 2),
      },
      ...[-0.5, 0, 0.5].map(
        (f): PixelInlay => ({
          at: [towel.x, parasol.z + f * parasol.r * 1.2],
          light: "towelStripe",
          outline: rectPoints(towel.w, parasol.r * 0.2),
        }),
      ),
      // The surfboard, lying on the sand
      {
        at: [board.x, board.z],
        dark: "boardDark",
        light: "boardLight",
        outline: discPoints(1, 20).map(
          ([x, y]) => [x * board.wide, y * board.long] as const,
        ),
      },
      {
        at: [board.x, board.z],
        light: "boardStripe",
        outline: rectPoints(board.wide * 0.4, board.long * 1.7),
      },
      // The sandcastle
      {
        at: [castle.x, castle.z],
        dark: "castleDark",
        light: "castleLight",
        outline: rectPoints(castle.reach * 2, castle.reach * 2),
      },
      ...panels,
      // The palm's fronds, and the deeper heart they grow from
      {
        at: [0, 0],
        dark: "frondDark",
        light: "frondLight",
        outline: l.fronds,
      },
      {
        at: [0, 0],
        dark: "heartDark",
        light: "heartLight",
        outline: starPoints(8, l.reach * 0.34, l.reach * 0.24),
      },
    ];
  },
  eyePiece: beachBall,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "heart",
      share: 0,
      count: (size) => Math.round(size / 7),
      make: (m) => pixelPart(NUT, m.nut as THREE.Material, [0, 0.36, 0]),
    },
    {
      on: "light",
      where: "outside",
      zone: "sand",
      share: 1,
      make: single(STARFISH, "starfish", 0.02),
    },
    {
      on: "light",
      where: "outside",
      zone: "sand",
      share: 0.7,
      make: single(SHELL, "shell", 0.02),
    },
    {
      on: "dark",
      where: "outside",
      zone: "sand",
      share: 0.5,
      make: crab,
    },
  ],
};

export const beach = pixelScene(beachSubject);

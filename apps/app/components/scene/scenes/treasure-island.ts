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
  starPoints,
} from "./pixel-kit";

/**
 * Treasure island: a made-up island in a round of sea seen from above,
 * drawn with the code's own modules. Sand all round a patch of green, an
 * open chest of gold in the middle, palms as green stars, a red X marked
 * on the sand, and a ship lying in the cove with its two white sails. At
 * an angle the chest stands open with a glint over its gold, the palms
 * rise on their trunks, the ship rides beside the shore, and a barrel
 * stands in each finder eye (see pixel-kit.ts). The island's outline is
 * invented: it is no real coast.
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
    seaDark: 0x16_4a_8e,
    seaLight: 0xb8_de_f8,
    sandDark: 0x7a_56_0e,
    sandLight: 0xfa_e8_b4,
    grassDark: 0x1e_5e_26,
    grassLight: 0xcc_ee_a2,
    leafDark: 0x14_52_1e,
    leafLight: 0xb4_ea_8e,
    leaf: 0x2e_9a_3a,
    trunk: 0x8a_5a_2a,
    chestDark: 0x5e_30_12,
    chestLight: 0xf0_cc_a0,
    chest: 0x8e_52_22,
    goldDark: 0x7e_5a_04,
    goldLight: 0xff_e2_4e,
    gold: 0xf6_b8_1a,
    markDark: 0x92_1a_16,
    markLight: 0xff_b6_aa,
    deckDark: 0x5e_30_12,
    deckLight: 0xf0_cc_a0,
    hull: 0x7a_44_1c,
    sailDark: 0x4a_50_70,
    sailLight: 0xff_ff_ff,
    sail: 0xf6_f2_e6,
    mast: 0x5e_3a_1a,
    glint: 0xff_dc_4a,
    lid: 0x4a_26_0e,
    barrel: 0x9a_5e_26,
    hoop: 0x4a_4a_52,
    coin: 0xff_cc_2e,
    shell: 0xff_ee_e2,
    crab: 0xb4_26_1e,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  lagoon: palette([0x10_3a_4a, 0x12_62_6e, 0x1a_80_72], 0x0e_32_40, 0xa8_cc_cc),
  ocean: palette([0x16_20_52, 0x24_3a_7e, 0x32_56_92], 0x12_1a_46, 0xb4_c0_d8),
  jungle: palette([0x10_3e_2e, 0x16_62_42, 0x2e_82_4a], 0x0e_36_28, 0xb0_cc_bc),
  rum: palette([0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18], 0x50_20_08, 0xe0_c8_a8),
  sunset: palette([0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e], 0x52_10_2a, 0xe4_c0_cc),
  dusk: palette([0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e], 0x40_1a_52, 0xc8_bc_dc),
};

const COIN = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 8);
const SHELL = new THREE.ConeGeometry(0.2, 0.22, 6);
const CRAB = new THREE.SphereGeometry(0.24, 6, 4).scale(1, 0.5, 0.8);
const EYE_STAVES = new THREE.CylinderGeometry(1.12, 1.12, 2, 12);
const EYE_BELLY = new THREE.CylinderGeometry(1.26, 1.26, 0.9, 12);
const EYE_HOOP = new THREE.CylinderGeometry(1.2, 1.2, 0.16, 12);
const EYE_LID = new THREE.CylinderGeometry(1.36, 1.36, 0.14, 12);

/**
 * A barrel, filling the eye's middle: wooden staves and two hoops under a
 * deep lid wide enough to be all that shows from above.
 */
function eyeBarrel(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_STAVES, m.barrel as THREE.Material, [0, 1, 0]),
    pixelPart(EYE_BELLY, m.barrel as THREE.Material, [0, 1, 0]),
    pixelPart(EYE_HOOP, m.hoop as THREE.Material, [0, 0.35, 0]),
    pixelPart(EYE_HOOP, m.hoop as THREE.Material, [0, 1.65, 0]),
    pixelPart(EYE_LID, m.lid as THREE.Material, [0, 2.07, 0]),
  );
  return group;
}

const GLINT = (() => {
  const shape = new THREE.Shape();
  for (const [i, [x, y]] of starPoints(4, 0.46, 0.12).entries()) {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: false,
  }).translate(0, 0, -0.03);
})();

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** How far the island reaches in a direction, for a reach of 1 (made up). */
function shore(theta: number): number {
  let turn = theta - 0.25;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  return (
    1 +
    0.09 * Math.sin(2 * theta + 0.9) +
    0.075 * Math.sin(3 * theta - 0.7) +
    0.04 * Math.sin(5 * theta + 2) -
    0.27 * Math.exp(-((turn / 0.42) ** 2))
  );
}

/**
 * The island for a code's size, in whole modules from the subject's
 * middle (x right, z towards you). The chest is the middle.
 */
function layout(size: number) {
  const u = size / 29;
  const c = (n: number) => Math.round(n * u);
  const step = Math.max(1, c(1));
  const beam = Math.max(1, c(1));
  const ship = { x: c(7), beam, z0: -c(1), z1: c(3) + step - 1 };
  return {
    u,
    k: u ** 0.8,
    size,
    step,
    // The island's own middle, behind the chest
    cx: -c(1),
    cz: -c(1),
    reach: 6.1 * u,
    sea: 10.3 * u,
    chest: { half: Math.max(2, c(2)), lid: step, deep: Math.max(2, c(2)) },
    palms: [
      [-c(5), -c(2), 6.4],
      [-c(1), -c(5), 7.2],
      [-c(5), c(3), 5.4],
      [c(3), -c(4), 5.8],
    ] as [number, number, number][],
    crown: 1.7 * u,
    mark: [-c(2), c(4)] as [number, number],
    ship,
    sails: [c(0), c(2)] as [number, number],
  };
}

/** How wide the ship is at a row: its bow drawn in to a point. */
function hullHalf(l: ReturnType<typeof layout>, dz: number): number {
  const { ship } = l;
  if (dz < ship.z0 || dz > ship.z1) return -1;
  return Math.min(ship.beam, ship.z1 - dz);
}

export const treasureIslandSubject: PixelSubject = {
  id: "treasure-island",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [-0.26, -0.18],
    [-0.18, -0.26],
    [0, -0.08],
    [0.18, -0.26],
    [0.26, -0.18],
    [0.08, 0],
    [0.26, 0.18],
    [0.18, 0.26],
    [0, 0.08],
    [-0.18, 0.26],
    [-0.26, 0.18],
    [-0.08, 0],
  ],
  slots: {
    seaDark: "bright",
    seaLight: "pale",
    sandDark: "bright",
    sandLight: "pale",
    grassDark: "bright",
    grassLight: "pale",
    leafDark: "base",
    leafLight: "pale",
    leaf: "free",
    trunk: "free",
    chestDark: "base",
    chestLight: "pale",
    chest: "free",
    goldDark: "bright",
    goldLight: "pale",
    gold: "free",
    markDark: "bright",
    markLight: "pale",
    deckDark: "base",
    deckLight: "pale",
    hull: "free",
    sailDark: "bright",
    sailLight: "pale",
    sail: "free",
    mast: "free",
    glint: "light",
    lid: "base",
    barrel: "free",
    hoop: "free",
    coin: "light",
    shell: "light",
    crab: "dark",
  },
  plan: (size) => {
    const l = layout(size);
    const { chest, ship } = l;
    return ({ dx, dz, r }) => {
      // The chest: its lid thrown back behind a heap of gold
      if (Math.abs(dx) <= chest.half && dz >= -chest.lid && dz < chest.deep) {
        if (dz < 0) {
          return {
            h: 4.8 * l.k,
            inside: true,
            peak: 0.05,
            t: 0.4,
            v: 0.8,
            wall: "chest",
            zone: "lid",
          };
        }
        const heap = Math.abs(dx) < chest.half && dz < chest.deep - 1;
        return {
          h: (heap ? 3.3 : 1.9) * l.k,
          from: heap ? 1.7 * l.k : undefined,
          stem: heap ? { slot: "chest", w: 0.98 } : undefined,
          inside: true,
          peak: heap ? 0.5 : 0.05,
          t: 0.4,
          v: 0.8,
          wall: heap ? "gold" : "chest",
          zone: "chest",
        };
      }
      // The palms: a crown of leaves on a thin trunk
      for (const [px, pz, top] of l.palms) {
        const d = Math.hypot(dx - px, dz - pz);
        if (d <= l.crown) {
          const h = top * l.k * (1 - 0.22 * (d / l.crown) ** 1.5);
          return {
            h,
            from: h - 0.7,
            inside: true,
            peak: 0.5,
            stem: d < 0.6 ? { slot: "trunk", w: 0.3 } : undefined,
            t: 0.8,
            v: 0.9,
            wall: "leaf",
            zone: "palm",
          };
        }
      }
      // The ship in the cove: a hull drawn in to its bow, two sails across
      const half = hullHalf(l, dz);
      if (half >= 0 && Math.abs(dx - ship.x) <= half) {
        if (l.sails.includes(dz)) {
          const top = (dz === l.sails[0] ? 6.4 : 5.2) * l.k;
          return {
            h: top,
            from: 2.6 * l.k,
            stem:
              dx === ship.x
                ? { slot: "mast", w: 0.3 }
                : { slot: "hull", w: 0.98 },
            inside: true,
            peak: 0.05,
            t: 0.4,
            v: 0.8,
            wall: "sail",
            zone: "sail",
          };
        }
        return {
          h: (dz === ship.z0 ? 2.3 : 1.5) * l.k,
          inside: true,
          peak: 0.05,
          t: 0.4,
          v: 0.8,
          wall: "hull",
          zone: "ship",
        };
      }
      // The island: sand all round a low green rise
      const ix = dx - l.cx;
      const iz = dz - l.cz;
      const out = Math.hypot(ix, iz) / (l.reach * shore(Math.atan2(iz, ix)));
      if (out <= 1) {
        const gx = ix + 1.4 * l.u;
        const gz = iz + 1.4 * l.u;
        const green =
          Math.hypot(gx, gz) <=
          l.reach * 0.52 * shore(Math.atan2(gz, gx) + 1.3);
        return {
          h: (0.45 + (green ? 0.8 : 0.45) * (1 - out * out)) * l.k,
          t: 0.5,
          v: 0.8,
          zone: green ? "green" : "sand",
        };
      }
      if (r <= l.sea) {
        const ripple = 0.5 + 0.5 * Math.sin(dx * 1.1 + dz * 1.7);
        return {
          h: 0.1 + 0.1 * ripple,
          t: 0.5 + 0.4 * ripple,
          v: 0.8,
          zone: "sea",
        };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "deep" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { chest, ship } = l;
    const coast = (scale: number, turn: number): [number, number][] =>
      Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const reach = l.reach * scale * shore(a + turn) + 0.35;
        return [Math.cos(a) * reach, -Math.sin(a) * reach];
      });
    const inlays: PixelInlay[] = [
      {
        at: [0, 0],
        dark: "seaDark",
        light: "seaLight",
        outline: discPoints(l.sea + 0.2, 44),
      },
      {
        at: [l.cx, l.cz],
        dark: "sandDark",
        light: "sandLight",
        outline: coast(1, 0),
      },
      {
        at: [l.cx - 1.4 * l.u, l.cz - 1.4 * l.u],
        dark: "grassDark",
        light: "grassLight",
        outline: coast(0.52, 1.3),
      },
    ];
    // The X marked on the sand
    for (const turn of [Math.PI / 4, -Math.PI / 4]) {
      const long = 1.5 * l.u;
      const wide = 0.3 * l.u;
      inlays.push({
        at: l.mark,
        dark: "markDark",
        light: "markLight",
        outline: (
          [
            [-long, -wide],
            [long, -wide],
            [long, wide],
            [-long, wide],
          ] as const
        ).map(([x, y]): [number, number] => [
          x * Math.cos(turn) - y * Math.sin(turn),
          x * Math.sin(turn) + y * Math.cos(turn),
        ]),
      });
    }
    // The ship: its deck, drawn in to the bow, and the two sails
    const deck: [number, number][] = [
      [-ship.beam - 0.5, -(ship.z0 - 0.5)],
      [ship.beam + 0.5, -(ship.z0 - 0.5)],
      [ship.beam + 0.5, -(ship.z1 - ship.beam + 0.2)],
      [0, -(ship.z1 + 0.6)],
      [-ship.beam - 0.5, -(ship.z1 - ship.beam + 0.2)],
    ];
    inlays.push({
      at: [ship.x, 0],
      dark: "deckDark",
      light: "deckLight",
      outline: deck,
    });
    for (const z of l.sails) {
      inlays.push({
        at: [ship.x, z],
        dark: "sailDark",
        light: "sailLight",
        outline: rectPoints(
          2 * Math.max(0, Math.min(ship.beam, ship.z1 - z)) + 1.5,
          0.8,
        ),
      });
    }
    // The palms' crowns, then the chest and its gold
    for (const [px, pz] of l.palms) {
      inlays.push({
        at: [px, pz],
        dark: "leafDark",
        light: "leafLight",
        outline: starPoints(6, l.crown + 0.5, l.crown * 0.42),
      });
    }
    inlays.push(
      {
        at: [0, (chest.deep - chest.lid - 1) / 2],
        dark: "chestDark",
        light: "chestLight",
        outline: rectPoints(2 * chest.half + 1, chest.deep + chest.lid),
      },
      {
        at: [0, (chest.deep - 2) / 2],
        dark: "goldDark",
        light: "goldLight",
        outline: rectPoints(2 * chest.half - 0.5, chest.deep - 0.7),
      },
    );
    return inlays;
  },
  eyePiece: eyeBarrel,
  topper: {
    slot: "glint",
    size: (codeSize) => 2.4 * (codeSize / 29),
    make: (m) => pixelPart(GLINT, m.glint as THREE.Material),
  },
  things: [
    {
      on: "light",
      where: "outside",
      zone: "sand",
      share: 0.35,
      make: single(COIN, "coin", 0.04),
    },
    {
      on: "light",
      where: "outside",
      zone: "sand",
      share: 0.25,
      make: single(SHELL, "shell", 0.11),
    },
    {
      on: "dark",
      where: "outside",
      zone: "sand",
      share: 0.5,
      make: single(CRAB, "crab", 0.12),
    },
  ],
};

export const treasureIsland = pixelScene(treasureIslandSubject);

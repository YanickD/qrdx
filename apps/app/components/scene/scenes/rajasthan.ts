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
 * Rajasthan hill fort: a desert fort seen from above as a plan, drawn with
 * the code's own modules. Every dark module is a tile in one family
 * (sandstone by default) and the light modules are sand. An eight-sided
 * wall with a round, gold-capped bastion at each corner holds a pale courtyard, a palace under one great gold dome and a
 * square tank of water; a road leaves by the gate between the two front
 * bastions, dunes ripple round the hill, camels stand on them and a
 * tie-dyed cloth is spread out to dry. At an angle the fort stands on its
 * hill, its walls notched and its bastions, palace towers and dome above
 * them (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  wall: [number, number, number],
  roof: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    dune: 0xf0_d2_96,
    hillLight: 0xe8_c4_8a,
    rock: 0xb8_86_4a,
    wallDark: wall[0],
    wallLight: wall[1],
    stone: wall[2],
    yard: 0xfc_ec_c8,
    roofDark: roof[0],
    roofLight: roof[1],
    palace: roof[2],
    domeDark: 0x7a_5a_0a,
    domeLight: 0xff_f0_b0,
    waterDark: 0x12_7a_70,
    waterLight: 0xa8_f0_e0,
    road: 0xf0_d0_9a,
    clothDark: 0xa8_1e_62,
    clothLight: 0xff_c0_dc,
    clothEdgeDark: 0x9a_72_08,
    clothEdge: 0xff_e4_6a,
    clothDot: 0xff_ff_ff,
    tiePink: 0xf0_5a_9a,
    tieGold: 0xf2_b0_1e,
    tieRed: 0xd0_2a_3a,
    camel: 0x9a_6a_36,
    saddleTop: 0xa8_1e_62,
    saddle: 0xe8_3a_8a,
    pavilion: 0x86_56_1a,
    pavilionDome: 0x6a_42_10,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  sandstone: palette(
    [0x56_2c_0a, 0x92_54_0e, 0xae_7a_1a],
    0x4c_26_08,
    0xe0_cc_a4,
    [0xb0_42_1e, 0xff_c8_a0, 0xe0_70_3a],
    [0x1e_4a_8a, 0xdc_ec_ff, 0x7a_a8_e0],
  ),
  rose: palette(
    [0x5e_14_26, 0x9e_26_42, 0xb8_46_52],
    0x52_10_20,
    0xe4_c0_c6,
    [0x9a_6a_0a, 0xff_e6_a0, 0xe0_b0_4a],
    [0x1e_4a_8a, 0xdc_ec_ff, 0x7a_a8_e0],
  ),
  indigo: palette(
    [0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2],
    0x14_1a_4e,
    0xb4_bc_dc,
    [0xb0_42_1e, 0xff_c8_a0, 0xe0_70_3a],
    [0x8a_1e_5a, 0xff_d0_e4, 0xe0_6a_a0],
  ),
  saffron: palette(
    [0x5e_22_0a, 0xa4_42_0e, 0xbc_6a_16],
    0x52_1c_08,
    0xe4_c8_a8,
    [0x8a_2a_4a, 0xff_c4_d0, 0xd0_5a_7a],
    [0x1e_4a_8a, 0xdc_ec_ff, 0x7a_a8_e0],
  ),
  emerald: palette(
    [0x12_3e_26, 0x1a_66_36, 0x3e_82_32],
    0x0e_36_20,
    0xb0_cc_b0,
    [0xb0_42_1e, 0xff_c8_a0, 0xe0_70_3a],
    [0x8a_6a_0a, 0xff_ee_b0, 0xe0_c0_5a],
  ),
  dusk: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    [0xb0_42_1e, 0xff_c8_a0, 0xe0_70_3a],
    [0x1e_6a_7a, 0xc8_f0_f4, 0x5a_b8_c8],
  ),
};

const TIE = flatShape(
  [
    [0, 0.4],
    [0.4, 0],
    [0, -0.4],
    [-0.4, 0],
  ],
  0.1,
);
const KNOT = flatShape(discPoints(0.24, 8), 0.1);
const BODY = new THREE.BoxGeometry(1.1, 0.5, 0.46);
const HUMP = new THREE.IcosahedronGeometry(0.3, 0);
const LEG = new THREE.BoxGeometry(0.14, 0.7, 0.14);
const NECK = new THREE.BoxGeometry(0.16, 0.7, 0.16);
const HEAD = new THREE.BoxGeometry(0.4, 0.2, 0.2);
const SADDLE_SIDE = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 4, 1, true);
const SADDLE_TOP = new THREE.BoxGeometry(0.5, 0.05, 0.5);
const PLINTH = new THREE.BoxGeometry(2.6, 0.4, 2.6);
const POST = new THREE.BoxGeometry(0.3, 1.4, 0.3);
const SLAB = new THREE.BoxGeometry(2.7, 0.26, 2.7);
const DOME = new THREE.SphereGeometry(
  1.05,
  10,
  5,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);

/** A domed pavilion on four posts, filling the eye's middle. */
function pavilion(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const stone = m.pavilion as THREE.Material;
  group.add(pixelPart(PLINTH, stone, [0, 0.2, 0]));
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    group.add(pixelPart(POST, stone, [x, 1.1, z]));
  }
  group.add(
    pixelPart(SLAB, stone, [0, 1.93, 0]),
    pixelPart(DOME, m.pavilionDome as THREE.Material, [0, 2.06, 0]),
  );
  return group;
}

/** A camel under a bright saddle cloth, standing on a block of four modules. */
function camel(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  const hide = m.camel as THREE.Material;
  group.add(
    pixelPart(BODY, hide, [0, 0.95, 0]),
    pixelPart(HUMP, hide, [-0.05, 1.3, 0]),
    pixelPart(NECK, hide, [0.56, 1.3, 0]),
    pixelPart(HEAD, hide, [0.7, 1.68, 0]),
  );
  for (const [x, z] of [
    [-0.44, -0.15],
    [-0.44, 0.15],
    [0.44, -0.15],
    [0.44, 0.15],
  ] as const) {
    group.add(pixelPart(LEG, hide, [x, 0.35, z]));
  }
  const side = pixelPart(
    SADDLE_SIDE,
    m.saddle as THREE.Material,
    [-0.05, 1.3, 0],
  );
  side.rotation.y = Math.PI / 4;
  group.add(
    side,
    pixelPart(SADDLE_TOP, m.saddleTop as THREE.Material, [-0.05, 1.47, 0]),
  );
  group.rotation.y = Math.floor(rand() * 4) * (Math.PI / 2);
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials) =>
    pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);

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

/** An eight-sided outline with a flat side towards you. */
function octagon(radius: number): [number, number][] {
  return discPoints(radius, 8).map(([x, y]) => {
    const a = Math.atan2(y, x) + Math.PI / 8;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  });
}

/** The fort for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const outer = half * 0.58;
  const inner = half * 0.45;
  const palace = { z: -half * 0.1, w: half * 0.24, d: half * 0.17 };
  return {
    half,
    k: (size / 29) ** 0.8,
    hill: octagon(half * 0.7),
    outer: octagon(outer),
    inner: octagon(inner),
    corners: octagon((outer + inner) / 2 + half * 0.02),
    bastion: half * 0.115,
    gate: half * 0.075,
    palace,
    dome: palace.d * 0.62,
    tank: { x: -half * 0.22, z: half * 0.25, r: half * 0.075 },
    cloth: { x: half * 0.5, z: half * 0.78, w: half * 0.3, d: half * 0.2 },
    reach: outer,
  };
}

export const rajasthanSubject: PixelSubject = {
  id: "rajasthan",
  palettes: PALETTES,
  lift: 1,
  side: 0.85,
  motif: [
    [0, 0.26],
    [0.26, 0],
    [0, -0.26],
    [-0.26, 0],
  ],
  slots: {
    dune: "pale",
    hillLight: "pale",
    rock: "free",
    wallDark: "bright",
    wallLight: "pale",
    stone: "free",
    yard: "pale",
    roofDark: "bright",
    roofLight: "pale",
    palace: "free",
    domeDark: "bright",
    domeLight: "pale",
    waterDark: "bright",
    waterLight: "pale",
    road: "pale",
    clothDark: "bright",
    clothLight: "pale",
    clothEdgeDark: "bright",
    clothEdge: "pale",
    clothDot: "pale",
    tiePink: "light",
    tieGold: "light",
    tieRed: "dark",
    camel: "bright",
    saddleTop: "bright",
    saddle: "free",
    pavilion: "base",
    pavilionDome: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const plinth = 1.5 * l.k;
    return ({ dx, dz, r, x, y }) => {
      const ax = Math.abs(dx);
      const notch = (x + y) % 2 === 0 ? 0.45 : 0;
      for (const [cx, cy] of l.corners) {
        if (Math.hypot(dx - cx, -dz - cy) <= l.bastion) {
          // A bastion: a round tower over the wall
          return {
            h:
              plinth +
              (Math.hypot(dx - cx, -dz - cy) <= l.bastion * 0.5
                ? 5.2
                : 4 + notch) *
                l.k,
            inside: true,
            peak: 0.05,
            t: 0.5,
            v: 0.8,
            wall: "stone",
            zone: "wall",
          };
        }
      }
      if (within(l.outer, dx, -dz)) {
        if (!within(l.inner, dx, -dz)) {
          // The wall, open at the gate in front
          const gate = ax <= l.gate && dz > 0;
          return {
            h: plinth + (gate ? 0.2 : 2.7 + notch) * l.k,
            inside: true,
            peak: 0.05,
            t: 0.5,
            v: 0.8,
            wall: "stone",
            zone: gate ? "road" : "wall",
          };
        }
        const pz = Math.abs(dz - l.palace.z);
        if (ax <= l.palace.w && pz <= l.palace.d) {
          if (Math.hypot(dx, dz - l.palace.z) <= l.dome) {
            // The great dome over the palace's middle
            return {
              h: plinth + 5.8 * l.k,
              inside: true,
              peak: 0.6,
              t: 0.7,
              v: 0.85,
              wall: "palace",
              zone: "dome",
            };
          }
          // The palace: a tower at each corner
          const tower = ax > l.palace.w - 1.3 && pz > l.palace.d - 1.3;
          return {
            h: plinth + (tower ? 5.4 : 3.3) * l.k,
            inside: true,
            peak: tower ? 0.5 : 0.2,
            t: 0.7,
            v: 0.85,
            wall: "palace",
            zone: tower ? "tower" : "palace",
          };
        }
        const tank = Math.max(Math.abs(dx - l.tank.x), Math.abs(dz - l.tank.z));
        return {
          h: plinth + (tank <= l.tank.r ? -0.5 : 0.2) * l.k,
          inside: true,
          peak: 0.05,
          t: 0.4,
          v: 0.7,
          wall: "stone",
          zone: tank <= l.tank.r ? "tank" : "yard",
        };
      }
      if (within(l.hill, dx, -dz)) {
        // The hill's slope under the wall
        const down = (r - l.reach * 0.9) / (l.half * 0.66 - l.reach * 0.9);
        return {
          h: Math.max(0.3, plinth * (1 - Math.max(0, down) ** 0.8)),
          inside: true,
          peak: 0.3,
          t: 0.3,
          v: 0.65,
          wall: "rock",
          zone: "hill",
        };
      }
      // The dunes: long ripples
      const ripple =
        0.5 + 0.5 * Math.sin(dz * 1.1 + 1.6 * Math.sin(dx * 0.32) + dx * 0.2);
      return {
        h: 0.14 + 0.5 * ripple * l.k,
        t: 0.15 + 0.5 * ripple,
        v: 0.6 + 0.3 * ripple,
        zone: "dunes",
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const p = l.palace;
    const dune = (z: number, phase: number): PixelInlay => {
      const top: [number, number][] = [];
      const steps = 24;
      const thick = Math.max(0.5, l.half * 0.045);
      for (let i = 0; i <= steps; i++) {
        const x = -l.half + (size * i) / steps;
        top.push([x, -z + l.half * 0.05 * Math.sin(x * 0.3 + phase)]);
      }
      return {
        at: [0, 0],
        light: "dune",
        outline: [
          ...top,
          ...[...top]
            .reverse()
            .map(
              ([x, yy], i) =>
                [x, yy - thick * (0.4 + Math.sin((i / steps) * Math.PI))] as [
                  number,
                  number,
                ],
            ),
        ],
      };
    };
    const c = l.cloth;
    const dots: PixelInlay[] = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        dots.push({
          at: [c.x + ((i - 1.5) / 4) * c.w, c.z + ((j - 0.5) / 2) * c.d],
          light: "clothDot",
          dark: "clothEdgeDark",
          outline: discPoints(l.half * 0.02, 8),
        });
      }
    }
    return [
      ...[-0.86, -0.7, 0.7, 0.82, 0.94].map((f, i) =>
        dune(l.half * f, i * 1.7),
      ),
      { at: [0, 0], light: "hillLight", outline: l.hill },
      { at: [0, 0], light: "yard", outline: l.inner },
      // The road out of the gate
      {
        at: [0, l.half * 0.63],
        light: "road",
        outline: rectPoints(l.gate * 2, l.half * 0.34),
      },
      {
        at: [0, 0],
        dark: "wallDark",
        light: "wallLight",
        outline: l.outer,
        hole: l.inner,
      },
      ...l.corners.map(
        ([x, y]): PixelInlay => ({
          at: [x, -y],
          dark: "wallDark",
          light: "wallLight",
          outline: discPoints(l.bastion, 12),
        }),
      ),
      ...l.corners.map(
        ([x, y]): PixelInlay => ({
          at: [x, -y],
          dark: "domeDark",
          light: "domeLight",
          outline: discPoints(l.bastion * 0.5, 10),
        }),
      ),
      {
        at: [l.tank.x, l.tank.z],
        dark: "waterDark",
        light: "waterLight",
        outline: rectPoints(l.tank.r * 2, l.tank.r * 2),
      },
      {
        at: [0, p.z],
        dark: "roofDark",
        light: "roofLight",
        outline: rectPoints(p.w * 2, p.d * 2),
      },
      {
        at: [0, p.z],
        dark: "domeDark",
        light: "domeLight",
        outline: discPoints(l.dome, 14),
      },
      ...[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(
        ([sx, sz]): PixelInlay => ({
          at: [
            (sx as number) * (p.w - 0.65),
            p.z + (sz as number) * (p.d - 0.65),
          ],
          dark: "domeDark",
          light: "domeLight",
          outline: discPoints(Math.max(0.6, l.half * 0.05), 10),
        }),
      ),
      // The tie-dyed cloth, spread on the sand
      {
        at: [c.x, c.z],
        dark: "clothEdgeDark",
        light: "clothEdge",
        outline: rectPoints(c.w, c.d),
      },
      {
        at: [c.x, c.z],
        dark: "clothDark",
        light: "clothLight",
        outline: rectPoints(c.w * 0.84, c.d * 0.76),
      },
      ...dots,
    ];
  },
  eyePiece: pavilion,
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "dunes",
      share: 0,
      span: 2,
      count: (size) => size * 0.14,
      make: camel,
    },
    {
      on: "light",
      where: "outside",
      zone: "dunes",
      share: 0.35,
      make: single(TIE, "tiePink", 0.03),
    },
    {
      on: "light",
      where: "outside",
      zone: "dunes",
      share: 0.35,
      make: single(KNOT, "tieGold", 0.03),
    },
    {
      on: "dark",
      where: "outside",
      zone: "dunes",
      share: 0.25,
      make: single(KNOT, "tieRed", 0.03),
    },
    {
      on: "light",
      where: "inside",
      zone: "yard",
      share: 0.25,
      make: single(flatShape(starPoints(4, 0.3, 0.14), 0.1), "tieGold", 0.03),
    },
  ],
};

export const rajasthan = pixelScene(rajasthanSubject);

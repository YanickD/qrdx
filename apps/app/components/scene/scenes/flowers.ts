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
 * Flower dome: a round planter of big blossoms seen from above, drawn with
 * the code's own modules. Every dark module is a tile in one family of
 * deep petal colours, lighter at each blossom's heart; seven open blossoms
 * lie over the dome, toned by each module they cross, inside a stone rim.
 * Fallen blossoms and clay pots stand on the floor round it, leaves lie
 * between the blooms, butterflies fly over it, and a clipped ball in a
 * planter stands in each finder eye. At an angle the tiles stand as the
 * dome, the middle blossom open on top (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  blooms: [number, number, number],
  pale: [number, number, number],
  leaf: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    a: pale[0],
    aDeep: blooms[0],
    b: pale[1],
    bDeep: blooms[1],
    c: pale[2],
    cDeep: blooms[2],
    heart: 0xff_d8_4a,
    heartDeep: 0xb8_7a_08,
    stone: 0xe4_dc_cc,
    stoneDeep: 0x6a_62_58,
    stoneWall: 0xb8_ae_9c,
    leaf,
    wing: 0xff_b0_3a,
    wingBody: 0xd8_8a_1a,
    fallen: pale[0],
    fallenDeep: blooms[0],
    pot: 0xa8_4a_22,
    potPlant: 0x1e_5a_2a,
    planter: 0x5a_52_48,
    ball: 0x1c_56_2c,
    knob: blooms[0],
  },
});

const PALETTES: Record<string, PixelPalette> = {
  rose: palette(
    [0x5a_10_30, 0x9a_1c_48, 0xb8_3a_5a],
    0x4a_0e_28,
    0xdc_b4_c0,
    [0xc8_24_5a, 0xd8_4a_2a, 0x9a_2a_8a],
    [0xff_b0_c8, 0xff_c4_a0, 0xe8_c0_f0],
    0x2a_7a_32,
  ),
  lilac: palette(
    [0x3a_24_70, 0x5e_3a_9a, 0x8a_4a_a8],
    0x2e_1c_5a,
    0xc8_bc_dc,
    [0x7a_4a_d0, 0xc0_3a_8a, 0x3a_5a_c8],
    [0xd8_c4_ff, 0xff_b8_dc, 0xb8_d0_ff],
    0x2a_7a_3a,
  ),
  sunset: palette(
    [0x7a_24_10, 0xb0_42_1a, 0xb8_70_1c],
    0x62_1c_0c,
    0xe0_c0_a4,
    [0xd8_4a_14, 0xc8_24_3a, 0xc8_8a_0a],
    [0xff_c0_90, 0xff_b0_b8, 0xff_e0_8a],
    0x3a_7a_2a,
  ),
  meadow: palette(
    [0x1c_52_38, 0x2a_6e_34, 0x5a_8a_2a],
    0x16_42_2c,
    0xb8_cc_ac,
    [0xc8_2a_4a, 0x3a_4a_c0, 0xc8_8a_0a],
    [0xff_b8_c4, 0xc0_c8_ff, 0xff_e4_8a],
    0x7a_9a_1e,
  ),
  berry: palette(
    [0x4a_14_50, 0x7a_1c_5a, 0xa0_2a_4a],
    0x3c_10_42,
    0xd4_b4_cc,
    [0xb0_2a_8a, 0xc8_2a_3a, 0x6a_3a_c0],
    [0xf8_b8_e8, 0xff_b4_b4, 0xd0_c0_ff],
    0x2a_7a_4a,
  ),
  ink: palette(
    [0x1c_24_40, 0x2a_3a_62, 0x34_56_7a],
    0x14_1c_34,
    0xb8_c0_d0,
    [0x3a_5a_c0, 0xc0_3a_6a, 0x0e_86_86],
    [0xc0_d0_ff, 0xff_c0_d0, 0xb0_e8_e0],
    0x3a_7a_5a,
  ),
};

/** A star of petals: `count` tips at `outer`, turned by `turn`. */
const rosette = (count: number, outer: number, inner: number, turn: number) =>
  Array.from({ length: count * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = turn + (i * Math.PI) / count;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });

const LEAF = flatShape(
  [
    [0, 0.44],
    [0.22, 0.1],
    [0.16, -0.26],
    [0, -0.44],
    [-0.16, -0.26],
    [-0.22, 0.1],
  ],
  0.05,
);
const wingShape = (side: number) =>
  flatShape(
    [
      [side * 0.04, -0.18],
      [side * 0.36, -0.3],
      [side * 0.4, 0.22],
      [side * 0.04, 0.12],
    ],
    0.03,
  );
const WINGS = [wingShape(-1), wingShape(1)] as const;
const BODY = new THREE.BoxGeometry(0.07, 0.07, 0.46);
const FALLEN = flatShape(rosette(5, 0.92, 0.42, 0.3), 0.06);
const FALLEN_HEART = new THREE.CylinderGeometry(0.26, 0.26, 0.1, 8);
const POT = new THREE.CylinderGeometry(0.9, 0.62, 1.3, 10);
const POT_RIM = new THREE.CylinderGeometry(0.95, 0.95, 0.22, 10);
const POT_PLANT = new THREE.IcosahedronGeometry(0.66, 0);
const PLANTER = new THREE.BoxGeometry(2.6, 1.1, 2.6);
const BALL = new THREE.IcosahedronGeometry(1.3, 1);
const KNOB = new THREE.IcosahedronGeometry(0.26, 0);

/** A clipped ball in a square planter, dotted with buds, filling a finder eye's middle. */
function topiary(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(PLANTER, m.planter as THREE.Material, [0, 0.55, 0]),
    pixelPart(BALL, m.ball as THREE.Material, [0, 2.2, 0]),
  );
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const up = 0.25 + 0.7 * ((i * 0.37) % 1);
    const out = 1.3 * Math.sqrt(1 - up * up);
    group.add(
      pixelPart(KNOB, m.knob as THREE.Material, [
        Math.cos(a) * out,
        2.2 + 1.3 * up,
        Math.sin(a) * out,
      ]),
    );
  }
  return group;
}

/** The dome's reach, its height and the stone rim's width for a code's size. */
const reach = (size: number) => (size / 2) * 0.6;
const rimWidth = (size: number) => Math.max(1.5, size * 0.05);
const domeHeight = (size: number) => size * 0.3;

/** The seven blossoms: one in the middle and six round it. */
const bloomsOf = (size: number) => {
  const radius = reach(size);
  const blooms = [{ r: radius * 0.46, tone: "a", x: 0, z: 0 }] as {
    r: number;
    tone: string;
    x: number;
    z: number;
  }[];
  for (let i = 0; i < 6; i++) {
    const a = 0.4 + (i / 6) * Math.PI * 2;
    blooms.push({
      r: radius * 0.34,
      tone: i % 2 === 0 ? "b" : "c",
      x: Math.cos(a) * radius * 0.66,
      z: Math.sin(a) * radius * 0.66,
    });
  }
  return blooms;
};

export const flowersSubject: PixelSubject = {
  id: "flowers",
  palettes: PALETTES,
  lift: 0.94,
  side: 0.8,
  motif: [
    [0, 0.32],
    [0.2, 0],
    [0, -0.24],
    [-0.2, 0],
  ],
  slots: {
    a: "pale",
    aDeep: "bright",
    b: "pale",
    bDeep: "bright",
    c: "pale",
    cDeep: "bright",
    heart: "pale",
    heartDeep: "bright",
    stone: "pale",
    stoneDeep: "bright",
    stoneWall: "free",
    leaf: "dark",
    wing: "light",
    wingBody: "light",
    fallen: "pale",
    fallenDeep: "bright",
    pot: "bright",
    potPlant: "base",
    planter: "base",
    ball: "base",
    knob: "base",
  },
  plan: (size) => {
    const radius = reach(size);
    const rim = rimWidth(size);
    const height = domeHeight(size);
    const blooms = bloomsOf(size);
    return ({ dx, dz, r, x, y }) => {
      if (r <= radius) {
        let heart = 0;
        for (const bloom of blooms) {
          const q = Math.hypot(dx - bloom.x, dz - bloom.z) / bloom.r;
          if (q < 1) heart = Math.max(heart, 1 - q);
        }
        const wobble = Math.sin(x * 12.9 + y * 78.2) * 0.25;
        return {
          h: 1.6 + height * Math.sqrt(1 - (r / radius) ** 2) + wobble,
          inside: true,
          peak: 0.4,
          // Each blossom lighter at its heart, deep between blossoms
          t: 0.2 + 0.8 * heart ** 0.8,
          v: 0.5 + 0.5 * heart ** 0.7,
          // Leaves lie between the outer blossoms, clear of the raised one
          zone: r > blooms[0].r * 1.1 ? "dome" : undefined,
        };
      }
      // The planter's stone rim
      if (r <= radius + rim) {
        return {
          h: 1.5,
          inside: true,
          lift: 1,
          peak: 0.08,
          t: 0,
          v: 0.7,
          wall: "stoneWall",
          zone: "rim",
        };
      }
      // The floor, deeper in the dome's shadow
      return { h: 0.16, t: 0.05, v: r < radius * 1.45 ? 0.45 : 0.6 };
    };
  },
  inlays: (size) => {
    const radius = reach(size);
    const height = domeHeight(size);
    const blooms = bloomsOf(size);
    const flower = (
      bloom: (typeof blooms)[number],
      index: number,
      raised: boolean,
    ): PixelInlay[] => {
      const top = 1.6 + height + 0.5;
      return [
        {
          at: [bloom.x, bloom.z],
          dark: `${bloom.tone}Deep`,
          light: bloom.tone,
          outline: rosette(8, bloom.r * 1.04, bloom.r * 0.6, index * 0.5),
          height: raised ? (r) => top + 1.3 * (r / bloom.r) ** 1.6 : undefined,
        },
        {
          at: [bloom.x, bloom.z],
          dark: "heartDeep",
          light: "heart",
          outline: discPoints(bloom.r * 0.3, 10),
          height: raised ? () => top + 0.5 : undefined,
        },
      ];
    };
    return [
      // The stone rim, unbroken round the dome
      {
        at: [0, 0],
        dark: "stoneDeep",
        light: "stone",
        outline: discPoints(radius + rimWidth(size), 40),
        hole: discPoints(radius, 40),
      },
      ...blooms.slice(1).flatMap((bloom, i) => flower(bloom, i + 1, false)),
      // The middle blossom stands open on top of the dome
      ...flower(blooms[0] as (typeof blooms)[number], 0, true),
    ];
  },
  eyePiece: topiary,
  things: [
    {
      on: "light",
      where: "outside",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(FALLEN, m.fallen as THREE.Material, [0, 0.02, 0]),
          pixelPart(FALLEN_HEART, m.heart as THREE.Material, [0, 0.1, 0]),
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
      count: (size) => Math.round(size * 0.14),
      make: (m, rand) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(FALLEN, m.fallenDeep as THREE.Material, [0, 0.02, 0]),
          pixelPart(FALLEN_HEART, m.heartDeep as THREE.Material, [0, 0.1, 0]),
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
      make: (m) => {
        const group = new THREE.Group();
        group.add(
          pixelPart(POT, m.pot as THREE.Material, [0, 0.65, 0]),
          pixelPart(POT_RIM, m.pot as THREE.Material, [0, 1.3, 0]),
          pixelPart(POT_PLANT, m.potPlant as THREE.Material, [0, 1.8, 0]),
        );
        return group;
      },
    },
    {
      on: "dark",
      where: "inside",
      zone: "dome",
      share: 1,
      make: (m, rand) => {
        const leaf = pixelPart(LEAF, m.leaf as THREE.Material, [0, 0.07, 0]);
        leaf.rotation.y = rand() * Math.PI * 2;
        return leaf;
      },
    },
    {
      on: "light",
      where: "any",
      share: 0.5,
      rise: { by: (size) => 2.6 * (size / 29) ** 0.5, slot: "stone" },
      make: (m, rand) => {
        // A butterfly, its wings lifted
        const group = new THREE.Group();
        for (const [i, shape] of WINGS.entries()) {
          const wing = pixelPart(shape, m.wing as THREE.Material);
          wing.rotation.z = i === 0 ? -0.5 : 0.5;
          group.add(wing);
        }
        group.add(pixelPart(BODY, m.wingBody as THREE.Material, [0, 0, 0]));
        group.rotation.y = rand() * Math.PI * 2;
        return group;
      },
    },
  ],
};

export const flowers = pixelScene(flowersSubject);

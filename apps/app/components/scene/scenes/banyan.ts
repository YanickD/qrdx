import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  ballPicture,
  bandRails,
  CURL,
  leafPicture,
  type Painter,
  strewToFill,
} from "./food-kit";
import {
  barkTexture,
  broadPicture,
  createGarden,
  gardenFloor,
  gardenScene,
  paintShade,
} from "./garden-kit";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  type KitPalette,
  reliefShape,
  standard,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Banyan: an ancient banyan, wider than it is tall, its roots hanging from
 * every bough and some grown into pillars, a round brick platform built
 * about its trunk and a swing on one bough; a woven cot, a bicycle and
 * water pots in its shade. At each finder eye a dark fig in a square of
 * leaves.
 *
 * At an angle the tree is free of the code. Every cluster of leaves, fig,
 * fallen leaf and bird has a second pose flat inside one dark module and
 * flies there as the scene turns to face you (piece-kit.ts).
 */

interface BanyanPalette extends KitPalette {
  /** The platform's brick */
  brick: number;
  /** The floor's tint (light) */
  floor: number;
  trim: number;
}

// darks: leaves, a second and a third green, fig, bird
const PALETTES: Record<string, BanyanPalette> = {
  mixed: {
    darks: [0x1c_48_26, 0x2c_52_14, 0x12_44_3a, 0x8a_1e_10, 0x4a_30_0c],
    pales: [0xd8_f0_c8, 0xff_e0_c8, 0xf4_f0_c8],
    lights: [0xc4_e6_a8, 0xf8_b8_98, 0xf6_d8_8a, 0xc0_ea_c8],
    floor: 0xfc_fa_f2,
    brick: 0xb8_5a_3a,
    trim: 0x4a_30_0c,
  },
  forest: {
    darks: [0x1c_48_26, 0x12_44_3a, 0x0e_4a_4a, 0x2c_52_14, 0x22_38_3a],
    pales: [0xd0_f0_dc, 0xdc_f4_d4, 0xff_ff_f0],
    lights: [0xa8_e0_c8, 0xc0_ea_c8, 0xc4_e6_a8, 0xf6_e8_a8],
    floor: 0xf6_fb_f6,
    brick: 0x9a_8a_78,
    trim: 0x1c_48_26,
  },
  olive: {
    darks: [0x3c_4e_10, 0x4a_4a_0c, 0x2c_52_14, 0x6b_4a_00, 0x5a_2c_14],
    pales: [0xec_f0_c0, 0xff_f0_b8, 0xff_f8_dc],
    lights: [0xdc_e4_98, 0xf6_d0_4e, 0xc4_e6_a8, 0xf4_c0_6a],
    floor: 0xfb_fa_ee,
    brick: 0xc8_7a_42,
    trim: 0x3c_4e_10,
  },
  dusk: {
    darks: [0x10_3a_50, 0x1a_30_5a, 0x12_44_3a, 0x80_14_4a, 0x4a_1a_5e],
    pales: [0xd0_e8_f8, 0xf8_dc_e8, 0xe8_e0_f8],
    lights: [0xb8_d8_f0, 0xf8_b4_d0, 0xa8_e0_d6, 0xd8_b8_f0],
    floor: 0xf6_f8_fc,
    brick: 0x8a_6a_8a,
    trim: 0x10_3a_50,
  },
  rust: {
    darks: [0x8a_32_08, 0x6b_4a_00, 0x8a_1e_10, 0x5a_2c_14, 0x4a_4a_0c],
    pales: [0xff_e0_b8, 0xff_d8_c8, 0xff_f0_c8],
    lights: [0xf6_b8_4e, 0xf8_b0_98, 0xf6_d8_8a, 0xe8_b0_78],
    floor: 0xfd_f8_ee,
    brick: 0xa8_4a_32,
    trim: 0x8a_32_08,
  },
  noir: {
    darks: [0x1c_22_1e, 0x20_26_20, 0x1a_1e_1c, 0x2a_20_1c, 0x24_22_20],
    pales: [0xe8_ee_e6, 0xff_ff_ff, 0xf0_ea_e4],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xd8_de_d8, 0xe6_c8_70],
    floor: 0xf8_f8_f5,
    brick: 0x7a_76_70,
    trim: 0x1c_22_1e,
  },
};

const LEAVES = 0;
const FIG = 1;
const LEAF = 2;
const BIRD = 3;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.66, 14.2, 3.2],
  [0.68, 14.2, 3.2],
  [0.02, 15.2, 2.4],
] as const;
/** Where the trunk stands (the view's frame, in u). */
const FOOT = [-0.6, -1.8] as const;
/** The platform round it: how wide, how high. */
const DECK = [6.6, 1.3] as const;
/** The canopy's pads: where (the view's frame, in u) and how wide. */
const PADS = [
  [-0.4, 20.4, -2, 6],
  [-7.6, 18, -1.6, 4.8],
  [6.8, 18.4, -2.4, 4.8],
  [-13.2, 15.6, -0.8, 3.6],
  [12.8, 15.8, -1.4, 3.6],
  [-4.2, 16, 2.4, 3.8],
  [3.4, 16.2, 2, 3.8],
  [-10, 14.6, 2.2, 3],
  [9.4, 14.4, 2.4, 3],
  [0.8, 23.4, -1.6, 3.4],
] as const;
/** The hanging roots: where (x, z), from how high, down to where, how thick. */
const ROOTS = [
  [-7.4, -2.4, 16, 0, 0.44],
  [6.6, -3, 16.4, 0, 0.46],
  [-12.4, -1, 14, 0, 0.3],
  [12, -1.8, 14.2, 0, 0.3],
  [-4.6, -3.6, 16, 1.3, 0.24],
  [3.4, -3.8, 16.4, 1.3, 0.22],
  [-9.8, 0.8, 13.6, 4.6, 0.1],
  [-10.6, 1.6, 13.4, 6.2, 0.08],
  [-8.8, 1.8, 13.6, 7.4, 0.07],
  [10.4, 1.4, 13.4, 9, 0.07],
  [11.2, 0.4, 13.8, 5.4, 0.09],
  [-13.8, 0.4, 13.4, 5, 0.09],
  [13.6, -0.2, 13.8, 6.6, 0.08],
  [-5.6, 2.6, 14, 9.6, 0.07],
  [1.2, 3.2, 14.2, 10.4, 0.06],
  [-2.4, 3.4, 14, 9, 0.07],
  [-14.2, -1.4, 13.6, 3, 0.1],
  [14.2, -2.2, 13.8, 2.4, 0.1],
] as const;
/** The swing: where its seat hangs and from how high. */
const SWING = [6.2, 3.4, 15] as const;

/** A small bird from above, wings out. */
const birdPicture: Painter = (context, { ball, grey }) => {
  for (const side of [-1, 1]) {
    const wing = context.createLinearGradient(0, 0, side * 60, 0);
    wing.addColorStop(0, grey(210));
    wing.addColorStop(1, grey(250));
    context.fillStyle = wing;
    context.beginPath();
    context.moveTo(side * 6, -18);
    context.bezierCurveTo(side * 40, -44, side * 62, -22, side * 60, 2);
    context.bezierCurveTo(side * 40, -6, side * 22, 10, side * 6, 12);
    context.fill();
  }
  context.fillStyle = grey(170);
  context.beginPath();
  context.moveTo(-9, 20);
  context.lineTo(-13, 60);
  context.lineTo(0, 50);
  context.lineTo(13, 60);
  context.lineTo(9, 20);
  context.fill();
  context.fillStyle = grey(230);
  context.beginPath();
  context.ellipse(0, 2, 14, 30, 0, 0, 7);
  context.fill();
  ball(0, -32, 12, 190);
  context.fillStyle = grey(110);
  context.beginPath();
  context.moveTo(-4, -43);
  context.lineTo(0, -56);
  context.lineTo(4, -43);
  context.fill();
};

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  figs: { ground: "#2f5f34", line: "#cfe6b4" },
  weave: { ground: "#c9a877", line: "#7a5a34" },
  brick: { ground: "#b25a3c", line: "#f2e2cc" },
};

/** Pale earth, the tree's wide shade at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ?? (FRAME_ART.figs as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fffdf8",
    edge: art.ground,
    every: 2,
    motif(context, unit, row, col) {
      if ((row + col) % 2) return;
      context.fillStyle = "rgba(120,150,70,0.14)";
      context.rotate(row * 1.3 + col * 0.7);
      context.beginPath();
      context.moveTo(-unit * 0.3, 0);
      context.quadraticCurveTo(0, -unit * 0.2, unit * 0.3, 0);
      context.quadraticCurveTo(0, unit * 0.2, -unit * 0.3, 0);
      context.fill();
    },
    middle(context) {
      paintShade(context, 0, -0.6, 15.4, 8.6, "rgba(120,140,90,0.26)");
      paintShade(
        context,
        FOOT[0],
        FOOT[1],
        DECK[0] + 2.4,
        DECK[0] + 1.6,
        "rgba(110,90,60,0.3)",
      );
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "weave") {
        // A cot's webbing: bands crossing on the slant
        context.lineWidth = width * 0.16;
        for (const [lean, colour] of [
          [1, "#e6cfa0"],
          [-1, "#a98654"],
        ] as const) {
          context.strokeStyle = colour;
          for (let x = -width; x < length + width; x += width * 0.5) {
            context.beginPath();
            context.moveTo(x, lean > 0 ? width : 0);
            context.lineTo(x + width, lean > 0 ? 0 : width);
            context.stroke();
          }
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, width * 0.1);
        context.fillRect(0, width * 0.9, length, width * 0.1);
      } else if (frameId === "brick") {
        // Bricks on edge, two courses
        const step = unit * 0.62;
        for (let row = 0; row < 2; row++) {
          for (let x = row ? -step / 2 : 0, k = 0; x < length; x += step, k++) {
            context.fillStyle = ["#b25a3c", "#a04e34", "#c0684a"][
              (k + row) % 3
            ] as string;
            context.fillRect(
              x + 2,
              row * (width / 2) + 2,
              step - 4,
              width / 2 - 4,
            );
          }
        }
        context.fillStyle = art.line;
        context.fillRect(0, width / 2 - 1.5, length, 3);
      } else {
        // A leaf, then a fig, along deep green
        const step = unit * 0.56;
        for (let x = step / 2, k = 0; x < length; x += step, k++) {
          context.save();
          context.translate(x, width / 2);
          if (k % 3 === 2) {
            context.fillStyle = "#d8452e";
            context.beginPath();
            context.arc(0, 0, width * 0.17, 0, 7);
            context.fill();
            context.fillStyle = "rgba(255,255,255,0.4)";
            context.beginPath();
            context.arc(-width * 0.05, -width * 0.06, width * 0.05, 0, 7);
            context.fill();
          } else {
            context.rotate(k % 2 ? 0.5 : -0.5);
            context.fillStyle = k % 2 ? art.line : "#8fc46c";
            context.beginPath();
            context.moveTo(-step * 0.38, 0);
            context.quadraticCurveTo(0, -width * 0.34, step * 0.38, 0);
            context.quadraticCurveTo(0, width * 0.34, -step * 0.38, 0);
            context.fill();
            context.strokeStyle = art.ground;
            context.lineWidth = 2;
            context.beginPath();
            context.moveTo(-step * 0.34, 0);
            context.lineTo(step * 0.34, 0);
            context.stroke();
          }
          context.restore();
        }
        context.fillStyle = "#d9b25a";
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      }
    },
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "figs";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.95,
  });
  const kit = createPieceKit<BanyanPalette>(context, {
    id: "banyan",
    atlas: atlasTexture([
      broadPicture,
      ballPicture(6, 200),
      leafPicture(1.25),
      birdPicture,
    ]),
    pictures: 4,
    shapes: [domeShape(0.3, 5), reliefShape(CURL, 3)],
    lift: 3.8,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.3,
    roughness: 0.6,
    floor,
    warmth: { day: 0.75, golden: 0.6, night: 0.5 },
  });
  const { part, rand, u } = kit;
  const garden = createGarden(kit);
  const { bough, box, frame, limb, pad, v } = garden;

  // ---- Materials
  const bark = standard(0xff_ff_ff, {
    map: barkTexture(rand, "#8c7b68", "#463a30", "#b6a690"),
    roughness: 0.95,
  });
  const brick = standard(0xb8_5a_3a, { roughness: 0.9 });
  const cap = standard(0xe6_dc_c8, { roughness: 0.9 });
  const wood = standard(0x8a_5a_34, { roughness: 0.75 });
  const jute = standard(0xd8_be_8a, { roughness: 0.95 });
  const clay = standard(0xb8_62_3c, { roughness: 0.8 });
  const iron = standard(0x2e_30_32, { roughness: 0.5, metalness: 0.5 });
  const steel = standard(0xc8_cc_d2, { roughness: 0.3, metalness: 0.85 });
  const cloth = standard(0xd8_3a_3a, { roughness: 0.85 });
  const tyre = standard(0x2a_2a_2c, { roughness: 0.8 });
  const side = standard(0xf2_ee_e2, { roughness: 0.95 });
  const trim = standard(0x4a_30_0c, { roughness: 0.6 });

  // ---- The platform round the trunk: brick, a pale coping, a step up
  const [fx, fz] = FOOT;
  part(
    frame,
    new THREE.CylinderGeometry(DECK[0], DECK[0] + 0.2, DECK[1], 36),
    brick,
    fx,
    DECK[1] / 2,
    fz,
  );
  part(
    frame,
    new THREE.CylinderGeometry(DECK[0] + 0.25, DECK[0] + 0.25, 0.26, 36),
    cap,
    fx,
    DECK[1],
    fz,
  );
  part(
    frame,
    new THREE.CylinderGeometry(DECK[0] - 0.5, DECK[0] - 0.5, 0.1, 30),
    brick,
    fx,
    DECK[1] + 0.16,
    fz,
  );
  box(frame, cap, 3, 0.56, 1.2, fx + 1.2, 0, fz + DECK[0] + 0.5);

  // ---- The trunk: many stems grown into one, its boughs out to the pads
  for (const [dx, dz, lean, thick] of [
    [0, 0, 0.2, 2.1],
    [1.7, 0.6, 1.6, 1.4],
    [-1.6, 0.5, -1.7, 1.3],
    [0.5, -1.3, 0.6, 1.2],
    [-0.4, 1.5, -0.4, 1],
  ] as const) {
    bough(
      bark,
      [
        v(fx + dx, DECK[1], fz + dz),
        v(fx + dx * 0.8 + lean * 0.3, 5.4, fz + dz * 0.7),
        v(fx + lean * 0.9, 10, fz + dz * 0.3),
        v(fx + lean * 1.6, 14.8, fz),
      ],
      thick,
      thick * 0.55,
    );
  }
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    bough(
      bark,
      [
        v(fx + Math.sign(x - fx) * 1.4, 10.8, fz),
        v(fx + (x - fx) * 0.5, (10.8 + y) * 0.5 - 0.5, z * 0.6 - 0.6),
        v(x * 0.92, y - r * 0.24, z),
      ],
      i < 3 ? 1 : 0.7,
      0.24,
    );
  }
  // Roots: some grown into pillars, most still on their way down
  for (const [x, z, from, to, thick] of ROOTS) {
    const sway = ((x * 7 + z * 3) % 1) * 0.5 - 0.25;
    bough(
      bark,
      [
        v(x, from, z),
        v(x + sway, (from + to) / 2, z + sway * 0.4),
        v(x + sway * 0.4, to, z),
      ],
      thick,
      thick * (to > 0 ? 0.5 : 1.25),
    );
    if (to === 0) {
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + x;
        limb(
          bark,
          v(x, 0.7, z),
          v(x + Math.cos(a) * 1.3, 0.04, z + Math.sin(a) * 1.1),
          thick * 0.8,
          0.08,
          frame,
          6,
        );
      }
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + 0.3;
    limb(
      bark,
      v(fx, DECK[1] + 1.4, fz),
      v(fx + Math.cos(a) * 3.8, DECK[1] + 0.1, fz + Math.sin(a) * 3.4),
      0.8,
      0.16,
    );
  }

  // ---- The canopy: broad, low and wide
  const onTree = garden.wanted(0.72, 460);
  const spread = PADS.reduce((sum, p) => sum + p[3] ** 2, 0);
  let top = 0;
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    top = Math.max(
      top,
      pad({
        at: [x, y, z],
        r,
        squash: [1.2, 0.48, 1],
        heart: i % 3,
        count: Math.round((onTree * r * r) / spread),
        piece: () => {
          const kind = rand();
          if (kind < 0.07)
            return { picture: LEAVES, colour: 0, pale: true, shape: 0 };
          if (kind > 0.93)
            return { picture: FIG, colour: 3, shape: 0, size: 0.5 };
          return {
            picture: LEAVES,
            colour: (i + (kind < 0.5 ? 0 : 1)) % 3,
            shape: 0,
          };
        },
      }),
    );
  }
  // Birds about the tree
  for (let k = 0; k < 12; k++) {
    const a = k * 2.399_96;
    const far = 7 + (k % 5) * 1.7;
    garden.piece(
      [
        Math.cos(a) * far * 1.3,
        8 + ((k * 37) % 13),
        -1 + Math.sin(a) * far * 0.5 + 2,
      ],
      [(k % 3) - 1, 0.5, 1],
      1.5,
      { picture: BIRD, colour: 4, shape: 0 },
      k * 1.9,
    );
  }

  // ---- The swing on its bough
  {
    const [sx, sz, high] = SWING;
    const set = new THREE.Group();
    set.position.set(sx, high, sz);
    set.rotation.z = 0.16;
    frame.add(set);
    for (const x of [-1.2, 1.2]) {
      part(
        set,
        new THREE.CylinderGeometry(0.07, 0.07, high - 3.4, 6),
        jute,
        x,
        -(high - 3.4) / 2,
        0,
      );
      part(set, new THREE.SphereGeometry(0.16, 8, 6), jute, x, 0, 0);
    }
    box(set, wood, 3.1, 0.26, 1.3, 0, -(high - 3.4) - 0.26, 0);
    limb(bark, v(fx + 2, 13, fz + 1), v(sx + 2.6, high + 0.4, sz), 0.7, 0.3);
  }

  // ---- Fallen leaves, figs and birds over the ground, as many as the code still needs
  strewToFill(
    kit,
    (DECK[0] + 0.9) * u,
    [
      ...PROPS,
      ...ROOTS.filter((root) => root[3] === 0).map(
        ([x, z]) => [Math.atan2(-x, z), Math.hypot(x, z), 1.3] as const,
      ),
    ],
    1.7 * u,
    () => {
      const kind = rand();
      if (kind < 0.56)
        return { picture: LEAF, colour: Math.floor(rand() * 3), shape: 1 };
      if (kind < 0.8) return { picture: FIG, colour: 3, size: 0.7 };
      if (kind < 0.93)
        return { picture: LEAVES, colour: Math.floor(rand() * 3) };
      return { picture: BIRD, colour: 4 };
    },
  );

  // ---- Glossy figs in the canopy
  kit.hang((i, radius) => {
    const [x, y, z, r] = PADS[i % PADS.length] as (typeof PADS)[number];
    const a = i * 2.399_96 + 0.7;
    const up = 0.9 - ((i * 0.37) % 0.7);
    const flat = Math.sqrt(1 - up * up);
    return v(
      x + Math.cos(a) * flat * r * 1.22,
      y + up * r * 0.5 + 0.3,
      z + Math.sin(a) * flat * r * 1.02,
    )
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  // ---- A woven cot with a bolster
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.45, 1.25);
    for (const [x, z] of [
      [-2.7, -1.3],
      [2.7, -1.3],
      [-2.7, 1.3],
      [2.7, 1.3],
    ] as const) {
      part(set, new THREE.CylinderGeometry(0.17, 0.13, 2, 8), wood, x, 1, z);
    }
    for (const z of [-1.3, 1.3]) {
      part(
        set,
        new THREE.CylinderGeometry(0.12, 0.12, 5.6, 8),
        wood,
        0,
        1.6,
        z,
      ).rotation.z = Math.PI / 2;
    }
    for (const x of [-2.7, 2.7]) {
      part(
        set,
        new THREE.CylinderGeometry(0.12, 0.12, 2.8, 8),
        wood,
        x,
        1.6,
        0,
      ).rotation.x = Math.PI / 2;
    }
    box(set, jute, 5.3, 0.1, 2.5, 0, 1.56, 0);
    for (let k = 0; k < 9; k++) {
      box(set, wood, 0.06, 0.12, 2.5, -2.4 + k * 0.6, 1.57, 0);
    }
    const bolster = part(
      set,
      new THREE.CapsuleGeometry(0.44, 1.5, 4, 10),
      cloth,
      -1.9,
      2.1,
      0,
    );
    bolster.rotation.x = Math.PI / 2;
  }
  // ---- A bicycle on its stand
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], -0.5, 1.25);
    for (const x of [-1.9, 1.9]) {
      part(set, new THREE.TorusGeometry(1.3, 0.11, 8, 28), tyre, x, 1.4, 0);
      part(
        set,
        new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8),
        steel,
        x,
        1.4,
        0,
      ).rotation.x = Math.PI / 2;
      for (let k = 0; k < 6; k++) {
        const spoke = part(
          set,
          new THREE.CylinderGeometry(0.02, 0.02, 2.5, 4),
          steel,
          x,
          1.4,
          0,
        );
        spoke.rotation.z = (k / 6) * Math.PI;
      }
    }
    limb(iron, v(-1.9, 1.4, 0), v(-0.9, 3.1, 0), 0.1, 0.1, set, 6);
    limb(iron, v(-0.9, 3.1, 0), v(1.3, 3.3, 0), 0.1, 0.1, set, 6);
    limb(iron, v(-0.9, 3.1, 0), v(-0.1, 1.5, 0), 0.1, 0.1, set, 6);
    limb(iron, v(-0.1, 1.5, 0), v(1.3, 3.3, 0), 0.1, 0.1, set, 6);
    limb(iron, v(-1.9, 1.4, 0), v(-0.1, 1.5, 0), 0.08, 0.08, set, 6);
    limb(iron, v(1.9, 1.4, 0), v(1.2, 3.9, 0), 0.1, 0.1, set, 6);
    part(
      set,
      new THREE.CylinderGeometry(0.07, 0.07, 1.7, 6),
      steel,
      1.2,
      3.9,
      0,
    ).rotation.x = Math.PI / 2;
    box(set, tyre, 0.9, 0.16, 0.44, -1, 3.36, 0);
    box(set, iron, 1.3, 0.08, 0.7, -2, 2.86, 0);
    part(set, new THREE.SphereGeometry(0.22, 8, 6), steel, 1.1, 3.9, 0.6);
    limb(iron, v(-0.4, 1.4, 0.2), v(-0.9, 0.05, 0.8), 0.06, 0.06, set, 5);
  }
  // ---- Water pots on a stand, a steel tumbler on the lid
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.2, 1.2);
    box(set, wood, 4.2, 0.2, 1.8, 0, 0.9, 0);
    for (const [x, z] of [
      [-1.9, -0.7],
      [1.9, -0.7],
      [-1.9, 0.7],
      [1.9, 0.7],
    ] as const) {
      box(set, wood, 0.2, 0.9, 0.2, x, 0, z);
    }
    for (const [x, r] of [
      [-1, 1.05],
      [1.1, 0.9],
    ] as const) {
      part(
        set,
        new THREE.SphereGeometry(r, 16, 12),
        clay,
        x,
        1.1 + r * 0.9,
        0,
      ).scale.y = 0.9;
      part(
        set,
        new THREE.CylinderGeometry(r * 0.5, r * 0.42, r * 0.4, 14),
        clay,
        x,
        1.1 + r * 1.86,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.08, 14),
        steel,
        x,
        1.1 + r * 2.1,
        0,
      );
    }
    part(
      set,
      new THREE.CylinderGeometry(0.26, 0.2, 0.5, 12),
      steel,
      -1,
      3.56,
      0,
    );
  }

  // ---- The finder eyes: a dark fig inside each square of leaves
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.SphereGeometry(1.3, 16, 12),
      kit.eyeDark[0],
      0,
      1.1,
      0,
    ).scale.y = 0.86;
    part(
      to,
      new THREE.CylinderGeometry(0.1, 0.16, 0.5, 6),
      kit.eyeDark[1],
      0,
      2.3,
      0,
    );
  });

  // ---- The frame's things on the painted band
  if (frameId === "weave") {
    bandRails(kit, wood, [0.07, 0.93], 0.16);
    atCorners(kit, (to) => {
      part(to, new THREE.CylinderGeometry(0.36, 0.3, 1.2, 10), wood, 0, 0.6, 0);
      part(to, new THREE.SphereGeometry(0.4, 10, 8), wood, 0, 1.3, 0);
    });
  } else if (frameId === "brick") {
    atCorners(kit, (to) => {
      part(to, new THREE.SphereGeometry(0.7, 14, 10), clay, 0, 0.6, 0).scale.y =
        0.9;
      part(
        to,
        new THREE.CylinderGeometry(0.36, 0.3, 0.3, 12),
        clay,
        0,
        1.26,
        0,
      );
    });
  } else {
    alongBand(kit, new THREE.SphereGeometry(0.18, 8, 6), [cap], {
      step: 0.9,
      inset: 0.07,
      y: 0.08,
      scale: [1, 0.5, 1],
    });
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.SphereGeometry(0.7, 14, 10),
        cloth,
        0,
        0.56,
        0,
      ).scale.y = 0.86;
      part(
        to,
        new THREE.CylinderGeometry(0.06, 0.1, 0.34, 6),
        wood,
        0,
        1.24,
        0,
      );
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (top + 1.2) * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? LEAF : FIG,
      colour: (cell.x + cell.y) % 2 ? 0 : 3,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      brick.color.setHex(p.brick);
      trim.color.setHex(p.trim);
      garden.tint(p.darks, 1.7);
    },
    onLight(_light, _time, left) {
      garden.fade(left);
    },
  });
}

export const banyan: SceneDefinition = gardenScene(
  "banyan",
  0xfc_fa_f2,
  build,
  {
    sun: 0xff_f0_d4,
    elevation: 44,
  },
);

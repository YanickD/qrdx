import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  CURL,
  leafPicture,
  type Painter,
  strewToFill,
} from "./food-kit";
import {
  createGarden,
  gardenFloor,
  gardenScene,
  paintShade,
  sunflowerPicture,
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
 * Sunflower field: a rise of tall sunflowers, the back rows the tallest,
 * every head turned your way, a scarecrow in a straw hat standing among
 * them, bees over the top, hay bales, a wheelbarrow and a bit of fence. At
 * each finder eye a dark seed head in a square of petals.
 *
 * At an angle the rise is free of the code. Every flower head, leaf, seed
 * and bee has a second pose flat inside one dark module and flies there as
 * the scene turns to face you (piece-kit.ts).
 */

interface SunflowerPalette extends KitPalette {
  /** The sunflower heads lying in the wheelbarrow */
  bloom: number;
  /** The floor's tint (light) */
  floor: number;
  /** The scarecrow's shirt */
  shirt: number;
  trim: number;
}

// darks: flower head, a second head, leaf, a second leaf, seed and bee
const PALETTES: Record<string, SunflowerPalette> = {
  mixed: {
    darks: [0x62_42_00, 0x6a_46_00, 0x2c_52_14, 0x1c_48_26, 0x4a_30_0c],
    pales: [0xff_f0_b8, 0xe0_f0_c0, 0xff_e8_c8],
    lights: [0xf6_d0_4e, 0xc4_e6_a8, 0xf6_d8_8a, 0xf4_b8_6a],
    floor: 0xfe_fb_ee,
    shirt: 0xc8_3a_2a,
    bloom: 0xf2_b8_1e,
    trim: 0x4a_30_0c,
  },
  gold: {
    darks: [0x62_42_00, 0x6a_46_00, 0x6a_40_00, 0x56_4a_00, 0x4a_30_0c],
    pales: [0xff_f0_b8, 0xff_e8_a0, 0xff_f8_dc],
    lights: [0xf6_d0_4e, 0xf6_d8_8a, 0xf4_c0_5a, 0xee_dc_a8],
    floor: 0xfe_fa_ea,
    shirt: 0x2a_6a_a8,
    bloom: 0xf2_b8_1e,
    trim: 0x62_42_00,
  },
  flame: {
    darks: [0x8a_32_08, 0x8a_1e_10, 0x62_42_00, 0x2c_52_14, 0x5a_14_18],
    pales: [0xff_e0_b8, 0xff_d8_c8, 0xff_f0_c8],
    lights: [0xf6_b0_4e, 0xf8_b0_98, 0xf6_d8_8a, 0xc4_e6_a8],
    floor: 0xfe_f8_ee,
    shirt: 0x2a_6a_4a,
    bloom: 0xe8_6a_1e,
    trim: 0x8a_32_08,
  },
  lemon: {
    darks: [0x56_4a_00, 0x4c_50_08, 0x3c_4e_10, 0x2c_52_14, 0x4a_4a_0c],
    pales: [0xff_fa_c0, 0xf0_f4_c0, 0xff_ff_ea],
    lights: [0xf2_e8_6a, 0xdc_ea_98, 0xf6_e8_a8, 0xc4_e6_a8],
    floor: 0xfd_fc_ee,
    shirt: 0x4a_7a_c8,
    bloom: 0xf2_dc_3a,
    trim: 0x4c_50_08,
  },
  cocoa: {
    darks: [0x5a_2c_14, 0x6a_30_10, 0x7a_2a_1c, 0x3c_4e_10, 0x4a_20_10],
    pales: [0xf8_dc_c0, 0xff_e8_c8, 0xe8_ec_c8],
    lights: [0xe8_b0_78, 0xf4_c0_8a, 0xf6_d8_8a, 0xd0_e0_a0],
    floor: 0xfc_f7_f0,
    shirt: 0xd8_a0_3a,
    bloom: 0xa8_4a_22,
    trim: 0x5a_2c_14,
  },
  noir: {
    darks: [0x26_20_14, 0x1e_1c_18, 0x1c_22_1c, 0x22_26_1e, 0x1a_18_14],
    pales: [0xf0_ea_d8, 0xff_ff_ff, 0xe8_ea_e2],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xd8_de_d2, 0xe6_c8_70],
    floor: 0xfa_f8_f2,
    shirt: 0x3a_3a_3c,
    bloom: 0xf2_c1_4e,
    trim: 0x26_20_14,
  },
};

const HEAD = 0;
const LEAF = 1;
const SEED = 2;
const BEE = 3;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 14, 3.4],
  [0.6, 14.2, 3.4],
  [0.02, 15.4, 2.6],
] as const;
/** The rise: how wide, how deep, how high (the view's frame, in u), and where its middle is. */
const RISE = [10.4, 7.4, 3] as const;
const BACK = -0.8;
/** Where the scarecrow stands. */
const CROW = [4.6, 3.2] as const;

/** How high the rise is at a point of the view's frame. */
const riseAt = (x: number, z: number) =>
  RISE[2] *
  Math.sqrt(Math.max(0, 1 - (x / RISE[0]) ** 2 - ((z - BACK) / RISE[1]) ** 2));

/** A striped seed, pointed at one end. */
const seedPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(120);
  context.beginPath();
  context.moveTo(0, -60);
  context.bezierCurveTo(44, -20, 40, 44, 0, 60);
  context.bezierCurveTo(-40, 44, -44, -20, 0, -60);
  context.fill();
  for (const [x, tone] of [
    [-16, 250],
    [0, 215],
    [16, 250],
  ] as const) {
    context.strokeStyle = grey(tone);
    context.lineWidth = 9;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x * 0.4, -44);
    context.quadraticCurveTo(x * 1.5, 6, x * 0.5, 46);
    context.stroke();
  }
};

/** A bee from above: a striped body, a head, two pairs of wings. */
const beePicture: Painter = (context, { ball, grey }) => {
  context.fillStyle = grey(255, 0.85);
  for (const side of [-1, 1]) {
    context.beginPath();
    context.ellipse(side * 30, -14, 30, 15, side * 0.5, 0, 7);
    context.fill();
    context.beginPath();
    context.ellipse(side * 24, 10, 22, 11, side * -0.3, 0, 7);
    context.fill();
  }
  context.strokeStyle = grey(150, 0.8);
  context.lineWidth = 2;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.ellipse(side * 30, -14, 30, 15, side * 0.5, 0, 7);
    context.stroke();
  }
  context.fillStyle = grey(250);
  context.beginPath();
  context.ellipse(0, 10, 21, 40, 0, 0, 7);
  context.fill();
  context.save();
  context.beginPath();
  context.ellipse(0, 10, 21, 40, 0, 0, 7);
  context.clip();
  context.fillStyle = grey(96);
  for (const y of [-12, 8, 28, 46]) {
    context.fillRect(-24, y, 48, 9);
  }
  context.restore();
  ball(0, -36, 15, 120);
};

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  seeds: { ground: "#3a2a1a", line: "#f4ead2" },
  fence: { ground: "#5c8f3c", line: "#fbf8ee" },
  burlap: { ground: "#c9a877", line: "#7a5a34" },
};

/** Pale earth with faint furrows, the rise's shade at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ?? (FRAME_ART.seeds as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fffdf6",
    edge: art.ground,
    every: 2,
    wash(context, px) {
      // Furrows, running the way you look
      context.strokeStyle = "rgba(190,150,80,0.12)";
      context.lineWidth = 5;
      for (let k = -px; k < px * 2; k += 30) {
        context.beginPath();
        context.moveTo(k, 0);
        context.lineTo(k + px * 0.42, px);
        context.stroke();
      }
    },
    motif(context, unit, row, col) {
      if ((row + col * 2) % 3) return;
      context.fillStyle = "rgba(200,160,60,0.2)";
      for (let k = 0; k < 8; k++) {
        context.save();
        context.rotate((k / 8) * Math.PI * 2);
        context.beginPath();
        context.ellipse(0, -unit * 0.26, unit * 0.06, unit * 0.14, 0, 0, 7);
        context.fill();
        context.restore();
      }
    },
    middle(context) {
      paintShade(
        context,
        0,
        BACK,
        RISE[0] + 2.4,
        RISE[1] + 2.2,
        "rgba(120,150,60,0.3)",
      );
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "fence") {
        // White pickets along the grass, a rail behind them
        context.fillStyle = "#d9d4c4";
        context.fillRect(0, width * 0.36, length, width * 0.1);
        context.fillRect(0, width * 0.66, length, width * 0.1);
        const step = unit * 0.34;
        for (let x = step * 0.2; x < length; x += step) {
          context.fillStyle = art.line;
          context.beginPath();
          context.moveTo(x, width * 0.92);
          context.lineTo(x, width * 0.26);
          context.lineTo(x + step * 0.3, width * 0.1);
          context.lineTo(x + step * 0.6, width * 0.26);
          context.lineTo(x + step * 0.6, width * 0.92);
          context.closePath();
          context.fill();
        }
      } else if (frameId === "burlap") {
        // Sacking: a coarse weave, a line of dark stitches each side
        context.strokeStyle = "rgba(255,240,210,0.34)";
        context.lineWidth = 1.5;
        for (let x = 0; x < length; x += 5) {
          context.beginPath();
          context.moveTo(x, 0);
          context.lineTo(x, width);
          context.stroke();
        }
        context.strokeStyle = "rgba(110,80,40,0.3)";
        for (let y = 2; y < width; y += 5) {
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(length, y);
          context.stroke();
        }
        context.strokeStyle = art.line;
        context.lineWidth = 3.5;
        context.setLineDash([unit * 0.22, unit * 0.16]);
        for (const y of [0.18, 0.82]) {
          context.beginPath();
          context.moveTo(0, width * y);
          context.lineTo(length, width * y);
          context.stroke();
        }
        context.setLineDash([]);
      } else {
        // Striped seeds, nose to tail
        const step = unit * 0.5;
        for (let x = step / 2, k = 0; x < length; x += step, k++) {
          context.save();
          context.translate(x, width / 2);
          context.rotate(k % 2 ? 0.5 : -0.5);
          context.fillStyle = art.line;
          context.beginPath();
          context.ellipse(0, 0, step * 0.4, width * 0.2, 0, 0, 7);
          context.fill();
          context.strokeStyle = "#3a2a1a";
          context.lineWidth = 2.5;
          for (const y of [-0.07, 0.07]) {
            context.beginPath();
            context.moveTo(-step * 0.3, width * y);
            context.lineTo(step * 0.3, width * y);
            context.stroke();
          }
          context.restore();
        }
        context.fillStyle = "#e0b040";
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      }
    },
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "seeds";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.95,
  });
  const kit = createPieceKit<SunflowerPalette>(context, {
    id: "sunflower",
    atlas: atlasTexture([
      sunflowerPicture,
      leafPicture(1.1),
      seedPicture,
      beePicture,
    ]),
    pictures: 4,
    shapes: [domeShape(0.2, 5), reliefShape(CURL, 3)],
    lift: 4.6,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.3,
    roughness: 0.6,
    floor,
    warmth: { day: 0.8, golden: 0.6, night: 0.5 },
  });
  const { part, rand, u } = kit;
  const garden = createGarden(kit);
  const { box, frame, limb, v } = garden;

  // ---- Materials
  const grass = standard(0x7a_a8_42, { roughness: 1, envMapIntensity: 0.25 });
  const stem = standard(0x4e_8a_32, { roughness: 0.8 });
  const back = standard(0x3a_6a_26, { roughness: 0.9 });
  const wood = standard(0x8a_62_3c, { roughness: 0.8 });
  const pale = standard(0xf4_ee_dc, { roughness: 0.8 });
  const straw = standard(0xe8_c4_62, { roughness: 0.9, flatShading: true });
  const sack = standard(0xd8_b8_88, { roughness: 1 });
  const shirt = standard(0xc8_3a_2a, { roughness: 0.85 });
  const denim = standard(0x3a_56_8a, { roughness: 0.85 });
  const dark = standard(0x26_22_20, { roughness: 0.6 });
  const bloom = standard(0xf2_b8_1e, { roughness: 0.7 });
  const seedy = standard(0x4a_30_18, { roughness: 0.9 });
  const tin = standard(0xb8_c0_c4, { roughness: 0.35, metalness: 0.6 });
  const side = standard(0xf4_ee_e0, { roughness: 0.95 });
  const trim = standard(0x4a_30_0c, { roughness: 0.6 });

  // ---- The rise
  part(frame, new THREE.SphereGeometry(1, 28, 12), grass, 0, 0, BACK).scale.set(
    RISE[0],
    RISE[2],
    RISE[1],
  );

  // ---- The sunflowers: the back rows tallest, every head turned to you
  const onRise = garden.wanted(0.62, 300);
  const heads = Math.round(onRise * 0.28);
  const big = Math.min(3.9, Math.max(1.5, Math.sqrt(640 / heads)));
  let top = 0;
  for (let j = 0; j < heads; j++) {
    const a = j * 2.399_96;
    const far = Math.sqrt((j + 0.5) / heads) * 0.93;
    const x = Math.cos(a) * far * RISE[0];
    const z = BACK + Math.sin(a) * far * RISE[1];
    // Clear of where the scarecrow stands
    if (Math.abs(x - CROW[0]) < 3 && z > CROW[1] - 2.6) continue;
    const behind = (RISE[1] + BACK - z) / (RISE[1] * 2);
    const foot = riseAt(x, z);
    const tall = 4.2 + behind * 13.4 + rand() * 1.6 - Math.abs(x) * 0.16;
    const y = foot + tall;
    const lean = (rand() - 0.5) * 0.9;
    const size = big * (0.82 + rand() * 0.3);
    top = Math.max(top, y + size * 0.5);
    limb(
      stem,
      v(x, foot - 0.2, z),
      v(x + lean, y - 0.1, z + 0.25),
      0.17,
      0.11,
      frame,
      5,
    );
    // The green back of the head
    part(
      frame,
      new THREE.SphereGeometry(size * 0.3, 8, 6),
      back,
      x + lean,
      y,
      z + 0.18,
    ).scale.z = 0.5;
    garden.piece(
      [x + lean, y, z + 0.55],
      [lean * 0.25 + (rand() - 0.5) * 0.2, 0.42, 1],
      size,
      { picture: HEAD, colour: j % 5 === 0 ? 1 : 0, shape: 0 },
      rand() * 6,
    );
    // Its leaves, down the stalk
    const leaves = Math.max(1, Math.round((onRise - heads) / heads));
    for (let k = 0; k < leaves; k++) {
      const t = 0.3 + ((k + rand() * 0.6) / leaves) * 0.52;
      const turn = k % 2 ? 1 : -1;
      garden.piece(
        [x + lean * t + turn * 0.85, foot + tall * t, z + 0.5 + rand() * 0.3],
        [turn * 0.5, 0.8, 0.7],
        Math.min(2.5, size * 0.74),
        { picture: LEAF, colour: 2 + ((j + k) % 2), shape: 1 },
        turn * 1.2 + 1.57,
      );
    }
  }

  // ---- The scarecrow: a pole and a crossbar, a checked shirt, a sack for a head, a straw hat
  {
    const set = new THREE.Group();
    set.position.set(CROW[0], riseAt(CROW[0], CROW[1]) - 0.3, CROW[1]);
    set.rotation.y = -0.16;
    frame.add(set);
    part(set, new THREE.CylinderGeometry(0.2, 0.24, 12, 8), wood, 0, 6, 0);
    const bar = part(
      set,
      new THREE.CylinderGeometry(0.17, 0.17, 8.4, 8),
      wood,
      0,
      9,
      0,
    );
    bar.rotation.z = Math.PI / 2 - 0.06;
    // Shirt: a body and two sleeves along the bar
    const body = part(
      set,
      new THREE.CylinderGeometry(1.25, 1.6, 3.9, 12),
      shirt,
      0,
      7.5,
      0,
    );
    body.scale.z = 0.62;
    for (const hand of [-1, 1]) {
      const sleeve = part(
        set,
        new THREE.CylinderGeometry(0.56, 0.74, 3.1, 10),
        shirt,
        hand * 2.4,
        9 + hand * 0.14,
        0,
      );
      sleeve.rotation.z = Math.PI / 2 - 0.06;
      // Straw at the cuff
      for (let k = 0; k < 6; k++) {
        const tuft = part(
          set,
          new THREE.ConeGeometry(0.12, 1.3, 4),
          straw,
          hand * (4.3 + (k % 2) * 0.16),
          9 + hand * 0.25 + (k - 2.5) * 0.14,
          ((k * 37) % 5) * 0.1 - 0.2,
        );
        tuft.rotation.z = -hand * (Math.PI / 2 + (k - 2.5) * 0.16);
      }
    }
    // Checks on the shirt and a patch
    for (const y of [6.3, 7.3, 8.3]) {
      const ring = part(
        set,
        new THREE.TorusGeometry(1.4 - (y - 6.3) * 0.08, 0.06, 4, 20),
        pale,
        0,
        y,
        0,
      );
      ring.rotation.x = Math.PI / 2;
      ring.scale.y = 0.64;
    }
    box(set, denim, 0.8, 0.8, 0.08, -0.5, 6.4, 0.9).rotation.z = 0.2;
    // Trousers and straw at the hem
    const legs = part(
      set,
      new THREE.CylinderGeometry(1.5, 1.1, 2.6, 12),
      denim,
      0,
      4.4,
      0,
    );
    legs.scale.z = 0.6;
    for (let k = 0; k < 9; k++) {
      const tuft = part(
        set,
        new THREE.ConeGeometry(0.13, 1.4, 4),
        straw,
        -0.9 + k * 0.22,
        2.7,
        ((k * 31) % 5) * 0.12 - 0.24,
      );
      tuft.rotation.z = Math.PI + (k - 4) * 0.07;
    }
    // The head, a scarf, button eyes and a stitched smile
    part(
      set,
      new THREE.SphereGeometry(1.36, 16, 12),
      sack,
      0,
      10.9,
      0,
    ).scale.y = 1.08;
    part(
      set,
      new THREE.TorusGeometry(0.9, 0.26, 8, 16),
      bloom,
      0,
      9.72,
      0,
    ).rotation.x = Math.PI / 2;
    for (const eye of [-0.5, 0.5]) {
      part(set, new THREE.SphereGeometry(0.17, 8, 6), dark, eye, 11.1, 1.22);
    }
    for (let k = -2; k <= 2; k++) {
      box(set, dark, 0.07, 0.24, 0.05, k * 0.2, 10.36 + k * k * 0.05, 1.26);
    }
    part(
      set,
      new THREE.ConeGeometry(0.15, 0.6, 6),
      bloom,
      0,
      10.8,
      1.5,
    ).rotation.x = Math.PI / 2;
    // The hat
    const brim = part(
      set,
      new THREE.CylinderGeometry(2.4, 2.5, 0.14, 20),
      straw,
      0,
      11.86,
      0,
    );
    brim.rotation.z = 0.1;
    const crown = part(
      set,
      new THREE.CylinderGeometry(1.0, 1.36, 1.3, 14),
      straw,
      -0.06,
      12.5,
      0,
    );
    crown.rotation.z = 0.1;
    const band = part(
      set,
      new THREE.CylinderGeometry(1.34, 1.4, 0.34, 14),
      shirt,
      -0.02,
      12.12,
      0,
    );
    band.rotation.z = 0.1;
    // A crow on its arm
    part(
      set,
      new THREE.SphereGeometry(0.56, 10, 8),
      dark,
      -3,
      9.56,
      0,
    ).scale.set(1.3, 0.9, 0.8);
    part(set, new THREE.SphereGeometry(0.34, 10, 8), dark, -3.6, 10.02, 0);
    part(
      set,
      new THREE.ConeGeometry(0.1, 0.4, 6),
      bloom,
      -3.98,
      9.98,
      0,
    ).rotation.z = Math.PI / 2;
    const tail = part(
      set,
      new THREE.ConeGeometry(0.26, 0.9, 4),
      dark,
      -2.2,
      9.5,
      0,
    );
    tail.rotation.z = -Math.PI / 2 - 0.3;
    top = Math.max(top, set.position.y + 13.2);
  }

  // ---- Bees over the heads
  for (let k = 0; k < 14; k++) {
    const a = k * 2.399_96 + 1;
    const far = 0.25 + ((k * 0.41) % 0.7);
    const x = Math.cos(a) * far * RISE[0];
    const z = BACK + Math.sin(a) * far * RISE[1] * 0.8 + 2;
    garden.piece(
      [x, riseAt(x, z) + 9 + ((k * 53) % 10) * 0.86, z + 2.2],
      [(k % 3) - 1, 0.5, 1],
      1.5,
      { picture: BEE, colour: 4, shape: 0 },
      k * 1.7,
    );
  }

  // ---- Seeds, petals of leaves and fallen heads over the ground, as many as the code still needs
  strewToFill(kit, Math.hypot(RISE[0], 4) * u, PROPS, 1.7 * u, () => {
    const kind = rand();
    if (kind < 0.42) return { picture: SEED, colour: 4, size: 0.86 };
    if (kind < 0.72)
      return { picture: LEAF, colour: 2 + (rand() < 0.5 ? 0 : 1), shape: 1 };
    if (kind < 0.92) return { picture: HEAD, colour: rand() < 0.3 ? 1 : 0 };
    return { picture: BEE, colour: 4 };
  });

  // ---- Glossy bees and buds among the heads
  kit.hang((i, radius) => {
    const a = i * 2.399_96 + 0.4;
    const far = 0.2 + ((i * 0.37) % 0.74);
    const x = Math.cos(a) * far * RISE[0];
    const z = BACK + Math.sin(a) * far * RISE[1];
    const behind = (RISE[1] + BACK - z) / (RISE[1] * 2);
    return v(x, riseAt(x, z) + 3.4 + behind * 13 + (i % 3) * 0.5, z + 1.3)
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  /** A cut sunflower head lying face up */
  const cutHead = (
    to: THREE.Object3D,
    r: number,
    x: number,
    y: number,
    z: number,
    tilt = 0,
  ) => {
    const petals = part(
      to,
      new THREE.CylinderGeometry(r, r * 0.8, 0.14, 14),
      bloom,
      x,
      y,
      z,
    );
    petals.rotation.z = tilt;
    const middle = part(
      to,
      new THREE.SphereGeometry(r * 0.56, 12, 6),
      seedy,
      x,
      y + 0.06,
      z,
    );
    middle.scale.y = 0.36;
    middle.rotation.z = tilt;
  };

  // ---- Hay bales, one round and two square
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.5, 1.2);
    const round = part(
      set,
      new THREE.CylinderGeometry(2.1, 2.1, 2.6, 20),
      straw,
      -0.9,
      2.1,
      -0.4,
    );
    round.rotation.z = Math.PI / 2;
    for (const x of [-1.7, -0.1]) {
      const twine = part(
        set,
        new THREE.TorusGeometry(2.12, 0.06, 5, 24),
        wood,
        x,
        2.1,
        -0.4,
      );
      twine.rotation.y = Math.PI / 2;
    }
    box(set, straw, 3.2, 1.5, 1.9, 2.2, 0, 1.2).rotation.y = 0.3;
    box(set, wood, 0.1, 1.54, 1.94, 1.6, 0, 1.38).rotation.y = 0.3;
    box(set, wood, 0.1, 1.54, 1.94, 2.8, 0, 1.02).rotation.y = 0.3;
    // A pitchfork leaning on the bale
    const fork = part(
      set,
      new THREE.CylinderGeometry(0.08, 0.08, 5.6, 6),
      wood,
      1.3,
      2.9,
      -1.2,
    );
    fork.rotation.z = 0.26;
    for (const dx of [-0.3, 0, 0.3]) {
      const tine = part(
        set,
        new THREE.CylinderGeometry(0.04, 0.04, 1, 5),
        tin,
        0.56 + dx,
        6,
        -1.2,
      );
      tine.rotation.z = 0.26;
    }
  }
  // ---- A wheelbarrow of cut heads
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.21, 1.2);
    const tray = part(
      set,
      new THREE.CylinderGeometry(2.3, 1.5, 1.4, 4, 1),
      tin,
      0,
      1.9,
      0,
    );
    tray.rotation.y = Math.PI / 4;
    tray.scale.set(1.25, 1, 0.9);
    const wheel = part(
      set,
      new THREE.TorusGeometry(0.8, 0.26, 8, 18),
      dark,
      2.6,
      1.06,
      0,
    );
    wheel.rotation.y = 0;
    part(
      set,
      new THREE.CylinderGeometry(0.2, 0.2, 0.7, 8),
      tin,
      2.6,
      1.06,
      0,
    ).rotation.x = Math.PI / 2;
    for (const z of [-0.9, 0.9]) {
      const handle = part(
        set,
        new THREE.CylinderGeometry(0.09, 0.09, 6.2, 6),
        wood,
        -0.6,
        1.5,
        z,
      );
      handle.rotation.z = Math.PI / 2 - 0.14;
      box(set, wood, 0.16, 1.3, 0.16, -1.4, 0, z);
    }
    cutHead(set, 1, -0.5, 2.7, -0.3, 0.2);
    cutHead(set, 0.9, 0.9, 2.74, 0.4, -0.2);
    cutHead(set, 0.8, 0.2, 2.96, 0.5, 0.1);
    cutHead(set, 0.7, -1.1, 2.7, 0.7, 0.3);
  }
  // ---- A bit of fence with a milk churn
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.12, 1.15);
    for (const x of [-2.2, 0, 2.2]) {
      box(set, pale, 0.34, 2.9, 0.3, x, 0, 0);
      part(
        set,
        new THREE.ConeGeometry(0.26, 0.4, 4),
        pale,
        x,
        3.1,
        0,
      ).rotation.y = Math.PI / 4;
    }
    box(set, pale, 4.8, 0.3, 0.14, 0, 1, 0.1);
    box(set, pale, 4.8, 0.3, 0.14, 0, 2, 0.1);
    part(
      set,
      new THREE.CylinderGeometry(0.66, 0.74, 1.9, 14),
      tin,
      1.1,
      0.95,
      1.4,
    );
    part(
      set,
      new THREE.CylinderGeometry(0.4, 0.66, 0.5, 14),
      tin,
      1.1,
      2.14,
      1.4,
    );
    part(
      set,
      new THREE.CylinderGeometry(0.48, 0.48, 0.16, 14),
      tin,
      1.1,
      2.46,
      1.4,
    );
    cutHead(set, 0.7, -1.2, 0.1, 1.3);
  }

  // ---- The finder eyes: a dark seed head inside each square of petals
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.CylinderGeometry(1.4, 1.42, 0.5, 20),
      kit.eyeDark[0],
      0,
      0.25,
      0,
    );
    part(
      to,
      new THREE.SphereGeometry(1.2, 16, 8),
      kit.eyeDark[1],
      0,
      0.44,
      0,
    ).scale.y = 0.5;
  });

  // ---- The frame's things on the painted band
  if (frameId === "fence") {
    bandRails(kit, pale, [0.05, 0.95], 0.16);
    atCorners(kit, (to) => {
      box(to, pale, 0.7, 1.3, 0.7);
      part(
        to,
        new THREE.ConeGeometry(0.56, 0.5, 4),
        pale,
        0,
        1.54,
        0,
      ).rotation.y = Math.PI / 4;
    });
  } else if (frameId === "burlap") {
    atCorners(kit, (to) => {
      // A small sack of seed, tied at the neck
      part(
        to,
        new THREE.SphereGeometry(0.8, 12, 10),
        sack,
        0,
        0.62,
        0,
      ).scale.y = 0.86;
      part(
        to,
        new THREE.CylinderGeometry(0.34, 0.2, 0.4, 10),
        sack,
        0,
        1.34,
        0,
      );
      part(
        to,
        new THREE.TorusGeometry(0.24, 0.06, 5, 12),
        wood,
        0,
        1.18,
        0,
      ).rotation.x = Math.PI / 2;
    });
  } else {
    alongBand(kit, new THREE.SphereGeometry(0.2, 8, 6), [bloom], {
      step: 0.9,
      inset: 0.5,
      offset: 0.45,
      y: 0.08,
      scale: [1, 0.5, 1],
    });
    atCorners(kit, (to) => {
      cutHead(to, 0.95, 0, 0.1, 0);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (top + 1) * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? SEED : HEAD,
      colour: (cell.x + cell.y) % 2 ? 4 : 0,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      shirt.color.setHex(p.shirt);
      bloom.color.setHex(p.bloom);
      trim.color.setHex(p.trim);
    },
  });
}

export const sunflower: SceneDefinition = gardenScene(
  "sunflower",
  0xfe_fb_ee,
  build,
  { sun: 0xff_f0_c8, elevation: 44 },
);

import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  type Painter,
  paintStripes,
  strewToFill,
} from "./food-kit";
import {
  blossomPicture,
  createGarden,
  gardenFloor,
  gardenScene,
  paintShade,
  pearPicture,
  ribbedPicture,
} from "./garden-kit";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  type KitPalette,
  standard,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Cactus garden: a tall saguaro in a wide terracotta bowl, its arms up,
 * round barrel cacti and prickly pears in terracotta pots beside it, all
 * in flower; a stack of pots, a shelf of small cacti and an aloe by the
 * rocks. At each finder eye a small dark cactus in a square of flowers.
 *
 * At an angle the garden is free of the code. Every rib, pad and flower
 * has a second pose flat inside one dark module and flies there as the
 * scene turns to face you (piece-kit.ts).
 */

interface CactusPalette extends KitPalette {
  /** The floor's tint (light) */
  floor: number;
  /** The terracotta */
  pot: number;
  trim: number;
}

// darks: rib, a second rib, pad, flower, a second flower
const PALETTES: Record<string, CactusPalette> = {
  mixed: {
    darks: [0x1c_48_26, 0x2c_52_14, 0x12_44_3a, 0x80_14_4a, 0x8a_32_08],
    pales: [0xd8_f0_c8, 0xff_dc_e8, 0xff_f0_c8],
    lights: [0xc4_e6_a8, 0xf8_b4_d0, 0xf6_d8_8a, 0xf8_c0_98],
    floor: 0xfd_f9_f0,
    pot: 0xc8_6a_42,
    trim: 0x8a_32_08,
  },
  sage: {
    darks: [0x12_44_3a, 0x0e_4a_4a, 0x22_38_3a, 0x4a_1a_5e, 0x80_14_4a],
    pales: [0xd0_f0_e8, 0xec_dc_f8, 0xff_ff_f0],
    lights: [0xa8_e0_d0, 0xd8_b8_f0, 0xb8_d8_e0, 0xf8_b4_d0],
    floor: 0xf7_fb_f8,
    pot: 0xd8_8a_5a,
    trim: 0x12_44_3a,
  },
  lime: {
    darks: [0x2c_52_14, 0x3c_4e_10, 0x1c_48_26, 0x6b_4a_00, 0x8a_32_08],
    pales: [0xe4_f4_c0, 0xff_f0_b8, 0xff_ff_ea],
    lights: [0xdc_ea_98, 0xf6_d0_4e, 0xc4_e6_a8, 0xf4_b8_6a],
    floor: 0xfb_fc_ee,
    pot: 0xc8_6a_42,
    trim: 0x2c_52_14,
  },
  sunset: {
    darks: [0x7a_2a_08, 0x5a_3a_00, 0x8a_1e_10, 0x80_14_4a, 0x4a_1a_5e],
    pales: [0xff_e0_b8, 0xff_dc_e8, 0xff_f0_c8],
    lights: [0xf6_b8_4e, 0xf8_b4_d0, 0xf6_d8_8a, 0xe8_c0_f0],
    floor: 0xfe_f8_ee,
    pot: 0xa8_4a_32,
    trim: 0x8a_32_08,
  },
  desert: {
    darks: [0x3c_4e_10, 0x4a_4a_0c, 0x2c_52_14, 0x8a_1e_10, 0x6b_4a_00],
    pales: [0xec_f0_c0, 0xff_d8_c8, 0xff_f0_c8],
    lights: [0xdc_e4_98, 0xf8_b0_98, 0xf6_d8_8a, 0xf4_c0_6a],
    floor: 0xfc_f9_ee,
    pot: 0xd8_9a_62,
    trim: 0x4a_4a_0c,
  },
  noir: {
    darks: [0x1c_22_1e, 0x20_26_20, 0x1a_1e_1c, 0x2a_20_24, 0x26_22_1c],
    pales: [0xe8_ee_e6, 0xff_ff_ff, 0xf0_ea_ec],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xd8_de_d8, 0xe6_c8_70],
    floor: 0xf8_f8_f5,
    pot: 0x8a_84_7c,
    trim: 0x1c_22_1e,
  },
};

const RIB = 0;
const PEAR = 1;
const FLOWER = 2;
const BARREL = 3;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.7, 14, 2.8],
  [0.7, 14, 3],
  [0, 15.2, 2.4],
] as const;
/** The saguaro's foot (the view's frame, in u), how thick it is and how tall. */
const TALL = { at: [-1.4, -2.2], r: 1.9, high: 20.6, bowl: 1.5 } as const;
/** Its arms: which way out (x, z), where they leave, how far out, where they end and how thick. */
const ARMS = [
  [-1, 0, 8.4, 3, 15.6, 1.25],
  [1, 0.1, 11, 2.8, 18.2, 1.2],
  [0.3, 1, 6, 2.4, 11, 1],
] as const;
/** The barrel cacti: where, how wide the pot, how round the cactus. */
const BARRELS = [
  [6.6, 2.6, 2.3, 2.7],
  [-7.2, 3.2, 1.9, 2.2],
  [1.8, 6.2, 1.4, 1.6],
] as const;
/** The prickly pears: where, how wide the pot, how many pads and how big the first. */
const PEARS = [
  [9.2, -3.4, 1.9, 15, 3.3],
  [-9.4, -2.8, 1.6, 10, 2.9],
] as const;

/** A cactus rib: a spindle with clusters of spines down its middle. */
const ribPicture: Painter = (context, { grey }) => {
  const shade = context.createLinearGradient(-28, 0, 28, 0);
  shade.addColorStop(0, grey(150));
  shade.addColorStop(0.45, grey(250));
  shade.addColorStop(1, grey(172));
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(0, -63);
  context.bezierCurveTo(32, -40, 32, 40, 0, 63);
  context.bezierCurveTo(-32, 40, -32, -40, 0, -63);
  context.fill();
  for (const y of [-40, -14, 12, 38]) {
    context.strokeStyle = grey(255, 0.95);
    context.lineWidth = 1.8;
    for (let s = 0; s < 6; s++) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(
        Math.cos(s * 1.047 + 0.5) * 9,
        y + Math.sin(s * 1.047 + 0.5) * 9,
      );
      context.stroke();
    }
    context.fillStyle = grey(110, 0.85);
    context.beginPath();
    context.arc(0, y, 2.6, 0, 7);
    context.fill();
  }
};

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  tiles: { ground: "#c8633a", line: "#fff3e2" },
  blanket: { ground: "#1f6f78", line: "#fff3e2" },
  pebbles: { ground: "#d9c7a4", line: "#8a7a62" },
};

/** Pale sand with grit, the pots' shade at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ?? (FRAME_ART.tiles as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fffdf8",
    edge: art.ground,
    every: 2,
    motif(context, unit, row, col) {
      context.fillStyle = "rgba(200,150,100,0.2)";
      for (let k = 0; k < 5; k++) {
        const a = k * 2.4 + row * 1.7 + col;
        const r = unit * (0.2 + ((k * 0.37 + col * 0.21) % 0.6));
        context.beginPath();
        context.arc(Math.cos(a) * r, Math.sin(a) * r, unit * 0.04, 0, 7);
        context.fill();
      }
    },
    middle(context) {
      paintShade(
        context,
        TALL.at[0],
        TALL.at[1],
        6.6,
        5.6,
        "rgba(190,140,90,0.3)",
      );
      for (const [x, z, r] of BARRELS) {
        paintShade(context, x, z, r + 1.6, r + 1.3, "rgba(190,140,90,0.3)");
      }
      for (const [x, z, r] of PEARS) {
        paintShade(context, x, z, r + 1.6, r + 1.3, "rgba(190,140,90,0.3)");
      }
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "blanket") {
        // A woven blanket: stripes, a row of diamonds down the middle
        paintStripes(
          context,
          length,
          width,
          ["#1f6f78", "#f2b441", "#d8482e", "#fff3e2", "#d8482e", "#f2b441"],
          unit * 0.22,
        );
        context.fillStyle = "#1c3a44";
        context.fillRect(0, width * 0.3, length, width * 0.4);
        const step = unit * 0.5;
        for (let x = step / 2, k = 0; x < length; x += step, k++) {
          context.fillStyle = k % 2 ? "#f2b441" : art.line;
          context.beginPath();
          context.moveTo(x, width * 0.32);
          context.lineTo(x + step * 0.36, width * 0.5);
          context.lineTo(x, width * 0.68);
          context.lineTo(x - step * 0.36, width * 0.5);
          context.closePath();
          context.fill();
        }
      } else if (frameId === "pebbles") {
        // Pebbles pressed into sand
        for (let x = 6, k = 0; x < length; x += width * 0.3, k++) {
          for (let row = 0; row < 3; row++) {
            context.fillStyle = ["#f4efe4", "#a89a84", "#c9b99c", "#8a7a62"][
              (k * 3 + row * 5) % 4
            ] as string;
            context.beginPath();
            context.ellipse(
              x + ((k * 7 + row * 3) % 5) - 2,
              width * (0.2 + row * 0.3) + ((k * 5 + row) % 4) - 2,
              width * 0.13,
              width * 0.1,
              (k + row) * 0.9,
              0,
              7,
            );
            context.fill();
          }
        }
      } else {
        // Painted tiles: a pale tile with a star, then a plain terracotta one
        const step = width;
        for (let x = 0, k = 0; x < length; x += step, k++) {
          if (k % 2) continue;
          context.fillStyle = art.line;
          context.fillRect(x + 3, 3, step - 6, width - 6);
          context.save();
          context.translate(x + step / 2, width / 2);
          for (let p = 0; p < 8; p++) {
            context.rotate(Math.PI / 4);
            context.fillStyle = p % 2 ? "#1f6f78" : "#f2b441";
            context.beginPath();
            context.moveTo(0, 0);
            context.lineTo(step * 0.1, -step * 0.2);
            context.lineTo(0, -step * 0.38);
            context.lineTo(-step * 0.1, -step * 0.2);
            context.closePath();
            context.fill();
          }
          context.restore();
        }
      }
    },
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "tiles";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.95,
  });
  const kit = createPieceKit<CactusPalette>(context, {
    id: "cactus",
    atlas: atlasTexture([
      ribPicture,
      pearPicture,
      blossomPicture,
      ribbedPicture(12, 8),
    ]),
    pictures: 4,
    shapes: [domeShape(0.2, 5)],
    lift: 4,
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
  const flesh = standard(0x4a_8a_3a, { roughness: 0.85, envMapIntensity: 0.3 });
  const clay = standard(0xc8_6a_42, { roughness: 0.85 });
  const grit = standard(0xd8_c8_a8, { roughness: 1, flatShading: true });
  const stone = standard(0xb8_ae_9c, { roughness: 0.95, flatShading: true });
  const wood = standard(0x9a_6a_40, { roughness: 0.8 });
  const glaze = standard(0x2a_7a_8a, { roughness: 0.3 });
  const cream = standard(0xf6_ee_dc, { roughness: 0.7 });
  const tin = standard(0xb8_c0_c4, { roughness: 0.35, metalness: 0.6 });
  const side = standard(0xf2_ec_dc, { roughness: 0.95 });
  const trim = standard(0x8a_32_08, { roughness: 0.6 });

  /** A terracotta pot `r` wide at its rim and `high`, grit to its brim; returns where the plant starts */
  const pot = (
    to: THREE.Object3D,
    x: number,
    z: number,
    r: number,
    high: number,
    material: THREE.Material = clay,
  ) => {
    part(
      to,
      new THREE.CylinderGeometry(r, r * 0.68, high, 20),
      material,
      x,
      high / 2,
      z,
    );
    part(
      to,
      new THREE.CylinderGeometry(r * 1.1, r * 1.1, high * 0.2, 20),
      material,
      x,
      high * 0.9,
      z,
    );
    part(
      to,
      new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.1, 16),
      grit,
      x,
      high + 0.02,
      z,
    );
    return high;
  };

  const onHero = garden.wanted(0.7, 400);
  const dense = Math.min(1.5, Math.max(1, onHero / 430));
  /** A column of ribs from `y0` to `y1`, `r` thick, rounded at its top, flowers round its crown */
  const column = (
    x: number,
    z: number,
    y0: number,
    y1: number,
    r: number,
    crown: number,
  ) => {
    part(
      frame,
      new THREE.CylinderGeometry(r * 0.9, r * 0.9, y1 - y0, 14),
      flesh,
      x,
      (y0 + y1) / 2,
      z,
    );
    part(frame, new THREE.SphereGeometry(r * 0.9, 14, 8), flesh, x, y1, z);
    const long = r * 1.9;
    const around = Math.round((r > 1.5 ? 10 : 8) * dense);
    const rows = Math.max(2, Math.round((y1 - y0) / (long * 0.52)));
    for (let row = 0; row < rows; row++) {
      const y = y0 + ((row + 0.5) / rows) * (y1 - y0);
      for (let k = 0; k < around; k++) {
        const a = (k / around) * Math.PI * 2;
        garden.piece(
          [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
          [Math.cos(a), 0.04, Math.sin(a)],
          long,
          { picture: RIB, colour: (k + row) % 3 === 0 ? 1 : 0, shape: 0 },
          0,
        );
      }
    }
    // The rounded top, and flowers round it
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2 + 0.3;
      garden.piece(
        [x + Math.cos(a) * r * 0.62, y1 + r * 0.52, z + Math.sin(a) * r * 0.62],
        [Math.cos(a) * 0.8, 0.9, Math.sin(a) * 0.8],
        long * 0.8,
        { picture: RIB, colour: k % 2, shape: 0 },
        0,
      );
    }
    for (let k = 0; k < crown; k++) {
      const a = (k / crown) * Math.PI * 2 + x;
      garden.piece(
        [x + Math.cos(a) * r * 0.7, y1 + r * 0.9, z + Math.sin(a) * r * 0.7],
        [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5 + 0.3],
        Math.min(1.9, r * 1.05),
        { picture: FLOWER, colour: 3 + (k % 2), shape: 0 },
      );
    }
  };

  // ---- The saguaro in its bowl
  const [tx, tz] = TALL.at;
  part(
    frame,
    new THREE.CylinderGeometry(5, 3.6, TALL.bowl, 28),
    clay,
    tx,
    TALL.bowl / 2,
    tz,
  );
  part(
    frame,
    new THREE.CylinderGeometry(5.3, 5.3, 0.4, 28),
    clay,
    tx,
    TALL.bowl - 0.1,
    tz,
  );
  part(
    frame,
    new THREE.CylinderGeometry(4.8, 4.8, 0.1, 24),
    grit,
    tx,
    TALL.bowl + 0.12,
    tz,
  );
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + 0.2;
    part(
      frame,
      new THREE.IcosahedronGeometry(0.5 + (k % 3) * 0.16, 0),
      stone,
      tx + Math.cos(a) * 3.6,
      TALL.bowl + 0.3,
      tz + Math.sin(a) * 3.5,
    ).scale.y = 0.6;
  }
  column(tx, tz, TALL.bowl, TALL.high, TALL.r, 9);
  for (const [dx, dz, from, out, to, r] of ARMS) {
    const far = TALL.r + out;
    const ex = tx + dx * far;
    const ez = tz + dz * far;
    limb(
      flesh,
      v(tx + dx * TALL.r * 0.5, from, tz + dz * TALL.r * 0.5),
      v(ex, from + 0.5, ez),
      r * 0.92,
      r * 0.9,
    );
    // Ribs along the elbow
    for (let k = 0; k < 4; k++) {
      const t = 0.3 + k * 0.2;
      for (const turn of [-1, 0, 1]) {
        garden.piece(
          [
            tx + dx * far * t - dz * turn * r * 0.7,
            from + 0.3 * t + (turn ? 0.3 : r),
            tz + dz * far * t + dx * turn * r * 0.7 + (turn ? 0 : 0),
          ],
          [-dz * turn, turn ? 0.5 : 1, dx * turn + 0.2],
          r * 1.5,
          { picture: RIB, colour: k % 2, shape: 0 },
          1.57 + (dz ? 1.57 : 0),
        );
      }
    }
    column(ex, ez, from + 0.4, to, r, 6);
  }

  // ---- Barrel cacti in their pots: ribs from crown to rim, a ring of flowers on top
  for (const [b, [x, z, wide, round]] of BARRELS.entries()) {
    const high = pot(frame, x, z, wide, wide * 1.05);
    const y = high + round * 0.72;
    part(
      frame,
      new THREE.SphereGeometry(round * 0.93, 16, 12),
      flesh,
      x,
      y,
      z,
    ).scale.y = 0.9;
    // Ribs down its meridians, three to each
    const ribs = Math.round(12 * dense);
    for (const [tier, lat] of [0.95, 0.3, -0.36].entries()) {
      for (let k = 0; k < ribs; k++) {
        if (tier === 0 && k % 2) continue;
        const a = (k / ribs) * Math.PI * 2;
        const flat = Math.cos(lat);
        garden.piece(
          [
            x + Math.cos(a) * flat * round,
            y + Math.sin(lat) * round * 0.9,
            z + Math.sin(a) * flat * round,
          ],
          [Math.cos(a) * flat, Math.sin(lat), Math.sin(a) * flat],
          round * (tier === 0 ? 0.8 : 0.98),
          { picture: RIB, colour: k % 3 === 0 ? 1 : 0, shape: 0 },
          0,
        );
      }
    }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + b;
      garden.piece(
        [
          x + Math.cos(a) * round * 0.34,
          y + round * 0.9,
          z + Math.sin(a) * round * 0.34,
        ],
        [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5 + 0.3],
        Math.min(1.8, round * 0.7),
        { picture: FLOWER, colour: 3 + ((k + b) % 2), shape: 0 },
      );
    }
  }

  // ---- Prickly pears: pad on pad, facing you, a flower on the top ones
  for (const [p, [x, z, wide, pads, first]] of PEARS.entries()) {
    const high = pot(frame, x, z, wide, wide * 1.1);
    const grown: {
      lean: number;
      size: number;
      x: number;
      y: number;
      z: number;
    }[] = [{ x, y: high + first * 0.4, z, lean: p ? 0.2 : -0.15, size: first }];
    const count = Math.round(pads * dense);
    for (let k = 1; k < count; k++) {
      const parent = grown[Math.floor((k - 1) / 2)] as (typeof grown)[number];
      const lean = parent.lean + (k % 2 ? -0.7 : 0.6) + (rand() - 0.5) * 0.3;
      const size = Math.max(1.5, parent.size * 0.86);
      grown.push({
        x: parent.x + Math.sin(lean) * parent.size * 0.62,
        y: parent.y + Math.cos(lean) * parent.size * 0.62,
        z: parent.z + (k % 3) * 0.3 - 0.2,
        lean,
        size,
      });
    }
    for (const [k, one] of grown.entries()) {
      garden.piece(
        [one.x, one.y, one.z],
        [Math.sin(one.lean) * 0.3 + (k % 2 ? 0.3 : -0.3), 0.2, 1],
        one.size,
        { picture: PEAR, colour: k % 3 === 0 ? 0 : 2, shape: 0 },
        -one.lean,
      );
      if (k >= count / 2) {
        garden.piece(
          [
            one.x + Math.sin(one.lean) * one.size * 0.5,
            one.y + Math.cos(one.lean) * one.size * 0.5,
            one.z + 0.3,
          ],
          [Math.sin(one.lean), 0.6, 1],
          1.3,
          { picture: FLOWER, colour: 3 + (k % 2), shape: 0 },
        );
      }
    }
  }

  // ---- Flowers, pads and small round cacti over the sand, as many as the code still needs
  strewToFill(
    kit,
    5.8 * u,
    [
      ...PROPS,
      ...BARRELS.map(
        ([x, z, r]) => [Math.atan2(-x, z), Math.hypot(x, z), r + 0.6] as const,
      ),
      ...PEARS.map(
        ([x, z, r]) => [Math.atan2(-x, z), Math.hypot(x, z), r + 0.6] as const,
      ),
    ],
    1.7 * u,
    () => {
      const kind = rand();
      if (kind < 0.36) return { picture: BARREL, colour: rand() < 0.5 ? 0 : 1 };
      if (kind < 0.62) return { picture: PEAR, colour: 2 };
      if (kind < 0.9)
        return { picture: FLOWER, colour: 3 + (rand() < 0.5 ? 0 : 1) };
      return { picture: RIB, colour: 0 };
    },
  );

  // ---- Glossy buds and fruit up the saguaro and its arms
  kit.hang((i, radius) => {
    const arm = i % 4;
    const a = i * 2.399_96;
    if (arm === 3) {
      return v(
        tx + Math.cos(a) * (TALL.r + 0.2),
        4 + ((i * 0.37) % 1) * 15,
        tz + Math.sin(a) * (TALL.r + 0.2),
      )
        .applyMatrix4(frame.matrix)
        .add(v(0, radius, 0));
    }
    const [dx, dz, from, out, to, r] = ARMS[arm] as (typeof ARMS)[number];
    return v(
      tx + dx * (TALL.r + out) + Math.cos(a) * (r + 0.2),
      from + 1 + ((i * 0.41) % 1) * (to - from),
      tz + dz * (TALL.r + out) + Math.sin(a) * (r + 0.2),
    )
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  // ---- A stack of pots, a trowel and a watering can
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.4, 1.2);
    pot(set, -0.8, 0, 1.5, 1.7);
    for (let k = 0; k < 3; k++) {
      const one = part(
        set,
        new THREE.CylinderGeometry(1.1, 0.8, 1.2, 16),
        clay,
        1.6 + k * 0.72,
        1.1,
        0.4,
      );
      one.rotation.z = -Math.PI / 2 + 0.16;
    }
    part(
      set,
      new THREE.CylinderGeometry(0.8, 0.8, 1.7, 14),
      tin,
      -0.6,
      0.85,
      2.3,
    );
    const spout = part(
      set,
      new THREE.CylinderGeometry(0.12, 0.2, 1.9, 8),
      tin,
      0.7,
      1.3,
      2.3,
    );
    spout.rotation.z = -0.9;
    part(
      set,
      new THREE.TorusGeometry(0.6, 0.09, 6, 14, Math.PI),
      tin,
      -1.3,
      1.1,
      2.3,
    ).rotation.z = Math.PI / 2;
    // A little round cactus in the standing pot
    part(
      set,
      new THREE.SphereGeometry(1.05, 12, 10),
      flesh,
      -0.8,
      2.4,
      0,
    ).scale.y = 0.86;
    part(set, new THREE.SphereGeometry(0.3, 8, 6), glaze, -0.8, 3.3, 0);
  }
  // ---- A shelf of small cacti
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 3.45, 1.2);
    for (const x of [-2.2, 2.2]) {
      box(set, wood, 0.24, 4.6, 0.24, x, 0, -0.7);
      box(set, wood, 0.24, 2.3, 0.24, x, 0, 0.9);
    }
    box(set, wood, 4.9, 0.2, 1.3, 0, 4.3, -0.5);
    box(set, wood, 4.9, 0.2, 1.5, 0, 2.2, 0.4);
    for (const [k, [x, y, z]] of (
      [
        [-1.5, 4.5, -0.5],
        [0, 4.5, -0.5],
        [1.5, 4.5, -0.5],
        [-1.2, 2.4, 0.4],
        [0.9, 2.4, 0.4],
      ] as const
    ).entries()) {
      const small = new THREE.Group();
      small.position.set(x, y, z);
      set.add(small);
      pot(small, 0, 0, 0.56, 0.7, k % 2 ? glaze : clay);
      if (k % 3 === 0) {
        part(
          small,
          new THREE.CapsuleGeometry(0.3, 0.9, 3, 8),
          flesh,
          0,
          1.4,
          0,
        );
      } else {
        part(small, new THREE.SphereGeometry(0.52, 10, 8), flesh, 0, 1.1, 0);
      }
      part(
        small,
        new THREE.SphereGeometry(0.16, 6, 5),
        k % 2 ? cream : glaze,
        0.1,
        k % 3 === 0 ? 2.1 : 1.6,
        0.1,
      );
    }
  }
  // ---- An aloe in a glazed pot by the rocks
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.2, 1.15);
    pot(set, 0, 0, 1.4, 1.5, glaze);
    for (let k = 0; k < 11; k++) {
      const a = k * 2.399_96;
      const out = 0.5 + (k / 11) * 0.7;
      const leaf = part(
        set,
        new THREE.ConeGeometry(0.34, 2.9 - out, 5),
        flesh,
        Math.cos(a) * out * 0.7,
        2.5,
        Math.sin(a) * out * 0.7,
      );
      leaf.rotation.set(Math.sin(a) * out * 0.7, 0, -Math.cos(a) * out * 0.7);
    }
    part(
      set,
      new THREE.IcosahedronGeometry(1, 0),
      stone,
      2.3,
      0.5,
      0.6,
    ).scale.y = 0.7;
    part(
      set,
      new THREE.IcosahedronGeometry(0.7, 0),
      stone,
      -2.1,
      0.36,
      0.9,
    ).scale.y = 0.7;
  }

  // ---- The finder eyes: a small dark cactus inside each square of flowers
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.CylinderGeometry(1.3, 1, 0.8, 14),
      kit.eyeDark[1],
      0,
      0.4,
      0,
    );
    part(
      to,
      new THREE.SphereGeometry(1.1, 14, 10),
      kit.eyeDark[0],
      0,
      1.3,
      0,
    ).scale.y = 0.9;
    part(to, new THREE.SphereGeometry(0.3, 8, 6), kit.eyeDark[1], 0, 2.3, 0);
  });

  // ---- The frame's things on the painted band
  if (frameId === "blanket") {
    atCorners(kit, (to) => {
      // A tassel
      part(to, new THREE.SphereGeometry(0.44, 10, 8), cream, 0, 0.44, 0);
      part(
        to,
        new THREE.ConeGeometry(0.5, 0.9, 10),
        cream,
        0,
        0.3,
        0.7,
      ).rotation.x = Math.PI / 2;
    });
  } else if (frameId === "pebbles") {
    alongBand(
      kit,
      new THREE.IcosahedronGeometry(0.3, 0),
      [stone, cream, grit],
      {
        step: 1.1,
        inset: 0.5,
        y: 0.12,
        scale: [1, 0.6, 1],
      },
    );
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.IcosahedronGeometry(0.8, 0),
        stone,
        0,
        0.36,
        0,
      ).scale.y = 0.6;
    });
  } else {
    bandRails(kit, cream, [0.03, 0.97], 0.12);
    atCorners(kit, (to) => {
      pot(to, 0, 0, 0.7, 0.8);
      part(to, new THREE.SphereGeometry(0.56, 10, 8), flesh, 0, 1.2, 0);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (TALL.high + 3.4) * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? BARREL : FLOWER,
      colour: (cell.x + cell.y) % 2 ? 0 : 3,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      clay.color.setHex(p.pot);
      trim.color.setHex(p.trim);
      flesh.color.setHex(p.darks[0] as number).multiplyScalar(2.3);
      garden.tint(p.darks, 2.3);
    },
    onLight(_light, _time, left) {
      garden.fade(left);
    },
  });
}

export const cactus: SceneDefinition = gardenScene(
  "cactus",
  0xfd_f9_f0,
  build,
  {
    sun: 0xff_ee_cc,
    elevation: 44,
  },
);

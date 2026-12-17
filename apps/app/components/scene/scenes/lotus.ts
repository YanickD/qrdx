import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  CURL,
  type Painter,
  strewToFill,
} from "./food-kit";
import {
  createGarden,
  gardenFloor,
  gardenScene,
  koiPicture,
  lotusPicture,
  padPicture,
  paintShade,
} from "./garden-kit";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  glossy,
  type KitPalette,
  reliefShape,
  standard,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Lotus pond: tall lotus in bloom over a round pond, their big leaves held
 * up on stalks, lily pads and koi on the water, reeds behind and a small
 * stone bridge over one corner; a stone lantern, a heron and a turtle on
 * the bank. At each finder eye a dark bud in a square of pads.
 *
 * At an angle the pond is free of the code. Every petal, pad, flower and
 * koi has a second pose flat inside one dark module and flies there as the
 * scene turns to face you (piece-kit.ts).
 */

interface LotusPalette extends KitPalette {
  /** The floor's tint (light) */
  floor: number;
  trim: number;
  /** The pond's water */
  water: number;
}

// darks: petal, a second petal, pad, a second pad, koi
const PALETTES: Record<string, LotusPalette> = {
  mixed: {
    darks: [0x80_14_4a, 0x8a_1a_3a, 0x1c_48_26, 0x12_44_3a, 0x8a_32_08],
    pales: [0xff_dc_e8, 0xd4_f0_dc, 0xff_f0_c8],
    lights: [0xf8_b4_d0, 0xa8_e0_c8, 0xf6_d8_8a, 0xf8_c0_98],
    floor: 0xf8_fb_f8,
    water: 0x7a_c4_c8,
    trim: 0x12_44_3a,
  },
  rose: {
    darks: [0x80_14_4a, 0x84_1a_56, 0x8a_1a_3a, 0x6a_10_3a, 0x7a_1a_66],
    pales: [0xff_dc_e8, 0xff_e8_ee, 0xf8_e0_f4],
    lights: [0xf8_b4_d0, 0xf8_c4_d8, 0xf0_c0_e8, 0xf6_d8_c8],
    floor: 0xfd_f8_fa,
    water: 0x8a_c0_d0,
    trim: 0x80_14_4a,
  },
  violet: {
    darks: [0x4a_1a_5e, 0x3a_1a_6a, 0x12_44_3a, 0x1a_30_5a, 0x5a_14_4a],
    pales: [0xec_dc_f8, 0xd4_ec_ec, 0xf8_e8_f8],
    lights: [0xd8_b8_f0, 0xa8_d8_e0, 0xe8_c0_f0, 0xc0_c8_f4],
    floor: 0xf9_f7_fd,
    water: 0x8a_a8_d8,
    trim: 0x4a_1a_5e,
  },
  gold: {
    darks: [0x62_42_00, 0x6a_46_00, 0x2c_52_14, 0x3c_4e_10, 0x8a_32_08],
    pales: [0xff_f0_b8, 0xe4_f0_c4, 0xff_f8_dc],
    lights: [0xf6_d0_4e, 0xc4_e6_a8, 0xf6_d8_8a, 0xf4_b8_6a],
    floor: 0xfd_fb_f0,
    water: 0x8a_c8_b0,
    trim: 0x6b_4a_00,
  },
  jade: {
    darks: [0x12_44_3a, 0x0e_4a_4a, 0x1c_48_26, 0x2c_52_14, 0x10_3a_50],
    pales: [0xd0_f0_e4, 0xdc_f4_d4, 0xff_ff_f0],
    lights: [0xa8_e0_c8, 0xc0_ea_c8, 0xb8_d8_e8, 0xf6_e8_a8],
    floor: 0xf5_fb_f7,
    water: 0x7a_c8_b8,
    trim: 0x12_44_3a,
  },
  noir: {
    darks: [0x24_1e_22, 0x1e_1c_1e, 0x1c_22_20, 0x20_26_24, 0x2a_24_20],
    pales: [0xf0_ea_ec, 0xff_ff_ff, 0xe6_ea_e8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xd8_de_dc, 0xe6_c8_70],
    floor: 0xf8_f8_f7,
    water: 0x9a_a8_aa,
    trim: 0x1e_1c_1e,
  },
};

const PETAL = 0;
const PAD = 1;
const FLOWER = 2;
const KOI = 3;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.64, 14.2, 2.6],
  [0.86, 14, 3],
  [-0.02, 14.6, 2.4],
] as const;
/** The pond: how wide, how deep (the view's frame, in u), and where its middle is. */
const POND = [10.2, 7.4] as const;
const BACK = -0.6;
const WATER = 0.42;
/** The blooms: where each opens (the view's frame, in u) and how big it is. */
const BLOOMS = [
  [0.8, 18.2, -2.6, 1.3],
  [-5.2, 14.2, -2.8, 1.08],
  [6.4, 15, -2, 1.1],
  [-1.8, 11, 0.4, 0.96],
  [3.6, 10, 1.2, 0.92],
  [-8, 9, -0.8, 0.84],
  [8.8, 8.6, 0.4, 0.82],
] as const;
/** The leaves held up on stalks: where, and which way each tips. */
const LEAVES = [
  [-2.6, 14.6, -3.4, 0.5, 0.3],
  [3.8, 13.2, -3.6, -0.4, 0.4],
  [-7.2, 10.4, -3.2, 0.6, 0.2],
  [8.6, 11.2, -3, -0.6, 0.3],
  [0.4, 12.4, -0.6, 0.1, 0.7],
  [-4.4, 8, 0.6, 0.5, 0.8],
  [6.2, 7.2, 1.6, -0.4, 0.8],
  [1, 6.6, 2.6, 0, 0.9],
  [-9, 6.2, 0.4, 0.7, 0.5],
  [-6, 5.4, 2.6, 0.3, 0.9],
  [9.4, 5.6, 1.8, -0.6, 0.6],
  [4.2, 4.6, 3.6, -0.2, 1],
] as const;
/** The bridge: its middle, how it turns, how long and how high. */
const BRIDGE = { at: [-6.4, 4.7], turn: -0.62, long: 9.8, high: 2.5 } as const;

/** A lotus petal: pointed at its tip, narrow at its foot, a crease up the middle. */
const pointedPetal: Painter = (context, { grey }) => {
  const shade = context.createLinearGradient(0, 60, 0, -60);
  shade.addColorStop(0, grey(255));
  shade.addColorStop(0.55, grey(232));
  shade.addColorStop(1, grey(150));
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(0, -62);
  context.bezierCurveTo(30, -34, 46, 14, 12, 60);
  context.lineTo(-12, 60);
  context.bezierCurveTo(-46, 14, -30, -34, 0, -62);
  context.fill();
  context.strokeStyle = grey(140, 0.5);
  context.lineWidth = 2.5;
  for (const lean of [-14, 0, 14]) {
    context.beginPath();
    context.moveTo(lean * 0.4, 54);
    context.quadraticCurveTo(lean * 1.4, 0, 0, -52);
    context.stroke();
  }
};

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  pads: { ground: "#1f6f78", line: "#bfe6c8" },
  stone: { ground: "#8f8c84", line: "#d8d4c8" },
  scales: { ground: "#e8632a", line: "#fff4e6" },
};

/** Pale ground with faint rings, the pond's bank at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ?? (FRAME_ART.pads as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fdfefd",
    edge: art.ground,
    every: 2,
    motif(context, unit, row, col) {
      if ((row * 2 + col) % 3) return;
      context.strokeStyle = "rgba(90,160,170,0.16)";
      context.lineWidth = 2;
      for (const r of [0.16, 0.3]) {
        context.beginPath();
        context.arc(0, 0, unit * r, 0, 7);
        context.stroke();
      }
    },
    middle(context) {
      paintShade(
        context,
        0,
        BACK,
        POND[0] + 3,
        POND[1] + 2.8,
        "rgba(120,170,150,0.34)",
      );
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "stone") {
        // Paving: slabs of two greys, dark joints
        const step = unit * 0.9;
        for (let x = 0, k = 0; x < length; x += step, k++) {
          context.fillStyle = k % 2 ? "#a9a69c" : "#bcb8ac";
          context.fillRect(x + 2, 3, step - 4, width - 6);
          context.fillStyle = "rgba(255,255,255,0.2)";
          context.fillRect(x + 2, 3, step - 4, 3);
        }
        context.fillStyle = "rgba(90,110,70,0.4)";
        for (let x = unit * 0.4; x < length; x += unit * 1.7) {
          context.beginPath();
          context.arc(x, width * 0.9, width * 0.14, 0, 7);
          context.fill();
        }
      } else if (frameId === "scales") {
        // A koi's scales: rows of pale arcs on orange
        context.strokeStyle = art.line;
        context.lineWidth = 2.6;
        const r = width * 0.26;
        for (let row = 0; row < 4; row++) {
          for (let x = (row % 2) * r - r; x < length + r; x += r * 2) {
            context.beginPath();
            context.arc(x, row * r * 0.94 + r * 0.2, r, 0.1, Math.PI - 0.1);
            context.stroke();
          }
        }
        context.fillStyle = "#b8431a";
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      } else {
        // Water with pads floating down it, and a flower now and then
        const water = context.createLinearGradient(0, 0, 0, width);
        water.addColorStop(0, "#1a606e");
        water.addColorStop(1, "#27808a");
        context.fillStyle = water;
        context.fillRect(0, 0, length, width);
        const step = unit * 0.72;
        for (let x = step / 2, k = 0; x < length; x += step, k++) {
          const y = width * (k % 2 ? 0.4 : 0.6);
          context.fillStyle = k % 3 ? "#9fd6a8" : art.line;
          context.beginPath();
          context.moveTo(x, y);
          context.arc(x, y, width * 0.27, k, k + Math.PI * 1.8);
          context.closePath();
          context.fill();
          if (k % 4 === 1) {
            context.fillStyle = "#f6b8d0";
            for (let p = 0; p < 6; p++) {
              context.beginPath();
              context.ellipse(
                x + Math.cos(p * 1.047) * width * 0.1,
                y + Math.sin(p * 1.047) * width * 0.1,
                width * 0.09,
                width * 0.05,
                p * 1.047,
                0,
                7,
              );
              context.fill();
            }
          }
        }
      }
    },
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "pads";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.95,
  });
  const kit = createPieceKit<LotusPalette>(context, {
    id: "lotus",
    atlas: atlasTexture([pointedPetal, padPicture, lotusPicture, koiPicture]),
    pictures: 4,
    shapes: [domeShape(0.16, 5), reliefShape(CURL, 3)],
    lift: 4.4,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.3,
    roughness: 0.55,
    floor,
    warmth: { day: 0.7, golden: 0.6, night: 0.5 },
  });
  const { part, rand, u } = kit;
  const garden = createGarden(kit);
  const { box, frame, limb, v } = garden;

  // ---- Materials
  const water = glossy(0x7a_c4_c8, { roughness: 0.12 });
  const deep = standard(0x3a_8a_92, { roughness: 0.4 });
  const stone = standard(0xb4_b0_a4, { roughness: 0.95, flatShading: true });
  const slab = standard(0xc6_c2_b6, { roughness: 0.9 });
  const moss = standard(0x6a_8a_4a, { roughness: 1 });
  const stem = standard(0x5a_9a_4a, { roughness: 0.75 });
  const seed = standard(0xe8_c4_4a, { roughness: 0.6 });
  const reed = standard(0x6a_8a_3a, { roughness: 0.85 });
  const cattail = standard(0x5a_38_20, { roughness: 0.95 });
  const white = standard(0xf8_f6_f0, { roughness: 0.7 });
  const beak = standard(0xe8_a0_2a, { roughness: 0.6 });
  const dark = standard(0x2a_2a_2a, { roughness: 0.6 });
  const shell = standard(0x4a_6a_3a, { roughness: 0.7, flatShading: true });
  const glow = standard(0xff_e0_a0, {
    emissive: 0xff_c8_6a,
    emissiveIntensity: 0.5,
    roughness: 0.6,
  });
  const side = standard(0xee_f0_ea, { roughness: 0.95 });
  const trim = standard(0x12_44_3a, { roughness: 0.6 });

  // ---- The pond: a ring of stones, the water inside it
  const rim = part(
    frame,
    new THREE.CylinderGeometry(1, 1.04, 0.5, 48),
    slab,
    0,
    0.25,
    BACK,
  );
  rim.scale.set(POND[0] + 0.7, 1, POND[1] + 0.7);
  const dip = part(
    frame,
    new THREE.CylinderGeometry(1, 1, 0.52, 48),
    deep,
    0,
    0.26,
    BACK,
  );
  dip.scale.set(POND[0] + 0.1, 1, POND[1] + 0.1);
  const pool = part(
    frame,
    new THREE.CylinderGeometry(1, 1, 0.1, 48),
    water,
    0,
    WATER,
    BACK,
  );
  pool.scale.set(POND[0], 1, POND[1]);
  for (let k = 0; k < 30; k++) {
    // Stones round the bank, mossy here and there
    const a = (k / 30) * Math.PI * 2 + 0.1;
    const r = 0.62 + ((k * 37) % 5) * 0.11;
    const rock = part(
      frame,
      new THREE.IcosahedronGeometry(r, 0),
      k % 4 === 0 ? moss : stone,
      Math.cos(a) * (POND[0] + 0.6),
      0.34,
      BACK + Math.sin(a) * (POND[1] + 0.6),
    );
    rock.scale.y = 0.62;
    rock.rotation.y = k;
  }

  // ---- The lotus: each bloom a cup of pointed petals round a seed head, on its stalk
  const onPond = garden.wanted(0.66, 330);
  const perBloom = Math.min(
    64,
    Math.max(16, Math.round((onPond * 0.62) / BLOOMS.length)),
  );
  let top = 0;
  for (const [b, [x, y, z, big]] of BLOOMS.entries()) {
    const sway = (b % 2 ? 1 : -1) * 0.5;
    garden.bough(
      stem,
      [
        v(x - sway, WATER, z + 0.2),
        v(x - sway * 0.2, y * 0.55, z + 0.1),
        v(x, y - 0.3, z),
      ],
      0.24,
      0.17,
    );
    part(
      frame,
      new THREE.CylinderGeometry(0.62 * big, 0.3 * big, 0.9 * big, 12),
      seed,
      x,
      y + 0.36 * big,
      z,
    );
    // Three rings: the inner ones stand, the outer ones open
    for (let j = 0; j < perBloom; j++) {
      const t = j / perBloom;
      const ring = t < 0.26 ? 0 : t < 0.6 ? 1 : 2;
      const tilt = [0.3, 0.72, 1.16][ring] as number;
      const long = ([2.7, 3.3, 3.7][ring] as number) * big;
      const a = j * 2.399_96 + b;
      const outX = Math.cos(a);
      const outZ = Math.sin(a);
      const reach = ([0.5, 0.56, 0.6][ring] as number) * long + 0.3 * big;
      garden.piece(
        [
          x + outX * Math.sin(tilt) * reach,
          y + Math.cos(tilt) * reach,
          z + outZ * Math.sin(tilt) * reach,
        ],
        [outX * Math.cos(tilt), -Math.sin(tilt) * 0.96, outZ * Math.cos(tilt)],
        long,
        {
          picture: PETAL,
          colour: ring === 0 ? 1 : (j + b) % 7 === 0 ? 1 : 0,
          shape: 1,
        },
        0,
      );
    }
    top = Math.max(top, y + 3.4 * big);
  }

  // ---- The big leaves held up over the water
  for (const [k, [x, y, z, tipX, tipZ]] of LEAVES.entries()) {
    limb(
      stem,
      v(x + tipX * 0.4, WATER, z),
      v(x, y - 0.2, z),
      0.2,
      0.14,
      frame,
      6,
    );
    garden.piece(
      [x, y, z],
      [tipX, 1.3, tipZ],
      4.5 - (k % 3) * 0.5,
      { picture: PAD, colour: 2 + (k % 2), shape: 0 },
      k * 1.3,
    );
  }

  // ---- On the water: lily pads, their flowers, and koi under the bridge and round the stalks
  const afloat = Math.max(40, Math.round(onPond * 0.38) - LEAVES.length);
  for (let k = 0; k < afloat; k++) {
    const a = k * 2.399_96 + 0.5;
    const far = Math.sqrt((k + 0.6) / afloat) * 0.92;
    const x = Math.cos(a) * far * POND[0];
    const z = BACK + Math.sin(a) * far * POND[1];
    const kind = k % 5;
    const size =
      Math.min(2.5, Math.max(1.1, 13 / Math.sqrt(afloat))) *
      (0.85 + rand() * 0.3);
    garden.piece(
      [x, WATER + 0.12 + (kind === 2 ? 0.16 : 0), z],
      [(rand() - 0.5) * 0.1, 1, (rand() - 0.5) * 0.1 + 0.05],
      kind === 2 ? size * 0.9 : size,
      kind === 2
        ? { picture: FLOWER, colour: k % 2, shape: 0 }
        : kind === 4
          ? { picture: KOI, colour: 4, shape: 0 }
          : { picture: PAD, colour: 2 + (k % 2), shape: 0 },
      rand() * 6,
    );
  }

  // ---- Reeds and cattails behind
  for (let k = 0; k < 16; k++) {
    const a = Math.PI * (1.08 + (k / 15) * 0.84);
    const x = Math.cos(a) * (POND[0] - 0.5) + (rand() - 0.5);
    const z = BACK + Math.sin(a) * (POND[1] - 0.5);
    const tall = 5.4 + ((k * 53) % 7) * 0.72;
    const lean = (rand() - 0.5) * 1.6;
    limb(reed, v(x, WATER, z), v(x + lean, tall, z), 0.11, 0.07, frame, 5);
    if (k % 2 === 0) {
      const head = part(
        frame,
        new THREE.CapsuleGeometry(0.24, 1.3, 3, 8),
        cattail,
        x + lean,
        tall,
        z,
      );
      head.rotation.z = -lean / tall;
    }
  }

  // ---- The stone bridge over one corner
  {
    const set = new THREE.Group();
    set.position.set(BRIDGE.at[0], 0.3, BRIDGE.at[1]);
    set.rotation.y = BRIDGE.turn;
    frame.add(set);
    const N = 11;
    const rise = (t: number) => BRIDGE.high * (1 - (2 * t) ** 2);
    for (let k = 0; k < N; k++) {
      const t = (k + 0.5) / N - 0.5;
      const step = part(
        set,
        new THREE.BoxGeometry((BRIDGE.long / N) * 1.16, 0.6, 2.9),
        k % 2 ? slab : stone,
        t * BRIDGE.long,
        rise(t) + 0.1,
        0,
      );
      step.rotation.z = Math.atan((-8 * t * BRIDGE.high) / BRIDGE.long);
    }
    for (const z of [-1.36, 1.36]) {
      let last: THREE.Vector3 | undefined;
      for (let k = 0; k <= 4; k++) {
        const t = k / 4 - 0.5;
        const at = v(t * BRIDGE.long * 0.96, rise(t * 0.96) + 0.4, z);
        box(set, slab, 0.4, 1.5, 0.4, at.x, at.y, at.z);
        part(
          set,
          new THREE.SphereGeometry(0.3, 8, 6),
          stone,
          at.x,
          at.y + 1.66,
          at.z,
        );
        const hand = v(at.x, at.y + 1.1, at.z);
        if (last) limb(slab, last, hand, 0.14, 0.14, set, 6);
        last = hand;
      }
    }
    for (const end of [-1, 1]) {
      // A footing at each bank
      box(set, stone, 1.3, 0.8, 3.3, end * (BRIDGE.long / 2 + 0.1), -0.2, 0);
    }
  }

  // ---- Fallen petals, pads and flowers over the bank, as many as the code still needs
  strewToFill(kit, (POND[0] + 0.4) * u, PROPS, 1.7 * u, () => {
    const kind = rand();
    if (kind < 0.36)
      return { picture: PETAL, colour: rand() < 0.5 ? 0 : 1, shape: 1 };
    if (kind < 0.66)
      return { picture: PAD, colour: 2 + (rand() < 0.5 ? 0 : 1) };
    if (kind < 0.88) return { picture: FLOWER, colour: rand() < 0.5 ? 0 : 1 };
    return { picture: PETAL, colour: 1, shape: 1 };
  });

  // ---- Glossy dew on the leaves, floats and buds on the water
  kit.hang((i, radius) => {
    if (i % 3 === 0) {
      // Dew on the big leaves
      const [x, y, z] = LEAVES[
        ((i / 3) % LEAVES.length) | 0
      ] as (typeof LEAVES)[number];
      return v(x + ((i * 0.37) % 1) - 0.5, y + 0.3, z + ((i * 0.61) % 1) - 0.2)
        .applyMatrix4(frame.matrix)
        .add(v(0, radius, 0));
    }
    // Floats and buds on the water
    const a = i * 2.399_96 + 0.9;
    const far = 0.3 + ((i * 0.37) % 1) * 0.62;
    return v(
      Math.cos(a) * far * POND[0],
      WATER + 0.1,
      BACK + Math.sin(a) * far * POND[1],
    )
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  // ---- A stone lantern on the bank
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.3, 1.2);
    part(set, new THREE.CylinderGeometry(1.5, 1.7, 0.5, 6), stone, 0, 0.25, 0);
    part(set, new THREE.CylinderGeometry(0.46, 0.6, 2.6, 8), slab, 0, 1.8, 0);
    part(set, new THREE.CylinderGeometry(1.3, 0.7, 0.5, 6), stone, 0, 3.3, 0);
    box(set, glow, 1.2, 1.3, 1.2, 0, 3.55, 0);
    for (const [x, z] of [
      [0.66, 0.66],
      [-0.66, 0.66],
      [0.66, -0.66],
      [-0.66, -0.66],
    ] as const) {
      box(set, slab, 0.22, 1.3, 0.22, x, 3.55, z);
    }
    part(set, new THREE.ConeGeometry(2, 1.2, 6), stone, 0, 5.44, 0);
    part(set, new THREE.SphereGeometry(0.32, 8, 6), slab, 0, 6.2, 0);
    part(
      set,
      new THREE.SphereGeometry(0.9, 8, 6),
      moss,
      1.5,
      0.2,
      0.9,
    ).scale.y = 0.5;
  }
  // ---- A heron among reeds
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.47, 1.2);
    for (const z of [-0.3, 0.3]) {
      part(
        set,
        new THREE.CylinderGeometry(0.06, 0.06, 3.2, 5),
        beak,
        0.1,
        1.6,
        z,
      );
    }
    part(
      set,
      new THREE.SphereGeometry(1.1, 14, 10),
      white,
      0,
      3.7,
      0,
    ).scale.set(1.5, 0.9, 0.8);
    const tail = part(
      set,
      new THREE.ConeGeometry(0.5, 1.6, 6),
      white,
      -1.9,
      3.5,
      0,
    );
    tail.rotation.z = Math.PI / 2 + 0.3;
    garden.bough(
      white,
      [v(1.2, 4, 0), v(1.9, 5.2, 0), v(1.5, 6.3, 0), v(2, 7.2, 0)],
      0.3,
      0.2,
      set,
    );
    part(set, new THREE.SphereGeometry(0.42, 10, 8), white, 2.1, 7.3, 0);
    const bill = part(
      set,
      new THREE.ConeGeometry(0.14, 1.5, 6),
      beak,
      3.1,
      7.16,
      0,
    );
    bill.rotation.z = -Math.PI / 2 - 0.1;
    part(set, new THREE.SphereGeometry(0.07, 6, 5), dark, 2.3, 7.42, 0.36);
    const crest = part(
      set,
      new THREE.ConeGeometry(0.08, 1, 4),
      dark,
      1.5,
      7.5,
      0,
    );
    crest.rotation.z = Math.PI / 2 + 0.4;
    for (let k = 0; k < 7; k++) {
      const x = -2.6 + (k % 4) * 0.5;
      const z = 1.5 + (k % 3) * 0.45;
      limb(
        reed,
        v(x, 0, z),
        v(x + (k % 3) * 0.3 - 0.3, 3.6 + (k % 3), z),
        0.1,
        0.06,
        set,
        5,
      );
      if (k % 2) {
        part(
          set,
          new THREE.CapsuleGeometry(0.2, 1, 3, 8),
          cattail,
          x + (k % 3) * 0.3 - 0.3,
          3.6 + (k % 3),
          z,
        );
      }
    }
  }
  // ---- A turtle sunning itself on a rock
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.3, 1.2);
    const rock = part(
      set,
      new THREE.IcosahedronGeometry(1.9, 1),
      stone,
      0,
      0.5,
      0,
    );
    rock.scale.set(1.2, 0.5, 0.95);
    part(
      set,
      new THREE.SphereGeometry(0.9, 8, 6),
      stone,
      -2,
      0.3,
      0.8,
    ).scale.y = 0.6;
    part(
      set,
      new THREE.IcosahedronGeometry(0.95, 1),
      shell,
      0.2,
      1.5,
      0,
    ).scale.set(1.1, 0.62, 0.95);
    part(set, new THREE.SphereGeometry(0.34, 10, 8), moss, 1.34, 1.56, 0);
    for (const [x, z] of [
      [0.9, 0.8],
      [0.9, -0.8],
      [-0.5, 0.86],
      [-0.5, -0.86],
    ] as const) {
      part(
        set,
        new THREE.SphereGeometry(0.24, 8, 6),
        moss,
        x,
        1.24,
        z,
      ).scale.y = 0.6;
    }
    part(set, new THREE.SphereGeometry(0.05, 5, 4), dark, 1.56, 1.66, 0.2);
  }

  // ---- The finder eyes: a dark bud inside each square of pads
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.SphereGeometry(1.05, 14, 10),
      kit.eyeDark[0],
      0,
      0.9,
      0,
    ).scale.set(1, 1.15, 1);
    part(to, new THREE.ConeGeometry(0.74, 1.1, 14), kit.eyeDark[1], 0, 2.2, 0);
    part(
      to,
      new THREE.CylinderGeometry(1.4, 1.4, 0.16, 18),
      kit.eyeDark[1],
      0,
      0.08,
      0,
    );
  });

  // ---- The frame's things on the painted band
  if (frameId === "stone") {
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.IcosahedronGeometry(0.86, 0),
        stone,
        0,
        0.4,
        0,
      ).scale.y = 0.7;
      part(
        to,
        new THREE.SphereGeometry(0.4, 8, 6),
        moss,
        0.3,
        0.8,
        0.2,
      ).scale.y = 0.5;
    });
  } else if (frameId === "scales") {
    bandRails(kit, white, [0.05, 0.95], 0.14);
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.SphereGeometry(0.72, 12, 8),
        white,
        0,
        0.36,
        0,
      ).scale.y = 0.5;
      part(to, new THREE.SphereGeometry(0.4, 10, 8), beak, 0, 0.58, 0).scale.y =
        0.5;
    });
  } else {
    alongBand(kit, new THREE.SphereGeometry(0.17, 8, 6), [white], {
      step: 0.9,
      inset: 0.06,
      y: 0.08,
      scale: [1, 0.5, 1],
    });
    atCorners(kit, (to) => {
      // A bud on a pad
      part(
        to,
        new THREE.CylinderGeometry(0.95, 0.95, 0.1, 18),
        moss,
        0,
        0.05,
        0,
      );
      part(to, new THREE.SphereGeometry(0.42, 10, 8), seed, 0, 0.5, 0).scale.y =
        1.3;
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (top + 0.6) * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? PAD : FLOWER,
      colour: (cell.x + cell.y) % 2 ? 2 : 0,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      water.color.setHex(p.water);
      deep.color.setHex(p.water).multiplyScalar(0.5);
      trim.color.setHex(p.trim);
    },
    onLight(light) {
      glow.emissiveIntensity = light === "night" ? 2.4 : 0.5;
    },
  });
}

export const lotus: SceneDefinition = gardenScene("lotus", 0xf8_fb_f8, build, {
  sun: 0xff_f2_e2,
  sky: 0xdc_ec_f0,
  elevation: 46,
});

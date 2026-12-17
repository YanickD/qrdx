import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  bowl,
  CURL,
  leafPicture,
  petalPicture,
  strewToFill,
} from "./food-kit";
import {
  barkTexture,
  blossomPicture,
  createGarden,
  gardenFloor,
  gardenScene,
  paintShade,
} from "./garden-kit";
import { paintTexture } from "./parts";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  halos,
  type KitPalette,
  reliefShape,
  standard,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Spring blossom: a cherry tree in full bloom, paper lanterns in its
 * boughs, petals drifting down over a picnic rug with its basket and tea, a
 * crate of tulips and a paper parasol. At each finder eye a dark bud in a
 * square of blossom.
 *
 * At an angle the tree is free of the code. Every blossom, petal and
 * cluster of new leaves has a second pose flat inside one dark module and
 * flies there as the scene turns to face you (piece-kit.ts).
 */

interface BlossomPalette extends KitPalette {
  /** The ground's tint (light) */
  floor: number;
  /** The paper parasol and the lanterns */
  paper: number;
  /** The rug's stripes */
  rug: number;
  trim: number;
}

// darks: blossom, a deeper blossom, petal, new leaf, a second leaf
const PALETTES: Record<string, BlossomPalette> = {
  mixed: {
    darks: [0x80_14_4a, 0x8a_1a_3a, 0x6a_10_3a, 0x2c_52_14, 0x1c_48_26],
    pales: [0xff_d4_e4, 0xff_e6_ee, 0xff_f4_f6],
    lights: [0xf8_b4_d0, 0xf8_c8_dc, 0xf6_d8_8a, 0xc4_e6_a8],
    floor: 0xfd_f8_f9,
    paper: 0xe8_3a_5a,
    rug: 0xd8_3a_4a,
    trim: 0x80_14_4a,
  },
  sakura: {
    darks: [0x80_14_4a, 0x84_1a_56, 0x8a_1a_3a, 0x7a_1a_66, 0x6a_10_3a],
    pales: [0xff_d4_e4, 0xff_e2_ea, 0xf6_d8_f0],
    lights: [0xf8_b4_d0, 0xf8_c8_dc, 0xee_c0_ec, 0xf8_c0_c8],
    floor: 0xfd_f7_f9,
    paper: 0xf0_6a_9a,
    rug: 0xe8_5a_8a,
    trim: 0x80_14_4a,
  },
  plum: {
    darks: [0x4a_1a_5e, 0x5a_14_4a, 0x3a_1a_6a, 0x6a_10_3a, 0x2a_2a_66],
    pales: [0xe8_d8_f6, 0xf4_e0_f4, 0xff_f0_fa],
    lights: [0xd8_c0_f0, 0xee_c0_ec, 0xc8_c8_f4, 0xf0_c0_e0],
    floor: 0xfa_f6_fc,
    paper: 0x8a_4a_c8,
    rug: 0x7a_4a_b8,
    trim: 0x4a_1a_5e,
  },
  peach: {
    darks: [0x8a_32_08, 0x8a_1e_10, 0x7a_2a_1c, 0x6a_30_10, 0x3c_4e_10],
    pales: [0xff_dc_c8, 0xff_e8_d8, 0xff_f0_d0],
    lights: [0xf8_c0_a8, 0xf8_b0_98, 0xf6_d8_8a, 0xf4_c8_a0],
    floor: 0xfe_f8_f2,
    paper: 0xf0_7a_4a,
    rug: 0xe8_6a_3a,
    trim: 0x8a_32_08,
  },
  leaf: {
    darks: [0x2c_52_14, 0x1c_48_26, 0x3c_4e_10, 0x12_44_3a, 0x4a_4a_0c],
    pales: [0xe0_f0_c0, 0xd0_ee_d0, 0xff_ff_f0],
    lights: [0xc4_e6_a8, 0xdc_ea_98, 0xf8_c8_dc, 0xc0_ea_c8],
    floor: 0xf8_fb_f2,
    paper: 0xf0_b8_d0,
    rug: 0x4a_9a_5a,
    trim: 0x2c_52_14,
  },
  noir: {
    darks: [0x26_1c_20, 0x1e_1a_1c, 0x2e_20_26, 0x1c_20_1c, 0x2a_24_26],
    pales: [0xf2_e6_ea, 0xff_ff_ff, 0xee_e0_e4],
    lights: [0xf8_c8_dc, 0xee_dc_a8, 0xe6_d0_d8, 0xf2_c1_4e],
    floor: 0xfa_f7_f8,
    paper: 0xe8_e2_e4,
    rug: 0x3a_34_36,
    trim: 0x1e_1a_1c,
  },
};

const BLOOM = 0;
const PETAL = 1;
const LEAVES = 2;
const GLOW: Record<LightId, number> = { day: 0.25, golden: 1.6, night: 4 };
const HALO: Record<LightId, number> = { day: 0, golden: 0.3, night: 0.65 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.58, 13.4, 4.2],
  [0.62, 13.6, 3],
  [0.03, 15.2, 2.6],
] as const;
/** The canopy's pads: where (the view's frame, in u) and how wide. */
const PADS = [
  [0, 16.8, -1, 5.3],
  [-6.2, 15, -0.8, 4.5],
  [6.4, 15.4, -1.2, 4.5],
  [-3, 12.6, 2.1, 3.5],
  [3.4, 12.8, 1.9, 3.5],
  [-10, 12.6, -1, 3.1],
  [10, 13, -0.6, 3.1],
  [0.4, 20.2, -1, 3.3],
  [-5, 19, -1.4, 2.9],
  [5.4, 19.2, -1.2, 2.9],
] as const;
/** Where the lanterns hang (the view's frame, in u). */
const LANTERNS = [
  [-6.6, 10.2, 1.2],
  [5.2, 9.6, 2.2],
  [-1.2, 9.2, 3],
  [9.4, 9.8, 0.4],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  petals: { ground: "#c8356a", line: "#ffeef4" },
  gingham: { ground: "#fdf6f2", line: "#c8283a" },
  lattice: { ground: "#dcecc8", line: "#4a3024" },
};

/** Pale ground with faint blossoms, the tree's shade at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ??
    (FRAME_ART.petals as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fffdfd",
    edge: frameId === "petals" ? art.ground : art.line,
    every: 3,
    motif(context, unit, row, col) {
      context.rotate((row * 5 + col * 3) * 0.7);
      context.fillStyle =
        (row + col) % 2 ? "rgba(236,120,160,0.14)" : "rgba(240,150,170,0.1)";
      for (let p = 0; p < 5; p++) {
        context.save();
        context.rotate(p * 1.2566);
        context.beginPath();
        context.ellipse(0, -unit * 0.36, unit * 0.2, unit * 0.3, 0, 0, 7);
        context.fill();
        context.restore();
      }
    },
    middle(context) {
      paintShade(context, 0, -0.4, 12.5, 9.5, "rgba(236,130,170,0.15)");
      context.strokeStyle = "rgba(220,110,150,0.18)";
      context.lineWidth = 0.14;
      for (const r of [3, 5.6, 8.2]) {
        context.beginPath();
        context.ellipse(0, -0.6, r * 1.15, r * 0.9, 0, 0, 7);
        context.stroke();
      }
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "gingham") {
        // A picnic cloth: red checks, the crossings deeper
        const step = width / 3;
        for (let x = 0, k = 0; x < length; x += step, k++) {
          for (let row = 0; row < 3; row++) {
            const both = k % 2 === 0 && row % 2 === 0;
            if (k % 2 === 0 || row % 2 === 0) {
              context.fillStyle = both ? art.line : "rgba(200,40,58,0.5)";
              context.fillRect(x, row * step, step + 0.5, step + 0.5);
            }
          }
        }
      } else if (frameId === "lattice") {
        // A garden trellis: dark laths crossing on pale green
        context.strokeStyle = art.line;
        context.lineWidth = 4;
        for (let x = -width; x < length + width; x += unit * 0.9) {
          context.beginPath();
          context.moveTo(x, 0);
          context.lineTo(x + width, width);
          context.moveTo(x + width, 0);
          context.lineTo(x, width);
          context.stroke();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, width * 0.1);
        context.fillRect(0, width * 0.9, length, width * 0.1);
      } else {
        // Pale blossoms along deep pink, a pale line each side
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.08, length, 3);
        context.fillRect(0, width * 0.92 - 3, length, 3);
        for (let x = unit * 0.8, k = 0; x < length; x += unit * 1.6, k++) {
          context.save();
          context.translate(x, width * (k % 2 ? 0.42 : 0.58));
          context.rotate(k * 0.9);
          context.fillStyle = k % 2 ? "#ffd9e6" : "#fff2f6";
          for (let p = 0; p < 5; p++) {
            context.save();
            context.rotate(p * 1.2566);
            context.beginPath();
            context.ellipse(0, -unit * 0.3, unit * 0.17, unit * 0.26, 0, 0, 7);
            context.fill();
            context.restore();
          }
          context.fillStyle = "#f2c14e";
          context.beginPath();
          context.arc(0, 0, unit * 0.09, 0, 7);
          context.fill();
          context.restore();
        }
      }
    },
  });
}

/** The rug: broad stripes with a pale fringe line. */
function rugTexture() {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = "#fff8f2";
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = "#ffffff";
    for (let k = 0; k < 4; k++) {
      context.fillStyle =
        k % 2 ? "rgba(120,120,120,0.9)" : "rgba(170,170,170,0.75)";
      context.fillRect(k * 32 + 4, 0, 14, 128);
      context.fillRect(0, k * 32 + 4, 128, 14);
    }
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice, motion = false } = context;
  const frameId = choice?.frame ?? "petals";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.95,
  });
  const kit = createPieceKit<BlossomPalette>(context, {
    id: "blossom",
    atlas: atlasTexture([blossomPicture, petalPicture, leafPicture(1.1)]),
    pictures: 3,
    shapes: [domeShape(0.26, 5), reliefShape(CURL, 3)],
    lift: 4.6,
    paleLift: 1.1,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.35,
    roughness: 0.65,
    floor,
    warmth: { day: 0.5, golden: 0.5, night: 0.5 },
  });
  const { part, rand, u } = kit;
  const garden = createGarden(kit);
  const { bough, box, frame, limb, pad, v } = garden;

  // ---- Materials
  const bark = standard(0xff_ff_ff, {
    map: barkTexture(rand, "#4a3630", "#221614", "#7a5a50"),
    roughness: 0.9,
  });
  const rug = standard(0xd8_3a_4a, { map: rugTexture(), roughness: 0.9 });
  const wicker = standard(0xc8_9a_5a, { roughness: 0.8 });
  const linen = standard(0xff_fa_f2, { roughness: 0.8 });
  const china = standard(0xf8_f6_f2, { roughness: 0.35 });
  const tea = standard(0xa8_6a_2a, { roughness: 0.3 });
  const bun = standard(0xe8_b8_6a, { roughness: 0.7 });
  const crate = standard(0xb8_8a_5a, { roughness: 0.8 });
  const stem = standard(0x4a_8a_3a, { roughness: 0.7 });
  const tulips = [0xe8_3a_5a, 0xf2_c1_2e, 0xf0_8a_b0, 0xff_ff_ff].map((color) =>
    standard(color, { roughness: 0.5 }),
  );
  const paper = standard(0xe8_3a_5a, {
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const bamboo = standard(0xc8_a8_6a, { roughness: 0.6 });
  const shade = new THREE.MeshStandardMaterial({
    color: 0xff_f0_e6,
    emissive: 0xff_b0_80,
    emissiveIntensity: 0.25,
    roughness: 0.7,
  });
  const dark = standard(0x2a_20_20, { roughness: 0.6 });
  const side = standard(0xf6_ee_f0, { roughness: 0.95 });
  const trim = standard(0x80_14_4a, { roughness: 0.6 });

  // ---- The trunk: dark and slender, forking low, its boughs reaching wide
  const fork = v(0.2, 5.4, -1);
  bough(bark, [v(0, 0, -1), v(-0.4, 2.6, -1), fork], 1.5, 1.05);
  const left = [fork, v(-2.2, 8, -1), v(-3.4, 11, -0.9), v(-4.6, 14, -1)];
  const right = [fork, v(2, 8.2, -1.1), v(2.8, 11.6, -1), v(2.2, 15, -1)];
  bough(bark, left, 1, 0.5);
  bough(bark, right, 1, 0.5);
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    const from = (x < 0 ? left : right)[y > 16 ? 3 : 2] as THREE.Vector3;
    bough(
      bark,
      [
        from,
        v((from.x + x) * 0.5, (from.y + y) * 0.5 - 0.5, (from.z + z) * 0.5),
        v(x * 0.9, y - r * 0.25, z),
      ],
      i < 3 ? 0.55 : 0.42,
      0.16,
    );
  }
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + 0.3;
    limb(
      bark,
      v(0, 0.8, -1),
      v(Math.cos(a) * 2.9, 0.05, -1 + Math.sin(a) * 2.4),
      0.6,
      0.14,
    );
  }

  // ---- The canopy: clouds of blossom
  const onTree = garden.wanted(0.7, 420);
  const spread = PADS.reduce((sum, p) => sum + p[3] ** 2, 0);
  let top = 0;
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    top = Math.max(
      top,
      pad({
        at: [x, y, z],
        r,
        squash: [1.15, 0.62, 0.98],
        heart: i % 2,
        count: Math.round((onTree * 1.3 * r * r) / spread),
        piece: () => {
          const kind = rand();
          if (kind < 0.24)
            return { picture: BLOOM, colour: i, pale: true, shape: 0 };
          return kind < 0.92
            ? { picture: BLOOM, colour: i % 2, shape: 0 }
            : { picture: LEAVES, colour: 3 + (i % 2), shape: 1, size: 0.8 };
        },
      }),
    );
  }
  // Petals on their way down
  for (let k = 0; k < 22; k++) {
    const a = k * 2.4;
    const far = 3.6 + (k % 6) * 1.8;
    garden.piece(
      [Math.cos(a) * far, 1.8 + ((k * 37) % 10), -1 + Math.sin(a) * far * 0.7],
      [Math.cos(k), 0.4 + (k % 3) * 0.4, Math.sin(k * 2)],
      1.1,
      { picture: PETAL, colour: 2, shape: 1, pale: k % 3 === 0 },
    );
  }

  // ---- Paper lanterns hanging in the boughs
  const lights: number[] = [];
  for (const [x, y, z] of LANTERNS) {
    limb(dark, v(x, y + 3.2, z), v(x, y + 0.8, z), 0.03, 0.03);
    const globe = part(
      frame,
      new THREE.SphereGeometry(0.85, 16, 12),
      shade,
      x,
      y,
      z,
    );
    globe.scale.y = 1.1;
    globe.castShadow = false;
    part(
      frame,
      new THREE.CylinderGeometry(0.4, 0.4, 0.14, 12),
      dark,
      x,
      y + 0.92,
      z,
    );
    part(
      frame,
      new THREE.CylinderGeometry(0.4, 0.4, 0.14, 12),
      dark,
      x,
      y - 0.92,
      z,
    );
    const at = v(x, y, z).applyMatrix4(frame.matrix);
    lights.push(at.x, at.y, at.z);
  }
  const lit = halos(lights, 4.4 * u, 0xff_b8_80);
  kit.body.add(lit.points);

  // ---- Blossoms, petals and new leaves over the ground, as many as the code still needs
  strewToFill(kit, 2.4 * u, PROPS, 1.7 * u, () => {
    const kind = rand();
    if (kind < 0.5) return { picture: PETAL, colour: 2, shape: 1 };
    return kind < 0.88
      ? { picture: BLOOM, colour: rand() < 0.5 ? 0 : 1 }
      : { picture: LEAVES, colour: 3, shape: 1, size: 0.85 };
  });

  // ---- Glossy buds in the canopy
  kit.hang((i, radius) => {
    const [x, y, z, r] = PADS[i % PADS.length] as (typeof PADS)[number];
    const a = i * 2.399_96 + 0.7;
    const up = 0.9 - ((i * 0.37) % 0.6);
    const flat = Math.sqrt(1 - up * up);
    return v(
      x + Math.cos(a) * flat * r * 1.17,
      y + up * r * 0.66 + 0.3,
      z + Math.sin(a) * flat * r,
    )
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  // ---- The picnic: a rug, a basket, tea and buns
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.35, 1.15);
    box(set, rug, 6.6, 0.1, 4.6, 0, 0, 0);
    // The basket, its lid half open, a cloth over one side
    box(set, wicker, 2.4, 1.3, 1.7, -1.6, 0.1, -0.7);
    box(set, wicker, 2.5, 0.14, 0.9, -1.6, 1.4, -1.1);
    const lid = box(set, wicker, 2.5, 0.14, 0.9, -1.6, 1.5, -0.2);
    lid.rotation.x = -0.7;
    const handle = part(
      set,
      new THREE.TorusGeometry(1.05, 0.08, 6, 18, Math.PI),
      wicker,
      -1.6,
      1.4,
      -0.7,
    );
    handle.rotation.y = Math.PI / 2;
    box(set, linen, 1, 0.5, 1.8, -0.9, 0.96, -0.7).rotation.z = -0.3;
    // A teapot and two cups
    const pot = part(
      set,
      new THREE.SphereGeometry(0.72, 16, 12),
      china,
      1.3,
      0.72,
      -0.8,
    );
    pot.scale.y = 0.86;
    part(set, new THREE.SphereGeometry(0.14, 8, 6), china, 1.3, 1.42, -0.8);
    const spout = part(
      set,
      new THREE.CylinderGeometry(0.08, 0.14, 0.8, 8),
      china,
      2.05,
      0.86,
      -0.8,
    );
    spout.rotation.z = -0.9;
    for (const [x, z] of [
      [2.3, 0.7],
      [1.1, 1.1],
    ] as const) {
      bowl(kit, set, x, z, china, tea, 0.36, 0.44).position.y = 0.1;
    }
    // A plate of buns
    part(
      set,
      new THREE.CylinderGeometry(1, 0.8, 0.1, 20),
      china,
      -1.2,
      0.15,
      1.2,
    );
    for (let k = 0; k < 4; k++) {
      part(
        set,
        new THREE.SphereGeometry(0.36, 10, 8),
        bun,
        -1.2 + Math.cos(k * 1.6) * 0.42,
        k === 3 ? 0.78 : 0.44,
        1.2 + Math.sin(k * 1.6) * 0.42,
      ).scale.y = 0.7;
    }
  }
  // ---- A crate of tulips
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], -0.3, 1.2);
    box(set, crate, 3.4, 1.2, 2.2, 0, 0, 0);
    for (const y of [0.3, 0.86]) {
      box(set, dark, 3.46, 0.08, 2.26, 0, y, 0);
    }
    for (let k = 0; k < 14; k++) {
      const x = -1.3 + (k % 5) * 0.65;
      const z = -0.7 + Math.floor(k / 5) * 0.7;
      const tall = 2.2 + ((k * 7) % 5) * 0.22;
      part(
        set,
        new THREE.CylinderGeometry(0.05, 0.05, tall, 6),
        stem,
        x,
        1.2 + tall / 2,
        z,
      );
      const cup = part(
        set,
        new THREE.SphereGeometry(0.3, 10, 8),
        tulips[k % tulips.length] as THREE.Material,
        x,
        1.2 + tall + 0.2,
        z,
      );
      cup.scale.y = 1.4;
      const blade = part(
        set,
        new THREE.ConeGeometry(0.14, 1.5, 4),
        stem,
        x + 0.16,
        1.9,
        z,
      );
      blade.rotation.z = -0.2;
      blade.scale.z = 0.3;
    }
  }
  // ---- A paper parasol, open, resting on its rim
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.4, 1.15);
    const whole = new THREE.Group();
    whole.rotation.set(0.95, 0, 0.25);
    whole.position.set(0, 1.9, 0);
    set.add(whole);
    part(
      whole,
      new THREE.ConeGeometry(2.6, 0.8, 16, 1, true),
      paper,
      0,
      0.4,
      0,
    );
    part(
      whole,
      new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8),
      bamboo,
      0,
      -1,
      0,
    );
    part(whole, new THREE.SphereGeometry(0.16, 8, 6), bamboo, 0, 0.86, 0);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const rib = part(
        whole,
        new THREE.CylinderGeometry(0.025, 0.025, 2.72, 4),
        bamboo,
        Math.cos(a) * 1.3,
        0.38,
        Math.sin(a) * 1.3,
      );
      rib.rotation.set(0, -a, Math.PI / 2 - 0.3, "YXZ");
    }
  }

  // ---- The finder eyes: a dark bud inside each square of blossom
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.SphereGeometry(1.4, 16, 10),
      kit.eyeDark[0],
      0,
      0.4,
      0,
    ).scale.y = 0.55;
    part(to, new THREE.SphereGeometry(0.5, 12, 8), kit.eyeDark[1], 0, 1.1, 0);
  });

  // ---- The frame's things on the painted band
  if (frameId === "gingham") {
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.CylinderGeometry(0.9, 0.7, 0.12, 20),
        china,
        0,
        0.08,
        0,
      );
      part(to, new THREE.SphereGeometry(0.44, 12, 8), bun, 0, 0.4, 0).scale.y =
        0.7;
    });
  } else if (frameId === "lattice") {
    bandRails(kit, dark, [0.05, 0.95], 0.16);
    alongBand(kit, new THREE.SphereGeometry(0.26, 10, 8), tulips.slice(0, 3), {
      step: 2.2,
      inset: 0.5,
      y: 0.2,
      scale: [1, 0.7, 1],
    });
    atCorners(kit, (to) => {
      part(to, new THREE.CylinderGeometry(0.7, 0.5, 0.8, 14), crate, 0, 0.4, 0);
      part(to, new THREE.SphereGeometry(0.66, 12, 10), stem, 0, 1, 0);
    });
  } else {
    alongBand(kit, new THREE.SphereGeometry(0.19, 8, 6), [linen], {
      step: 0.7,
      inset: 0.9,
      y: 0.12,
    });
    atCorners(kit, (to) => {
      const globe = part(
        to,
        new THREE.SphereGeometry(0.8, 14, 10),
        shade,
        0,
        0.85,
        0,
      );
      globe.castShadow = false;
      part(
        to,
        new THREE.CylinderGeometry(0.4, 0.4, 0.12, 12),
        dark,
        0,
        0.06,
        0,
      );
      part(
        to,
        new THREE.CylinderGeometry(0.4, 0.4, 0.12, 12),
        dark,
        0,
        1.66,
        0,
      );
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (top + 1.4) * u,
    eyePiece: (cell) => ({
      picture: BLOOM,
      colour: (cell.x + cell.y) % 2,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      rug.color.setHex(p.rug);
      paper.color.setHex(p.paper);
      trim.color.setHex(p.trim);
      garden.tint(p.darks, 3.4);
    },
    onLight(light, time, left) {
      garden.fade(left);
      const flicker = motion ? 0.94 + 0.06 * Math.sin(time * 4.3) : 1;
      shade.emissiveIntensity = (GLOW[light] ?? 0.25) * flicker;
      lit.material.opacity = (HALO[light] ?? 0) * flicker * left;
    },
  });
}

export const blossom: SceneDefinition = gardenScene(
  "blossom",
  0xfd_f8_f9,
  build,
  {
    sun: 0xff_f4_ec,
    sky: 0xea_ec_f6,
  },
);

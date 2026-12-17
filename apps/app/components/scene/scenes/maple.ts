import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  CURL,
  strewToFill,
} from "./food-kit";
import {
  barkTexture,
  createGarden,
  gardenFloor,
  gardenScene,
  maplePicture,
  paintShade,
  ribbedPicture,
} from "./garden-kit";
import {
  atlasTexture,
  brass,
  createPieceKit,
  domeShape,
  type KitPalette,
  reliefShape,
  standard,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Autumn maple: an old maple in red and gold, shedding its leaves over a
 * park bench, a heap of pumpkins and a rake left in a pile of leaves. At
 * each finder eye a small pumpkin in a square of leaves.
 *
 * At an angle the tree is free of the code. Every leaf on it and on the
 * ground has a second pose flat inside one dark module and flies there as
 * the scene turns to face you (piece-kit.ts).
 */

interface MaplePalette extends KitPalette {
  /** The ground's tint (light) */
  floor: number;
  /** The pumpkins */
  gourd: number;
  trim: number;
  /** The bench's slats */
  wood: number;
}

// darks: crimson, burnt orange, old gold, maroon, olive
const PALETTES: Record<string, MaplePalette> = {
  mixed: {
    darks: [0x8a_1e_10, 0x8a_32_08, 0x6b_4a_00, 0x5a_14_18, 0x4a_4a_0c],
    pales: [0xff_e0_a8, 0xff_d0_b8, 0xff_f0_c8],
    lights: [0xf6_c8_4e, 0xf8_b0_98, 0xf6_d8_8a, 0xf4_b0_6a],
    floor: 0xfd_f8_f0,
    gourd: 0xe8_7a_1e,
    wood: 0x8a_5a_34,
    trim: 0x8a_32_08,
  },
  crimson: {
    darks: [0x8a_1e_10, 0x7a_14_0c, 0x6a_10_18, 0x8a_22_1c, 0x5a_14_18],
    pales: [0xff_d0_c0, 0xff_e0_d0, 0xff_c8_b8],
    lights: [0xf8_b0_98, 0xf6_c0_b0, 0xf8_c8_a8, 0xf4_a8_98],
    floor: 0xfd_f6_f2,
    gourd: 0xd8_5a_2a,
    wood: 0x6a_3a_2a,
    trim: 0x8a_1e_10,
  },
  amber: {
    darks: [0x6b_4a_00, 0x8a_32_08, 0x7a_3c_04, 0x6e_44_0a, 0x5e_3a_10],
    pales: [0xff_ee_b0, 0xff_e0_a0, 0xff_f4_d0],
    lights: [0xf6_c8_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xf8_e4_a8],
    floor: 0xfe_f9_ea,
    gourd: 0xf0_9a_1e,
    wood: 0x9a_6a_2a,
    trim: 0x7a_3c_04,
  },
  russet: {
    darks: [0x5a_2c_14, 0x6a_30_10, 0x4a_2c_14, 0x5a_14_18, 0x52_38_1c],
    pales: [0xf2_dc_c0, 0xf8_e6_d0, 0xee_d0_b0],
    lights: [0xe8_c8_9a, 0xf2_c8_a0, 0xf6_d8_a8, 0xe6_b8_8a],
    floor: 0xfb_f6_ee,
    gourd: 0xc8_6a_2a,
    wood: 0x5a_3a_24,
    trim: 0x5a_2c_14,
  },
  moss: {
    darks: [0x3c_4e_10, 0x4a_4a_0c, 0x6b_4a_00, 0x1c_48_26, 0x52_44_0a],
    pales: [0xe6_ee_b0, 0xf4_ec_b0, 0xdc_ec_c0],
    lights: [0xdc_ea_98, 0xf6_d8_8a, 0xc4_e6_a8, 0xf0_e6_a8],
    floor: 0xfa_fa_ee,
    gourd: 0xe0_a0_30,
    wood: 0x6a_5a_34,
    trim: 0x3c_4e_10,
  },
  noir: {
    darks: [0x2a_20_1a, 0x1e_1c_1a, 0x30_26_18, 0x24_1a_1a, 0x2c_2a_1e],
    pales: [0xf0_e6_d0, 0xff_ff_ff, 0xee_dc_b8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xe6_c8_70, 0xf6_d8_8a],
    floor: 0xfa_f7_f0,
    gourd: 0xd8_a0_3a,
    wood: 0x3a_32_2c,
    trim: 0x1e_1c_1a,
  },
};

const LEAF = 0;
const GOURD = 1;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.6, 13.6, 4.4],
  [0.6, 13.4, 3.6],
  [0.03, 15.2, 2.5],
] as const;
/** The canopy's pads: where (the view's frame, in u) and how wide. */
const PADS = [
  [0, 19.4, -1, 5.7],
  [-6.2, 16.2, -0.6, 4.8],
  [6.5, 16.6, -1.4, 4.8],
  [-3, 13.6, 2.5, 3.9],
  [3.6, 13.4, 2.1, 3.9],
  [-9.6, 12.6, -1.4, 3.3],
  [9.8, 12.9, -0.4, 3.3],
  [0.6, 23.2, -1.2, 3.7],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  leaves: { ground: "#8a3212", line: "#f2c14e" },
  plaid: { ground: "#7a1c16", line: "#f4e6c0" },
  birch: { ground: "#ece6d8", line: "#3a2e26" },
};

/** Pale ground with a faint leaf here and there, the tree's shade at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ??
    (FRAME_ART.leaves as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fffdf8",
    edge: frameId === "birch" ? art.line : art.ground,
    every: 3,
    motif(context, unit, row, col) {
      context.save();
      context.rotate((row * 7 + col * 3) * 0.9);
      context.scale(unit / 70, unit / 70);
      context.fillStyle =
        (row + col) % 2 ? "rgba(214,120,40,0.13)" : "rgba(200,60,30,0.1)";
      for (const turn of [0, 0.9, -0.9, 1.85, -1.85]) {
        context.save();
        context.rotate(turn);
        context.beginPath();
        context.moveTo(0, 4);
        context.lineTo(12, -18);
        context.lineTo(0, -44 + Math.abs(turn) * 8);
        context.lineTo(-12, -18);
        context.fill();
        context.restore();
      }
      context.restore();
    },
    middle(context) {
      paintShade(context, 0, 0, 11.5, 9, "rgba(190,120,50,0.16)");
      context.strokeStyle = "rgba(170,90,40,0.2)";
      context.lineWidth = 0.14;
      for (const r of [3.2, 5.4, 7.8]) {
        context.beginPath();
        context.ellipse(0, -0.6, r * 1.1, r * 0.9, 0, 0, 7);
        context.stroke();
      }
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "plaid") {
        // A plaid: broad dark bars, fine cream and gold lines across and along
        for (let x = 0; x < length; x += unit * 1.5) {
          context.fillStyle = "rgba(30,50,30,0.55)";
          context.fillRect(x, 0, unit * 0.5, width);
          context.fillStyle = art.line;
          context.fillRect(x + unit * 0.86, 0, 2.5, width);
          context.fillStyle = "#e0a83a";
          context.fillRect(x + unit * 1.16, 0, 2, width);
        }
        context.fillStyle = "rgba(30,50,30,0.5)";
        context.fillRect(0, width * 0.36, length, width * 0.28);
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.16, length, 2.5);
        context.fillRect(0, width * 0.84 - 2.5, length, 2.5);
      } else if (frameId === "birch") {
        // Birch bark: dark dashes across it, a dark edge each side
        for (let k = 0; k < (length / unit) * 5; k++) {
          const x = (k * 7919) % length;
          const y = ((k * 104_729) % 80) * 0.01 * width + width * 0.1;
          context.fillStyle = `rgba(58,46,38,${0.35 + ((k * 13) % 10) / 22})`;
          context.fillRect(x, y, unit * (0.3 + ((k * 5) % 6) * 0.12), 3);
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, width * 0.12);
        context.fillRect(0, width * 0.88, length, width * 0.12);
      } else {
        // Gold leaves tumbling along rust, a gold line each side
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.08, length, 3.5);
        context.fillRect(0, width * 0.92 - 3.5, length, 3.5);
        for (let x = unit * 0.9, k = 0; x < length; x += unit * 1.8, k++) {
          context.save();
          context.translate(x, width * 0.5);
          context.rotate(k * 1.3);
          context.scale(unit / 62, unit / 62);
          context.fillStyle = k % 2 ? "#f2c14e" : "#f4a04a";
          for (const turn of [0, 0.9, -0.9, 1.85, -1.85]) {
            context.save();
            context.rotate(turn);
            context.beginPath();
            context.moveTo(0, 4);
            context.lineTo(12, -18);
            context.lineTo(0, -44 + Math.abs(turn) * 8);
            context.lineTo(-12, -18);
            context.fill();
            context.restore();
          }
          context.restore();
        }
      }
    },
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "leaves";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.95,
  });
  const kit = createPieceKit<MaplePalette>(context, {
    id: "maple",
    atlas: atlasTexture([maplePicture, ribbedPicture(10, 8)]),
    pictures: 2,
    shapes: [domeShape(0.3, 5), reliefShape(CURL, 3)],
    lift: 4,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.3,
    roughness: 0.6,
    floor,
    warmth: { day: 0.7, golden: 0.5, night: 0.5 },
  });
  const { part, rand, u } = kit;
  const garden = createGarden(kit);
  const { bough, box, frame, limb, pad, v } = garden;

  // ---- Materials
  const bark = standard(0xff_ff_ff, {
    map: barkTexture(rand, "#5e4636", "#2e2018", "#8a6a50"),
    roughness: 0.95,
  });
  const wood = standard(0x8a_5a_34, { roughness: 0.75 });
  const iron = standard(0x2e_2c_2c, { roughness: 0.55, metalness: 0.5 });
  const gourd = standard(0xe8_7a_1e, { roughness: 0.55 });
  const pale = standard(0xf2_e2_b8, { roughness: 0.6 });
  const stalk = standard(0x5a_6a_2a, { roughness: 0.8 });
  const heap = standard(0xc8_6a_22, {
    roughness: 1,
    flatShading: true,
    envMapIntensity: 0.2,
  });
  const gold = brass();
  const side = standard(0xf4_ee_e2, { roughness: 0.95 });
  const trim = standard(0x8a_32_08, { roughness: 0.6 });

  // ---- The trunk, leaning a little, its boughs out to the pads, roots at its foot
  const spine = [
    v(0, 0, -1),
    v(0.5, 3, -1),
    v(-0.5, 6, -1.2),
    v(0.3, 9.4, -1),
    v(0.2, 14, -1),
  ];
  const girth = [2.1, 1.65, 1.35, 1.15, 0.75];
  for (let k = 1; k < spine.length; k++) {
    limb(
      bark,
      spine[k - 1] as THREE.Vector3,
      spine[k] as THREE.Vector3,
      girth[k - 1] as number,
      girth[k] as number,
    );
  }
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    const from = spine[i < 3 ? 3 : 2] as THREE.Vector3;
    bough(
      bark,
      [
        from,
        v(x * 0.45, (from.y + y) * 0.5 - 0.4, z * 0.6 - 0.4),
        v(x * 0.86, y - r * 0.2, z),
      ],
      i < 3 ? 0.8 : 0.6,
      0.2,
    );
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + 0.2;
    limb(
      bark,
      v(0, 0.9, -1),
      v(Math.cos(a) * 3.4, 0.05, -1 + Math.sin(a) * 2.8),
      0.7,
      0.16,
    );
  }

  // ---- The canopy: leaves over a soft heart on every pad
  const onTree = garden.wanted(0.7, 420);
  const spread = PADS.reduce((sum, p) => sum + p[3] ** 2, 0);
  let top = 0;
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    top = Math.max(
      top,
      pad({
        at: [x, y, z],
        r,
        squash: [1.12, 0.6, 0.95],
        heart: i % 3,
        count: Math.round((onTree * r * r) / spread),
        piece: () => {
          const kind = rand();
          if (kind < 0.1)
            return { picture: LEAF, colour: i, pale: true, shape: 1 };
          return {
            picture: LEAF,
            colour: kind > 0.94 ? 4 : (i + (kind < 0.5 ? 0 : 1)) % 4,
            shape: 1,
          };
        },
      }),
    );
  }
  // Leaves on their way down, turning in the air
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4;
    const far = 4 + (k % 5) * 1.9;
    garden.piece(
      [Math.cos(a) * far, 2.4 + ((k * 37) % 9), -1 + Math.sin(a) * far * 0.7],
      [Math.cos(k), 0.5 + (k % 3) * 0.4, Math.sin(k * 2)],
      1.5,
      { picture: LEAF, colour: k % 3, shape: 1 },
    );
  }

  // ---- Fallen leaves over the ground, as many as the code still needs
  strewToFill(kit, 2.6 * u, PROPS, 1.7 * u, () => {
    const kind = rand();
    return kind < 0.92
      ? { picture: LEAF, colour: Math.floor(rand() * 5), shape: 1 }
      : { picture: GOURD, colour: 1, shape: 0, size: 0.8 };
  });

  // ---- Glossy acorns and berries in the canopy
  kit.hang((i, radius) => {
    const [x, y, z, r] = PADS[i % PADS.length] as (typeof PADS)[number];
    const a = i * 2.399_96 + 0.7;
    const up = 0.9 - ((i * 0.37) % 0.6);
    const flat = Math.sqrt(1 - up * up);
    return v(
      x + Math.cos(a) * flat * r * 1.14,
      y + up * r * 0.64 + 0.3,
      z + Math.sin(a) * flat * r * 0.97,
    )
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  /** A pumpkin `r` across, its stalk up */
  const pumpkin = (
    to: THREE.Object3D,
    material: THREE.Material,
    r: number,
    x: number,
    z: number,
    tall = 0.78,
  ) => {
    for (let k = 0; k < 5; k++) {
      const lobe = part(
        to,
        new THREE.SphereGeometry(r, 14, 12),
        material,
        x,
        r * tall,
        z,
      );
      lobe.scale.set(0.56, tall, 1);
      lobe.rotation.y = (k / 5) * Math.PI;
    }
    const stem = part(
      to,
      new THREE.CylinderGeometry(r * 0.09, r * 0.15, r * 0.5, 7),
      stalk,
      x,
      r * tall * 2 + r * 0.14,
      z,
    );
    stem.rotation.z = 0.25;
  };

  // ---- A park bench under the tree's edge
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.5, 1.45);
    for (const x of [-2.6, 2.6]) {
      box(set, iron, 0.26, 1.5, 0.26, x, 0, 0.9);
      box(set, iron, 0.26, 3.5, 0.26, x, 0, -0.9).rotation.x = -0.12;
      box(set, iron, 0.26, 0.26, 2.1, x, 1.4, 0);
      box(set, iron, 0.22, 0.22, 1.9, x, 2.4, 0.2).rotation.x = 0.1;
    }
    for (let k = 0; k < 4; k++) {
      box(set, wood, 6.2, 0.2, 0.44, 0, 1.62, -0.75 + k * 0.52);
    }
    for (let k = 0; k < 3; k++) {
      box(set, wood, 6.2, 0.46, 0.18, 0, 2.2 + k * 0.6, -1.1 - k * 0.07);
    }
  }
  // ---- Pumpkins, big and small, one pale
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.15);
    pumpkin(set, gourd, 1.9, -0.6, -0.3);
    pumpkin(set, gourd, 1.25, 1.9, 0.7, 0.72);
    pumpkin(set, pale, 1.0, 0.3, 1.9, 0.66);
    pumpkin(set, gourd, 0.8, -2.5, 1.4, 0.8);
  }
  // ---- A rake left standing in a pile of leaves
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.4, 1.15);
    const pile = part(set, new THREE.IcosahedronGeometry(2.1, 1), heap);
    pile.scale.set(1.15, 0.42, 0.95);
    const crest = part(
      set,
      new THREE.IcosahedronGeometry(1.2, 1),
      heap,
      -0.5,
      0.5,
      0.2,
    );
    crest.scale.set(1.1, 0.5, 1);
    const handle = part(
      set,
      new THREE.CylinderGeometry(0.09, 0.09, 6, 8),
      wood,
      0.9,
      3.2,
      -0.2,
    );
    handle.rotation.z = -0.22;
    const head = box(set, iron, 1.7, 0.14, 0.14, 0.24, 0.72, -0.2);
    head.rotation.z = -0.22;
    for (let k = 0; k < 7; k++) {
      box(set, iron, 0.06, 0.5, 0.06, -0.5 + k * 0.25, 0.3 - k * 0.055, -0.2);
    }
    // Leaves lying over the pile
    set.updateMatrix();
    for (let k = 0; k < 14; k++) {
      const a = k * 2.399_96;
      const far = Math.sqrt((k + 0.5) / 14) * 2;
      const at = v(
        Math.cos(a) * far * 1.1,
        1 - far * 0.36,
        Math.sin(a) * far * 0.9,
      );
      kit.put(
        true,
        at.applyMatrix4(set.matrix),
        v(Math.cos(a) * far * 0.3, 1, Math.sin(a) * far * 0.3),
        1.5 * u,
        LEAF,
        k % 4,
        { shape: 1 },
      );
    }
  }

  // ---- The finder eyes: a small dark pumpkin inside each square of leaves
  atEyes(kit, (to) => {
    for (let k = 0; k < 4; k++) {
      const lobe = part(
        to,
        new THREE.SphereGeometry(1.42, 14, 10),
        kit.eyeDark[0],
        0,
        0.95,
        0,
      );
      lobe.scale.set(0.6, 0.66, 1);
      lobe.rotation.y = (k / 4) * Math.PI;
    }
    part(
      to,
      new THREE.CylinderGeometry(0.14, 0.22, 0.6, 7),
      kit.eyeDark[1],
      0,
      2,
      0,
    );
  });

  // ---- The frame's things on the painted band
  if (frameId === "plaid") {
    bandRails(kit, gold, [0.04, 0.96], 0.14);
    atCorners(kit, (to) => {
      part(to, new THREE.CylinderGeometry(0.8, 0.9, 0.2, 8), gold, 0, 0.1, 0);
      part(to, new THREE.SphereGeometry(0.42, 12, 8), gold, 0, 0.3, 0).scale.y =
        0.6;
    });
  } else if (frameId === "birch") {
    bandRails(kit, iron, [0.06, 0.94], 0.12);
    atCorners(kit, (to) => {
      // A round of a log, its rings showing
      part(
        to,
        new THREE.CylinderGeometry(0.95, 0.95, 0.5, 20),
        pale,
        0,
        0.25,
        0,
      );
      part(
        to,
        new THREE.CylinderGeometry(0.72, 0.72, 0.52, 20),
        wood,
        0,
        0.26,
        0,
      );
    });
  } else {
    alongBand(kit, new THREE.SphereGeometry(0.2, 8, 6), [gold], {
      step: 0.9,
      inset: 0.08,
      y: 0.1,
      scale: [1, 0.6, 1],
    });
    alongBand(kit, new THREE.SphereGeometry(0.2, 8, 6), [gold], {
      step: 0.9,
      inset: 0.92,
      y: 0.1,
      scale: [1, 0.6, 1],
    });
    atCorners(kit, (to) => {
      pumpkin(to, gourd, 0.85, 0, 0, 0.7);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (top + 1.4) * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? LEAF : GOURD,
      colour: (cell.x + cell.y) % 2 ? 0 : 1,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      wood.color.setHex(p.wood);
      gourd.color.setHex(p.gourd);
      trim.color.setHex(p.trim);
      heap.color.setHex(p.darks[1] as number).multiplyScalar(1.7);
      garden.tint(p.darks, 1.5);
    },
    onLight(_light, _time, left) {
      garden.fade(left);
    },
  });
}

export const maple: SceneDefinition = gardenScene("maple", 0xfd_f8_f0, build, {
  sun: 0xff_e8_c8,
  elevation: 38,
});

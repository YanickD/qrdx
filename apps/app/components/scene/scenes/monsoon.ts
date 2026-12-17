import * as THREE from "three";
import type { LightId } from "../catalog";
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
  boatPicture,
  broadPicture,
  createGarden,
  dropPicture,
  gardenFloor,
  gardenScene,
  paintShade,
  pebblePicture,
  RAIN,
  rainOver,
} from "./garden-kit";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  glossy,
  halos,
  type KitPalette,
  reliefShape,
  standard,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Monsoon: a broad old tree with hanging roots in the rain, a red umbrella
 * left open under it, puddles with paper boats, frogs on a stone, a street
 * lamp. At each finder eye a frog in a square of leaves.
 *
 * At an angle the tree is free of the code. Every cluster of leaves, drop
 * of rain, paper boat and puddle has a second pose flat inside one dark
 * module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface MonsoonPalette extends KitPalette {
  /** The umbrella */
  brolly: number;
  /** The ground's tint (light) */
  floor: number;
  trim: number;
}

// darks: leaf, a second leaf, rain blue, paper-boat red, puddle slate
const PALETTES: Record<string, MonsoonPalette> = {
  mixed: {
    darks: [0x1c_48_26, 0x12_44_3a, 0x1a_30_5a, 0x8a_1e_10, 0x2a_3a_4e],
    pales: [0xcc_e8_d0, 0xd0_e4_f6, 0xff_ff_ff],
    lights: [0xa8_d8_f0, 0xc4_e6_a8, 0xf6_d8_8a, 0xb8_d0_f6],
    floor: 0xf6_f9_fb,
    brolly: 0xd8_22_1e,
    trim: 0x1c_48_26,
  },
  emerald: {
    darks: [0x1c_48_26, 0x2c_52_14, 0x12_44_3a, 0x3c_4e_10, 0x0e_4a_4a],
    pales: [0xd0_ee_d0, 0xe0_f0_c0, 0xff_ff_f0],
    lights: [0xc4_e6_a8, 0xa8_e0_d6, 0xdc_ea_98, 0xc0_ea_c8],
    floor: 0xf6_fb_f4,
    brolly: 0xf2_c1_2e,
    trim: 0x1c_48_26,
  },
  indigo: {
    darks: [0x1a_30_5a, 0x10_3a_50, 0x22_2a_66, 0x2a_3a_4e, 0x12_44_3a],
    pales: [0xd0_e0_f8, 0xe0_e8_fa, 0xff_ff_ff],
    lights: [0xb8_d0_f6, 0xa8_d8_f0, 0xc8_c8_f4, 0xa8_e0_d6],
    floor: 0xf4_f7_fd,
    brolly: 0xe8_4a_3a,
    trim: 0x1a_30_5a,
  },
  slate: {
    darks: [0x2a_3a_4e, 0x34_42_4a, 0x22_38_3a, 0x3a_3e_52, 0x2e_44_40],
    pales: [0xdc_e6_ee, 0xe8_ee_f0, 0xff_ff_ff],
    lights: [0xc0_d4_e4, 0xd0_dc_e0, 0xb8_d0_d6, 0xd8_d8_ea],
    floor: 0xf6_f8_fa,
    brolly: 0xf2_c1_2e,
    trim: 0x2a_3a_4e,
  },
  plum: {
    darks: [0x4a_1a_5e, 0x1c_48_26, 0x5a_14_4a, 0x2a_2a_66, 0x12_44_3a],
    pales: [0xe8_d8_f6, 0xd0_ee_d8, 0xff_f0_fa],
    lights: [0xd8_c0_f0, 0xc4_e6_a8, 0xf0_c0_e0, 0xb8_d0_f6],
    floor: 0xfa_f6_fc,
    brolly: 0xa8_2a_8a,
    trim: 0x4a_1a_5e,
  },
  noir: {
    darks: [0x1e_22_22, 0x1a_1c_1e, 0x24_2a_2e, 0x18_1a_1a, 0x2a_2e_30],
    pales: [0xe6_ea_ea, 0xff_ff_ff, 0xdc_e2_e6],
    lights: [0xd8_de_e2, 0xf2_c1_4e, 0xc8_d2_d8, 0xee_dc_a8],
    floor: 0xf7_f8_f8,
    brolly: 0xd8_22_1e,
    trim: 0x1e_22_22,
  },
};

const LEAVES = 0;
const DROP = 1;
const BOAT = 2;
const PUDDLE = 3;
const GLOW: Record<LightId, number> = { day: 0.5, golden: 2.4, night: 5 };
const HALO: Record<LightId, number> = { day: 0.1, golden: 0.4, night: 0.7 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 13.6, 3.4],
  [0.66, 14, 2.6],
  [0.02, 14.8, 3],
] as const;
/** The canopy's pads: where (the view's frame, in u) and how wide. */
const PADS = [
  [-1, 20.6, -2, 5.6],
  [-7.2, 17.8, -1.6, 4.4],
  [5.6, 18.8, -2.4, 4.6],
  [-3.6, 16, 1.8, 3.6],
  [2.6, 16.4, 1.2, 3.4],
  [9.8, 15.8, -1.2, 3],
  [-10.4, 15, -0.4, 2.8],
  [1.4, 23.6, -1.6, 3.4],
] as const;
/** The puddles: where on the ground (the view's frame, in u) and how wide. */
const PUDDLES = [
  [-6.4, 4.6, 2.6],
  [1.2, 7.4, 2.1],
  [-11, -2, 1.7],
  [10.6, 2.4, 1.9],
  [5.6, -7.6, 1.6],
] as const;
/** Where the umbrella stands. */
const BROLLY = [5.4, 3.6] as const;
/** Its place as the props give theirs: round from the front, how far out, how wide. */
const UNDER_BROLLY = [
  Math.atan2(-BROLLY[0], BROLLY[1]),
  Math.hypot(BROLLY[0], BROLLY[1]),
  1.4,
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  ripples: { ground: "#2e5a7a", line: "#d6ecf8" },
  bricks: { ground: "#8a4630", line: "#f0dcc8" },
  bamboo: { ground: "#4a7a34", line: "#1e3a1a" },
};

/** Wet pale ground with faint rings where drops land, the tree's shade and the puddles at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ??
    (FRAME_ART.ripples as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fbfdfe",
    edge: art.ground,
    every: 3,
    motif(context, unit, row, col) {
      context.strokeStyle = "rgba(70,120,170,0.14)";
      context.lineWidth = 2;
      for (const r of (row + col) % 2 ? [0.3, 0.62] : [0.2, 0.46, 0.8]) {
        context.beginPath();
        context.arc(0, 0, unit * r, 0, 7);
        context.stroke();
      }
    },
    middle(context) {
      paintShade(context, -0.6, -1, 12.5, 9.5, "rgba(60,110,90,0.13)");
      for (const [x, z, r] of PUDDLES) {
        paintShade(context, x, z, r * 1.5, r * 1.2, "rgba(90,140,190,0.2)");
      }
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "bricks") {
        // A wet brick path: two courses, pale joints
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.5 - 1.5, length, 3);
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
        for (let x = 0, k = 0; x < length; x += unit * 0.75, k++) {
          context.fillRect(x, k % 2 ? 0 : width * 0.5, 3, width * 0.5);
          context.fillStyle = `rgba(60,20,10,${0.08 + ((k * 7) % 5) * 0.05})`;
          context.fillRect(
            x + 3,
            k % 2 ? 3 : width * 0.5,
            unit * 0.75,
            width * 0.5,
          );
          context.fillStyle = art.line;
        }
      } else if (frameId === "bamboo") {
        // Bamboo poles laid along the band, a dark joint every so often
        for (let k = 0; k < 3; k++) {
          const y = (k / 3) * width;
          const pole = context.createLinearGradient(0, y, 0, y + width / 3);
          pole.addColorStop(0, "#3f6a2c");
          pole.addColorStop(0.45, "#86b85a");
          pole.addColorStop(1, "#33582a");
          context.fillStyle = pole;
          context.fillRect(0, y, length, width / 3);
          context.fillStyle = art.line;
          for (let x = unit * (0.6 + k * 0.7); x < length; x += unit * 2.2) {
            context.fillRect(x, y, 3.5, width / 3);
          }
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      } else {
        // Rings spreading on deep water
        context.strokeStyle = art.line;
        for (let x = unit, k = 0; x < length; x += unit * 2, k++) {
          for (const [r, alpha] of [
            [0.26, 0.95],
            [0.56, 0.7],
            [0.9, 0.4],
          ] as const) {
            context.globalAlpha = alpha;
            context.lineWidth = 2.5;
            context.beginPath();
            context.ellipse(
              x,
              width * (k % 2 ? 0.4 : 0.6),
              unit * r,
              unit * r * 0.62,
              0,
              0,
              7,
            );
            context.stroke();
          }
        }
        context.globalAlpha = 1;
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      }
    },
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice, motion = false } = context;
  const frameId = choice?.frame ?? "ripples";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.9,
  });
  const kit = createPieceKit<MonsoonPalette>(context, {
    id: "monsoon",
    atlas: atlasTexture([
      broadPicture,
      dropPicture,
      boatPicture,
      pebblePicture,
    ]),
    pictures: 4,
    shapes: [domeShape(0.3, 5), reliefShape(CURL, 3)],
    lift: 3.6,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.3,
    roughness: 0.5,
    floor,
    warmth: { day: 0.35, golden: 0.4, night: 0.5 },
  });
  const { part, rand, tile, u } = kit;
  const garden = createGarden(kit);
  const { bough, box, frame, limb, pad, v } = garden;

  // ---- Materials
  const bark = standard(0xff_ff_ff, {
    map: barkTexture(rand, "#6a5a4a", "#2e2620", "#9a8a76"),
    roughness: 0.95,
  });
  const brolly = glossy(0xd8_22_1e, {
    roughness: 0.34,
    side: THREE.DoubleSide,
  });
  const steel = standard(0xc8_cc_d2, { metalness: 0.85, roughness: 0.3 });
  const wood = standard(0x6a_42_24, { roughness: 0.6 });
  const water = glossy(0x7a_b4_e0, { roughness: 0.08, transparent: true });
  water.opacity = 0.92;
  const paper = standard(0xff_ff_ff, {
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const frog = glossy(0x5a_9a_2e, { roughness: 0.4 });
  const belly = standard(0xe8_ee_b8, { roughness: 0.6 });
  const stone = standard(0x9a_9c_98, { roughness: 0.9 });
  const iron = standard(0x2c_30_34, { roughness: 0.5, metalness: 0.5 });
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xff_f0_c8,
    emissive: 0xff_c0_60,
    emissiveIntensity: 0.5,
  });
  const boot = glossy(0xf2_c1_2e, { roughness: 0.3 });
  const side = standard(0xee_f2_f4, { roughness: 0.95 });
  const trim = standard(0x1c_48_26, { roughness: 0.6 });

  // ---- The trunk: three stems grown together, boughs out to the pads, roots hanging from them
  const foot = v(-1.4, 0, -2);
  for (const [dx, dz, lean, thick] of [
    [0, 0, 0.3, 1.7],
    [1.3, 0.5, 1.4, 1.2],
    [-1.2, 0.4, -1.5, 1.1],
  ] as const) {
    bough(
      bark,
      [
        v(foot.x + dx, 0, foot.z + dz),
        v(foot.x + dx * 0.8 + lean * 0.4, 5, foot.z + dz * 0.6),
        v(foot.x + lean, 10, foot.z),
        v(foot.x + lean * 1.6, 14.6, foot.z),
      ],
      thick,
      thick * 0.5,
    );
  }
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    bough(
      bark,
      [
        v(foot.x + Math.sign(x - foot.x) * 1.2, 11, foot.z),
        v(foot.x + (x - foot.x) * 0.5, (11 + y) * 0.5 - 0.3, z * 0.6 - 0.6),
        v(x * 0.9, y - r * 0.2, z),
      ],
      i < 3 ? 0.8 : 0.6,
      0.22,
    );
  }
  for (const [x, z, from, to, thick] of [
    [-6.4, -2.2, 15.4, 0, 0.2],
    [-8.6, -0.6, 14.6, 3.4, 0.11],
    [4.4, -3, 16, 0, 0.22],
    [7.6, -1.6, 15, 4.4, 0.1],
    [8.8, -2.4, 14.6, 2.6, 0.12],
    [-4.4, -3.2, 15, 5, 0.1],
    [-9.8, -1.2, 13.6, 5.6, 0.09],
    [2.4, -3.4, 15.6, 6, 0.09],
  ] as const) {
    limb(bark, v(x, from, z), v(x + 0.2, to, z + 0.1), thick, thick * 0.7);
  }
  for (let k = 0; k < 8; k++) {
    const a = k * 0.8 + 0.3;
    limb(
      bark,
      v(foot.x, 1, foot.z),
      v(foot.x + Math.cos(a) * 4, 0.05, foot.z + Math.sin(a) * 3.2),
      0.7,
      0.15,
    );
  }

  // ---- The canopy, heavy with rain
  const onTree = garden.wanted(0.7, 420);
  const spread = PADS.reduce((sum, p) => sum + p[3] ** 2, 0);
  let top = 0;
  for (const [i, [x, y, z, r]] of PADS.entries()) {
    top = Math.max(
      top,
      pad({
        at: [x, y, z],
        r,
        squash: [1.16, 0.52, 1],
        heart: i % 2,
        count: Math.round((onTree * r * r) / spread),
        piece: () => {
          const kind = rand();
          if (kind < 0.08)
            return { picture: LEAVES, colour: 0, pale: true, shape: 0 };
          return kind < 0.9
            ? { picture: LEAVES, colour: i % 2, shape: 0 }
            : { picture: DROP, colour: 2, shape: 0, size: 0.7 };
        },
      }),
    );
  }
  // Big drops falling from the canopy's edge
  for (let k = 0; k < 18; k++) {
    const a = k * 2.4;
    const far = 5 + (k % 6) * 1.7;
    garden.piece(
      [
        Math.cos(a) * far - 1,
        1.6 + ((k * 37) % 10),
        -1.4 + Math.sin(a) * far * 0.6,
      ],
      [0.2, 0.25, 1],
      1.1,
      { picture: DROP, colour: 2, shape: 0 },
      0,
    );
  }

  // ---- Puddles, a paper boat on the two biggest
  /** A folded paper boat `long` from bow to stern */
  const paperBoat = (
    to: THREE.Object3D,
    long: number,
    material: THREE.Material,
  ) => {
    const l = long / 2;
    const w = long * 0.24;
    const h = long * 0.2;
    const points = [
      [l, h * 1.25, 0],
      [-l, h * 1.25, 0],
      [l * 0.42, 0, 0],
      [-l * 0.42, 0, 0],
      [0, h * 0.8, w],
      [0, h * 0.8, -w],
      [0, h * 2.5, 0],
      [l * 0.4, h * 0.8, 0],
      [-l * 0.4, h * 0.8, 0],
    ] as const;
    const faces = [
      [0, 2, 4],
      [2, 3, 4],
      [3, 1, 4],
      [0, 5, 2],
      [2, 5, 3],
      [3, 5, 1],
      [6, 4, 7],
      [6, 8, 4],
      [6, 7, 5],
      [6, 5, 8],
    ] as const;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        faces.flatMap((face) =>
          face.flatMap((n) => [...(points[n] as readonly number[])]),
        ),
        3,
      ),
    );
    geometry.computeVertexNormals();
    const boat = new THREE.Group();
    part(boat, geometry, material);
    to.add(boat);
    return boat;
  };
  for (const [k, [x, z, r]] of PUDDLES.entries()) {
    const pool = part(
      frame,
      new THREE.CylinderGeometry(r, r, 0.04, 28),
      water,
      x,
      0.04,
      z,
    );
    pool.scale.set(1.3, 1, 1);
    pool.castShadow = false;
    if (k < 2) {
      const boat = paperBoat(frame, r * 1.5, paper);
      boat.position.set(x + 0.3, 0.07, z);
      boat.rotation.y = 0.5 + k * 1.4;
    }
  }

  // ---- The umbrella left open under the tree, leaning on its rim
  {
    const set = new THREE.Group();
    set.position.set(BROLLY[0], 0, BROLLY[1]);
    set.rotation.set(0.28, 0.4, -0.3);
    frame.add(set);
    const shade = part(
      set,
      new THREE.ConeGeometry(4.3, 1.7, 8, 1, true),
      brolly,
      0,
      6.3,
      0,
    );
    shade.rotation.y = 0.2;
    part(set, new THREE.CylinderGeometry(0.09, 0.09, 6.6, 8), steel, 0, 3.9, 0);
    part(set, new THREE.SphereGeometry(0.2, 8, 6), steel, 0, 7.3, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      part(
        set,
        new THREE.SphereGeometry(0.14, 6, 5),
        steel,
        Math.cos(a) * 4.3,
        5.45,
        Math.sin(a) * 4.3,
      );
    }
    const crook = part(
      set,
      new THREE.TorusGeometry(0.5, 0.13, 8, 14, Math.PI),
      wood,
      0.5,
      0.62,
      0,
    );
    crook.rotation.z = Math.PI;
  }

  // ---- Leaves, puddles and paper boats over the ground, as many as the code still needs
  strewToFill(kit, 2.4 * u, [...PROPS, UNDER_BROLLY], 1.7 * u, () => {
    const kind = rand();
    if (kind < 0.42) return { picture: LEAVES, colour: rand() < 0.5 ? 0 : 1 };
    if (kind < 0.7) return { picture: PUDDLE, colour: 4, size: 0.95 };
    if (kind < 0.86) return { picture: BOAT, colour: 3, shape: 1 };
    return { picture: DROP, colour: 2, size: 0.8 };
  });

  // ---- Glossy drops hanging in the canopy
  kit.hang((i, radius) => {
    const [x, y, z, r] = PADS[i % PADS.length] as (typeof PADS)[number];
    const a = i * 2.399_96 + 0.7;
    const up = 0.5 - ((i * 0.37) % 0.9);
    const flat = Math.sqrt(1 - up * up);
    return v(
      x + Math.cos(a) * flat * r * 1.18,
      y + up * r * 0.54,
      z + Math.sin(a) * flat * r * 1.02,
    )
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  // ---- Two frogs on a wet stone
  /** A frog sitting, `r` across */
  const sitFrog = (
    to: THREE.Object3D,
    skin: THREE.Material,
    eye: THREE.Material,
    r: number,
    x: number,
    y: number,
    z: number,
    turn: number,
  ) => {
    const one = new THREE.Group();
    one.position.set(x, y, z);
    one.rotation.y = turn;
    to.add(one);
    part(
      one,
      new THREE.SphereGeometry(r, 16, 12),
      skin,
      0,
      r * 0.7,
      0,
    ).scale.set(1, 0.72, 1.2);
    part(
      one,
      new THREE.SphereGeometry(r * 0.7, 14, 10),
      skin,
      0,
      r * 1.1,
      r * 0.7,
    ).scale.y = 0.7;
    for (const s of [-1, 1]) {
      part(
        one,
        new THREE.SphereGeometry(r * 0.26, 10, 8),
        skin,
        s * r * 0.42,
        r * 1.55,
        r * 0.8,
      );
      part(
        one,
        new THREE.SphereGeometry(r * 0.13, 8, 6),
        eye,
        s * r * 0.46,
        r * 1.62,
        r * 1.0,
      );
      part(
        one,
        new THREE.SphereGeometry(r * 0.5, 10, 8),
        skin,
        s * r * 0.86,
        r * 0.4,
        -r * 0.3,
      ).scale.set(0.7, 0.8, 1.3);
    }
    return one;
  };
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.3, 1.2);
    part(
      set,
      new THREE.SphereGeometry(2.4, 18, 10),
      stone,
      0,
      0.3,
      0,
    ).scale.set(1.2, 0.4, 0.9);
    part(
      set,
      new THREE.CylinderGeometry(2.2, 2.2, 0.04, 24),
      water,
      1.2,
      0.04,
      1.3,
    ).castShadow = false;
    sitFrog(set, frog, iron, 1.1, -0.9, 1.1, 0.1, 0.5);
    sitFrog(set, frog, iron, 0.74, 1.4, 0.9, 0.5, -0.4);
    part(
      set,
      new THREE.SphereGeometry(0.5, 10, 8),
      belly,
      -0.72,
      1.7,
      0.72,
    ).scale.z = 0.5;
  }
  // ---- A street lamp, lit early
  const lampTop = new THREE.Vector3();
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0, 1.2);
    part(set, new THREE.CylinderGeometry(0.5, 0.66, 0.6, 10), iron, 0, 0.3, 0);
    part(set, new THREE.CylinderGeometry(0.14, 0.2, 7.4, 10), iron, 0, 4.2, 0);
    part(set, new THREE.CylinderGeometry(0.5, 0.3, 0.2, 8), iron, 0, 8, 0);
    const glass = part(
      set,
      new THREE.CylinderGeometry(0.56, 0.4, 1.1, 8),
      lamp,
      0,
      8.65,
      0,
    );
    glass.castShadow = false;
    part(set, new THREE.ConeGeometry(0.8, 0.6, 8), iron, 0, 9.5, 0);
    part(set, new THREE.SphereGeometry(0.12, 8, 6), iron, 0, 9.86, 0);
    set.updateMatrixWorld(true);
    lampTop.set(0, 8.65, 0).applyMatrix4(set.matrixWorld);
  }
  const lit = halos([lampTop.x, lampTop.y, lampTop.z], 5.5 * u, 0xff_c8_70);
  kit.group.add(lit.points);
  // ---- A pair of gumboots in a puddle, a boat beside them
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.5, 1.2);
    part(
      set,
      new THREE.CylinderGeometry(2.6, 2.6, 0.04, 28),
      water,
      0,
      0.04,
      0,
    ).castShadow = false;
    for (const [x, turn] of [
      [-0.7, 0.2],
      [0.7, -0.15],
    ] as const) {
      const one = new THREE.Group();
      one.position.set(x, 0.05, -0.3);
      one.rotation.y = turn;
      set.add(one);
      part(
        one,
        new THREE.CylinderGeometry(0.5, 0.44, 2.2, 14),
        boot,
        0,
        1.3,
        0,
      );
      part(
        one,
        new THREE.SphereGeometry(0.5, 14, 10),
        boot,
        0,
        0.36,
        0.42,
      ).scale.set(1, 0.7, 1.7);
      box(one, iron, 1.02, 0.12, 1.9, 0, 0, 0.36);
      part(
        one,
        new THREE.TorusGeometry(0.5, 0.06, 6, 16),
        iron,
        0,
        2.4,
        0,
      ).rotation.x = Math.PI / 2;
    }
    const boat = paperBoat(set, 2, paper);
    boat.position.set(1.6, 0.07, 1.4);
    boat.rotation.y = 0.8;
  }

  // ---- The rain itself
  const rain = rainOver(kit.group, rand, 90, tile * 2.2, 26 * u, 2.3 * u);

  // ---- The finder eyes: a dark frog inside each square of leaves
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.SphereGeometry(1.36, 16, 10),
      kit.eyeDark[0],
      0,
      0.5,
      0,
    ).scale.y = 0.5;
    for (const s of [-1, 1]) {
      part(
        to,
        new THREE.SphereGeometry(0.4, 10, 8),
        kit.eyeDark[1],
        s * 0.6,
        1.1,
        0.5,
      );
    }
  });

  // ---- The frame's things on the painted band
  if (frameId === "bricks") {
    bandRails(kit, stone, [0.04, 0.96], 0.16);
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.CylinderGeometry(0.9, 0.9, 0.04, 20),
        water,
        0,
        0.03,
        0,
      ).castShadow = false;
      paperBoat(to, 1.3, paper).position.y = 0.05;
    });
  } else if (frameId === "bamboo") {
    atCorners(kit, (to) => {
      part(to, new THREE.CylinderGeometry(0.7, 0.7, 0.9, 14), frog, 0, 0.45, 0);
      part(
        to,
        new THREE.CylinderGeometry(0.76, 0.76, 0.12, 14),
        iron,
        0,
        0.5,
        0,
      );
    });
  } else {
    alongBand(kit, new THREE.SphereGeometry(0.22, 10, 8), [water], {
      step: 1.1,
      inset: 0.5,
      y: 0.08,
      scale: [1, 0.5, 1],
    });
    atCorners(kit, (to) => {
      sitFrog(to, frog, iron, 0.62, 0, 0, 0, 0.8);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (top + 1.4) * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? LEAVES : PUDDLE,
      colour: (cell.x + cell.y) % 2 ? 0 : 4,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      brolly.color.setHex(p.brolly);
      trim.color.setHex(p.trim);
      garden.tint(p.darks, 1.9);
    },
    onLight(light, time, left) {
      garden.fade(left);
      rain.material.opacity = (RAIN[light] ?? 0.5) * left;
      rain.material.visible = left > 0.02;
      if (motion) rain.fall(time);
      water.opacity = 0.85 * left;
      lamp.emissiveIntensity = (GLOW[light] ?? 0.5) * left;
      lit.material.opacity = (HALO[light] ?? 0) * left;
    },
  });
}

export const monsoon: SceneDefinition = gardenScene(
  "monsoon",
  0xf6_f9_fb,
  build,
  {
    sun: 0xf0_f4_ff,
    sky: 0xd4_e0_ec,
    elevation: 46,
  },
);

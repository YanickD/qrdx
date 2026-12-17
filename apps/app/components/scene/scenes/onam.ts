import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  bandRails,
  blossomPicture,
  flameMaterial,
  flameShape,
  innerLine,
  leafPicture,
  MARIGOLD_RINGS,
  pomPicture,
  starPicture,
  turned,
  UNIT,
} from "./festive-bits";
import {
  ANGLED,
  atlasTexture,
  bandCorners,
  bandRing,
  brass,
  createPieceKit,
  domeShape,
  FRONT,
  halos,
  type KitPalette,
  paintBand,
  reliefShape,
  standard,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Onam: a flower carpet in rings out to the frame, each ring one flower in
 * two colours by turns, round a tall brass lamp with five flames; behind it
 * three festival parasols of silk with gold fringes and marigolds at their
 * rims; a long snake boat with its oars and raised stern on a strip of
 * water, a feast laid on a banana leaf, a brass measure heaped with rice.
 * At each finder eye a round bloom inside a square of flowers. No figures.
 *
 * At an angle the lamp and the parasols are free of the code. Every flower,
 * leaf and marigold of the carpet has a second pose flat inside one dark
 * module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface OnamPalette extends KitPalette {
  /** The floor's tint (light) */
  floor: number;
  metal: number;
  /** The parasols' silk, bright */
  silks: number[];
  trim: number;
}

// darks: marigold orange, red, leaf, purple, yellow
const PALETTES: Record<string, OnamPalette> = {
  mixed: {
    darks: [0x7a_32_08, 0x7a_10_30, 0x14_40_1e, 0x4a_14_6a, 0x6b_4a_00],
    pales: [0xff_e8_b0, 0xff_d0_e0, 0xe0_f0_c8],
    lights: [0xf6_c8_4e, 0xf8_b0_c8, 0xc8_e4_a0, 0xe0_c8_f6],
    silks: [0xd8_2a_3a, 0x1e_8a_4a, 0x8a_3a_d8],
    floor: 0xff_fa_f0,
    metal: 0xd8_a8_4a,
    trim: 0xb0_50_0a,
  },
  marigold: {
    darks: [0x7a_32_08, 0x6b_4a_00, 0x6a_20_10, 0x70_3c_04, 0x5a_3a_04],
    pales: [0xff_e8_a0, 0xff_d8_b0, 0xff_f4_d0],
    lights: [0xf6_c8_4e, 0xf8_b8_6a, 0xf6_d8_8a, 0xf8_e4_a8],
    silks: [0xf0_8a_1c, 0xf6_c2_1e, 0xd8_50_1e],
    floor: 0xff_f8_e6,
    metal: 0xdc_ae_50,
    trim: 0xa8_4a_0a,
  },
  chethi: {
    darks: [0x7a_10_30, 0x6a_10_18, 0x7a_24_10, 0x5a_10_3a, 0x6a_1c_10],
    pales: [0xff_d8_d0, 0xff_e8_c0, 0xff_d0_e0],
    lights: [0xf8_b0_a0, 0xf6_c8_4e, 0xf8_b8_c8, 0xf6_d8_8a],
    silks: [0xd8_2a_3a, 0xe8_3a_6a, 0xb0_1e_2a],
    floor: 0xff_f5_f0,
    metal: 0xd8_a8_4a,
    trim: 0x8a_14_24,
  },
  leaf: {
    darks: [0x14_40_1e, 0x1c_4a_14, 0x0e_3a_2a, 0x2a_4a_10, 0x16_30_1c],
    pales: [0xe0_f0_c8, 0xf2_f6_d0, 0xd0_f0_dc],
    lights: [0xc8_e4_a0, 0xf2_e2_8a, 0xb8_e4_c0, 0xe4_f0_b8],
    silks: [0x1e_8a_4a, 0x6a_b0_2a, 0x0e_6a_5a],
    floor: 0xf8_fb_ee,
    metal: 0xd4_b0_5a,
    trim: 0x2a_6a_2a,
  },
  vadamalli: {
    darks: [0x4a_14_6a, 0x6a_10_60, 0x3a_1a_7a, 0x5a_1a_50, 0x7a_10_48],
    pales: [0xe8_d8_ff, 0xff_d8_f0, 0xd8_dc_ff],
    lights: [0xd8_c0_f6, 0xf6_d8_8a, 0xf6_b8_e0, 0xc0_c4_f8],
    silks: [0x8a_3a_d8, 0xd0_4a_b8, 0x5a_4a_e8],
    floor: 0xfa_f6_fe,
    metal: 0xd8_a8_4a,
    trim: 0x6a_2a_b8,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    silks: [0x2a_26_28, 0xc8_9a_3a, 0x4a_44_46],
    floor: 0xfa_f6_ee,
    metal: 0xd6_b0_5a,
    trim: 0x1e_1b_1c,
  },
};

const MARIGOLD = 0;
const BLOOM = 1;
const LEAF = 2;
const STAR = 3;
/** The flames' glow and their halos, by light. */
const GLOW: Record<LightId, number> = { day: 2.4, golden: 3.6, night: 4.4 };
const HALO: Record<LightId, number> = { day: 0.22, golden: 0.34, night: 0.42 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.74, 13.6, 3.4],
  [0.74, 13.6, 3.2],
  [0.02, 14.4, 3.6],
] as const;
/** The parasols: how far round from the back, how far out, how tall (in u). */
const PARASOLS = [
  [0, 6.6, 20.5],
  [0.95, 7.4, 16.4],
  [-0.95, 7.4, 16.4],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  kasavu: { ground: "#fbf4e2", line: "#c8982a" },
  leaf: { ground: "#2f7a3a", line: "#1c5a2a" },
  jasmine: { ground: "#1c5a2a", line: "#f6f0dc" },
};

/** A pale flower carpet over the whole tile (rings of petals in soft colours) and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    context.fillStyle = "#fffefa";
    context.fillRect(0, 0, px, px);
    const tints = [
      "rgba(240,140,30,0.075)",
      "rgba(216,50,70,0.055)",
      "rgba(246,200,40,0.09)",
      "rgba(70,150,70,0.06)",
      "rgba(140,70,200,0.05)",
    ];
    const scale = size / 25;
    // Rings of wide petals, the outer ones behind the inner
    for (let ring = 7; ring >= 1; ring--) {
      const r = ring * 2.3 * UNIT * scale;
      const count = ring > 4 ? 24 : ring > 2 ? 16 : 8;
      context.fillStyle = tints[ring % tints.length] as string;
      for (let k = 0; k < count; k++) {
        context.save();
        context.translate(px / 2, px / 2);
        context.rotate(((k + (ring % 2) * 0.5) / count) * Math.PI * 2);
        context.beginPath();
        context.moveTo(0, -r);
        context.bezierCurveTo(
          r * 0.2,
          -r * 0.86,
          r * 0.16,
          -r * 0.7,
          0,
          -r * 0.6,
        );
        context.bezierCurveTo(-r * 0.16, -r * 0.7, -r * 0.2, -r * 0.86, 0, -r);
        context.fill();
        context.restore();
      }
      context.strokeStyle = "rgba(206,150,60,0.2)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(px / 2, px / 2, r, 0, 7);
      context.stroke();
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.kasavu as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "leaf") {
        // A banana leaf: a pale midrib, fine veins off it
        context.fillStyle = "#c8dc8a";
        context.fillRect(0, width * 0.47, length, width * 0.06);
        context.strokeStyle = "rgba(20,70,30,0.5)";
        context.lineWidth = 1.5;
        for (let x = 0; x < length; x += UNIT * 0.22) {
          context.beginPath();
          context.moveTo(x, width * 0.47);
          context.lineTo(x + UNIT * 0.5, 0);
          context.moveTo(x, width * 0.53);
          context.lineTo(x + UNIT * 0.5, width);
          context.stroke();
        }
      } else if (frameId === "jasmine") {
        // Deep leaves under the jasmine: a pale line each side
        context.fillStyle = art.line;
        context.globalAlpha = 0.7;
        context.fillRect(0, width * 0.07, length, 2);
        context.fillRect(0, width * 0.93 - 2, length, 2);
        context.globalAlpha = 1;
      } else {
        // Cream cloth with a broad band of gold and two fine lines
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.14, length, width * 0.34);
        context.fillRect(0, width * 0.58, length, 3);
        context.fillRect(0, width * 0.68, length, 3);
        context.fillStyle = "rgba(255,240,190,0.55)";
        for (let x = 0; x < length; x += 5) {
          context.fillRect(x, width * 0.14, 2, width * 0.34);
        }
        context.fillStyle = "rgba(120,80,10,0.35)";
        for (let x = UNIT * 0.5; x < length; x += UNIT) {
          context.beginPath();
          context.moveTo(x, width * 0.2);
          context.lineTo(x + UNIT * 0.22, width * 0.31);
          context.lineTo(x, width * 0.42);
          context.lineTo(x - UNIT * 0.22, width * 0.31);
          context.fill();
        }
      }
    });
    innerLine(
      context,
      px,
      at,
      size,
      frameId === "kasavu" ? art.line : "#1c5a2a",
    );
  });
}

export const onam: SceneDefinition = {
  id: "onam",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_ee_d4, intensity: 2.2 },
  hemisphere: { sky: 0xe2_e8_f4, bounce: 0xff_ea_cc, intensity: 0.5 },
  ground: 0xff_fa_f0,
  snow: 0,
  hero: {
    ao: { intensity: 0.7, radius: 0.6 },
    environment: 0.46,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.3, threshold: 1.8 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "kasavu";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<OnamPalette>(context, {
      id: "onam",
      atlas: atlasTexture([
        pomPicture(MARIGOLD_RINGS),
        blossomPicture(6, 40, 21, 12),
        leafPicture(40),
        starPicture(6, 0.46),
      ]),
      pictures: 4,
      shapes: [
        domeShape(0.28, 5),
        reliefShape((x, y) => 0.06 - 0.3 * x * x + 0.06 * y * y, 3),
      ],
      lift: 3.2,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.65,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.9 },
    });
    const { body, cells, half, part, put, size, u } = kit;

    // ---- Materials
    const metal = brass();
    (metal as THREE.Material).side = THREE.DoubleSide;
    const flame = flameMaterial();
    const silks = Array.from({ length: 3 }, () =>
      standard(0xd8_2a_3a, { roughness: 0.55, side: THREE.DoubleSide }),
    );
    const gold = standard(0xe8_c0_5a, { metalness: 0.6, roughness: 0.4 });
    const hull = standard(0x26_1c_18, { roughness: 0.4 });
    const water = standard(0xa8_d8_e8, { roughness: 0.2 });
    const green = standard(0x3f_8a_3a, { roughness: 0.7 });
    const white = standard(0xff_fc_f4, { roughness: 0.9 });
    const curry = [0xe8_b0_2a, 0xc8_4a_1e, 0x6a_9a_2a, 0xf2_e0_a0].map(
      (color) => standard(color, { roughness: 0.7 }),
    );
    const side = standard(0xf4_ea_d8, { roughness: 0.95 });
    const trim = standard(0xb0_50_0a, { roughness: 0.6 });

    // ---- The lamp: a wide foot, a turned stem, a dish of five flames, a tall bud
    turned(kit, body, metal, [
      [0, 0],
      [3.3, 0],
      [3.5, 0.4],
      [2.6, 0.9],
      [1.3, 1.5],
      [0.8, 2.4],
      [1.4, 3.0],
      [0.75, 3.7],
      [0.7, 6.6],
      [1.3, 7.1],
      [0.7, 7.7],
      [0.65, 9.4],
      [1.2, 9.8],
      [3.3, 10.4],
      [3.5, 10.4],
      [3.5, 10.65],
      [3.2, 10.65],
      [1.4, 10.2],
      [0.6, 10.5],
      [0.5, 11.8],
      [1.0, 12.4],
      [1.1, 13.0],
      [0.5, 13.8],
      [0.2, 14.6],
      [0, 15.4],
    ]);
    const flames: number[] = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + FRONT;
      const x = Math.cos(a) * 3.6 * u;
      const z = Math.sin(a) * 3.6 * u;
      part(
        body,
        new THREE.SphereGeometry(0.5 * u, 10, 6),
        metal,
        x,
        10.55 * u,
        z,
      ).scale.y = 0.4;
      const one = part(body, flameShape(0.4 * u), flame, x, 11.4 * u, z);
      one.castShadow = false;
      flames.push(x, 11.5 * u, z);
    }
    const lit = halos(flames, 1.3 * u, 0xff_c0_60);
    body.add(lit.points);

    // ---- The parasols behind it: a pole, a dome of silk, a gold fringe, marigolds at the rim
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (const [k, [turn, far, tall]] of PARASOLS.entries()) {
      const a = FRONT + Math.PI + turn;
      const x = Math.cos(a) * far * u;
      const z = Math.sin(a) * far * u;
      const wide = k === 0 ? 4.2 : 3.5;
      const umbrella = new THREE.Group();
      umbrella.position.set(x, 0, z);
      body.add(umbrella);
      part(
        umbrella,
        new THREE.CylinderGeometry(0.16 * u, 0.2 * u, tall * u, 10),
        metal,
        0,
        (tall / 2) * u,
        0,
      );
      part(
        umbrella,
        new THREE.CylinderGeometry(0.9 * u, 1.1 * u, 0.3 * u, 16),
        metal,
        0,
        0.15 * u,
        0,
      );
      turned(
        kit,
        umbrella,
        silks[k] as THREE.Material,
        [
          [0, 1.5],
          [wide * 0.3, 1.3],
          [wide * 0.66, 0.8],
          [wide * 0.92, 0.1],
          [wide, -0.5],
          [wide, -1.9],
        ],
        tall - 0.4,
        28,
      );
      for (const [y, thick] of [
        [-0.5, 0.11],
        [-1.2, 0.07],
        [-1.9, 0.12],
      ] as const) {
        part(
          umbrella,
          new THREE.TorusGeometry((wide + 0.02) * u, thick * u, 6, 40),
          gold,
          0,
          (tall - 0.4 + y) * u,
          0,
        ).rotation.x = Math.PI / 2;
      }
      const tassel = new THREE.ConeGeometry(0.16 * u, 0.9 * u, 6);
      for (let j = 0; j < 22; j++) {
        const b = (j / 22) * Math.PI * 2;
        part(
          umbrella,
          tassel,
          gold,
          Math.cos(b) * wide * u,
          (tall - 2.7) * u,
          Math.sin(b) * wide * u,
        );
      }
      part(
        umbrella,
        new THREE.SphereGeometry(0.5 * u, 12, 8),
        metal,
        0,
        (tall + 1.3) * u,
        0,
      );
      part(
        umbrella,
        new THREE.ConeGeometry(0.22 * u, 1.3 * u, 8),
        metal,
        0,
        (tall + 2.2) * u,
        0,
      );
      // Marigolds strung round its rim
      const blooms = k === 0 ? 16 : 13;
      for (let j = 0; j < blooms; j++) {
        const b = (j / blooms) * Math.PI * 2;
        point.set(
          x + Math.cos(b) * (wide + 0.25) * u,
          (tall - 0.9) * u,
          z + Math.sin(b) * (wide + 0.25) * u,
        );
        normal.set(Math.cos(b), 0.25, Math.sin(b));
        put(true, point, normal, 1.35 * u, MARIGOLD, j % 2 ? 0 : 4, {
          shape: 0,
        });
      }
    }

    // ---- The flower carpet: rings out to the frame, each one flower in two colours by turns
    const wanted = cells.length + 40;
    const inner = 4.4 * u;
    const free = kit.clearOf(inner, PROPS);
    const across = Math.min(
      2.1 * u,
      Math.sqrt(
        (kit.clearArea(inner, PROPS) * 0.86) / Math.max(1, wanted - 42),
      ),
    );
    const reach = kit.quiet * Math.SQRT2;
    for (
      let ring = 0, r = inner + across * 0.6;
      r < reach;
      ring++, r += across
    ) {
      const count = Math.max(8, Math.round((r * 2 * Math.PI) / across / 8) * 8);
      const kind = [BLOOM, MARIGOLD, LEAF, STAR, MARIGOLD][ring % 5] as number;
      const pair = (
        [
          [1, 3],
          [4, 0],
          [2, 2],
          [3, 1],
          [0, 4],
        ] as const
      )[ring % 5] as readonly [number, number];
      for (let i = 0; i < count; i++) {
        const a = ((i + (ring % 2) * 0.5) / count) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!free(x, z)) continue;
        // Parasols' feet stand in the carpet
        if (
          PARASOLS.some(
            ([turn, far]) =>
              Math.hypot(
                x - Math.cos(FRONT + Math.PI + turn) * far * u,
                z - Math.sin(FRONT + Math.PI + turn) * far * u,
              ) <
              1.3 * u,
          )
        ) {
          continue;
        }
        const flat = kind === LEAF || kind === STAR;
        point.set(x, flat ? 0.06 : 0.1, z);
        put(
          true,
          point,
          up,
          across * (flat ? 1.06 : 1.1),
          kind,
          pair[Math.floor((i / count) * 16 + ring) % 2] as number,
          { shape: flat ? 1 : 0, spin: -a - Math.PI / 2 },
        );
      }
    }

    // ---- Glossy beads on the lamp's dish and foot
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      const high = i % 2 === 0;
      return new THREE.Vector3(
        Math.cos(a) * (high ? 2.4 : 3.0) * u,
        (high ? 10.65 : 0.7) * u + radius,
        Math.sin(a) * (high ? 2.4 : 3.0) * u,
      );
    });

    // ---- Beside it: a feast on a banana leaf, a brass measure of rice, the snake boat
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.2);
      const leaf = part(
        set,
        new THREE.SphereGeometry(1, 20, 8),
        green,
        0,
        0.08,
        0,
      );
      leaf.scale.set(3.5, 0.05, 2);
      part(
        set,
        new THREE.BoxGeometry(6.8, 0.1, 0.12),
        curry[3] as THREE.Material,
        0,
        0.14,
        0,
      );
      const rice = part(
        set,
        new THREE.SphereGeometry(1.1, 16, 10),
        white,
        0.4,
        0.2,
        0.7,
      );
      rice.scale.y = 0.6;
      for (let k = 0; k < 7; k++) {
        const heap = part(
          set,
          new THREE.SphereGeometry(0.42, 10, 8),
          curry[k % 3] as THREE.Material,
          -2.4 + k * 0.8,
          0.2,
          -0.9,
        );
        heap.scale.y = 0.6;
      }
      part(
        set,
        new THREE.CylinderGeometry(0.8, 0.8, 0.06, 16),
        curry[3] as THREE.Material,
        -1.8,
        0.2,
        0.7,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.34, 0.34, 0.9, 10),
        curry[0] as THREE.Material,
        2.2,
        0.36,
        0.6,
      ).rotation.z = Math.PI / 2;
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      turned(
        kit,
        set,
        metal,
        [
          [0, 0],
          [1.5, 0],
          [1.6, 0.2],
          [1.5, 0.4],
          [1.9, 2.4],
          [2.1, 2.5],
          [2.1, 2.8],
          [1.8, 2.8],
          [1.7, 2.5],
          [0, 2.4],
        ],
        0,
        28,
        1,
      );
      for (const y of [0.9, 1.7]) {
        part(
          set,
          new THREE.TorusGeometry(1.62 + y * 0.2, 0.07, 6, 28),
          metal,
          0,
          y,
          0,
        ).rotation.x = Math.PI / 2;
      }
      const heap = part(
        set,
        new THREE.SphereGeometry(1.8, 18, 10),
        white,
        0,
        2.7,
        0,
      );
      heap.scale.y = 0.55;
      // A spray of coconut blossom stood in the rice
      for (let k = 0; k < 9; k++) {
        const stem = part(
          set,
          new THREE.CylinderGeometry(0.04, 0.07, 3.4, 5),
          curry[0] as THREE.Material,
          Math.cos(k * 0.7) * 0.5,
          4.7,
          Math.sin(k * 0.7) * 0.5,
        );
        stem.rotation.set((k % 3) * 0.14 - 0.14, 0, (k - 4) * 0.11);
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.1, 0.95);
      const pool = part(
        set,
        new THREE.CylinderGeometry(1, 1, 0.06, 36),
        water,
        0,
        0.04,
        0,
      );
      pool.scale.set(5.6, 1, 1.5);
      pool.castShadow = false;
      const boat = part(
        set,
        new THREE.SphereGeometry(1, 20, 10),
        hull,
        0,
        0.5,
        0,
      );
      boat.scale.set(4.9, 0.42, 0.56);
      // The stern rises high and curls; the prow is low with a brass tip
      const stern = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.0, 0.6, 0),
        new THREE.Vector3(-4.9, 1.3, 0),
        new THREE.Vector3(-5.3, 2.5, 0),
        new THREE.Vector3(-5.0, 3.5, 0),
        new THREE.Vector3(-4.4, 3.8, 0),
      ]);
      part(set, new THREE.TubeGeometry(stern, 14, 0.22, 8), hull);
      part(set, new THREE.SphereGeometry(0.34, 10, 8), metal, -4.3, 3.8, 0);
      const prow = part(
        set,
        new THREE.ConeGeometry(0.3, 1.5, 8),
        metal,
        5.2,
        0.72,
        0,
      );
      prow.rotation.z = -Math.PI / 2 + 0.25;
      for (let k = 0; k < 9; k++) {
        for (const sideOf of [-1, 1]) {
          const oar = part(
            set,
            new THREE.CylinderGeometry(0.05, 0.05, 2.1, 5),
            metal,
            -3.2 + k * 0.8,
            0.78,
            sideOf * 0.95,
          );
          oar.rotation.x = sideOf * 1.05;
        }
      }
      part(
        set,
        new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6),
        metal,
        0.2,
        1.8,
        0,
      );
      part(
        set,
        new THREE.ConeGeometry(0.9, 0.6, 14),
        silks[0] as THREE.Material,
        0.2,
        3.0,
        0,
      );
    }

    // ---- The finder eyes: a round bloom inside each square of flowers
    for (const eye of kit.eyes) {
      const one = new THREE.Group();
      const head = part(
        one,
        new THREE.SphereGeometry(1.44, 20, 12),
        kit.eyeDark[0],
        0,
        0.6,
        0,
      );
      head.scale.y = 0.5;
      const heart = part(
        one,
        new THREE.SphereGeometry(0.62, 14, 10),
        kit.eyeDark[1],
        0,
        1.2,
        0,
      );
      heart.scale.y = 0.6;
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "jasmine") {
      // Strings of jasmine buds all round, an orange flower now and then
      const bud = new THREE.SphereGeometry(0.3, 8, 6);
      const head = new THREE.IcosahedronGeometry(0.5, 1);
      const orange = standard(0xf0_82_18, { roughness: 0.7 });
      for (const [row, inset] of [0.3, 0.7].entries()) {
        for (const [i, p] of bandRing(size, 0.62, inset, row * 0.5).entries()) {
          if (i % 9 === 4) {
            part(frame, head, orange, p.x, 0.3, p.z).scale.y = 0.62;
          } else {
            part(frame, bud, white, p.x, 0.24, p.z).scale.y = 0.8;
          }
        }
      }
    } else if (frameId === "leaf") {
      for (const [x, z] of bandCorners(size)) {
        const head = part(
          frame,
          new THREE.IcosahedronGeometry(0.8, 1),
          curry[0] as THREE.Material,
          x,
          0.4,
          z,
        );
        head.scale.y = 0.6;
      }
    } else {
      bandRails(kit, gold, [0.04, 0.96], 0.12);
      for (const [x, z] of bandCorners(size)) {
        part(frame, new THREE.SphereGeometry(0.6, 16, 10), metal, x, 0.5, z);
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 24 * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 2 ? MARIGOLD : BLOOM,
        colour: (cell.x + cell.y) % 2 ? 4 : 1,
        shape: 0,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        metal.color.setHex(p.metal);
        trim.color.setHex(p.trim);
        for (const [i, silk] of silks.entries()) {
          silk.color.setHex(p.silks[i % p.silks.length] as number);
        }
      },
      onLight(light, time, left) {
        const flicker = motion
          ? 0.88 + 0.08 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 13.1)
          : 1;
        flame.emissiveIntensity = (GLOW[light] ?? GLOW.day) * flicker * left;
        lit.material.opacity = (HALO[light] ?? 0.3) * flicker * left;
      },
    });
  },
};

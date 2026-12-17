import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  ballPicture,
  bandRails,
  blossomPicture,
  discPicture,
  fillFloor,
  innerLine,
  type Picture,
  rosePicture,
  seeded,
  turned,
  UNIT,
} from "./festive-bits";
import {
  ANGLED,
  atlasTexture,
  bandCorners,
  bandRing,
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
 * Lunar New Year: an old blossom tree in a lacquer tub, its boughs hung with
 * round red lanterns that glow after dark; a stand of firecracker strings,
 * a tray heaped with gold ingots and coins, a bowl of mandarins with red
 * envelopes; a pale lattice floor. At each finder eye a lantern seen from
 * above. No figures, no writing.
 *
 * At an angle the tree is free of the code. Every blossom on the boughs and
 * every blossom, coin, mandarin and peony on the floor has a second pose flat
 * inside one dark module and flies there as the scene turns to face you
 * (piece-kit.ts).
 */

interface LunarPalette extends KitPalette {
  floor: number;
  /** The lanterns' silk, bright */
  lantern: number;
  metal: number;
  trim: number;
  tub: number;
}

// darks: red, plum, old gold, jade, deep crimson
const PALETTES: Record<string, LunarPalette> = {
  mixed: {
    darks: [0x5e_0a_12, 0x5c_0c_38, 0x48_30_00, 0x0e_4a_3a, 0x56_0c_0c],
    pales: [0xff_d8_d0, 0xff_e8_b0, 0xff_d0_e0],
    lights: [0xf8_b0_a0, 0xf6_c8_4e, 0xf8_b8_c8, 0xf6_d8_8a],
    lantern: 0xd8_1e_24,
    floor: 0xff_f8_ee,
    metal: 0xe8_b8_3a,
    trim: 0x9a_14_1a,
    tub: 0x9a_14_1a,
  },
  crimson: {
    darks: [0x5e_0a_12, 0x56_0c_0c, 0x64_16_0c, 0x5c_0c_22, 0x4a_0c_10],
    pales: [0xff_d8_d0, 0xff_e0_c8, 0xff_d0_d8],
    lights: [0xf8_b0_a0, 0xf6_c8_4e, 0xf8_b8_b8, 0xf6_d8_8a],
    lantern: 0xd8_1e_24,
    floor: 0xff_f6_f0,
    metal: 0xe8_b8_3a,
    trim: 0x8a_10_18,
    tub: 0x8a_10_18,
  },
  gold: {
    darks: [0x6b_4a_00, 0x7a_32_08, 0x5a_3a_04, 0x70_3c_04, 0x6a_24_10],
    pales: [0xff_e8_a0, 0xff_f4_d0, 0xff_d8_b0],
    lights: [0xf6_c8_4e, 0xf8_e4_a8, 0xf8_b8_6a, 0xf6_d8_8a],
    lantern: 0xe8_a0_18,
    floor: 0xff_fa_e8,
    metal: 0xf0_c4_4a,
    trim: 0x8a_5a_08,
    tub: 0x7a_1a_10,
  },
  jade: {
    darks: [0x0e_4a_3a, 0x14_40_1e, 0x0e_3a_4a, 0x1c_4a_2a, 0x10_30_28],
    pales: [0xd0_f0_e0, 0xe8_f6_d0, 0xd0_ec_f0],
    lights: [0xb0_e4_d0, 0xf2_e2_8a, 0xc8_e4_a0, 0xb8_dc_e4],
    lantern: 0x1e_9a_78,
    floor: 0xf4_fb_f4,
    metal: 0xe0_c0_5a,
    trim: 0x0e_5a_46,
    tub: 0x0e_4a_3a,
  },
  plum: {
    darks: [0x7a_10_48, 0x5a_14_6a, 0x8a_10_30, 0x6a_10_60, 0x4a_14_4a],
    pales: [0xff_d8_ec, 0xec_d8_ff, 0xff_d8_dc],
    lights: [0xf6_b8_d8, 0xf6_d8_8a, 0xdc_c0_f6, 0xf8_b8_c0],
    lantern: 0xd8_2a_7a,
    floor: 0xfe_f6_fa,
    metal: 0xe4_bc_4e,
    trim: 0x8a_14_52,
    tub: 0x6a_10_40,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    lantern: 0x2a_26_28,
    floor: 0xfa_f6_ee,
    metal: 0xd6_b0_5a,
    trim: 0x1e_1b_1c,
    tub: 0x24_20_22,
  },
};

const BLOSSOM = 0;
const COIN = 1;
const MANDARIN = 2;
const PEONY = 3;
/** The lanterns' glow and their halos, by light. */
const GLOW: Record<LightId, number> = { day: 0.22, golden: 0.9, night: 1.9 };
const HALO: Record<LightId, number> = { day: 0, golden: 0.2, night: 0.4 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.6, 13.6, 3.4],
  [0.6, 13.6, 3.2],
  [0.02, 14.4, 3.6],
] as const;
/** The boughs: points (across the view, up, towards the viewer) in u, and how thick. */
const BOUGHS: readonly (readonly [
  number,
  readonly (readonly [number, number, number])[],
])[] = [
  [
    0.46,
    [
      [0, 7, 0],
      [-3, 9.5, 0.5],
      [-6, 11, 1],
      [-8.8, 13.6, 0.5],
    ],
  ],
  [
    0.46,
    [
      [0, 9, 0],
      [3, 11, -0.5],
      [6.5, 12, 0.5],
      [9.2, 14.6, 0],
    ],
  ],
  [
    0.4,
    [
      [0, 11.5, 0],
      [-2, 14.5, -1],
      [-4.6, 17, -0.5],
      [-5.8, 20, 0],
    ],
  ],
  [
    0.4,
    [
      [0, 12, 0],
      [2, 15.5, 1],
      [4.2, 18.4, 0.5],
      [4.8, 21.4, 0],
    ],
  ],
  [
    0.38,
    [
      [0, 8, 0],
      [-1, 10, 3],
      [-2, 12, 5.5],
      [-1.5, 14.5, 7],
    ],
  ],
  [
    0.38,
    [
      [0, 10, 0],
      [1.5, 12, -3],
      [3, 14.5, -5.5],
      [2.5, 17, -7],
    ],
  ],
  [
    0.36,
    [
      [0, 12.4, 0],
      [0.4, 16, 0],
      [-0.4, 20, 0.5],
      [0.5, 23.4, 0],
    ],
  ],
];
/** Where the lanterns hang: bough, how far along it, how long the cord (u). */
const LANTERNS = [
  [0, 1, 1.4],
  [1, 1, 1.4],
  [0, 0.5, 2.2],
  [1, 0.52, 2.4],
  [2, 0.62, 1.8],
  [3, 0.6, 1.8],
  [4, 1, 2.6],
  [5, 1, 1.2],
  [2, 1, 1.2],
  [3, 1, 1.2],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  lattice: { ground: "#b81e24", line: "#f2c860" },
  lacquer: { ground: "#241a1a", line: "#e8b83a" },
  blossom: { ground: "#fbe2e2", line: "#c8506a" },
};

/** A coin from above: a round with a raised rim and a square hole. */
const coinPicture: Picture = (context, tools) => {
  discPicture(178, 108)(context, tools);
  context.strokeStyle = tools.grey(150, 0.8);
  context.lineWidth = 3;
  context.beginPath();
  context.arc(0, 0, 36, 0, 7);
  context.stroke();
  context.fillStyle = tools.grey(70);
  context.fillRect(-15, -15, 30, 30);
  context.strokeStyle = tools.grey(250, 0.7);
  context.strokeRect(-18, -18, 36, 36);
};

/** A pale lattice over the whole tile and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    context.fillStyle = "#fffdf8";
    context.fillRect(0, 0, px, px);
    // The lattice: squares set cornerwise, joined by short bars
    const step = UNIT * 2;
    context.strokeStyle = "rgba(196,60,50,0.07)";
    context.lineWidth = 3;
    for (let x = step / 2; x < px + step; x += step) {
      for (let y = step / 2; y < px + step; y += step) {
        context.beginPath();
        context.moveTo(x, y - step * 0.3);
        context.lineTo(x + step * 0.3, y);
        context.lineTo(x, y + step * 0.3);
        context.lineTo(x - step * 0.3, y);
        context.closePath();
        context.moveTo(x + step * 0.3, y);
        context.lineTo(x + step * 0.7, y);
        context.moveTo(x, y + step * 0.3);
        context.lineTo(x, y + step * 0.7);
        context.stroke();
      }
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.lattice as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      context.strokeStyle = art.line;
      context.fillStyle = art.line;
      if (frameId === "blossom") {
        // Soft petals drifting along a pale band
        context.globalAlpha = 0.35;
        for (let x = UNIT * 0.4; x < length; x += UNIT * 0.8) {
          context.beginPath();
          context.ellipse(
            x,
            width * (0.3 + 0.4 * ((x / UNIT) % 1)),
            UNIT * 0.16,
            UNIT * 0.09,
            x,
            0,
            7,
          );
          context.fill();
        }
        context.globalAlpha = 1;
      } else if (frameId === "lacquer") {
        // Black lacquer: a gold line each side, a row of studs
        context.fillRect(0, width * 0.12, length, 3);
        context.fillRect(0, width * 0.88 - 3, length, 3);
        for (let x = UNIT * 0.5; x < length; x += UNIT) {
          context.beginPath();
          context.arc(x, width / 2, UNIT * 0.1, 0, 7);
          context.fill();
        }
      } else {
        // A gold key fret along a red band
        context.lineWidth = 3;
        context.fillRect(0, width * 0.1, length, 3);
        context.fillRect(0, width * 0.9 - 3, length, 3);
        const k = UNIT * 0.9;
        for (let x = k * 0.2; x < length; x += k) {
          context.beginPath();
          context.moveTo(x, width * 0.74);
          context.lineTo(x, width * 0.26);
          context.lineTo(x + k * 0.62, width * 0.26);
          context.lineTo(x + k * 0.62, width * 0.58);
          context.lineTo(x + k * 0.3, width * 0.58);
          context.lineTo(x + k * 0.3, width * 0.42);
          context.moveTo(x, width * 0.74);
          context.lineTo(x + k, width * 0.74);
          context.stroke();
        }
      }
    });
    innerLine(
      context,
      px,
      at,
      size,
      frameId === "blossom" ? art.line : "#b81e24",
    );
  });
}

export const lunar: SceneDefinition = {
  id: "lunar",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_ee_d4, intensity: 2.2 },
  hemisphere: { sky: 0xe2_e8_f4, bounce: 0xff_e4_cc, intensity: 0.5 },
  ground: 0xff_f8_ee,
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
    const frameId = choice?.frame ?? "lattice";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<LunarPalette>(context, {
      id: "lunar",
      atlas: atlasTexture([
        blossomPicture(5, 38, 24, 12),
        coinPicture,
        ballPicture(184),
        rosePicture,
      ]),
      pictures: 4,
      shapes: [
        domeShape(0.3, 5),
        reliefShape((x, y) => 0.08 - 0.12 * (x * x + y * y), 3),
      ],
      lift: 3.4,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.6,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.9 },
    });
    const { body, half, part, put, size, u } = kit;
    const rand = seeded(11);

    // ---- Materials
    const bark = standard(0x3a_2a_24, { roughness: 0.9 });
    const tub = standard(0x9a_14_1a, { roughness: 0.3 });
    const soil = standard(0x2a_20_1c, { roughness: 1 });
    const gold = standard(0xe8_b8_3a, { metalness: 0.75, roughness: 0.3 });
    const silk = standard(0xd8_1e_24, { roughness: 0.45 });
    silk.emissive = new THREE.Color(0xd8_1e_24);
    const red = standard(0xc8_1c_20, { roughness: 0.5 });
    const orange = standard(0xf0_8a_1c, { roughness: 0.55 });
    const green = standard(0x2f_7a_3a, { roughness: 0.7 });
    const wood = standard(0x4a_2a_20, { roughness: 0.6 });
    const side = standard(0xf4_e8_dc, { roughness: 0.95 });
    const trim = standard(0x9a_14_1a, { roughness: 0.6 });

    // ---- The tub and the trunk
    turned(kit, body, tub, [
      [0, 0],
      [2.6, 0],
      [2.8, 0.3],
      [3.3, 2.6],
      [3.5, 2.7],
      [3.5, 3.1],
      [3.0, 3.1],
      [2.9, 2.8],
      [0, 2.8],
    ]);
    for (const y of [0.5, 2.9]) {
      part(
        body,
        new THREE.TorusGeometry((y < 1 ? 2.86 : 3.5) * u, 0.13 * u, 6, 40),
        gold,
        0,
        y * u,
        0,
      ).rotation.x = Math.PI / 2;
    }
    part(
      body,
      new THREE.CylinderGeometry(2.95 * u, 2.95 * u, 0.2 * u, 28),
      soil,
      0,
      2.85 * u,
      0,
    );
    const across = new THREE.Vector3(-Math.sin(FRONT), 0, Math.cos(FRONT));
    const toward = new THREE.Vector3(Math.cos(FRONT), 0, Math.sin(FRONT));
    const spot = (s: number, y: number, c: number) =>
      new THREE.Vector3(
        (across.x * s + toward.x * c) * u,
        y * u,
        (across.z * s + toward.z * c) * u,
      );
    const limb = (curve: THREE.Curve<THREE.Vector3>, thick: number) =>
      part(body, new THREE.TubeGeometry(curve, 28, thick * u, 7), bark);
    limb(
      new THREE.CatmullRomCurve3([
        spot(0, 2.6, 0),
        spot(0.5, 4.6, 0.2),
        spot(-0.5, 7, 0.2),
        spot(0.3, 9.6, -0.1),
        spot(0, 12.6, 0),
      ]),
      0.8,
    );
    part(
      body,
      new THREE.ConeGeometry(1.5 * u, 2.4 * u, 9),
      bark,
      0,
      3.9 * u,
      0,
    );

    // ---- The boughs, their blossoms and the lanterns
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const curves = BOUGHS.map(([thick, points]) => {
      const curve = new THREE.CatmullRomCurve3(
        points.map(([s, y, c]) => spot(s, y, c)),
      );
      limb(curve, thick);
      part(body, new THREE.SphereGeometry(thick * u, 7, 6), bark).position.copy(
        curve.getPoint(1),
      );
      return curve;
    });
    let flower = 0;
    for (const curve of curves) {
      for (let t = 0.24; t <= 1.001; t += 0.062) {
        const at = curve.getPoint(Math.min(1, t));
        for (let k = 0; k < 2; k++) {
          const a = rand() * Math.PI * 2;
          const out = 0.7 + rand() * 0.8;
          normal
            .set(Math.cos(a), 0.5 + rand() * 0.6, Math.sin(a))
            .addScaledVector(toward, 0.7)
            .normalize();
          point
            .set(
              Math.cos(a) * out * u,
              (rand() - 0.3) * 1.2 * u,
              Math.sin(a) * out * u,
            )
            .add(at);
          put(
            true,
            point,
            normal,
            (1.35 + rand() * 0.4) * u,
            BLOSSOM,
            [0, 1, 4, 1, 0][flower % 5] as number,
            {
              shape: 1,
              spin: rand() * 6,
            },
          );
          flower++;
        }
      }
    }
    const glows: number[] = [];
    for (const [bough, t, cord] of LANTERNS) {
      const at = (curves[bough] as THREE.CatmullRomCurve3).getPoint(t);
      const one = new THREE.Group();
      one.position.set(at.x, at.y - (cord + 2.7) * u, at.z);
      body.add(one);
      turned(
        kit,
        one,
        silk,
        [
          [0, 0],
          [0.62, 0],
          [1.2, 0.5],
          [1.5, 1.3],
          [1.2, 2.1],
          [0.62, 2.6],
          [0, 2.6],
        ],
        0,
        20,
      );
      // Gold ribs, caps and a tassel
      for (let k = 0; k < 6; k++) {
        const rib = part(
          one,
          new THREE.TorusGeometry(1.3 * u, 0.035 * u, 4, 20),
          gold,
          0,
          1.3 * u,
          0,
        );
        rib.scale.set(1, 1.0, 1.16);
        rib.rotation.y = (k / 6) * Math.PI;
      }
      part(
        one,
        new THREE.CylinderGeometry(0.66 * u, 0.66 * u, 0.3 * u, 14),
        gold,
        0,
        2.7 * u,
        0,
      );
      part(
        one,
        new THREE.CylinderGeometry(0.66 * u, 0.66 * u, 0.3 * u, 14),
        gold,
        0,
        -0.1 * u,
        0,
      );
      part(
        one,
        new THREE.CylinderGeometry(0.03 * u, 0.03 * u, cord * u, 4),
        gold,
        0,
        (2.8 + cord / 2) * u,
        0,
      );
      part(
        one,
        new THREE.ConeGeometry(0.26 * u, 1.3 * u, 8),
        gold,
        0,
        -0.9 * u,
        0,
      );
      glows.push(at.x, at.y - (cord + 1.4) * u, at.z);
    }
    const lit = halos(glows, 4.2 * u, 0xff_70_40);
    body.add(lit.points);

    // ---- Blossoms, coins, mandarins and peonies across the floor
    fillFloor(kit, PROPS, 4.2 * u, 1.9 * u, (x, z, room) => {
      const pick = rand();
      const picture =
        pick < 0.42
          ? BLOSSOM
          : pick < 0.66
            ? COIN
            : pick < 0.84
              ? MANDARIN
              : PEONY;
      const raised = picture === MANDARIN || picture === PEONY;
      point.set(x, raised ? 0.1 : 0.06, z);
      put(
        true,
        point,
        up,
        room * (picture === BLOSSOM ? 1.12 : raised ? 0.98 : 1.02),
        picture,
        picture === COIN
          ? 2
          : picture === MANDARIN
            ? rand() < 0.5
              ? 2
              : 4
            : Math.floor(rand() * 5),
        { shape: raised ? 0 : 1, spin: rand() * 6 },
      );
    });

    // ---- Glossy beads round the tub
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      return new THREE.Vector3(
        Math.cos(a) * 2.2 * u,
        2.95 * u + radius,
        Math.sin(a) * 2.2 * u,
      );
    });

    // ---- Beside it: gold ingots on a tray, firecrackers on a stand, mandarins and red envelopes
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.2);
      part(set, new THREE.CylinderGeometry(3.2, 3.0, 0.3, 8), red, 0, 0.15, 0);
      part(
        set,
        new THREE.TorusGeometry(3.1, 0.12, 6, 8),
        gold,
        0,
        0.32,
        0,
      ).rotation.x = Math.PI / 2;
      const ingot = (x: number, y: number, z: number, turn: number) => {
        const one = new THREE.Group();
        one.position.set(x, y, z);
        one.rotation.y = turn;
        set.add(one);
        const boat = part(
          one,
          new THREE.SphereGeometry(
            0.8,
            14,
            8,
            0,
            Math.PI * 2,
            Math.PI / 2,
            Math.PI / 2,
          ),
          gold,
          0,
          0.5,
          0,
        );
        boat.scale.set(1.35, 0.62, 0.8);
        const rim = part(
          one,
          new THREE.CylinderGeometry(0.8, 0.8, 0.1, 16),
          gold,
          0,
          0.5,
          0,
        );
        rim.scale.set(1.35, 1, 0.8);
        part(
          one,
          new THREE.SphereGeometry(0.44, 12, 8),
          gold,
          0,
          0.58,
          0,
        ).scale.y = 0.75;
      };
      for (const [x, z] of [
        [-1.5, -0.8],
        [0.2, -1.1],
        [1.6, -0.3],
        [-1.1, 0.9],
        [0.6, 0.8],
      ] as const) {
        ingot(x, 0.3, z, x * 0.6);
      }
      ingot(-0.5, 0.95, -0.1, 0.4);
      ingot(0.8, 0.95, 0.1, -0.5);
      ingot(0.1, 1.6, 0, 0.1);
      for (let k = 0; k < 7; k++) {
        const coin = part(
          set,
          new THREE.CylinderGeometry(0.42, 0.42, 0.08, 14),
          gold,
          2.2 + (k % 2) * 0.3,
          0.36 + k * 0.085,
          1.3 - (k % 3) * 0.08,
        );
        coin.rotation.y = k;
      }
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(1.3, 1.5, 0.3, 14),
        wood,
        0,
        0.15,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.12, 0.14, 6.6, 8),
        wood,
        0,
        3.4,
        0,
      );
      part(set, new THREE.BoxGeometry(4.6, 0.2, 0.2), wood, 0, 6.5, 0);
      part(set, new THREE.SphereGeometry(0.26, 10, 8), gold, 0, 6.85, 0);
      const cracker = new THREE.CylinderGeometry(0.17, 0.17, 0.78, 8);
      const cap = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 8);
      for (const x of [-1.9, 0, 1.9]) {
        part(set, new THREE.BoxGeometry(0.6, 0.36, 0.3), gold, x, 6.2, 0);
        part(
          set,
          new THREE.CylinderGeometry(0.03, 0.03, 5, 4),
          gold,
          x,
          3.6,
          0,
        );
        for (let k = 0; k < 11; k++) {
          for (const lean of [-1, 1]) {
            const one = new THREE.Group();
            one.position.set(
              x + lean * 0.3,
              5.7 - k * 0.42,
              lean * (k % 2 ? 0.16 : -0.16),
            );
            one.rotation.z = lean * 0.62;
            one.rotation.y = k * 0.9;
            set.add(one);
            part(one, cracker, red);
            part(one, cap, gold, 0, 0.42, 0);
            part(one, cap, gold, 0, -0.42, 0);
          }
        }
        part(
          set,
          new THREE.ConeGeometry(0.2, 0.9, 6),
          gold,
          x,
          0.75,
          0,
        ).rotation.x = Math.PI;
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.1, 1.15);
      turned(
        kit,
        set,
        tub,
        [
          [0, 0],
          [1.2, 0],
          [1.3, 0.3],
          [2.4, 1.2],
          [2.6, 1.3],
          [2.4, 1.4],
          [0, 1.0],
        ],
        0,
        24,
        1,
      );
      const fruit = new THREE.SphereGeometry(0.62, 14, 10);
      const leafOf = new THREE.SphereGeometry(0.3, 8, 6);
      const heap = [
        [-1.1, 1.6, -0.6],
        [0.1, 1.6, -1.2],
        [1.2, 1.6, -0.5],
        [-0.9, 1.6, 0.8],
        [0.4, 1.6, 0.2],
        [1.2, 1.6, 0.9],
        [-0.4, 2.4, -0.4],
        [0.7, 2.4, -0.2],
        [0.1, 2.4, 0.7],
        [0.1, 3.2, 0],
      ] as const;
      for (const [k, [x, y, z]] of heap.entries()) {
        part(set, fruit, orange, x, y, z).scale.y = 0.86;
        if (k % 2 === 1 || k === 9) {
          const leaf = part(set, leafOf, green, x + 0.2, y + 0.56, z);
          leaf.scale.set(1.5, 0.25, 0.7);
          leaf.rotation.y = k;
        }
      }
      // Red envelopes fanned beside the bowl: plain, a gold round on each
      for (let k = 0; k < 3; k++) {
        const one = new THREE.Group();
        one.position.set(-3.4 + k * 0.25, 0.08 + k * 0.07, 0.9 - k * 0.3);
        one.rotation.y = 0.5 - k * 0.3;
        set.add(one);
        part(one, new THREE.BoxGeometry(1.5, 0.06, 2.4), red);
        part(
          one,
          new THREE.CylinderGeometry(0.32, 0.32, 0.03, 14),
          gold,
          0,
          0.045,
          0,
        );
      }
      for (let k = 0; k < 3; k++) {
        part(
          set,
          fruit,
          orange,
          3.3 + (k % 2) * 0.5,
          0.55,
          -0.8 + k * 0.9,
        ).scale.y = 0.86;
      }
    }

    // ---- The finder eyes: a round lantern from above inside each square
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
      head.scale.y = 0.55;
      part(
        one,
        new THREE.CylinderGeometry(0.6, 0.6, 0.3, 14),
        kit.eyeDark[1],
        0,
        1.3,
        0,
      );
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "blossom") {
      const petal = new THREE.SphereGeometry(0.26, 8, 6);
      const pink = standard(0xf0_8a_a8, { roughness: 0.7 });
      for (const [i, p] of bandRing(size, 1.9, 0.5, 0.3).entries()) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + i;
          part(
            frame,
            petal,
            pink,
            p.x + Math.cos(a) * 0.34,
            0.16,
            p.z + Math.sin(a) * 0.34,
          ).scale.y = 0.4;
        }
        part(frame, new THREE.SphereGeometry(0.16, 8, 6), gold, p.x, 0.24, p.z);
      }
    } else if (frameId === "lacquer") {
      bandRails(kit, gold, [0.04, 0.96], 0.12);
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.CylinderGeometry(0.62, 0.62, 0.16, 20),
          gold,
          x,
          0.1,
          z,
        );
        part(frame, new THREE.BoxGeometry(0.4, 0.2, 0.4), wood, x, 0.14, z);
      }
    } else {
      bandRails(kit, gold, [0.04, 0.96], 0.12);
      for (const [x, z] of bandCorners(size)) {
        const knob = part(
          frame,
          new THREE.SphereGeometry(0.7, 16, 10),
          silk,
          x,
          0.4,
          z,
        );
        knob.scale.y = 0.7;
        part(
          frame,
          new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12),
          gold,
          x,
          0.9,
          z,
        );
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 25 * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 2 ? BLOSSOM : PEONY,
        colour: (cell.x + cell.y) % 2 ? 1 : 0,
        shape: (cell.x + cell.y) % 2 ? 1 : 0,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        gold.color.setHex(p.metal);
        silk.color.setHex(p.lantern);
        silk.emissive.setHex(p.lantern);
        tub.color.setHex(p.tub);
        trim.color.setHex(p.trim);
      },
      onLight(light, time, left) {
        const flicker = motion ? 0.94 + 0.06 * Math.sin(time * 2.1) : 1;
        silk.emissiveIntensity = (GLOW[light] ?? GLOW.day) * flicker * left;
        lit.material.opacity = (HALO[light] ?? 0) * flicker * left;
      },
    });
  },
};

import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  blossomPicture,
  fillFloor,
  flameMaterial,
  flameShape,
  innerLine,
  leafPicture,
  MARIGOLD_RINGS,
  type Picture,
  pomPicture,
  softPoints,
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
import { BAND } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Pongal: a big clay pot with painted bands, a garland and turmeric leaves
 * at its neck, boiling over on three stones above a wood fire; four tall
 * sugarcanes tied over it with their leaves spraying out at the top and a
 * string of mango leaves between them; a kolam drawn over the floor; a
 * banana leaf with bananas and a coconut, a brass bowl of rice with jaggery,
 * a bundle of cut cane. At each finder eye a small pot inside a square of
 * marigolds. No figures.
 *
 * At an angle the pot and the canes are free of the code. Every marigold,
 * leaf, kolam flower and little pot has a second pose flat inside one dark
 * module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface PongalPalette extends KitPalette {
  cane: number;
  /** The floor's tint (light) */
  floor: number;
  metal: number;
  pot: number;
  trim: number;
}

// darks: clay, leaf, kolam pink, turmeric, cane
const PALETTES: Record<string, PongalPalette> = {
  mixed: {
    darks: [0x6a_24_10, 0x14_40_1e, 0x7a_10_48, 0x6b_4a_00, 0x4a_1a_5a],
    pales: [0xff_e8_b0, 0xff_d0_e0, 0xe0_f0_c8],
    lights: [0xf6_c8_4e, 0xf8_b0_c8, 0xc8_e4_a0, 0xf6_d8_8a],
    cane: 0x6a_3a_7a,
    floor: 0xff_fa_f0,
    metal: 0xd8_a8_4a,
    pot: 0xb8_56_2a,
    trim: 0x8a_2a_14,
  },
  terracotta: {
    darks: [0x6a_24_10, 0x7a_2c_08, 0x5a_1c_10, 0x6a_30_14, 0x4a_20_10],
    pales: [0xff_e0_c8, 0xff_e8_b0, 0xff_d8_c0],
    lights: [0xf8_c0_a0, 0xf6_d8_8a, 0xf6_c8_90, 0xf8_d0_b8],
    cane: 0x7a_4a_2a,
    floor: 0xff_f8_f0,
    metal: 0xd8_a8_4a,
    pot: 0xb8_56_2a,
    trim: 0x8a_2a_14,
  },
  turmeric: {
    darks: [0x6b_4a_00, 0x7a_32_08, 0x5a_3a_04, 0x6a_40_08, 0x70_3c_04],
    pales: [0xff_f0_b0, 0xff_e0_c0, 0xff_f8_d8],
    lights: [0xf6_d8_6a, 0xf8_c0_8a, 0xf6_e4_9a, 0xf8_d0_a0],
    cane: 0x8a_7a_2a,
    floor: 0xff_fc_ee,
    metal: 0xdc_ae_50,
    pot: 0xc8_7a_2a,
    trim: 0xb0_6a_0a,
  },
  leaf: {
    darks: [0x14_40_1e, 0x1c_4a_14, 0x0e_3a_2a, 0x2a_4a_10, 0x16_30_1c],
    pales: [0xe0_f0_c8, 0xf2_f6_d0, 0xd0_f0_dc],
    lights: [0xc8_e4_a0, 0xf2_e2_8a, 0xb8_e4_c0, 0xe4_f0_b8],
    cane: 0x4a_7a_2a,
    floor: 0xf8_fb_ee,
    metal: 0xd4_b0_5a,
    pot: 0xa8_5a_30,
    trim: 0x2a_6a_2a,
  },
  kumkum: {
    darks: [0x7a_10_48, 0x7a_10_30, 0x6a_10_18, 0x5a_10_3a, 0x4a_1a_5a],
    pales: [0xff_d0_e0, 0xff_d8_d0, 0xf4_d0_ff],
    lights: [0xf8_b0_c8, 0xf6_c8_4e, 0xf8_b8_b0, 0xf0_b8_f0],
    cane: 0x7a_2a_6a,
    floor: 0xff_f6_f6,
    metal: 0xd8_a8_4a,
    pot: 0xb0_3a_3a,
    trim: 0xa8_14_4a,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    cane: 0x3a_34_36,
    floor: 0xfa_f6_ee,
    metal: 0xd6_b0_5a,
    pot: 0x4a_40_3a,
    trim: 0x1e_1b_1c,
  },
};

const MARIGOLD = 0;
const LEAF = 1;
const KOLAM = 2;
const POT = 3;
const BLADE = 4;
/** The fire's glow and its halo, by light. */
const GLOW: Record<LightId, number> = { day: 2.6, golden: 3.6, night: 4.6 };
const HALO: Record<LightId, number> = { day: 0.2, golden: 0.32, night: 0.42 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.6, 13.6, 3.6],
  [0.6, 13.6, 3.2],
  [0.02, 14.6, 2.8],
] as const;
/** The pot's outline: radius and height pairs, in u. */
const POT_SHAPE = [
  [0, 0],
  [2.2, 0.1],
  [4.0, 1.0],
  [5.0, 2.6],
  [5.2, 3.8],
  [4.7, 5.2],
  [3.5, 6.2],
  [2.9, 6.7],
  [3.0, 7.2],
  [3.7, 7.7],
  [3.8, 7.95],
  [3.4, 7.95],
  [2.7, 7.3],
] as const;

/** A small pot from above: its rim, its shoulder, the white of the boil at its mouth. */
const pot: Picture = (context, { ball, grey }) => {
  ball(0, 0, 58, 170);
  context.strokeStyle = grey(110);
  context.lineWidth = 6;
  context.beginPath();
  context.arc(0, 0, 36, 0, 7);
  context.stroke();
  context.fillStyle = grey(250);
  context.beginPath();
  context.arc(0, 0, 30, 0, 7);
  context.fill();
  for (let k = 0; k < 7; k++) {
    ball(Math.cos(k * 0.9) * 20, Math.sin(k * 0.9) * 20, 9, 250);
  }
};

/** A long blade of cane leaf, a rib down its middle. */
const blade: Picture = (context, { grey }) => {
  const shade = context.createLinearGradient(-14, 0, 14, 0);
  shade.addColorStop(0, grey(160));
  shade.addColorStop(0.5, grey(250));
  shade.addColorStop(1, grey(180));
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(0, 62);
  context.bezierCurveTo(-17, 30, -13, -30, 0, -62);
  context.bezierCurveTo(13, -30, 17, 30, 0, 62);
  context.fill();
  context.strokeStyle = grey(120, 0.7);
  context.lineWidth = 2.5;
  context.beginPath();
  context.moveTo(0, 58);
  context.lineTo(0, -56);
  context.stroke();
};

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  kolam: { ground: "#8a2a14", line: "#fff6e6" },
  toran: { ground: "#fbefc8", line: "#3a7a34" },
  cane: { ground: "#f2ecc4", line: "#5a3a6a" },
};

/** A pale kolam over the whole tile (dots, loops round them, a lotus at the middle) and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    context.fillStyle = "#fffefa";
    context.fillRect(0, 0, px, px);
    const ink = "rgba(176,80,40,";
    // Dots on a grid, a loop round every other one, arcs joining them
    const step = UNIT * 2.5;
    const from = px / 2 - Math.ceil(px / 2 / step) * step;
    context.lineWidth = 2.2;
    for (let x = from, i = 0; x <= px; x += step, i++) {
      for (let y = from, j = 0; y <= px; y += step, j++) {
        context.fillStyle = `${ink}0.26)`;
        context.beginPath();
        context.arc(x, y, UNIT * 0.14, 0, 7);
        context.fill();
        context.strokeStyle = `${ink}0.2)`;
        context.beginPath();
        if ((i + j) % 2 === 0) {
          context.arc(x, y, step * 0.36, 0, 7);
        } else {
          context.moveTo(x - step * 0.64, y);
          context.quadraticCurveTo(x, y - step * 0.64, x + step * 0.64, y);
          context.quadraticCurveTo(x, y + step * 0.64, x - step * 0.64, y);
        }
        context.stroke();
      }
    }
    // A lotus with rays round it at the middle, where the pot stood
    const r = 5.4 * UNIT * (size / 25);
    context.fillStyle = "rgba(255,254,250,0.9)";
    context.beginPath();
    context.arc(px / 2, px / 2, r * 1.5, 0, 7);
    context.fill();
    context.strokeStyle = "rgba(214,150,50,0.36)";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(px / 2, px / 2, r, 0, 7);
    context.stroke();
    for (let k = 0; k < 16; k++) {
      context.save();
      context.translate(px / 2, px / 2);
      context.rotate((k / 16) * Math.PI * 2);
      context.fillStyle =
        k % 2 ? "rgba(226,90,140,0.16)" : "rgba(232,168,50,0.22)";
      context.beginPath();
      context.moveTo(0, -r * 1.42);
      context.quadraticCurveTo(r * 0.24, -r * 1.14, 0, -r * 1.04);
      context.quadraticCurveTo(-r * 0.24, -r * 1.14, 0, -r * 1.42);
      context.fill();
      context.restore();
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.kolam as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "toran") {
        // Mango leaves hanging off a cord, under the marigolds
        context.fillStyle = "#b0502a";
        context.fillRect(0, width * 0.12, length, 3);
        context.fillStyle = "rgba(48,120,52,0.75)";
        for (let x = UNIT * 0.4; x < length; x += UNIT * 0.8) {
          context.beginPath();
          context.ellipse(x, width * 0.56, UNIT * 0.2, width * 0.38, 0, 0, 7);
          context.fill();
        }
        context.strokeStyle = "rgba(240,246,200,0.7)";
        context.lineWidth = 1.5;
        for (let x = UNIT * 0.4; x < length; x += UNIT * 0.8) {
          context.beginPath();
          context.moveTo(x, width * 0.2);
          context.lineTo(x, width * 0.92);
          context.stroke();
        }
      } else if (frameId === "cane") {
        // Straw under the canes: fine streaks
        for (let k = 0; k < 60; k++) {
          const y = ((k * 37) % 100) / 100;
          context.strokeStyle = `rgba(150,130,50,${0.14 + ((k * 13) % 10) / 50})`;
          context.lineWidth = 1 + (k % 2);
          context.beginPath();
          context.moveTo(0, y * width);
          context.lineTo(length, y * width + ((k % 5) - 2) * 3);
          context.stroke();
        }
      } else {
        // A white kolam on red earth: loops round a line of dots, a line each side
        context.strokeStyle = art.line;
        context.fillStyle = art.line;
        context.lineWidth = 3;
        context.fillRect(0, width * 0.07, length, 3);
        context.fillRect(0, width * 0.93 - 3, length, 3);
        const step = UNIT * 1.5;
        for (let x = step / 2; x < length; x += step) {
          context.beginPath();
          context.arc(x, width / 2, UNIT * 0.14, 0, 7);
          context.fill();
          context.beginPath();
          context.moveTo(x - step / 2, width / 2);
          context.quadraticCurveTo(x, width * 0.02, x + step / 2, width / 2);
          context.quadraticCurveTo(x, width * 0.98, x - step / 2, width / 2);
          context.stroke();
          context.beginPath();
          context.arc(x + step / 2, width * 0.26, UNIT * 0.08, 0, 7);
          context.arc(x + step / 2, width * 0.74, UNIT * 0.08, 0, 7);
          context.fill();
        }
      }
    });
    innerLine(
      context,
      px,
      at,
      size,
      frameId === "kolam" ? "#8a2a14" : art.line,
    );
  });
}

export const pongal: SceneDefinition = {
  id: "pongal",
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
    const frameId = choice?.frame ?? "kolam";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<PongalPalette>(context, {
      id: "pongal",
      atlas: atlasTexture([
        pomPicture(MARIGOLD_RINGS),
        leafPicture(34),
        blossomPicture(8, 36, 13, 11),
        pot,
        blade,
      ]),
      pictures: 5,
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
    const { body, half, part, put, rand, size, tile, u } = kit;

    // ---- Materials
    const metal = brass();
    (metal as THREE.Material).side = THREE.DoubleSide;
    const clay = standard(0xb8_56_2a, { roughness: 0.8 });
    const white = standard(0xff_fc_f4, { roughness: 0.9 });
    const stoneMat = standard(0x8a_5a_48, { roughness: 0.95 });
    const wood = standard(0x6a_44_26, { roughness: 0.9 });
    const ember = standard(0x3a_22_18, {
      roughness: 0.9,
      emissive: 0xff_50_10,
      emissiveIntensity: 0.6,
    });
    const flame = flameMaterial();
    const cane = standard(0x6a_3a_7a, { roughness: 0.5 });
    const node = standard(0xd8_c8_8a, { roughness: 0.6 });
    const green = standard(0x3f_8a_3a, {
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const yellow = standard(0xf2_c8_3a, { roughness: 0.5 });
    const husk = standard(0x7a_52_2e, { roughness: 0.9 });
    const jaggery = standard(0xa8_62_22, { roughness: 0.7 });
    const side = standard(0xf4_ea_d8, { roughness: 0.95 });
    const trim = standard(0x8a_2a_14, { roughness: 0.6 });

    // ---- The stove: three stones, firewood between them, the fire
    const fire: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = FRONT + Math.PI / 3 + (k * Math.PI * 2) / 3;
      const stone = part(
        body,
        new THREE.BoxGeometry(2.6 * u, 2.3 * u, 2.2 * u),
        stoneMat,
        Math.cos(a) * 4.1 * u,
        1.15 * u,
        Math.sin(a) * 4.1 * u,
      );
      stone.rotation.y = -a + 0.2;
    }
    for (let k = 0; k < 7; k++) {
      const a = FRONT + (k - 3) * 0.36 + (k % 2 ? 0.08 : -0.05);
      const log = part(
        body,
        new THREE.CylinderGeometry(0.42 * u, 0.5 * u, 7 * u, 8),
        k % 3 ? wood : ember,
        Math.cos(a) * 4.4 * u,
        (0.5 + (k % 2) * 0.5) * u,
        Math.sin(a) * 4.4 * u,
      );
      log.rotation.set(0, -a, Math.PI / 2 - 0.08);
    }
    for (let k = 0; k < 9; k++) {
      const a = FRONT + (k - 4) * 0.5;
      const r = (2.6 + (k % 3) * 0.8) * u;
      const tall = 1 + ((k * 7) % 5) * 0.3;
      const one = part(
        body,
        flameShape(0.55 * u),
        flame,
        Math.cos(a) * r,
        (0.9 + tall * 0.5) * u,
        Math.sin(a) * r,
      );
      one.scale.y = tall;
      one.castShadow = false;
      fire.push(Math.cos(a) * r, (1.2 + tall * 0.6) * u, Math.sin(a) * r);
    }
    const lit = halos(fire, 3.4 * u, 0xff_a0_40);
    body.add(lit.points);

    // ---- The pot: painted bands and dots, the boil spilling over its rim
    const base = 2.3;
    turned(kit, body, clay, POT_SHAPE, base, 40);
    /** The pot's radius at a height above its foot */
    const girth = (h: number) => {
      for (let k = 1; k < POT_SHAPE.length; k++) {
        const [r0, h0] = POT_SHAPE[k - 1] as readonly [number, number];
        const [r1, h1] = POT_SHAPE[k] as readonly [number, number];
        if (h <= h1 && h1 > h0) return r0 + ((r1 - r0) * (h - h0)) / (h1 - h0);
      }
      return 3;
    };
    for (const [h, thick] of [
      [2.2, 0.09],
      [2.6, 0.05],
      [4.9, 0.05],
      [5.3, 0.09],
      [7.2, 0.07],
    ] as const) {
      part(
        body,
        new THREE.TorusGeometry((girth(h) + 0.02) * u, thick * u, 6, 48),
        white,
        0,
        (base + h) * u,
        0,
      ).rotation.x = Math.PI / 2;
    }
    const dot = new THREE.SphereGeometry(0.2 * u, 8, 6);
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2;
      const h = 3.75 + (k % 2 ? 0.42 : -0.42);
      const r = (girth(h) + 0.02) * u;
      part(
        body,
        dot,
        white,
        Math.cos(a) * r,
        (base + h) * u,
        Math.sin(a) * r,
      ).scale.setScalar(k % 2 ? 1 : 1.5);
    }
    const mouth = (base + 7.95) * u;
    const foam = part(
      body,
      new THREE.SphereGeometry(3.3 * u, 24, 14),
      white,
      0,
      mouth,
      0,
    );
    foam.scale.y = 0.5;
    const steam: number[] = [];
    for (let k = 0; k < 22; k++) {
      const a = k * 2.4 + FRONT;
      const over = k < 12;
      const r = (over ? 3.3 + (k % 3) * 0.25 : 1 + (k % 4) * 0.5) * u;
      part(
        body,
        new THREE.SphereGeometry((0.5 + (k % 4) * 0.14) * u, 10, 8),
        white,
        Math.cos(a) * r,
        mouth + (over ? -0.1 : 1.2) * u,
        Math.sin(a) * r,
      );
    }
    // The spill running down the shoulder, towards the view
    for (let k = 0; k < 7; k++) {
      const a = FRONT + (k - 3) * 0.44;
      const long = 1.2 + ((k * 5) % 4) * 0.55;
      const h = 7.5 - long * 0.5;
      const r = (girth(Math.min(7.6, Math.max(5.4, h))) + 0.1) * u;
      const run = part(
        body,
        new THREE.SphereGeometry(0.5 * u, 10, 8),
        white,
        Math.cos(a) * r,
        (base + h) * u,
        Math.sin(a) * r,
      );
      run.scale.set(1, long * 1.3, 0.5);
      run.rotation.y = -a;
      run.rotation.z = -0.5;
    }
    for (let k = 0; k < 8; k++) {
      steam.push(
        Math.cos(k * 2.4) * (0.6 + k * 0.2) * u,
        mouth + (2.4 + k * 0.9) * u,
        Math.sin(k * 2.4) * (0.6 + k * 0.2) * u,
      );
    }
    const mist = softPoints(steam, 5 * u, 0xff_ff_ff, ANGLED.fov);
    body.add(mist.points);

    // ---- On the pot: a garland of marigolds at its neck, turmeric leaves tied behind
    const towards = new THREE.Vector3(Math.cos(FRONT), 0.35, Math.sin(FRONT));
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const r = (girth(6.5) + 0.3) * u;
      point.set(Math.cos(a) * r, (base + 6.5) * u, Math.sin(a) * r);
      normal.set(Math.cos(a), 0.5, Math.sin(a));
      put(true, point, normal, 1.5 * u, MARIGOLD, k % 2 ? 3 : 2, { shape: 0 });
    }
    for (let k = 0; k < 7; k++) {
      const a = FRONT + Math.PI + (k - 3) * 0.3;
      point.set(
        Math.cos(a) * 3.6 * u,
        mouth + (2 + (k % 3) * 0.7) * u,
        Math.sin(a) * 3.6 * u,
      );
      normal
        .copy(towards)
        .add(
          new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5).multiplyScalar(0.5),
        );
      put(true, point, normal, (4 + rand()) * u, LEAF, 1, {
        shape: 1,
        spin: (k - 3) * 0.22,
      });
    }

    // ---- The canes: four, tied over the pot, their leaves spraying out
    const apex = new THREE.Vector3(0, 16.4 * u, 0);
    const tops: THREE.Vector3[] = [];
    for (const [k, turn] of [1.75, -1.75, 2.6, -2.6].entries()) {
      const foot = new THREE.Vector3(
        Math.cos(FRONT + turn) * 8.6 * u,
        0,
        Math.sin(FRONT + turn) * 8.6 * u,
      );
      const along = apex.clone().sub(foot).normalize();
      const top = apex.clone().addScaledVector(along, (4.2 + (k % 2)) * u);
      const length = foot.distanceTo(top);
      const stalk = new THREE.Group();
      stalk.position.copy(foot);
      stalk.quaternion.setFromUnitVectors(up, along);
      body.add(stalk);
      part(
        stalk,
        new THREE.CylinderGeometry(0.36 * u, 0.46 * u, length, 10),
        cane,
        0,
        length / 2,
        0,
      );
      for (let y = 1.4 * u; y < length; y += 1.7 * u) {
        part(
          stalk,
          new THREE.CylinderGeometry(0.47 * u, 0.47 * u, 0.16 * u, 10),
          node,
          0,
          y,
          0,
        );
      }
      tops.push(top);
      // Its leaves: long blades fanned round the top
      for (let j = 0; j < 9; j++) {
        const spin = (j / 9) * Math.PI * 2 + k;
        point
          .copy(top)
          .addScaledVector(along, 0.8 * u)
          .add(
            new THREE.Vector3(
              rand() - 0.5,
              rand() * 0.6,
              rand() - 0.5,
            ).multiplyScalar(1.6 * u),
          );
        normal
          .copy(towards)
          .add(
            new THREE.Vector3(
              rand() - 0.5,
              rand() - 0.5,
              rand() - 0.5,
            ).multiplyScalar(0.7),
          );
        put(true, point, normal, (5.4 + rand() * 1.6) * u, BLADE, 1, {
          shape: 1,
          spin,
        });
      }
    }
    // The tie where they cross
    part(
      body,
      new THREE.SphereGeometry(0.8 * u, 12, 8),
      yellow,
      apex.x,
      apex.y,
      apex.z,
    );
    // A string of mango leaves between the two front canes, marigolds along it
    {
      const from = new THREE.Vector3(
        Math.cos(FRONT + 1.75) * 4.6 * u,
        11.6 * u,
        Math.sin(FRONT + 1.75) * 4.6 * u,
      ).lerp(apex, 0.12);
      const to = new THREE.Vector3(
        Math.cos(FRONT - 1.75) * 4.6 * u,
        11.6 * u,
        Math.sin(FRONT - 1.75) * 4.6 * u,
      ).lerp(apex, 0.12);
      const middle = from.clone().lerp(to, 0.5);
      middle.y -= 1.2 * u;
      middle.addScaledVector(towards, 4.4 * u);
      const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
      part(body, new THREE.TubeGeometry(curve, 18, 0.06 * u, 5), yellow);
      for (let j = 0; j < 11; j++) {
        curve.getPoint((j + 0.5) / 11, point);
        if (j % 2) {
          put(true, point, towards, 1.4 * u, MARIGOLD, 3, { shape: 0 });
        } else {
          point.y -= 0.9 * u;
          put(true, point, towards, 2 * u, LEAF, 1, { shape: 1, spin: 0 });
        }
      }
    }

    // ---- Kolam flowers, marigolds, leaves and little pots over the floor
    fillFloor(kit, PROPS, 7.6 * u, 1.9 * u, (x, z, across) => {
      const pick = rand();
      const picture =
        pick < 0.42 ? KOLAM : pick < 0.68 ? MARIGOLD : pick < 0.84 ? LEAF : POT;
      const flat = picture === KOLAM || picture === LEAF;
      point.set(x, flat ? 0.06 : 0.1, z);
      normal.set((rand() - 0.5) * 0.16, 1, (rand() - 0.5) * 0.16);
      put(
        true,
        point,
        flat ? normal : up,
        across * (picture === POT ? 0.95 : 1.08),
        picture,
        picture === KOLAM
          ? ([2, 3, 4, 0][Math.floor(rand() * 4)] ?? 2)
          : picture === MARIGOLD
            ? 3
            : picture === LEAF
              ? 1
              : 0,
        { shape: flat ? 1 : 0 },
      );
    });

    // ---- Glossy beads on the pot's shoulder and round the stones
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      const high = i % 2 === 0;
      const r = high ? girth(5.6) + 0.1 : 6.4;
      return new THREE.Vector3(
        Math.cos(a) * r * u,
        (high ? base + 5.6 : 0.1) * u + radius,
        Math.sin(a) * r * u,
      );
    });

    // ---- Beside it: a banana leaf with fruit, a brass bowl of rice with jaggery, cut cane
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
      leaf.scale.set(3.4, 0.05, 1.9);
      part(set, new THREE.BoxGeometry(6.6, 0.1, 0.12), yellow, 0, 0.14, 0);
      for (let k = 0; k < 5; k++) {
        const banana = part(
          set,
          new THREE.TorusGeometry(1.3, 0.3, 8, 12, 1.5),
          yellow,
          -1.4 + k * 0.16,
          0.5 + k * 0.05,
          -0.7 + k * 0.36,
        );
        banana.rotation.set(Math.PI / 2 - 0.2, 0, 0.6);
      }
      part(set, new THREE.SphereGeometry(0.95, 16, 12), husk, 1.6, 0.95, 0.3);
      part(set, new THREE.ConeGeometry(0.3, 0.7, 8), husk, 1.6, 2.0, 0.3);
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      turned(
        kit,
        set,
        metal,
        [
          [0, 0],
          [1.1, 0],
          [1.2, 0.2],
          [0.9, 0.5],
          [2.2, 1.5],
          [2.3, 1.9],
          [2.1, 1.9],
          [1.9, 1.6],
          [0, 1.1],
        ],
        0,
        28,
        1,
      ).position.x = -0.5;
      const rice = part(
        set,
        new THREE.SphereGeometry(2, 20, 10),
        white,
        -0.5,
        1.5,
        0,
      );
      rice.scale.y = 0.42;
      for (let k = 0; k < 5; k++) {
        part(
          set,
          new THREE.BoxGeometry(0.9, 0.7, 0.9),
          jaggery,
          2.5 + (k % 2) * 0.95,
          0.35 + (k > 2 ? 0.7 : 0),
          -0.6 + (k % 3) * 0.6,
        ).rotation.y = k * 0.5;
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.4, 1.2);
      for (let k = 0; k < 5; k++) {
        const piece = part(
          set,
          new THREE.CylinderGeometry(0.4, 0.4, 4.6, 10),
          cane,
          0,
          0.42 + (k > 2 ? 0.7 : 0),
          (k > 2 ? k - 3.5 : k - 1) * 0.84,
        );
        piece.rotation.z = Math.PI / 2;
        for (const x of [-1.2, 0.5, 1.9]) {
          const ring = part(
            set,
            new THREE.CylinderGeometry(0.43, 0.43, 0.14, 10),
            node,
            x,
            0.42 + (k > 2 ? 0.7 : 0),
            (k > 2 ? k - 3.5 : k - 1) * 0.84,
          );
          ring.rotation.z = Math.PI / 2;
        }
      }
      part(
        set,
        new THREE.TorusGeometry(1.05, 0.08, 6, 20),
        yellow,
        0.4,
        0.7,
        0,
      ).rotation.y = Math.PI / 2;
    }

    // ---- The finder eyes: a small pot inside each square of marigolds
    for (const eye of kit.eyes) {
      const one = new THREE.Group();
      turned(
        kit,
        one,
        kit.eyeDark[0],
        [
          [0, 0],
          [0.9, 0.05],
          [1.4, 0.7],
          [1.44, 1.1],
          [1.1, 1.7],
          [0.9, 1.9],
          [1.14, 2.2],
          [0.8, 2.2],
        ],
        0,
        24,
        1,
      );
      const boil = part(
        one,
        new THREE.SphereGeometry(0.84, 14, 8),
        kit.eyeDark[1],
        0,
        2.2,
        0,
      );
      boil.scale.y = 0.4;
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "toran") {
      // Marigolds strung along the cord at the outer edge
      const head = new THREE.IcosahedronGeometry(0.5, 1);
      const blooms = [0xf0_82_18, 0xf6_b8_22].map((color) =>
        standard(color, { roughness: 0.7 }),
      );
      for (const [i, p] of bandRing(size, 0.98, 0.2).entries()) {
        const one = part(
          frame,
          head,
          blooms[i % blooms.length] as THREE.Material,
          p.x,
          0.28,
          p.z,
        );
        one.scale.set(1, 0.62, 1);
        one.rotation.y = i;
      }
    } else if (frameId === "cane") {
      // Lengths of cane laid along each side, two deep
      for (const inset of [0.3, 0.7]) {
        const r = tile - BAND * inset;
        for (let s = 0; s < 4; s++) {
          const length = r * 2 - 1.6;
          const stalk = part(
            frame,
            new THREE.CylinderGeometry(0.38, 0.38, length, 10),
            cane,
            s % 2 ? (s === 1 ? r : -r) : 0,
            0.38,
            s % 2 ? 0 : s === 0 ? r : -r,
          );
          stalk.rotation.z = Math.PI / 2;
          stalk.rotation.y = s % 2 ? Math.PI / 2 : 0;
          for (let x = -length / 2 + 1; x < length / 2; x += 1.9) {
            const ring = part(
              frame,
              new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10),
              node,
              s % 2 ? (s === 1 ? r : -r) : x,
              0.38,
              s % 2 ? x : s === 0 ? r : -r,
            );
            ring.rotation.z = Math.PI / 2;
            ring.rotation.y = s % 2 ? Math.PI / 2 : 0;
          }
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(frame, new THREE.SphereGeometry(0.7, 14, 10), yellow, x, 0.5, z);
      }
    } else {
      // The kolam is the painting; a small clay pot at each corner
      for (const [x, z] of bandCorners(size)) {
        turned(
          kit,
          frame,
          clay,
          [
            [0, 0],
            [0.5, 0.04],
            [0.92, 0.5],
            [0.94, 0.8],
            [0.66, 1.2],
            [0.78, 1.4],
            [0.5, 1.4],
          ],
          0,
          18,
          1,
        ).position.set(x, 0, z);
        part(
          frame,
          new THREE.SphereGeometry(0.56, 12, 8),
          white,
          x,
          1.4,
          z,
        ).scale.y = 0.45;
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 24.5 * u,
      eyePiece: (cell) => ({
        picture: MARIGOLD,
        colour: (cell.x + cell.y) % 2 ? 3 : 2,
        shape: 0,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        metal.color.setHex(p.metal);
        clay.color.setHex(p.pot);
        cane.color.setHex(p.cane);
        trim.color.setHex(p.trim);
      },
      onLight(light, time, left) {
        const flicker = motion
          ? 0.88 + 0.08 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 13.1)
          : 1;
        flame.emissiveIntensity = (GLOW[light] ?? GLOW.day) * flicker * left;
        ember.emissiveIntensity = 0.6 * flicker * left;
        lit.material.opacity = (HALO[light] ?? 0.3) * flicker * left;
        mist.material.opacity = (light === "night" ? 0.16 : 0.34) * left;
      },
    });
  },
};

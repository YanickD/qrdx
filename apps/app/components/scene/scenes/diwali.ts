import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  ANGLED,
  atlasTexture,
  bandCorners,
  bandRing,
  brass,
  createPieceKit,
  domeShape,
  halos,
  type KitPalette,
  paintBand,
  reliefShape,
  standard,
  TILE_UNIT,
  tileTexture,
} from "./piece-kit";
import { BAND } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Diwali: a tall brass lamp with two tiers of flames, ringed by rows of lit
 * clay lamps and marigolds laid out as a rangoli of coloured petals; paper
 * lanterns on brass stands, a plate of sweets, a pot of sparklers. At each
 * finder eye a square of marigolds round a large clay lamp. No figures.
 *
 * At an angle the lamp and its flames are free of the code. Every clay lamp,
 * petal, marigold and star of the rangoli has a second pose flat inside one
 * dark module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface DiwaliPalette extends KitPalette {
  /** The floor's tint (light) */
  floor: number;
  /** The paper lanterns */
  lantern: number;
  metal: number;
  trim: number;
}

// darks: clay, then the rangoli's four colours
const PALETTES: Record<string, DiwaliPalette> = {
  mixed: {
    darks: [0x5a_24_10, 0x7a_10_48, 0x1a_2a_6a, 0x14_40_2a, 0x7a_32_08],
    pales: [0xff_e8_b0, 0xff_d0_e0, 0xd8_e4_ff],
    lights: [0xf6_c8_4e, 0xf8_b0_c8, 0xf6_d8_8a, 0xb8_d4_f6],
    floor: 0xff_f8_ee,
    lantern: 0xe0_3a_6a,
    metal: 0xd8_a8_4a,
    trim: 0x8a_1a_4a,
  },
  kumkum: {
    darks: [0x5a_1c_10, 0x7a_10_30, 0x6a_10_18, 0x5a_10_3a, 0x7a_24_10],
    pales: [0xff_d8_d0, 0xff_e8_c0, 0xff_d0_e0],
    lights: [0xf8_b0_a0, 0xf6_c8_4e, 0xf8_b8_c8, 0xf6_d8_8a],
    floor: 0xff_f5_f0,
    lantern: 0xd8_28_3a,
    metal: 0xd8_a8_4a,
    trim: 0x8a_14_24,
  },
  peacock: {
    darks: [0x4a_2a_14, 0x10_3a_5a, 0x1a_2a_6a, 0x0e_44_3a, 0x14_40_2a],
    pales: [0xd0_f0_e8, 0xd8_e4_ff, 0xf6_f0_c0],
    lights: [0xa8_e0_d0, 0xf6_d8_8a, 0xb8_d4_f6, 0xc8_ec_b0],
    floor: 0xf3_fb_f8,
    lantern: 0x1a_8a_8a,
    metal: 0xd4_b0_5a,
    trim: 0x10_4a_5a,
  },
  marigold: {
    darks: [0x5a_2a_10, 0x7a_32_08, 0x6b_4a_00, 0x6a_20_10, 0x70_3c_04],
    pales: [0xff_e8_a0, 0xff_d8_b0, 0xff_f4_d0],
    lights: [0xf6_c8_4e, 0xf8_b8_6a, 0xf6_d8_8a, 0xf8_e4_a8],
    floor: 0xff_f8_e6,
    lantern: 0xf0_8a_1c,
    metal: 0xdc_ae_50,
    trim: 0xa8_4a_0a,
  },
  jewel: {
    darks: [0x4a_1c_30, 0x4a_14_6a, 0x10_40_4a, 0x6a_10_48, 0x2a_1c_6a],
    pales: [0xe8_d8_ff, 0xd0_f0_f0, 0xff_d8_e8],
    lights: [0xd8_c0_f6, 0xa8_e0_dc, 0xf6_d8_8a, 0xf8_b8_d8],
    floor: 0xf9_f5_fd,
    lantern: 0x7a_3a_c8,
    metal: 0xd8_a8_4a,
    trim: 0x4a_14_6a,
  },
  noir: {
    darks: [0x26_1e_18, 0x1e_1b_1c, 0x2e_24_12, 0x18_16_17, 0x34_28_10],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_f4_d8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    floor: 0xfa_f6_ee,
    lantern: 0xc8_9a_3a,
    metal: 0xd6_b0_5a,
    trim: 0x1e_1b_1c,
  },
};

const LAMP = 0;
const PETAL = 1;
const MARIGOLD = 2;
const STAR = 3;
/** The flames' glow and their halos, by light. */
const GLOW: Record<LightId, number> = { day: 2.4, golden: 3.6, night: 4.4 };
const HALO: Record<LightId, number> = { day: 0.22, golden: 0.34, night: 0.42 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.6, 13.6, 3.2],
  [0.6, 13.6, 3.4],
  [0.02, 14.6, 2.6],
] as const;

function pieceTexture() {
  return atlasTexture([
    // A clay lamp from above: a rim, the oil, a lip with its wick alight
    (context, { ball, grey }) => {
      context.fillStyle = grey(150);
      context.beginPath();
      context.moveTo(0, -62);
      context.bezierCurveTo(26, -50, 58, -30, 58, 6);
      context.arc(0, 6, 58, 0, Math.PI);
      context.bezierCurveTo(-58, -30, -26, -50, 0, -62);
      context.fill();
      context.strokeStyle = grey(236);
      context.lineWidth = 9;
      context.beginPath();
      context.arc(0, 6, 50, 0, 7);
      context.stroke();
      context.fillStyle = grey(96);
      context.beginPath();
      context.arc(0, 6, 43, 0, 7);
      context.fill();
      context.fillStyle = grey(140, 0.7);
      context.beginPath();
      context.ellipse(-12, -6, 20, 11, -0.5, 0, 7);
      context.fill();
      ball(0, -44, 11, 250);
    },
    // A rangoli petal: a teardrop, lighter along its middle
    (context, { grey }) => {
      const shade = context.createLinearGradient(-30, 0, 30, 0);
      shade.addColorStop(0, grey(150));
      shade.addColorStop(0.5, grey(250));
      shade.addColorStop(1, grey(170));
      context.fillStyle = shade;
      context.beginPath();
      context.moveTo(0, -62);
      context.bezierCurveTo(52, -14, 44, 44, 0, 60);
      context.bezierCurveTo(-44, 44, -52, -14, 0, -62);
      context.fill();
      context.strokeStyle = grey(120, 0.7);
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, 54);
      context.lineTo(0, -40);
      context.stroke();
    },
    // A marigold from above: rings of ruffled petals round its middle
    (context, { ball, grey }) => {
      context.fillStyle = grey(96);
      context.beginPath();
      context.arc(0, 0, 58, 0, 7);
      context.fill();
      for (const [ring, count, r] of [
        [47, 15, 13],
        [33, 11, 12],
        [19, 7, 11],
        [6, 3, 9],
      ] as const) {
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + ring;
          ball(Math.cos(a) * ring, Math.sin(a) * ring, r, 204);
        }
      }
    },
    // A star of coloured powder: eight points, a dot at its middle
    (context, { ball, grey }) => {
      context.fillStyle = grey(214);
      context.beginPath();
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const r = k % 2 === 0 ? 60 : 30;
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.fill();
      context.fillStyle = grey(130);
      context.beginPath();
      context.arc(0, 0, 22, 0, 7);
      context.fill();
      ball(0, 0, 13, 250);
    },
  ]);
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  garland: { ground: "#fbe6b8", line: "#b0502a" },
  lamps: { ground: "#5a1030", line: "#e8b84a" },
  rangoli: { ground: "#fff6e6", line: "#8a1a4a" },
};

/** A pale rangoli over the whole tile, warm at its middle, and the frame's band painted on it. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    const unit = TILE_UNIT;
    context.fillStyle = "#fffefb";
    context.fillRect(0, 0, px, px);
    // The lamp's glow left at the middle
    const glow = context.createRadialGradient(
      px / 2,
      px / 2,
      0,
      px / 2,
      px / 2,
      px * 0.42,
    );
    glow.addColorStop(0, "rgba(255,206,110,0.34)");
    glow.addColorStop(0.5, "rgba(255,226,170,0.16)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, px, px);
    // Rings of pale petals out from the middle, pink, gold and blue by turns
    const tints = [
      "rgba(226,90,140,0.17)",
      "rgba(232,168,50,0.2)",
      "rgba(80,120,210,0.15)",
      "rgba(60,160,110,0.15)",
    ];
    const scale = size / 25;
    for (let ring = 6; ring >= 1; ring--) {
      const r = ring * 2.5 * unit * scale;
      const count = 8 * (ring > 3 ? 2 : 1);
      context.fillStyle = tints[ring % tints.length] as string;
      for (let k = 0; k < count; k++) {
        context.save();
        context.translate(px / 2, px / 2);
        context.rotate((k / count) * Math.PI * 2 + ring * 0.2);
        context.beginPath();
        context.moveTo(0, -r);
        context.bezierCurveTo(
          r * 0.3,
          -r * 0.7,
          r * 0.22,
          -r * 0.45,
          0,
          -r * 0.4,
        );
        context.bezierCurveTo(-r * 0.22, -r * 0.45, -r * 0.3, -r * 0.7, 0, -r);
        context.fill();
        context.restore();
      }
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.garland as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "rangoli") {
        // Triangles of colour, point to point, a line of dots each side
        const colours = ["#c81e5a", "#e8a020", "#2a4aa8", "#1e8a5a"];
        const step = unit * 1.5;
        for (let x = 0, k = 0; x < length; x += step, k++) {
          context.fillStyle = colours[k % colours.length] as string;
          context.beginPath();
          context.moveTo(x, width * 0.86);
          context.lineTo(x + step / 2, width * 0.14);
          context.lineTo(x + step, width * 0.86);
          context.fill();
          context.fillStyle = colours[(k + 2) % colours.length] as string;
          context.beginPath();
          context.arc(x + step, width * 0.3, unit * 0.2, 0, 7);
          context.fill();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else if (frameId === "lamps") {
        // Deep silk under the lamps: a gold line each side, small gold motifs
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.07, length, 3);
        context.fillRect(0, width * 0.93 - 3, length, 3);
        for (let x = unit * 0.5; x < length; x += unit) {
          context.beginPath();
          context.arc(x, width * 0.16, unit * 0.07, 0, 7);
          context.arc(x, width * 0.84, unit * 0.07, 0, 7);
          context.fill();
        }
      } else {
        // Warm cream under the garland: mango leaves hanging off a cord
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.06, length, 3);
        context.fillStyle = "rgba(60,130,60,0.5)";
        for (let x = unit * 0.5; x < length; x += unit) {
          context.beginPath();
          context.ellipse(x, width * 0.5, unit * 0.2, width * 0.36, 0, 0, 7);
          context.fill();
        }
      }
    });
    context.strokeStyle = art.line;
    context.globalAlpha = 0.5;
    context.lineWidth = 2;
    const inner = at(-(size / 2 + 2)) - 3;
    context.strokeRect(inner, inner, px - inner * 2, px - inner * 2);
    context.globalAlpha = 1;
  });
}

export const diwali: SceneDefinition = {
  id: "diwali",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_ec_d0, intensity: 2.1 },
  hemisphere: { sky: 0xe0_e2_f2, bounce: 0xff_e8_c8, intensity: 0.5 },
  ground: 0xff_f8_ee,
  snow: 0,
  hero: {
    ao: { intensity: 0.7, radius: 0.6 },
    environment: 0.46,
    exposure: 1,
    light: { sunAngled: 2.1, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.3, threshold: 1.8 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "garland";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.9,
    });
    const kit = createPieceKit<DiwaliPalette>(context, {
      id: "diwali",
      atlas: pieceTexture(),
      pictures: 4,
      shapes: [
        domeShape(0.26, 5),
        reliefShape((x, y) => 0.06 - 0.3 * x * x + 0.06 * y * y, 3),
      ],
      lift: 3.2,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.6,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.95 },
    });
    const { body, cells, half, part, put, size, tile, u } = kit;

    // ---- Materials
    const metal = brass();
    (metal as THREE.Material).side = THREE.DoubleSide;
    const flame = new THREE.MeshStandardMaterial({
      color: 0xff_e6_b0,
      emissive: 0xff_a8_40,
      emissiveIntensity: 6,
    });
    const paper = standard(0xe0_3a_6a, {
      roughness: 0.7,
      emissive: 0xff_70_50,
      emissiveIntensity: 0.25,
    });
    const sweet = standard(0xe8_a0_3a, { roughness: 0.7 });
    const clay = standard(0xa8_52_2a, { roughness: 0.85 });
    const side = standard(0xf6_ec_dc, { roughness: 0.95 });
    const trim = standard(0x8a_1a_4a, { roughness: 0.6 });

    // ---- The lamp: a foot, a turned stem, two dishes of flames, a bud on top
    const lathe = (points: [number, number][], y = 0) =>
      part(
        body,
        new THREE.LatheGeometry(
          points.map(([r, h]) => new THREE.Vector2(r * u, (h + y) * u)),
          40,
        ),
        metal,
      );
    lathe([
      [0, 0],
      [4.6, 0],
      [4.8, 0.4],
      [3.6, 1.0],
      [1.7, 1.7],
      [0.95, 2.6],
      [1.5, 3.2],
      [0.85, 3.9],
      [0.8, 6.4],
      [1.5, 7.0],
      [0.8, 7.6],
      [0.8, 9.2],
      [1.3, 9.7],
      [0.75, 10.3],
      [0.7, 15.6],
      [1.2, 16.1],
      [0.6, 16.6],
      [0.5, 18.2],
      [1.0, 18.9],
      [1.15, 19.6],
      [0.7, 20.6],
      [0, 21.6],
    ]);
    const flames: number[] = [];
    const light = (x: number, y: number, z: number, big = 1) => {
      const one = part(
        body,
        new THREE.SphereGeometry(0.3 * big * u, 8, 8),
        flame,
        x,
        y + 0.5 * big * u,
        z,
      );
      one.scale.y = 1.9;
      one.castShadow = false;
      flames.push(x, y + 0.55 * big * u, z);
    };
    for (const [y, r, wicks] of [
      [10.6, 4.4, 7],
      [16.7, 3.3, 5],
    ] as const) {
      lathe(
        [
          [0.7, 0],
          [r * 0.6, 0.25],
          [r, 0.9],
          [r + 0.2, 0.9],
          [r + 0.2, 1.1],
          [r - 0.15, 1.1],
          [r * 0.55, 0.5],
          [0.7, 0.4],
        ],
        y,
      );
      for (let k = 0; k < wicks; k++) {
        const a = (k / wicks) * Math.PI * 2 + y;
        // A lip for each wick
        part(
          body,
          new THREE.SphereGeometry(0.5 * u, 10, 6),
          metal,
          Math.cos(a) * (r + 0.3) * u,
          (y + 0.95) * u,
          Math.sin(a) * (r + 0.3) * u,
        ).scale.y = 0.4;
        light(
          Math.cos(a) * (r + 0.4) * u,
          (y + 1.1) * u,
          Math.sin(a) * (r + 0.4) * u,
          1.25,
        );
      }
    }

    // ---- The rangoli: rings of petals, clay lamps, marigolds and stars round
    // the lamp, out to the frame, as close as the code needs
    const wicks: number[] = [];
    const wanted = cells.length + 40;
    const inner = 5.6 * u;
    const free = kit.clearOf(inner, PROPS);
    const across = Math.min(
      2.2 * u,
      Math.sqrt((kit.clearArea(inner, PROPS) * 0.86) / wanted),
    );
    const point = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const reach = kit.quiet * Math.SQRT2;
    for (
      let ring = 0, r = inner + across * 0.6;
      r < reach;
      ring++, r += across
    ) {
      const count = Math.max(8, Math.round((r * 2 * Math.PI) / across / 8) * 8);
      const kind = [PETAL, LAMP, PETAL, MARIGOLD, STAR][ring % 5] as number;
      for (let i = 0; i < count; i++) {
        const a = ((i + (ring % 2) * 0.5) / count) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!free(x, z)) continue;
        const flat = kind === PETAL || kind === STAR;
        point.set(x, flat ? 0.06 : 0.1, z);
        put(
          true,
          point,
          up,
          across * (kind === LAMP ? 1.12 : 1.02),
          kind,
          kind === LAMP
            ? 0
            : kind === MARIGOLD
              ? 4
              : 1 + ((ring + Math.floor((i / count) * 8)) % 3),
          { shape: flat ? 1 : 0, spin: -a - Math.PI / 2 },
        );
        // Each clay lamp is alight (the nearer ones; a long link has many)
        if (kind === LAMP && wicks.length < 3 * 420) {
          wicks.push(
            x + Math.cos(a) * across * 0.42,
            0.5 * across + 0.3 * u,
            z + Math.sin(a) * across * 0.42,
          );
        }
      }
    }
    const lit = halos(flames, 1.05 * u, 0xff_c0_60);
    body.add(lit.points);
    const low = halos(wicks, Math.max(1.3 * u, across * 1.5), 0xff_b0_50);
    body.add(low.points);

    // ---- Glossy beads on the lamp's two dishes and its foot
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      const [y, r] = (
        [
          [11.6, 3.2],
          [17.7, 2.3],
          [0.9, 4.0],
        ] as const
      )[i % 3] as readonly [number, number];
      return new THREE.Vector3(
        Math.cos(a) * r * u,
        y * u + radius,
        Math.sin(a) * r * u,
      );
    });

    // ---- Beside it: paper lanterns, a plate of sweets, a pot of sparklers
    const sparks: number[] = [];
    let sparkle: THREE.PointsMaterial | undefined;
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0, 1.2);
      for (const [x, tall, wide] of [
        [-1.3, 5.4, 1.2],
        [1.5, 3.9, 1.0],
      ] as const) {
        part(
          set,
          new THREE.CylinderGeometry(0.9, 1.1, 0.2, 20),
          metal,
          x,
          0.1,
          0,
        );
        part(
          set,
          new THREE.CylinderGeometry(0.1, 0.1, tall, 8),
          metal,
          x,
          tall / 2,
          0,
        );
        const arm = part(
          set,
          new THREE.TorusGeometry(0.8, 0.08, 6, 14, Math.PI),
          metal,
          x + 0.8,
          tall,
          0,
        );
        arm.rotation.y = 0;
        const shade = part(
          set,
          new THREE.SphereGeometry(wide, 18, 12),
          paper,
          x + 1.6,
          tall - wide - 0.5,
          0,
        );
        shade.scale.y = 1.2;
        part(
          set,
          new THREE.CylinderGeometry(wide * 0.5, wide * 0.5, 0.2, 14),
          metal,
          x + 1.6,
          tall - 0.36,
          0,
        );
        part(
          set,
          new THREE.CylinderGeometry(wide * 0.5, wide * 0.5, 0.2, 14),
          metal,
          x + 1.6,
          tall - wide * 2.4 - 0.6,
          0,
        );
        part(
          set,
          new THREE.CylinderGeometry(0.06, 0.24, 1.1, 6),
          paper,
          x + 1.6,
          tall - wide * 2.4 - 1.2,
          0,
        );
      }
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(3, 2.6, 0.16, 36),
        metal,
        0,
        0.08,
        0,
      );
      part(
        set,
        new THREE.TorusGeometry(3, 0.1, 6, 40),
        metal,
        0,
        0.2,
        0,
      ).rotation.x = Math.PI / 2;
      const ball = new THREE.SphereGeometry(0.62, 12, 8);
      for (let k = 0; k < 10; k++) {
        const top = k > 6;
        const a = k * (top ? 2.1 : 0.9);
        const r = top ? 0.7 : 1.7;
        part(
          set,
          ball,
          sweet,
          Math.cos(a) * r,
          top ? 1.6 : 0.75,
          Math.sin(a) * r,
        );
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(1.1, 0.8, 1.3, 18),
        clay,
        0,
        0.65,
        0,
      );
      for (let k = 0; k < 3; k++) {
        const stick = part(
          set,
          new THREE.CylinderGeometry(0.05, 0.05, 4.4, 5),
          metal,
          (k - 1) * 0.7,
          3.2,
          (k % 2) * 0.3,
        );
        stick.rotation.z = -(k - 1) * 0.26;
        for (let j = 0; j < 9; j++) {
          const a = j * 2.4 + k;
          sparks.push(
            (k - 1) * 1.3 + Math.cos(a) * (0.2 + (j % 3) * 0.28),
            5.3 + Math.sin(a * 1.3) * 0.5,
            (k % 2) * 0.3 + Math.sin(a) * (0.2 + (j % 3) * 0.28),
          );
        }
      }
      const glints = halos(sparks, 1.5 * u, 0xff_f4_d0);
      set.add(glints.points);
      sparkle = glints.material;
    }

    // ---- The finder eyes: a large clay lamp inside each square of marigolds
    for (const eye of kit.eyes) {
      const lamp = new THREE.Group();
      part(
        lamp,
        new THREE.CylinderGeometry(1.46, 0.9, 0.9, 24),
        kit.eyeDark[0],
        0,
        0.45,
        0,
      );
      part(
        lamp,
        new THREE.CylinderGeometry(1.2, 1.2, 0.06, 20),
        kit.eyeDark[1],
        0,
        0.92,
        0,
      );
      const x = eye.x + 3.5 - half;
      const z = eye.y + 3.5 - half;
      lamp.position.set(x, 0.02, z);
      kit.group.add(lamp);
      // Its flame stands with the lamp (and goes as the scene faces you)
      const fire = part(
        body,
        new THREE.SphereGeometry(0.34, 8, 8),
        flame,
        x + 1.1,
        1.5,
        z,
      );
      fire.scale.y = 1.9;
      fire.castShadow = false;
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "rangoli") {
      // A brass rail each side of the pattern, a bell at each corner
      for (const inset of [0.05, 0.95]) {
        const r = tile - BAND * inset;
        for (let s = 0; s < 4; s++) {
          const rail = part(
            frame,
            new THREE.BoxGeometry(r * 2 + 0.16, 0.16, 0.16),
            metal,
          );
          rail.position.set(
            s % 2 ? (s === 1 ? r : -r) : 0,
            0.08,
            s % 2 ? 0 : s === 0 ? r : -r,
          );
          rail.rotation.y = s % 2 ? Math.PI / 2 : 0;
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(frame, new THREE.SphereGeometry(0.62, 16, 10), metal, x, 0.5, z);
        part(frame, new THREE.SphereGeometry(0.2, 8, 6), metal, x, 1.14, z);
      }
    } else if (frameId === "lamps") {
      // A row of clay lamps alight all round
      const bowl = new THREE.CylinderGeometry(0.62, 0.36, 0.42, 14);
      const fire = new THREE.SphereGeometry(0.14, 6, 6);
      for (const p of bandRing(size, 1.5, 0.5)) {
        part(frame, bowl, clay, p.x, 0.21, p.z);
        const one = part(frame, fire, flame, p.x, 0.6, p.z);
        one.scale.y = 1.8;
        one.castShadow = false;
      }
    } else {
      // A garland: marigolds in orange and gold, two rows
      const head = new THREE.IcosahedronGeometry(0.56, 1);
      const blooms = [0xf0_82_18, 0xf6_b8_22, 0xe8_60_14].map((color) =>
        standard(color, { roughness: 0.7 }),
      );
      for (const [row, inset] of [0.28, 0.7].entries()) {
        for (const [i, p] of bandRing(size, 1.02, inset, row * 0.5).entries()) {
          const one = part(
            frame,
            head,
            blooms[(i + row) % blooms.length] as THREE.Material,
            p.x,
            0.3,
            p.z,
          );
          one.scale.set(1, 0.62, 1);
          one.rotation.y = i;
        }
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 23.4 * u,
      eyePiece: (cell) => ({
        picture: MARIGOLD,
        colour: (cell.x + cell.y) % 2 ? 4 : 1,
        shape: 0,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        metal.color.setHex(p.metal);
        paper.color.setHex(p.lantern);
        trim.color.setHex(p.trim);
      },
      onLight(light, time, left) {
        const flicker = motion
          ? 0.88 + 0.08 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 13.1)
          : 1;
        // The band's lamps stay alight when faced, but low: they are outside the code
        flame.emissiveIntensity =
          (GLOW[light] ?? GLOW.day) * flicker * (0.25 + 0.75 * left);
        lit.material.opacity = (HALO[light] ?? 0.3) * flicker * left;
        low.material.opacity = (HALO[light] ?? 0.3) * 1.5 * flicker * left;
        paper.emissiveIntensity = (light === "night" ? 0.9 : 0.25) * left;
        if (sparkle) {
          const twinkle = motion ? 0.7 + 0.3 * Math.sin(time * 17) : 1;
          sparkle.opacity = (light === "day" ? 0.5 : 0.85) * twinkle * left;
        }
      },
    });
  },
};

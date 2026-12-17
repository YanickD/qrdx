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
  FRONT,
  glossy,
  halos,
  type KitPalette,
  paintBand,
  reliefShape,
  smooth,
  standard,
  TILE_UNIT,
  tileTexture,
} from "./piece-kit";
import { BAND } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Bonsai: an old windswept tree, its thick trunk twisting out of a glazed
 * tray on a lacquer stand, its leaves in pads streaming one way; moss on the
 * soil, a tiny stone lantern, a copper watering can, a pot of tea, three
 * river stones. At each finder eye a dark stepping stone inside a square of
 * moss.
 *
 * At an angle the tree is free of the code. Every cluster of leaves, maple
 * leaf, blossom and clump of moss has a second pose flat inside one dark
 * module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface BonsaiPalette extends KitPalette {
  /** The sand's tint (light) */
  floor: number;
  lacquer: number;
  tray: number;
  trim: number;
}

// darks: leaf, moss, maple, blossom, a second leaf
const PALETTES: Record<string, BonsaiPalette> = {
  mixed: {
    darks: [0x1c_48_26, 0x3c_4e_10, 0x8a_1e_10, 0x80_14_4a, 0x12_44_3a],
    pales: [0xcc_e8_b8, 0xff_d2_c4, 0xff_d4_e4],
    lights: [0xf8_b4_d0, 0xf6_d8_8a, 0xc4_e6_a8, 0xf8_c0_a8],
    floor: 0xfb_f9_f1,
    lacquer: 0x5a_14_10,
    tray: 0x2e_5e_7a,
    trim: 0x5a_14_10,
  },
  maple: {
    darks: [0x8a_1e_10, 0x7a_14_0c, 0x8a_32_08, 0x6a_10_18, 0x7a_3c_04],
    pales: [0xff_d0_b8, 0xff_e0_a8, 0xff_c8_c0],
    lights: [0xf8_b0_98, 0xf6_c8_4e, 0xf8_c0_a8, 0xf6_d8_8a],
    floor: 0xfd_f8_f1,
    lacquer: 0x2a_1c_18,
    tray: 0x5a_3a_2a,
    trim: 0x8a_1e_10,
  },
  blossom: {
    darks: [0x80_14_4a, 0x84_1a_56, 0x6a_10_3a, 0x7a_1a_66, 0x5a_2a_1c],
    pales: [0xff_d4_e4, 0xff_e2_ea, 0xf6_d8_f0],
    lights: [0xf8_b4_d0, 0xf8_c8_dc, 0xf6_d8_8a, 0xee_c0_ec],
    floor: 0xfd_f7_f9,
    lacquer: 0x3a_1c_24,
    tray: 0xe8_e4_dc,
    trim: 0x80_14_4a,
  },
  moss: {
    darks: [0x3c_4e_10, 0x2c_52_14, 0x4a_4a_0c, 0x1c_48_26, 0x52_44_0a],
    pales: [0xe0_ec_a8, 0xd0_ea_b4, 0xf0_e8_a8],
    lights: [0xdc_ea_98, 0xc4_e6_a8, 0xf6_d8_8a, 0xf0_e6_a8],
    floor: 0xf9_fa_ee,
    lacquer: 0x3a_2a_18,
    tray: 0x6a_4a_2a,
    trim: 0x3c_4e_10,
  },
  juniper: {
    darks: [0x12_44_3a, 0x10_3a_50, 0x1c_48_26, 0x1a_30_5a, 0x0e_4a_4a],
    pales: [0xc4_ea_e0, 0xc8_dc_f6, 0xd0_ee_d0],
    lights: [0xa8_e0_d6, 0xb8_d0_f6, 0xf6_d8_8a, 0xc0_ea_c8],
    floor: 0xf4_fa_fa,
    lacquer: 0x1c_22_2a,
    tray: 0x8a_3a_2a,
    trim: 0x12_44_3a,
  },
  noir: {
    darks: [0x1e_20_1c, 0x1a_1c_1a, 0x28_26_1c, 0x18_1a_18, 0x2c_2e_22],
    pales: [0xe8_ea_da, 0xee_e6_c8, 0xf4_f0_dc],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xe2_e6_d0, 0xe6_c8_70],
    floor: 0xfa_f8_f2,
    lacquer: 0x1c_1a_1a,
    tray: 0x3a_38_36,
    trim: 0x1e_20_1c,
  },
};

const CLUSTER = 0;
const MAPLE = 1;
const BLOSSOM = 2;
const MOSS = 3;
const GLOW: Record<LightId, number> = { day: 0.4, golden: 2, night: 5 };
const HALO: Record<LightId, number> = { day: 0, golden: 0.3, night: 0.6 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 13.2, 3],
  [0.62, 13.2, 3.2],
  [0.02, 15.4, 2.1],
] as const;
/** The stand's half width and half depth (in u). */
const STAND = { depth: 4, wide: 6.6 };
/** The tree's pads of leaves: where (in u, the tray's frame) and how wide. */
const PADS = [
  [5.4, 9.1, 1.3, 2.8],
  [-5.3, 11, -0.4, 2.3],
  [4.3, 16, -0.3, 3],
  [7.3, 11.7, 0.9, 2.4],
  [6.2, 13.7, 0.2, 2.6],
  [1.2, 14.2, -0.8, 1.9],
  [2.3, 9.2, 1.2, 1.7],
] as const;

function pieceTexture() {
  return atlasTexture([
    // A cluster of small leaves, pointed, fanned from the twig
    (context, { grey }) => {
      context.fillStyle = grey(116);
      context.beginPath();
      context.arc(0, 0, 52, 0, 7);
      context.fill();
      for (let k = 0; k < 16; k++) {
        const a = k * 2.399_96;
        const r = 10 + (k % 5) * 9;
        context.save();
        context.translate(Math.cos(a) * r, Math.sin(a) * r);
        context.rotate(a);
        context.fillStyle = grey(176 + ((k * 41) % 70));
        context.beginPath();
        context.moveTo(-6, 0);
        context.quadraticCurveTo(10, -12, 30, 0);
        context.quadraticCurveTo(10, 12, -6, 0);
        context.fill();
        context.restore();
      }
    },
    // A maple leaf: five pointed lobes off its stalk
    (context, { grey }) => {
      const shade = context.createRadialGradient(0, 10, 4, 0, 0, 64);
      shade.addColorStop(0, grey(160));
      shade.addColorStop(1, grey(244));
      context.fillStyle = shade;
      for (const [turn, long] of [
        [0, 62],
        [0.9, 54],
        [-0.9, 54],
        [1.85, 40],
        [-1.85, 40],
      ] as const) {
        context.save();
        context.translate(0, 12);
        context.rotate(turn);
        context.beginPath();
        context.moveTo(0, 6);
        context.lineTo(long * 0.3, -long * 0.42);
        context.lineTo(long * 0.14, -long * 0.56);
        context.lineTo(0, -long - 10);
        context.lineTo(-long * 0.14, -long * 0.56);
        context.lineTo(-long * 0.3, -long * 0.42);
        context.fill();
        context.restore();
      }
      context.strokeStyle = grey(120, 0.8);
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, 12);
      context.lineTo(0, 60);
      context.stroke();
    },
    // A blossom: five notched petals round its middle
    (context, { ball, grey }) => {
      for (let p = 0; p < 5; p++) {
        context.save();
        context.rotate(p * 1.2566);
        const shade = context.createLinearGradient(0, 0, 0, -62);
        shade.addColorStop(0, grey(150));
        shade.addColorStop(1, grey(246));
        context.fillStyle = shade;
        context.beginPath();
        context.moveTo(0, -4);
        context.bezierCurveTo(30, -18, 30, -58, 6, -60);
        context.lineTo(0, -50);
        context.lineTo(-6, -60);
        context.bezierCurveTo(-30, -58, -30, -18, 0, -4);
        context.fill();
        context.restore();
      }
      ball(0, 0, 11, 250);
    },
    // A clump of moss: soft bumps
    (context, { ball, grey }) => {
      context.fillStyle = grey(130);
      context.beginPath();
      context.arc(0, 0, 56, 0, 7);
      context.fill();
      for (let k = 0; k < 19; k++) {
        const a = k * 2.399_96;
        const r = Math.sqrt(k / 19) * 46;
        ball(Math.cos(a) * r, Math.sin(a) * r, 14, 206);
      }
    },
  ]);
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  tatami: { ground: "#d9cf9a", line: "#2a3a2c" },
  pebbles: { ground: "#e9e6de", line: "#8a867c" },
  lacquer: { ground: "#4a1210", line: "#d8a83a" },
};

/** Pale raked sand, rings round the stand's place at the middle, and the frame's band painted on it. */
function sandTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    const unit = TILE_UNIT;
    const scale = (size + 10) / 35;
    context.fillStyle = "#fdfcf8";
    context.fillRect(0, 0, px, px);
    context.save();
    context.translate(px / 2, px / 2);
    context.rotate(Math.PI / 4);
    // Raked lines along the stand's front
    context.strokeStyle = "rgba(150,130,90,0.13)";
    context.lineWidth = 3;
    for (let k = -40; k <= 40; k++) {
      context.beginPath();
      context.moveTo(-px, k * unit * 0.6);
      context.lineTo(px, k * unit * 0.6);
      context.stroke();
    }
    // Rings raked round the stand, and its place left on the sand
    const w = STAND.wide * unit * scale;
    const d = STAND.depth * unit * scale;
    for (const [grow, alpha] of [
      [3.4, 0.14],
      [2.6, 0.18],
      [1.8, 0.24],
      [1, 0.34],
    ] as const) {
      const pad = grow * unit * scale;
      context.fillStyle = "#fdfcf8";
      context.strokeStyle = `rgba(150,124,80,${alpha})`;
      context.lineWidth = 4;
      context.beginPath();
      context.roundRect(
        -w - pad,
        -d - pad,
        (w + pad) * 2,
        (d + pad) * 2,
        pad * 1.4,
      );
      context.fill();
      context.stroke();
    }
    context.fillStyle = "rgba(220,190,130,0.36)";
    context.beginPath();
    context.roundRect(-w, -d, w * 2, d * 2, unit);
    context.fill();
    context.strokeStyle = "rgba(170,130,70,0.5)";
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(0, 0, w * 0.74, d * 0.66, 0, 0, 7);
    context.stroke();
    context.restore();
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.tatami as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "lacquer") {
        // Deep lacquer, a gold line each side, gold clouds between
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.1, length, 4);
        context.fillRect(0, width * 0.9 - 4, length, 4);
        context.strokeStyle = art.line;
        context.lineWidth = 3;
        for (let x = unit; x < length; x += unit * 3) {
          for (let k = 0; k < 3; k++) {
            context.beginPath();
            context.arc(
              x + k * unit * 0.42,
              width * 0.5,
              unit * 0.3,
              Math.PI,
              0,
            );
            context.stroke();
          }
        }
      } else if (frameId === "pebbles") {
        // Fine gravel: specks of grey, a kerb each side
        for (let k = 0; k < (length / unit) * 26; k++) {
          const x = (k * 7919) % length;
          const y = (k * 104_729) % width;
          context.fillStyle = `rgba(110,106,98,${0.12 + ((k * 13) % 10) / 50})`;
          context.beginPath();
          context.arc(x, y, 1.5 + (k % 3), 0, 7);
          context.fill();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else {
        // Woven rush: fine lines along the mat, a dark cloth edge each side
        context.strokeStyle = "rgba(120,110,50,0.3)";
        context.lineWidth = 1.5;
        for (let y = width * 0.2; y < width * 0.8; y += 4) {
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(length, y);
          context.stroke();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, width * 0.18);
        context.fillRect(0, width * 0.82, length, width * 0.18);
        context.fillStyle = "rgba(216,196,120,0.6)";
        for (let x = unit * 0.5; x < length; x += unit) {
          context.fillRect(x - 3, width * 0.06, 6, 6);
          context.fillRect(x - 3, width * 0.88, 6, 6);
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

const UP = new THREE.Vector3(0, 1, 0);

export const bonsai: SceneDefinition = {
  id: "bonsai",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 42, color: 0xff_f2_e0, intensity: 2.3 },
  hemisphere: { sky: 0xe2_ea_f2, bounce: 0xf2_ec_dc, intensity: 0.56 },
  ground: 0xfb_f9_f1,
  snow: 0,
  hero: {
    ao: { intensity: 0.75, radius: 0.6 },
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.3, sunFaced: 1.02, skyAngled: 0.56, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.3, threshold: 1.8 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "tatami";
    const sand = standard(0xff_ff_ff, {
      map: sandTexture(context.size, frameId),
      roughness: 0.95,
    });
    const kit = createPieceKit<BonsaiPalette>(context, {
      id: "bonsai",
      atlas: pieceTexture(),
      pictures: 4,
      shapes: [
        domeShape(0.3, 5),
        reliefShape((x, y) => 0.07 - 0.34 * x * x + 0.08 * y * y, 3),
      ],
      lift: 3.6,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.3,
      roughness: 0.62,
      floor: sand,
      warmth: { day: 0.55, golden: 0.4, night: 0.5 },
    });
    const { body, cells, half, part, put, rand, size, tile, u } = kit;

    // ---- Materials
    const lacquer = glossy(0x5a_14_10, { roughness: 0.3 });
    const glaze = glossy(0x2e_5e_7a, { roughness: 0.26 });
    const soil = standard(0x3a_2a_1c, { roughness: 0.98 });
    const mossy = standard(0x6a_8a_2a, { roughness: 0.95 });
    const bark = standard(0x6a_52_3e, { roughness: 0.95 });
    const bone = standard(0xd8_d0_c0, { roughness: 0.9 });
    const granite = standard(0x9a_98_92, { roughness: 0.92 });
    const flame = new THREE.MeshStandardMaterial({
      color: 0xff_e6_b0,
      emissive: 0xff_a8_40,
      emissiveIntensity: 0.4,
    });
    // A pad's heart under its leaves, one for each of the palette's darks
    const hearts = Array.from({ length: 5 }, () =>
      standard(0x3a_6a_2a, { roughness: 0.9, transparent: true }),
    );
    const copper = standard(0xc8_78_4a, { metalness: 0.85, roughness: 0.3 });
    const iron = standard(0x2e_2c_2c, { roughness: 0.6, metalness: 0.4 });
    const clay = standard(0xe8_e0_d0, { roughness: 0.5 });
    const tea = standard(0x9a_b0_4a, { roughness: 0.3 });
    const gold = brass();
    const side = standard(0xf2_ee_e2, { roughness: 0.95 });
    const trim = standard(0x5a_14_10, { roughness: 0.6 });

    /** A tapering limb between two points */
    const limb = (
      to: THREE.Object3D,
      material: THREE.Material,
      from: THREE.Vector3,
      end: THREE.Vector3,
      thick: number,
      thin: number,
    ) => {
      const along = end.clone().sub(from);
      const one = part(
        to,
        new THREE.CylinderGeometry(thin, thick, along.length(), 10),
        material,
      );
      one.position.copy(from).addScaledVector(along, 0.5);
      one.quaternion.setFromUnitVectors(UP, along.clone().normalize());
      part(
        to,
        new THREE.SphereGeometry(thin, 10, 8),
        material,
        end.x,
        end.y,
        end.z,
      );
      return one;
    };
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    /** The tree is drawn small, then grown about its foot */
    const GROW = 1.36;
    const FOOT = { soil: 4.02, x: -2.3, to: -3 };
    const g = (x: number, y: number, z: number) =>
      v(
        FOOT.to + (x - FOOT.x) * GROW,
        FOOT.soil + (y - FOOT.soil) * GROW,
        z * GROW,
      );

    // ---- The stand and the tray, side on to the view (all in u)
    const tree = new THREE.Group();
    tree.rotation.y = Math.PI / 2 - FRONT;
    tree.scale.setScalar(u);
    body.add(tree);
    tree.updateMatrix();
    const box = (
      material: THREE.Material,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
    ) => part(tree, new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z);
    const { depth, wide } = STAND;
    const standY = 1.9;
    box(lacquer, wide * 2, 0.42, depth * 2, 0, standY, 0);
    box(lacquer, wide * 2 - 1.2, 0.5, depth * 2 - 1.2, 0, standY - 0.5, 0);
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      box(
        lacquer,
        0.6,
        standY - 0.5,
        0.6,
        sx * (wide - 0.9),
        0,
        sz * (depth - 0.9),
      );
      box(lacquer, 0.9, 0.24, 0.9, sx * (wide - 0.8), 0, sz * (depth - 0.8));
    }
    const trayY = standY + 0.42;
    const trayW = 5.3;
    const trayD = 3;
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      box(glaze, 0.9, 0.3, 0.7, sx * (trayW - 0.9), trayY, sz * (trayD - 0.7));
    }
    box(glaze, trayW * 2, 1.25, trayD * 2, 0, trayY + 0.3, 0);
    box(glaze, trayW * 2 + 0.4, 0.26, trayD * 2 + 0.4, 0, trayY + 1.42, 0);
    const soilY = trayY + 1.7;
    box(soil, trayW * 2 - 0.3, 0.1, trayD * 2 - 0.3, 0, soilY - 0.08, 0);
    // Moss in mounds over the soil
    for (const [x, z, r] of [
      [-2.3, 0, 2.3],
      [1.6, 0.9, 1.7],
      [3.6, -0.9, 1.3],
      [-4.2, -1.6, 0.9],
      [0.4, -1.7, 1.1],
    ] as const) {
      part(
        tree,
        new THREE.SphereGeometry(r, 16, 8),
        mossy,
        x,
        soilY,
        z,
      ).scale.y = 0.3;
    }

    // ---- The trunk, twisting up and away to one side, its boughs, a bare spike
    const spine = [
      g(-2.3, soilY, 0),
      g(-2.8, soilY + 1.8, 0.4),
      g(-1.5, soilY + 3.5, -0.3),
      g(-2, soilY + 5.2, 0.2),
      g(-0.3, soilY + 6.8, 0),
      g(1.6, soilY + 7.9, -0.3),
      g(3.6, soilY + 8.7, 0),
      g(5.6, soilY + 9.2, 0.2),
    ];
    const girth = [1.35, 1.18, 1, 0.86, 0.7, 0.55, 0.42, 0.3].map(
      (thick) => thick * GROW * 0.92,
    );
    for (let k = 1; k < spine.length; k++) {
      limb(
        tree,
        bark,
        spine[k - 1] as THREE.Vector3,
        spine[k] as THREE.Vector3,
        girth[k - 1] as number,
        girth[k] as number,
      );
    }
    const bough = (points: THREE.Vector3[], slim: number) => {
      const thick = slim * GROW;
      for (let k = 1; k < points.length; k++) {
        limb(
          tree,
          bark,
          points[k - 1] as THREE.Vector3,
          points[k] as THREE.Vector3,
          thick * (1 - (k - 1) / points.length),
          thick * (1 - k / points.length),
        );
      }
    };
    const s = spine as [
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
    ];
    bough(
      [
        s[2],
        g(1.1, soilY + 4.3, 1),
        g(3.4, soilY + 4.3, 1.4),
        g(5.2, soilY + 4.6, 1.3),
      ],
      0.5,
    );
    bough([s[3], g(-4, soilY + 6, -0.6), g(-5.4, soilY + 6.5, -0.4)], 0.42);
    bough(
      [
        s[4],
        g(0.5, soilY + 9.2, -0.8),
        g(2.2, soilY + 10.9, -0.6),
        g(4.2, soilY + 11.6, -0.3),
      ],
      0.46,
    );
    bough(
      [
        s[5],
        g(3.2, soilY + 7, 1.1),
        g(5.8, soilY + 6.8, 1.1),
        g(7.2, soilY + 7.2, 0.9),
      ],
      0.36,
    );
    limb(tree, bone, s[4], g(-1.7, soilY + 9.6, 0.1), 0.3, 0.04);
    limb(tree, bone, s[1], g(-4.4, soilY + 2.6, 0.9), 0.3, 0.05);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + 0.3;
      limb(
        tree,
        bark,
        g(-2.3, soilY + 0.5, 0),
        g(-2.3 + Math.cos(a) * 2.5, soilY + 0.04, Math.sin(a) * 1.9),
        0.5,
        0.14,
      );
    }
    // The tiny stone lantern on the moss
    {
      const lantern = new THREE.Group();
      lantern.position.set(3.3, soilY, 1.4);
      lantern.scale.setScalar(1.5);
      tree.add(lantern);
      part(
        lantern,
        new THREE.CylinderGeometry(0.5, 0.6, 0.2, 6),
        granite,
        0,
        0.3,
        0,
      );
      part(
        lantern,
        new THREE.CylinderGeometry(0.16, 0.2, 0.7, 6),
        granite,
        0,
        0.75,
        0,
      );
      part(
        lantern,
        new THREE.CylinderGeometry(0.44, 0.3, 0.16, 6),
        granite,
        0,
        1.18,
        0,
      );
      part(lantern, new THREE.BoxGeometry(0.5, 0.5, 0.5), granite, 0, 1.5, 0);
      const glow = part(
        lantern,
        new THREE.BoxGeometry(0.54, 0.3, 0.3),
        flame,
        0,
        1.5,
        0,
      );
      glow.castShadow = false;
      part(
        lantern,
        new THREE.BoxGeometry(0.3, 0.3, 0.54),
        flame,
        0,
        1.5,
        0,
      ).castShadow = false;
      const cap = part(
        lantern,
        new THREE.ConeGeometry(0.72, 0.42, 6),
        granite,
        0,
        1.96,
        0,
      );
      cap.rotation.y = 0.5;
      part(lantern, new THREE.SphereGeometry(0.13, 8, 6), granite, 0, 2.26, 0);
    }
    const lampAt = v(3.3, soilY + 2.25, 1.4).applyMatrix4(tree.matrix);
    const lit = halos([lampAt.x, lampAt.y, lampAt.z], 4 * u, 0xff_c0_60);
    body.add(lit.points);

    // ---- The pads of leaves: a heart for each, leaves and blossom over it
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const wanted = cells.length + 40;
    const onTree = Math.max(150, Math.round(wanted * 0.66));
    const spread = PADS.reduce((sum, pad) => sum + (pad[3] * GROW) ** 2, 0);
    let treeTop = 0;
    for (const [i, [px, py, pz, pr]] of PADS.entries()) {
      const { x, y, z } = g(px, py, pz);
      const r = pr * GROW;
      const heart = part(
        tree,
        new THREE.SphereGeometry(r * 0.86, 18, 10),
        hearts[i % 2 ? 4 : 0] as THREE.Material,
        x,
        y,
        z,
      );
      heart.scale.set(1.12, 0.4, 0.8);
      treeTop = Math.max(treeTop, y + r * 0.5);
      const count = Math.round((onTree * r * r) / spread);
      const leaf = Math.min(
        2.8,
        Math.max(0.8, Math.sqrt((4.2 * r * r * 1.9) / Math.max(1, count))),
      );
      for (let j = 0; j < count; j++) {
        const up = 1 - ((j + 0.5) / count) * 1.3;
        const flat = Math.sqrt(Math.max(0, 1 - up * up));
        const a = j * 2.399_96 + i;
        const out = 1 + (rand() - 0.5) * 0.12;
        point
          .set(
            x + Math.cos(a) * flat * r * 1.12 * out,
            y + up * r * 0.42 * out + leaf * 0.22,
            z + Math.sin(a) * flat * r * 0.8 * out,
          )
          .applyMatrix4(tree.matrix);
        normal
          .set(
            Math.cos(a) * flat + (rand() - 0.5) * 0.3,
            up * 1.4 + 0.5,
            Math.sin(a) * flat + (rand() - 0.5) * 0.3,
          )
          .transformDirection(tree.matrix);
        const kind = rand();
        const picture = kind < 0.8 ? CLUSTER : kind < 0.9 ? MAPLE : BLOSSOM;
        put(
          true,
          point,
          normal,
          leaf * u * (0.9 + rand() * 0.25),
          picture,
          picture === CLUSTER ? (i % 2 ? 4 : 0) : picture === MAPLE ? 2 : 3,
          { shape: picture === MAPLE ? 1 : 0 },
        );
      }
    }
    // Clumps of moss over the soil
    const clumps = Math.min(70, Math.max(16, Math.round(wanted / 22)));
    for (let k = 0; k < clumps; k++) {
      const a = k * 2.399_96;
      const r = Math.sqrt((k + 0.5) / clumps);
      point
        .set(
          Math.cos(a) * r * (trayW - 0.5),
          soilY + 0.34 + rand() * 0.2,
          Math.sin(a) * r * (trayD - 0.4),
        )
        .applyMatrix4(tree.matrix);
      normal.set((rand() - 0.5) * 0.4, 1, (rand() - 0.5) * 0.4);
      put(true, point, normal, (1.2 + rand() * 0.5) * u, MOSS, 1, { shape: 0 });
    }
    // Fallen leaves and petals over the sand, as many as the code still needs
    const local = new THREE.Vector3();
    const inverse = tree.matrix.clone().invert();
    const underStand = (x: number, z: number) => {
      local.set(x, 0, z).applyMatrix4(inverse);
      return Math.abs(local.x) < wide + 0.5 && Math.abs(local.z) < depth + 0.5;
    };
    const fallen = Math.max(60, wanted - kit.darkSpots.length);
    kit.strew(Math.round(fallen * 1.2), 0, PROPS, 1.6 * u, (x, z, across) => {
      if (underStand(x, z)) return;
      const deep = rand() < 0.96;
      const kind = rand();
      const picture = kind < 0.45 ? MAPLE : kind < 0.8 ? BLOSSOM : CLUSTER;
      point.set(x, 0.12 * across, z);
      normal.set((rand() - 0.5) * 0.3, 1, (rand() - 0.5) * 0.3);
      put(
        deep,
        point,
        normal,
        across * (0.95 + rand() * 0.2),
        picture,
        deep
          ? picture === MAPLE
            ? 2
            : picture === BLOSSOM
              ? 3
              : 0
          : Math.floor(rand() * 3),
        { shape: 1 },
      );
    });

    // ---- Glossy buds on the pads
    kit.hang((i, radius) => {
      const [px, py, pz, pr] = PADS[i % PADS.length] as (typeof PADS)[number];
      const { x, y, z } = g(px, py, pz);
      const r = pr * GROW;
      const a = i * 2.399_96 + 0.7;
      const up = 0.94 - ((i * 0.37) % 0.5);
      const flat = Math.sqrt(1 - up * up);
      return v(
        x + Math.cos(a) * flat * r * 1.14,
        y + up * r * 0.46 + 0.4,
        z + Math.sin(a) * flat * r * 0.82,
      )
        .applyMatrix4(tree.matrix)
        .add(v(0, radius, 0));
    });

    // ---- On the sand: a copper watering can, a pot of tea, three river stones
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.3, 1.25);
      part(set, new THREE.CylinderGeometry(1.1, 1.2, 2, 24), copper, 0, 1, 0);
      part(
        set,
        new THREE.CylinderGeometry(1.14, 1.14, 0.1, 24),
        copper,
        0,
        2.02,
        0,
      );
      const spout = part(
        set,
        new THREE.CylinderGeometry(0.15, 0.3, 2.9, 8),
        copper,
        1.9,
        1.7,
        0,
      );
      spout.rotation.z = -0.9;
      const rose = part(
        set,
        new THREE.CylinderGeometry(0.46, 0.18, 0.34, 12),
        copper,
        3.1,
        2.64,
        0,
      );
      rose.rotation.z = -0.9;
      const grip = part(
        set,
        new THREE.TorusGeometry(0.86, 0.09, 6, 16, Math.PI * 1.2),
        copper,
        -1.05,
        1.4,
        0,
      );
      grip.rotation.z = Math.PI * 0.4;
      const arch = part(
        set,
        new THREE.TorusGeometry(0.9, 0.08, 6, 16, Math.PI),
        copper,
        0,
        2.05,
        0,
      );
      arch.rotation.y = 0;
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], -0.2, 1.25);
      part(set, new THREE.BoxGeometry(4.6, 0.16, 3), lacquer, 0, 0.08, 0);
      // A cast-iron pot with its handle, and two cups of green tea
      const pot = part(
        set,
        new THREE.SphereGeometry(1.05, 20, 14),
        iron,
        -0.9,
        0.95,
        0,
      );
      pot.scale.y = 0.8;
      part(
        set,
        new THREE.CylinderGeometry(0.5, 0.56, 0.14, 16),
        iron,
        -0.9,
        1.78,
        0,
      );
      part(set, new THREE.SphereGeometry(0.16, 8, 6), iron, -0.9, 1.94, 0);
      const pour = part(
        set,
        new THREE.CylinderGeometry(0.1, 0.18, 0.9, 8),
        iron,
        0.2,
        1.2,
        0,
      );
      pour.rotation.z = -0.9;
      part(
        set,
        new THREE.TorusGeometry(0.98, 0.06, 6, 18, Math.PI),
        iron,
        -0.9,
        1.5,
        0,
      );
      for (const [x, z] of [
        [1.2, 0.7],
        [1.5, -0.6],
      ] as const) {
        part(
          set,
          new THREE.CylinderGeometry(0.44, 0.32, 0.56, 16),
          clay,
          x,
          0.44,
          z,
        );
        part(
          set,
          new THREE.CylinderGeometry(0.38, 0.38, 0.04, 16),
          tea,
          x,
          0.71,
          z,
        );
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.2, 1.25);
      for (const [y, r, x] of [
        [0.4, 1.1, 0],
        [1.05, 0.8, 0.1],
        [1.55, 0.52, -0.05],
      ] as const) {
        const stone = part(
          set,
          new THREE.SphereGeometry(r, 16, 10),
          granite,
          x,
          y,
          0,
        );
        stone.scale.y = 0.52;
        stone.rotation.y = y * 2;
      }
    }

    // ---- The finder eyes: a dark stepping stone inside each square of moss
    for (const eye of kit.eyes) {
      const stone = new THREE.Group();
      part(
        stone,
        new THREE.CylinderGeometry(1.4, 1.48, 0.4, 9),
        kit.eyeDark[0],
        0,
        0.2,
        0,
      );
      part(
        stone,
        new THREE.SphereGeometry(1.08, 16, 8),
        kit.eyeDark[1],
        0,
        0.4,
        0,
      ).scale.y = 0.42;
      stone.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(stone);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "pebbles") {
      // River pebbles, big and small, all round
      const pebble = new THREE.SphereGeometry(0.5, 12, 8);
      const stones = [0x8e_8c_86, 0xb4_b0_a8, 0x6e_6c_6a, 0xd0_cc_c2].map(
        (color) => standard(color, { roughness: 0.85 }),
      );
      for (const [row, inset] of [0.26, 0.72].entries()) {
        for (const [i, p] of bandRing(size, 1.1, inset, row * 0.5).entries()) {
          const one = part(
            frame,
            pebble,
            stones[(i * 7 + row) % stones.length] as THREE.Material,
            p.x,
            0.18,
            p.z,
          );
          one.scale.set(
            1 + ((i * 3) % 5) * 0.12,
            0.5,
            0.8 + ((i * 5) % 4) * 0.1,
          );
          one.rotation.y = i * 1.3;
        }
      }
    } else if (frameId === "lacquer") {
      // A gold rail each side, a gold boss at each corner
      for (const inset of [0.04, 0.96]) {
        const r = tile - BAND * inset;
        for (let k = 0; k < 4; k++) {
          const rail = part(
            frame,
            new THREE.BoxGeometry(r * 2 + 0.14, 0.14, 0.14),
            gold,
          );
          rail.position.set(
            k % 2 ? (k === 1 ? r : -r) : 0,
            0.07,
            k % 2 ? 0 : k === 0 ? r : -r,
          );
          rail.rotation.y = k % 2 ? Math.PI / 2 : 0;
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.CylinderGeometry(0.8, 0.9, 0.2, 6),
          gold,
          x,
          0.1,
          z,
        );
        part(
          frame,
          new THREE.SphereGeometry(0.4, 12, 8),
          gold,
          x,
          0.3,
          z,
        ).scale.y = 0.6;
      }
    } else {
      // The mat's cloth edges, raised a little, a moss ball at each corner
      for (const inset of [0.1, 0.88]) {
        const r = tile - BAND * inset;
        for (let k = 0; k < 4; k++) {
          const edge = part(
            frame,
            new THREE.BoxGeometry(r * 2 + BAND * 0.14, 0.1, BAND * 0.14),
            iron,
          );
          edge.position.set(
            k % 2 ? (k === 1 ? r : -r) : 0,
            0.05,
            k % 2 ? 0 : k === 0 ? r : -r,
          );
          edge.rotation.y = k % 2 ? Math.PI / 2 : 0;
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.CylinderGeometry(0.7, 0.56, 0.3, 16),
          clay,
          x,
          0.15,
          z,
        );
        part(frame, new THREE.SphereGeometry(0.62, 14, 10), mossy, x, 0.62, z);
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: (treeTop + 1.9) * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 2 ? MOSS : CLUSTER,
        colour: (cell.x + cell.y) % 2 ? 1 : 0,
        shape: 0,
      }),
      recolour(p) {
        sand.color.setHex(p.floor);
        lacquer.color.setHex(p.lacquer);
        glaze.color.setHex(p.tray);
        trim.color.setHex(p.trim);
        mossy.color.setHex(p.darks[1] as number).multiplyScalar(2);
        for (const [i, heart] of hearts.entries()) {
          heart.color
            .setHex(p.darks[i % p.darks.length] as number)
            .multiplyScalar(2.1);
        }
      },
      onLight(light, time, left) {
        const flicker = motion ? 0.9 + 0.1 * Math.sin(time * 6.1) : 1;
        for (const heart of hearts) {
          heart.opacity = smooth(0.3, 0.85, left);
          heart.visible = heart.opacity > 0.02;
        }
        flame.emissiveIntensity = (GLOW[light] ?? 0.4) * flicker * left;
        lit.material.opacity = (HALO[light] ?? 0) * flicker * left;
      },
    });
  },
};

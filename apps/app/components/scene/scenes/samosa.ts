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
 * Samosa plate: a brass thali on a stand, heaped with golden samosas, fried
 * green chillies and coriander between them, garlands of marigolds coiled
 * round its foot on a block-printed cloth; beside it two bowls of chutney, a
 * steel tumbler of chai with steam, a leaf with chillies and lemon. At each
 * finder eye a square of marigolds round a bowl of chutney.
 *
 * At an angle the heap is free of the code. Every samosa, chilli, leaf and
 * marigold has a second pose flat inside one dark module and flies there as
 * the scene turns to face you (piece-kit.ts).
 */

interface SamosaPalette extends KitPalette {
  /** The cloth's tint (light) */
  cloth: number;
  /** The thali, its stand and the frame's rails */
  metal: number;
  /** The tile's trim line */
  trim: number;
}

// darks: fried pastry, chilli and coriander, marigold orange, marigold gold, tamarind
const PALETTES: Record<string, SamosaPalette> = {
  mixed: {
    darks: [0x5e_3a_10, 0x1f_3d_1a, 0x7a_32_08, 0x6b_4a_00, 0x4a_14_20],
    pales: [0xf6_e3_b0, 0xff_f6_e0, 0xe2_f2_dc],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xe8_e0_a0],
    cloth: 0xfd_f6_ea,
    metal: 0xd8_a8_4a,
    trim: 0xb0_3a_2a,
  },
  brass: {
    darks: [0x5e_3a_10, 0x4a_36_0c, 0x6e_44_0a, 0x6b_4a_00, 0x52_30_10],
    pales: [0xf6_e3_b0, 0xff_f6_e0, 0xf2_e2_b4],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xee_c8_70, 0xf8_e4_a8],
    cloth: 0xfd_f5_e2,
    metal: 0xdc_ae_50,
    trim: 0x9a_6a_2a,
  },
  chutney: {
    darks: [0x5a_3a_12, 0x1f_3d_1a, 0x2a_4a_14, 0x3a_4a_08, 0x16_30_1c],
    pales: [0xe2_f2_dc, 0xff_ff_f0, 0xf2_ee_c8],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    cloth: 0xf5_fb_ee,
    metal: 0xd0_b0_5a,
    trim: 0x3a_6a_2a,
  },
  tamarind: {
    darks: [0x5e_36_12, 0x4a_14_20, 0x6a_20_10, 0x5a_2a_08, 0x3a_12_18],
    pales: [0xf7_d6_c8, 0xff_f2_e8, 0xf6_e0_b8],
    lights: [0xf4_b0_8a, 0xf2_c8_6a, 0xf6_c0_b0, 0xf8_dc_a0],
    cloth: 0xfd_f2_ec,
    metal: 0xc8_90_50,
    trim: 0x7a_20_28,
  },
  indigo: {
    darks: [0x5a_3a_14, 0x1c_24_58, 0x26_30_6a, 0x18_1e_44, 0x2a_1c_50],
    pales: [0xdc_e4_f8, 0xff_ff_ff, 0xf2_ea_d0],
    lights: [0xc8_d4_f6, 0xf2_d8_8a, 0xdc_dc_f8, 0xb8_cc_f0],
    cloth: 0xf6_f8_fd,
    metal: 0xd4_d8_de,
    trim: 0x26_30_6a,
  },
  noir: {
    darks: [0x3a_28_12, 0x1e_1c_1a, 0x2a_24_1c, 0x30_26_10, 0x18_16_14],
    pales: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    cloth: 0xfa_f6_ee,
    metal: 0xd6_b0_5a,
    trim: 0x1e_1c_1a,
  },
};

const SAMOSA = 0;
const CHILLI = 1;
const MARIGOLD = 2;
const LEAF = 3;
/** The steam's strength, by light. */
const STEAM: Record<LightId, number> = { day: 0.3, golden: 0.36, night: 0.2 };
/** The props beside the plate: how far round from the front, how far out (in u). */
const PROPS = [
  [-0.56, 13.3, 3.9],
  [0.58, 13.5, 3.9],
  [0.03, 14.2, 3.9],
] as const;

// The samosa's corners on its card (x across, y up, about the card's middle)
const TOP = [0, 0.42] as const;
const LEFT = [-0.45, -0.375] as const;
const RIGHT = [0.45, -0.375] as const;

/** A plump three-cornered pastry: highest at its middle, down to its sealed edges. */
function samosaShape() {
  const cross = (
    a: readonly [number, number],
    b: readonly [number, number],
    x: number,
    y: number,
  ) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const whole = cross(LEFT, RIGHT, TOP[0], TOP[1]);
  return reliefShape((x, y) => {
    const least = Math.min(
      cross(LEFT, RIGHT, x, y),
      cross(RIGHT, TOP, x, y),
      cross(TOP, LEFT, x, y),
    );
    return least <= 0 ? 0 : 0.5 * ((3 * least) / whole) ** 0.5;
  }, 7);
}

function pieceTexture() {
  return atlasTexture([
    // A samosa: a rounded triangle, blistered, its base edge crimped
    (context, { grey }) => {
      const path = () => {
        context.beginPath();
        context.moveTo(0, -50);
        context.lineTo(54, 46);
        context.lineTo(-54, 46);
        context.closePath();
      };
      context.lineJoin = "round";
      context.lineWidth = 14;
      context.strokeStyle = grey(128);
      path();
      context.stroke();
      const shade = context.createLinearGradient(-40, -40, 40, 56);
      shade.addColorStop(0, grey(255));
      shade.addColorStop(0.55, grey(206));
      shade.addColorStop(1, grey(150));
      context.fillStyle = shade;
      path();
      context.fill();
      // The folds from each corner to the middle
      context.strokeStyle = grey(140, 0.6);
      context.lineWidth = 3;
      for (const [x, y] of [
        [0, -50],
        [54, 46],
        [-54, 46],
      ] as const) {
        context.beginPath();
        context.moveTo(x * 0.9, y * 0.9);
        context.quadraticCurveTo(x * 0.2 + 6, y * 0.2, 0, 14);
        context.stroke();
      }
      // Blisters from the fryer
      let seed = 7;
      const random = () => {
        seed = (seed * 16_807) % 2_147_483_647;
        return seed / 2_147_483_647;
      };
      for (let k = 0; k < 70; k++) {
        const a = random();
        const b = random() * (1 - a);
        const x = -54 + 108 * b + 54 * a;
        const y = 46 - 96 * a;
        context.fillStyle = random() < 0.5 ? grey(255, 0.5) : grey(110, 0.45);
        context.beginPath();
        context.arc(x, y, 1.5 + random() * 3, 0, Math.PI * 2);
        context.fill();
      }
      // The crimped seam along its base
      for (let x = -48; x <= 48; x += 9) {
        context.fillStyle = grey(236);
        context.beginPath();
        context.arc(x, 47, 5.5, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = grey(120);
        context.lineWidth = 1.5;
        context.stroke();
      }
    },
    // A fried chilli: a curved pod, a short stem
    (context, { grey }) => {
      const pod = (width: number, tone: number, shift: number) => {
        context.strokeStyle = grey(tone);
        context.lineWidth = width;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(-46 + shift, 40 + shift);
        context.bezierCurveTo(-30, -8 + shift, 6 + shift, -34, 44, -44 + shift);
        context.stroke();
      };
      pod(26, 90, 0);
      pod(20, 150, 0);
      pod(6, 215, -4);
      context.strokeStyle = grey(150);
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(-46, 40);
      context.lineTo(-56, 56);
      context.stroke();
    },
    // A marigold from above: rings of ruffled petals round its middle
    (context, { ball, grey }) => {
      context.fillStyle = grey(96);
      context.beginPath();
      context.arc(0, 0, 58, 0, Math.PI * 2);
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
    // A coriander leaf: three toothed lobes on a stem
    (context, { grey }) => {
      context.strokeStyle = grey(150);
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(0, 60);
      context.lineTo(0, 10);
      context.stroke();
      for (const [turn, tone] of [
        [-0.95, 150],
        [0.95, 170],
        [0, 190],
      ] as const) {
        context.save();
        context.translate(0, 14);
        context.rotate(turn);
        context.fillStyle = grey(tone);
        context.beginPath();
        for (let k = 0; k <= 20; k++) {
          const turnBy = (k / 20) * Math.PI * 2;
          const r = 21 + 6 * Math.cos(turnBy * 5);
          context.lineTo(Math.sin(turnBy) * r, -26 - Math.cos(turnBy) * r);
        }
        context.closePath();
        context.fill();
        context.strokeStyle = grey(120, 0.7);
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(0, -36);
        context.stroke();
        context.restore();
      }
    },
  ]);
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  marigolds: { ground: "#fbe9c0", line: "#b0502a" },
  blockprint: { ground: "#26306a", line: "#f6efe0" },
  leaf: { ground: "#3f7a34", line: "#2c5a26" },
};

/** The block-printed cloth over the whole tile, and the frame's band painted on it. */
function clothTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    const unit = TILE_UNIT;
    context.fillStyle = "#fffdf8";
    context.fillRect(0, 0, px, px);
    // A fine weave
    context.fillStyle = "rgba(150,120,90,0.045)";
    for (let i = 0; i < px; i += 3) {
      context.fillRect(i, 0, 1, px);
      context.fillRect(0, i, px, 1);
    }
    // Block print: a small flower and a leaf sprig by turns, every 3 modules
    const period = 3 * unit;
    for (let row = 0; row * period < px + period; row++) {
      for (let col = 0; col * period < px + period; col++) {
        context.save();
        context.translate(col * period, row * period);
        if ((row + col) % 2 === 0) {
          context.fillStyle = "rgba(196,92,56,0.2)";
          for (let k = 0; k < 8; k++) {
            context.rotate(Math.PI / 4);
            context.beginPath();
            context.ellipse(0, unit * 0.52, unit * 0.16, unit * 0.34, 0, 0, 7);
            context.fill();
          }
          context.fillStyle = "rgba(214,160,60,0.3)";
          context.beginPath();
          context.arc(0, 0, unit * 0.2, 0, 7);
          context.fill();
        } else {
          context.strokeStyle = "rgba(60,86,150,0.2)";
          context.lineWidth = 2.2;
          for (let k = 0; k < 4; k++) {
            context.rotate(Math.PI / 2);
            context.beginPath();
            context.moveTo(0, unit * 0.15);
            context.quadraticCurveTo(unit * 0.4, unit * 0.4, 0, unit * 0.8);
            context.quadraticCurveTo(-unit * 0.4, unit * 0.4, 0, unit * 0.15);
            context.stroke();
          }
        }
        context.restore();
      }
    }
    // The thali's rings left on the cloth at the middle, in pale gold
    context.strokeStyle = "rgba(214,168,74,0.26)";
    for (const [r, width] of [
      [9.4, 5],
      [8.6, 1.5],
      [5.2, 3],
      [1.6, 2],
    ] as const) {
      context.lineWidth = width;
      context.beginPath();
      context.arc(px / 2, px / 2, r * unit * (size / 25), 0, 7);
      context.stroke();
    }
    // The frame's band
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.marigolds as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "blockprint") {
        // White and red flowers on indigo, a dotted line each side
        for (let x = unit * 0.9; x < length; x += unit * 1.8) {
          context.save();
          context.translate(x, width * 0.5);
          for (let k = 0; k < 8; k++) {
            context.rotate(Math.PI / 4);
            context.fillStyle = k % 2 === 0 ? "#f6efe0" : "#d8573a";
            context.beginPath();
            context.ellipse(0, unit * 0.5, unit * 0.15, unit * 0.34, 0, 0, 7);
            context.fill();
          }
          context.fillStyle = "#e8b84a";
          context.beginPath();
          context.arc(0, 0, unit * 0.2, 0, 7);
          context.fill();
          context.restore();
        }
        context.fillStyle = art.line;
        for (let x = unit * 0.25; x < length; x += unit * 0.5) {
          for (const y of [width * 0.1, width * 0.9]) {
            context.beginPath();
            context.arc(x, y, unit * 0.09, 0, 7);
            context.fill();
          }
        }
      } else if (frameId === "leaf") {
        // A banana leaf: a pale midrib, fine veins slanting off it
        context.strokeStyle = "rgba(190,226,150,0.55)";
        context.lineWidth = 1.4;
        for (let x = -width; x < length + width; x += unit * 0.34) {
          context.beginPath();
          context.moveTo(x, width * 0.5);
          context.lineTo(x + width * 0.6, 0);
          context.moveTo(x, width * 0.5);
          context.lineTo(x + width * 0.6, width);
          context.stroke();
        }
        context.fillStyle = "#cfe8a8";
        context.fillRect(0, width * 0.5 - 2.5, length, 5);
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      } else {
        // Warm cream under the garland, a zigzag and two lines in terracotta
        context.strokeStyle = art.line;
        context.lineWidth = 3;
        context.strokeRect(-4, width * 0.08, length + 8, width * 0.84);
        context.lineWidth = 2;
        context.beginPath();
        for (let x = 0; x < length + unit; x += unit * 0.5) {
          context.lineTo(
            x,
            width * (Math.round(x / (unit * 0.5)) % 2 ? 0.2 : 0.8),
          );
        }
        context.globalAlpha = 0.35;
        context.stroke();
        context.globalAlpha = 1;
      }
    });
    // The quiet zone's edge: a thin line, so the picture reads as framed
    context.strokeStyle = art.line;
    context.globalAlpha = 0.5;
    context.lineWidth = 2;
    const inner = at(-(size / 2 + 2)) - 3;
    context.strokeRect(inner, inner, px - inner * 2, px - inner * 2);
    context.globalAlpha = 1;
  });
}

export const samosa: SceneDefinition = {
  id: "samosa",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_f0_dc, intensity: 2.2 },
  hemisphere: { sky: 0xe0_e6_f2, bounce: 0xff_ee_d8, intensity: 0.5 },
  ground: 0xfd_f6_ea,
  snow: 0,
  hero: {
    ao: { intensity: 0.8, radius: 0.6 },
    environment: 0.46,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "marigolds";
    const cloth = standard(0xff_ff_ff, {
      map: clothTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<SamosaPalette>(context, {
      id: "samosa",
      atlas: pieceTexture(),
      pictures: 4,
      shapes: [
        samosaShape(),
        domeShape(0.34, 5),
        reliefShape((x, y) => 0.1 - 0.5 * x * x + 0.12 * y * y, 3),
      ],
      lift: 4.4,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.55,
      floor: cloth,
      warmth: { day: 0.7, golden: 0.35, night: 0.6 },
    });
    const { body, cells, half, part, put, rand, size, tile, u } = kit;

    // ---- Materials
    const metal = brass();
    const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.24 });
    const crust = standard(0xb8_7a_2a, { roughness: 0.8 });
    const green = standard(0x4a_8a_2a, { roughness: 0.5 });
    const tamarind = standard(0x5a_26_14, { roughness: 0.3 });
    const chai = standard(0xb8_7a_48, { roughness: 0.35 });
    const lemon = standard(0xf2_d2_4a, { roughness: 0.5 });
    const leaf = standard(0x3f_7a_34, { roughness: 0.6 });
    const side = standard(0xf6_ee_e0, { roughness: 0.95 });
    const trim = standard(0xb0_3a_2a, { roughness: 0.6 });

    // ---- The stand and the thali
    const lathe = (points: [number, number][], material: THREE.Material) =>
      part(
        body,
        new THREE.LatheGeometry(
          points.map(([r, y]) => new THREE.Vector2(r * u, y * u)),
          56,
        ),
        material,
      );
    const plateY = 6.6;
    (metal as THREE.Material).side = THREE.DoubleSide;
    lathe(
      [
        [0, 0],
        [5.2, 0],
        [5.4, 0.35],
        [4.2, 0.7],
        [1.5, 1.6],
        [1.1, 3.2],
        [1.7, 3.8],
        [1.1, 4.4],
        [1.4, 5.6],
        [3.2, plateY - 0.25],
        [9.8, plateY - 0.25],
        [11.6, plateY + 0.75],
        [11.9, plateY + 0.75],
        [11.9, plateY + 0.95],
        [11.4, plateY + 0.95],
        [9.7, plateY],
        [0, plateY],
      ],
      metal,
    );
    // The heap's heart, so no gap shows through the samosas
    const heapR = 8.4;
    const heapH = 11.6;
    part(
      body,
      new THREE.ConeGeometry(heapR * 0.92 * u, heapH * 0.92 * u, 32),
      crust,
      0,
      (plateY + (heapH * 0.92) / 2) * u,
      0,
    );

    // ---- Samosas, ring over ring up the heap
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const rings = 6;
    const big = 4.4 * u;
    for (let k = 0; k <= rings; k++) {
      const f = k / rings;
      const r = heapR * (1 - f) ** 0.9;
      const count = k === rings ? 1 : Math.round((r * 2 * Math.PI) / 2.7);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + k * 0.7 + (rand() - 0.5) * 0.12;
        point.set(
          Math.cos(a) * r * u,
          (plateY + 0.9 + f * (heapH - 1.6) + (rand() - 0.5) * 0.5) * u,
          Math.sin(a) * r * u,
        );
        normal.set(
          Math.cos(a) * 0.72 + (rand() - 0.5) * 0.3,
          k === rings ? 3 : 0.7 + (rand() - 0.5) * 0.3,
          Math.sin(a) * 0.72 + (rand() - 0.5) * 0.3,
        );
        put(true, point, normal, big * (0.9 + rand() * 0.2), SAMOSA, 0, {
          shape: 0,
          shade: 0.84 + 0.16 * rand(),
        });
      }
    }
    /** A spot on the heap's surface, `out` (in u) proud of it */
    const onHeap = (out: number) => {
      const f = rand() ** 1.3;
      const a = rand() * Math.PI * 2;
      const r = heapR * (1 - f) ** 0.9 + out * 0.75;
      point.set(
        Math.cos(a) * r * u,
        (plateY + 0.9 + f * (heapH - 1.6) + out * 0.7) * u,
        Math.sin(a) * r * u,
      );
      normal.set(
        Math.cos(a) * 0.75 + (rand() - 0.5) * 0.5,
        0.7 + (rand() - 0.5) * 0.4,
        Math.sin(a) * 0.75 + (rand() - 0.5) * 0.5,
      );
    };
    // Fried chillies tucked between them
    for (let i = 0; i < 16; i++) {
      onHeap(1.1);
      put(true, point, normal, 2.9 * u, CHILLI, 1, { shape: 2 });
    }
    // Coriander scattered over the heap, more of it for a bigger code
    const wanted = cells.length + 40;
    const sprigs = Math.min(
      160,
      Math.max(18, Math.round((wanted - kit.darkSpots.length) * 0.12)),
    );
    for (let i = 0; i < sprigs; i++) {
      onHeap(1.25);
      put(true, point, normal, (1.3 + rand() * 0.5) * u, LEAF, 1, { shape: 2 });
    }
    // Marigolds coiled round the stand's foot and strewn out to the frame,
    // as many as the code still needs
    const strewn = Math.max(60, wanted - kit.darkSpots.length);
    kit.strew(strewn, 7.2 * u, PROPS, 1.7 * u, (x, z, across) => {
      const deep = rand() < 0.95;
      point.set(x, 0.2 * across, z);
      normal.set((rand() - 0.5) * 0.4, 1, (rand() - 0.5) * 0.4);
      put(
        deep,
        point,
        normal,
        across * (1 + rand() * 0.25),
        MARIGOLD,
        deep ? 2 + Math.floor(rand() * 2) : Math.floor(rand() * 3),
        { shape: 1 },
      );
    });

    // ---- Glossy lemon and chilli beads on the heap and the thali's rim
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      const r = (i % 2 ? 10.7 : 9.6) * u;
      return new THREE.Vector3(
        Math.cos(a) * r,
        (plateY + (i % 2 ? 0.55 : 0.1)) * u + radius,
        Math.sin(a) * r,
      );
    });

    // ---- Beside it: chutneys, chai with steam, a leaf of chillies and lemon
    const bowl = (
      to: THREE.Object3D,
      x: number,
      z: number,
      fill: THREE.Material,
    ) => {
      const cup = part(
        to,
        new THREE.CylinderGeometry(1.25, 0.8, 0.9, 28, 1, true),
        steel,
        x,
        0.6,
        z,
      );
      (cup.material as THREE.Material).side = THREE.DoubleSide;
      part(
        to,
        new THREE.CylinderGeometry(0.8, 0.8, 0.1, 24),
        steel,
        x,
        0.18,
        z,
      );
      part(
        to,
        new THREE.CylinderGeometry(1.16, 1.16, 0.06, 28),
        fill,
        x,
        0.92,
        z,
      );
      part(
        to,
        new THREE.TorusGeometry(1.25, 0.06, 6, 32),
        steel,
        x,
        1.05,
        z,
      ).rotation.x = Math.PI / 2;
    };
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(3.3, 2.9, 0.14, 40),
        metal,
        0,
        0.07,
        0,
      );
      bowl(set, -1.45, 0.1, green);
      bowl(set, 1.45, -0.2, tamarind);
      const spoon = part(
        set,
        new THREE.BoxGeometry(0.16, 0.05, 2.2),
        steel,
        0,
        0.5,
        2.1,
      );
      spoon.rotation.y = 1.2;
    }
    const steamSpots: number[] = [];
    let steam: THREE.PointsMaterial | undefined;
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0, 1.3);
      part(
        set,
        new THREE.CylinderGeometry(1.7, 1.5, 0.16, 32),
        steel,
        0,
        0.08,
        0,
      );
      const glass = part(
        set,
        new THREE.CylinderGeometry(1.05, 0.78, 2.5, 28, 1, true),
        steel,
        0,
        1.4,
        0,
      );
      (glass.material as THREE.Material).side = THREE.DoubleSide;
      part(
        set,
        new THREE.CylinderGeometry(0.78, 0.78, 0.1, 24),
        steel,
        0,
        0.2,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.98, 0.98, 0.05, 24),
        chai,
        0,
        2.42,
        0,
      );
      part(
        set,
        new THREE.TorusGeometry(1.07, 0.07, 6, 28),
        steel,
        0,
        2.65,
        0,
      ).rotation.x = Math.PI / 2;
      for (let k = 0; k < 6; k++) {
        steamSpots.push(
          Math.sin(k * 1.9) * 0.35,
          3.2 + k * 0.62,
          Math.cos(k * 2.3) * 0.3,
        );
      }
      const puffs = halos(steamSpots, 2.6 * u, 0xff_ff_ff);
      set.add(puffs.points);
      steam = puffs.material;
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.4, 1.2);
      const mat = part(
        set,
        new THREE.CylinderGeometry(2.6, 2.6, 0.06, 6),
        leaf,
        0,
        0.04,
        0,
      );
      mat.scale.set(1.25, 1, 0.8);
      for (let k = 0; k < 4; k++) {
        const pod = part(
          set,
          new THREE.CapsuleGeometry(0.2, 1.7, 4, 10),
          green,
          -1.2 + k * 0.62,
          0.3,
          -0.2 + (k % 2) * 0.4,
        );
        pod.rotation.set(Math.PI / 2, 0, 0.5 + k * 0.25);
      }
      for (let k = 0; k < 2; k++) {
        const wedge = part(
          set,
          new THREE.SphereGeometry(0.7, 14, 10, 0, Math.PI * 0.6),
          lemon,
          1.5 + k * 0.5,
          0.12,
          0.4 - k * 1.1,
        );
        wedge.rotation.set(-Math.PI / 2, 0, k);
      }
    }

    // ---- The finder eyes: a bowl of chutney inside each square of marigolds
    for (const eye of kit.eyes) {
      const cup = new THREE.Group();
      part(
        cup,
        new THREE.CylinderGeometry(1.46, 1.1, 1.0, 28),
        kit.eyeDark[0],
        0,
        0.5,
        0,
      );
      part(
        cup,
        new THREE.CylinderGeometry(1.2, 1.2, 0.08, 24),
        kit.eyeDark[1],
        0,
        1.02,
        0,
      );
      cup.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(cup);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "blockprint") {
      // Brass rails each side of the print, a bell at each corner
      for (const inset of [0.06, 0.94]) {
        const r = tile - BAND * inset;
        for (let s = 0; s < 4; s++) {
          const rail = part(
            frame,
            new THREE.BoxGeometry(r * 2 + 0.16, 0.16, 0.16),
            metal,
            0,
            0.08,
            0,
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
        part(frame, new THREE.SphereGeometry(0.62, 18, 12), metal, x, 0.5, z);
        part(frame, new THREE.SphereGeometry(0.2, 10, 8), metal, x, 1.14, z);
      }
    } else if (frameId === "leaf") {
      // Jasmine buds along the leaf's inner edge, a bowl of chutney at each corner
      const bud = new THREE.SphereGeometry(0.2, 8, 6);
      const white = standard(0xff_fb_f0, { roughness: 0.5 });
      for (const p of bandRing(size, 0.5, 0.88)) {
        part(frame, bud, white, p.x, 0.16, p.z).scale.y = 1.3;
      }
      for (const [k, [x, z]] of bandCorners(size).entries()) {
        const cup = new THREE.Group();
        bowl(cup, 0, 0, k % 2 ? tamarind : green);
        cup.position.set(x, 0, z);
        frame.add(cup);
      }
    } else {
      // A garland: two rows of marigolds, orange and gold, leaves between
      const head = new THREE.IcosahedronGeometry(0.56, 1);
      const blooms = [0xf0_82_18, 0xf6_b8_22, 0xe8_60_14].map((color) =>
        standard(color, { roughness: 0.7 }),
      );
      for (const [row, inset] of [0.3, 0.72].entries()) {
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
      const sprig = new THREE.SphereGeometry(0.3, 8, 6);
      for (const p of bandRing(size, 2.04, 0.5, 0.25)) {
        const one = part(frame, sprig, leaf, p.x, 0.16, p.z);
        one.scale.set(1.5, 0.3, 0.7);
        one.rotation.y = p.x + p.z;
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: (plateY + heapH + 3.4) * u,
      eyePiece: (cell) => ({
        picture: MARIGOLD,
        colour: 2 + ((cell.x + cell.y) % 2),
        shape: 1,
      }),
      recolour(p) {
        cloth.color.setHex(p.cloth);
        metal.color.setHex(p.metal);
        trim.color.setHex(p.trim);
      },
      onLight(light, time, left) {
        if (!steam) return;
        const drift = motion ? 0.8 + 0.2 * Math.sin(time * 1.3) : 1;
        steam.opacity = (STEAM[light] ?? 0.3) * drift * left;
      },
    });
  },
};

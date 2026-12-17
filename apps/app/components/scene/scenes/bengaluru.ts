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
 * Bengaluru: a domed stone hall with a columned porch, among rain trees and
 * gulmohar, jacaranda and pink trumpet trees in bloom; a glasshouse, an
 * auto-rickshaw and a steel tumbler of filter coffee on the lawn. At each
 * finder eye a small dark dome inside a square of leaves. No signs, no words.
 *
 * At an angle the hall is free of the code. Every cluster of leaves and
 * blossom on the trees, and every fallen flower on the lawn, has a second
 * pose flat inside one dark module and flies there as the scene turns to
 * face you (piece-kit.ts).
 */

interface CityPalette extends KitPalette {
  /** The lawn's tint (light) */
  floor: number;
  stone: number;
  trim: number;
}

// darks: leaf green, then gulmohar, jacaranda, pink trumpet and olive
const PALETTES: Record<string, CityPalette> = {
  mixed: {
    darks: [0x1f_4a_22, 0x8a_1c_10, 0x3a_28_74, 0x80_12_4a, 0x4a_3a_10],
    pales: [0xcf_e6_a8, 0xff_d0_c0, 0xe0_d4_f6],
    lights: [0xf6_c8_4e, 0xf8_b0_a0, 0xc8_e6_a0, 0xd8_c8_f6],
    floor: 0xf6_fb_ee,
    stone: 0xe6_dc_c8,
    trim: 0x2a_5a_2a,
  },
  gulmohar: {
    darks: [0x6e_18_0a, 0x7c_20_0e, 0x60_12_10, 0x7a_34_08, 0x26_44_1a],
    pales: [0xff_d0_b8, 0xff_e0_a8, 0xd8_e8_b0],
    lights: [0xf8_b0_98, 0xf6_c8_4e, 0xf8_c0_a8, 0xd0_e6_a8],
    floor: 0xff_f8_f0,
    stone: 0xea_dc_c4,
    trim: 0x9a_2a_14,
  },
  raintree: {
    darks: [0x18_3c_20, 0x24_4a_14, 0x12_3a_34, 0x34_44_0e, 0x16_34_16],
    pales: [0xd0_ea_b0, 0xc0_e6_d0, 0xea_ee_b0],
    lights: [0xc0_e6_a0, 0xf6_d8_8a, 0xa8_e0_cc, 0xdc_ea_98],
    floor: 0xf4_fb_ec,
    stone: 0xe2_dc_cc,
    trim: 0x1c_4a_24,
  },
  jacaranda: {
    darks: [0x2e_24_70, 0x3a_28_74, 0x1e_2a_6a, 0x4a_1e_6a, 0x1f_4a_22],
    pales: [0xe0_d4_f6, 0xd0_dc_fa, 0xd4_ea_b8],
    lights: [0xd8_c8_f6, 0xb8_cc_f6, 0xf6_d8_8a, 0xe6_c0_f0],
    floor: 0xf8_f6_fd,
    stone: 0xe4_de_d2,
    trim: 0x3a_28_74,
  },
  tabebuia: {
    darks: [0x7a_14_46, 0x80_12_4a, 0x6a_10_30, 0x5a_1a_5a, 0x1f_4a_22],
    pales: [0xff_d0_e2, 0xff_dc_d0, 0xd4_ea_b8],
    lights: [0xf8_b4_d0, 0xf6_d8_8a, 0xf8_c4_c0, 0xe8_c0_ec],
    floor: 0xff_f6_f9,
    stone: 0xec_e0_d0,
    trim: 0x8a_14_4a,
  },
  noir: {
    darks: [0x1e_20_1c, 0x1a_1c_1a, 0x26_28_1e, 0x18_1a_18, 0x2c_2e_20],
    pales: [0xee_e6_c8, 0xe6_e6_d6, 0xf6_ee_d0],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xe6_e2_c8, 0xe6_c8_70],
    floor: 0xfa_f8_f0,
    stone: 0xe8_e2_d4,
    trim: 0x1e_20_1c,
  },
};

const LEAVES = 0;
const BLOSSOM = 1;
const FLOWER = 2;
const FROND = 3;
/** The windows' glow, by light. */
const WINDOWS: Record<LightId, number> = { day: 0, golden: 0.7, night: 2.4 };
const STEAM: Record<LightId, number> = { day: 0.34, golden: 0.4, night: 0.22 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.6, 13.4, 3.7],
  [0.58, 13.2, 3.1],
  [0, 15.4, 2.3],
] as const;
/**
 * The trees: how far round from the front, how far out, the trunk's height
 * and the crown's radius (in u), the colour of its blossom (0 for a rain
 * tree, all leaf), and which way to step clear of a finder eye.
 */
const TREES = [
  [Math.PI - 0.42, 10.6, 8.4, 5.3, 0, -1],
  [Math.PI + 0.42, 10.6, 8, 5, 1, 1],
  [Math.PI / 2 + 0.4, 12.6, 6.2, 4, 2, 1],
  [-Math.PI / 2 - 0.4, 12.6, 6.4, 4.1, 0, -1],
  [1.16, 13, 5.6, 3.5, 3, -1],
  [-1.16, 13, 5.4, 3.4, 1, 1],
] as const;
/** The hall's half width and half depth, and how far back it stands (in u). */
const HALL = { back: 1.5, depth: 3, wide: 7 };

function pieceTexture() {
  return atlasTexture([
    // A cluster of leaves: leaflets fanned round a twig
    (context, { grey }) => {
      context.fillStyle = grey(120);
      context.beginPath();
      context.arc(0, 0, 50, 0, 7);
      context.fill();
      for (let k = 0; k < 11; k++) {
        const a = k * 2.399_96;
        const r = 14 + (k % 4) * 11;
        context.save();
        context.translate(Math.cos(a) * r, Math.sin(a) * r);
        context.rotate(a + 0.4);
        const shade = context.createLinearGradient(0, -12, 0, 12);
        shade.addColorStop(0, grey(238));
        shade.addColorStop(1, grey(150));
        context.fillStyle = shade;
        context.beginPath();
        context.ellipse(0, 0, 25, 12, 0, 0, 7);
        context.fill();
        context.strokeStyle = grey(110, 0.7);
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(-22, 0);
        context.lineTo(22, 0);
        context.stroke();
        context.restore();
      }
    },
    // A spray of blossom: five small flowers crowded together
    (context, { ball, grey }) => {
      context.fillStyle = grey(130);
      context.beginPath();
      context.arc(0, 0, 52, 0, 7);
      context.fill();
      for (let k = 0; k < 6; k++) {
        const a = k * 1.256 + 0.3;
        const r = k === 5 ? 0 : 34;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        for (let p = 0; p < 5; p++) {
          const b = p * 1.2566 + k;
          ball(x + Math.cos(b) * 13, y + Math.sin(b) * 13, 12, 214);
        }
        ball(x, y, 6, 120);
      }
    },
    // One fallen flower: five petals round its middle
    (context, { ball, grey }) => {
      for (let p = 0; p < 5; p++) {
        const b = p * 1.2566 - 1.57;
        context.save();
        context.rotate(b);
        const shade = context.createLinearGradient(0, 0, 60, 0);
        shade.addColorStop(0, grey(150));
        shade.addColorStop(1, grey(244));
        context.fillStyle = shade;
        context.beginPath();
        context.ellipse(34, 0, 28, 19, 0, 0, 7);
        context.fill();
        context.restore();
      }
      ball(0, 0, 13, 250);
    },
    // A feathered leaf: pairs of leaflets down a stem
    (context, { grey }) => {
      context.strokeStyle = grey(150);
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(0, 60);
      context.lineTo(0, -58);
      context.stroke();
      for (let k = 0; k < 7; k++) {
        const y = 48 - k * 16;
        const reach = 50 - Math.abs(k - 2.5) * 7;
        for (const way of [-1, 1]) {
          context.fillStyle = grey(way > 0 ? 232 : 196);
          context.beginPath();
          context.ellipse(
            (way * reach) / 2,
            y - 6,
            reach / 2,
            8.5,
            way * -0.3,
            0,
            7,
          );
          context.fill();
        }
      }
    },
  ]);
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  garden: { ground: "#cfe6a6", line: "#2a5a2a" },
  stone: { ground: "#e2d8c4", line: "#8a7a62" },
  redoxide: { ground: "#8a2a1c", line: "#fff6e6" },
};

/** A pale lawn with paths to the hall and its paving at the middle, and the frame's band painted on it. */
function lawnTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    const unit = TILE_UNIT;
    const scale = (size + 10) / 35;
    context.fillStyle = "#fbfdf6";
    context.fillRect(0, 0, px, px);
    // Mown stripes, very faint, along the hall's front
    context.save();
    context.translate(px / 2, px / 2);
    context.rotate(Math.PI / 4);
    for (let k = -30; k < 30; k += 2) {
      context.fillStyle = "rgba(120,180,90,0.06)";
      context.fillRect(-px, k * unit * 1.2, px * 2, unit * 1.2);
    }
    // Paths: one to the porch, one across, pale sand with a fine edge
    context.fillStyle = "rgba(226,200,150,0.17)";
    context.fillRect(-unit * 1.6 * scale, -px, unit * 3.2 * scale, px * 2);
    context.fillRect(-px, unit * 5.4 * scale, px * 2, unit * 2.2 * scale);
    // The hall's paving and the round of its dome, left at the middle
    context.fillStyle = "rgba(214,196,160,0.24)";
    context.fillRect(
      -unit * 7.6 * scale,
      -unit * 5 * scale,
      unit * 15.2 * scale,
      unit * 7 * scale,
    );
    context.strokeStyle = "rgba(170,140,90,0.34)";
    context.lineWidth = 3;
    context.strokeRect(
      -unit * 7.6 * scale,
      -unit * 5 * scale,
      unit * 15.2 * scale,
      unit * 7 * scale,
    );
    for (const [r, alpha] of [
      [3.2, 0.34],
      [2.3, 0.26],
      [1.2, 0.34],
    ] as const) {
      context.strokeStyle = `rgba(190,150,80,${alpha})`;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(0, -unit * 1.5 * scale, r * unit * scale, 0, 7);
      context.stroke();
    }
    for (let k = 0; k < 12; k++) {
      context.rotate(Math.PI / 6);
      context.fillStyle = "rgba(200,160,90,0.3)";
      context.fillRect(-1.5, -unit * 1.5 * scale, 3, unit * 0.1);
    }
    context.restore();
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.garden as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "redoxide") {
        // A polished red floor: a white line each side, a row of white dots and loops
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.08, length, 4);
        context.fillRect(0, width * 0.92 - 4, length, 4);
        context.strokeStyle = art.line;
        context.lineWidth = 3;
        for (let x = unit * 0.75; x < length; x += unit * 1.5) {
          context.beginPath();
          context.arc(x, width * 0.5, unit * 0.14, 0, 7);
          context.fill();
          context.beginPath();
          context.ellipse(
            x + unit * 0.75,
            width * 0.5,
            unit * 0.34,
            width * 0.24,
            0,
            0,
            7,
          );
          context.stroke();
        }
      } else if (frameId === "stone") {
        // Cut granite: slabs with a fine joint, a darker kerb each side
        context.fillStyle = "rgba(120,100,70,0.2)";
        for (let x = 0; x < length; x += unit * 2) {
          context.fillRect(x, 0, 2, width);
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 5);
        context.fillRect(0, width - 5, length, 5);
        context.fillStyle = "rgba(255,255,255,0.3)";
        context.fillRect(0, width * 0.3, length, width * 0.4);
      } else {
        // Flower beds: clipped grass, darker along the kerb, dots of colour
        context.fillStyle = "rgba(40,110,50,0.5)";
        context.fillRect(0, 0, length, width * 0.14);
        context.fillRect(0, width * 0.86, length, width * 0.14);
        const colours = ["#c8281e", "#d8508a", "#6a4ac0", "#f0a020"];
        for (let x = unit * 0.4, k = 0; x < length; x += unit * 0.8, k++) {
          context.fillStyle = colours[k % colours.length] as string;
          context.globalAlpha = 0.5;
          context.beginPath();
          context.arc(x, width * (0.3 + 0.4 * (k % 2)), unit * 0.22, 0, 7);
          context.fill();
        }
        context.globalAlpha = 1;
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

export const bengaluru: SceneDefinition = {
  id: "bengaluru",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -52, elevation: 44, color: 0xff_f4_e0, intensity: 2.3 },
  hemisphere: { sky: 0xdc_ea_f8, bounce: 0xe8_f0_d0, intensity: 0.56 },
  ground: 0xf6_fb_ee,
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
    const frameId = choice?.frame ?? "garden";
    const lawn = standard(0xff_ff_ff, {
      map: lawnTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<CityPalette>(context, {
      id: "bengaluru",
      atlas: pieceTexture(),
      pictures: 4,
      shapes: [
        domeShape(0.3, 5),
        reliefShape((x, y) => 0.08 - 0.4 * x * x + 0.1 * y * y, 3),
      ],
      lift: 3.5,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.3,
      roughness: 0.62,
      floor: lawn,
      warmth: { day: 0.55, golden: 0.4, night: 0.5 },
    });
    const { body, cells, half, part, put, rand, size, tile, u } = kit;

    // ---- Materials
    const stone = standard(0xe6_dc_c8, { roughness: 0.82 });
    const kerb = standard(0xc8_bc_a4, { roughness: 0.86 });
    const metal = brass();
    const pane = standard(0x4a_42_3a, {
      roughness: 0.4,
      emissive: 0xff_c8_70,
      emissiveIntensity: 0,
    });
    const bark = standard(0x6a_4a_30, { roughness: 0.9 });
    // A crown's heart under its leaves, one for each of the palette's darks
    const hearts = Array.from({ length: 5 }, () =>
      standard(0x3a_6a_2a, { roughness: 0.9, transparent: true }),
    );
    const glass = standard(0xa8_dc_d8, {
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.66,
      emissive: 0xff_e0_a0,
      emissiveIntensity: 0,
    });
    const iron = standard(0xfb_fb_f6, { roughness: 0.5 });
    const ribs = standard(0x4a_7a_6a, { roughness: 0.5 });
    const autoBody = standard(0x2a_7a_3a, { roughness: 0.4 });
    const autoTop = standard(0xf2_c4_1c, { roughness: 0.5 });
    const rubber = standard(0x26_24_22, { roughness: 0.8 });
    const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.24 });
    const coffee = standard(0xc8_9a_64, { roughness: 0.5 });
    const side = standard(0xf0_ee_e0, { roughness: 0.95 });
    const trim = standard(0x2a_5a_2a, { roughness: 0.6 });

    // ---- The hall, its front to the view (all in u)
    const hall = new THREE.Group();
    hall.rotation.y = Math.PI / 2 - FRONT;
    hall.position.set(
      -Math.cos(FRONT) * HALL.back * u,
      0,
      -Math.sin(FRONT) * HALL.back * u,
    );
    hall.scale.setScalar(u);
    body.add(hall);
    const box = (
      material: THREE.Material,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
    ) => part(hall, new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z);
    const { depth, wide } = HALL;
    const floorY = 1;
    const wallH = 6;
    const roofY = floorY + wallH;
    // Plinth, steps up to the porch, the block and its cornice
    box(kerb, wide * 2 + 0.8, floorY, depth * 2 + 0.8, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      box(
        kerb,
        6.6 + (3 - k) * 0.5,
        (floorY * (k + 1)) / 4,
        0.55,
        0,
        0,
        depth + 1.9 + (3 - k) * 0.55,
      );
    }
    box(stone, wide * 2, wallH, depth * 2, 0, floorY, 0);
    box(
      kerb,
      wide * 2 + 0.5,
      0.32,
      depth * 2 + 0.5,
      0,
      floorY + wallH * 0.5,
      0,
    );
    box(kerb, wide * 2 + 0.7, 0.4, depth * 2 + 0.7, 0, roofY, 0);
    box(stone, wide * 2 + 0.2, 0.5, depth * 2 + 0.2, 0, roofY + 0.4, 0);
    // Windows on both floors of each wing, pilasters between them
    for (const way of [-1, 1]) {
      for (let bay = 0; bay < 3; bay++) {
        const x = way * (3.9 + bay * 1.15);
        for (const y of [floorY + 0.7, floorY + wallH * 0.5 + 0.75]) {
          box(pane, 0.56, 1.25, 0.1, x, y, depth + 0.02);
          const arch = part(
            hall,
            new THREE.CylinderGeometry(
              0.28,
              0.28,
              0.1,
              12,
              1,
              false,
              0,
              Math.PI,
            ),
            pane,
            x,
            y + 1.25,
            depth + 0.02,
          );
          arch.rotation.set(0, Math.PI / 2, Math.PI / 2);
        }
        box(stone, 0.22, wallH, 0.18, x + way * 0.575, floorY, depth + 0.06);
      }
    }
    // The porch: a floor, six columns, a beam and a pediment
    box(kerb, 6.4, 0.2, 2, 0, floorY, depth + 0.9);
    const column = new THREE.CylinderGeometry(0.27, 0.32, wallH - 0.7, 14);
    for (let k = 0; k < 6; k++) {
      const x = -2.75 + k * 1.1;
      part(
        hall,
        column,
        stone,
        x,
        floorY + 0.2 + (wallH - 0.7) / 2,
        depth + 1.55,
      );
      box(kerb, 0.8, 0.2, 0.8, x, floorY + wallH - 0.5, depth + 1.55);
    }
    box(stone, 6.4, 0.7, 2, 0, floorY + wallH - 0.3, depth + 0.9);
    const gable = new THREE.Shape();
    gable.moveTo(-3.4, 0);
    gable.lineTo(3.4, 0);
    gable.lineTo(0, 1.7);
    gable.closePath();
    part(
      hall,
      new THREE.ExtrudeGeometry(gable, { depth: 2.1, bevelEnabled: false }),
      stone,
      0,
      floorY + wallH + 0.4,
      depth - 0.1,
    );
    box(pane, 1.2, 2.6, 0.1, 0, floorY + 0.2, depth + 0.02);
    // The drum with its ring of columns, the dome, its lantern and finial
    const drumY = roofY + 0.9;
    part(
      hall,
      new THREE.CylinderGeometry(2.7, 2.9, 3, 36),
      stone,
      0,
      drumY + 1.5,
      0,
    );
    const post = new THREE.CylinderGeometry(0.16, 0.16, 2.5, 8);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      part(
        hall,
        post,
        stone,
        Math.cos(a) * 3.15,
        drumY + 1.25,
        Math.sin(a) * 3.15,
      );
      if (k % 2 === 0) {
        const slot = box(pane, 0.5, 1.3, 0.1, 0, 0, 0);
        slot.position.set(
          Math.cos(a + 0.196) * 2.78,
          drumY + 1.4,
          Math.sin(a + 0.196) * 2.78,
        );
        slot.rotation.y = -(a + 0.196) + Math.PI / 2;
      }
    }
    part(
      hall,
      new THREE.CylinderGeometry(3.5, 3.5, 0.3, 36),
      kerb,
      0,
      drumY + 2.65,
      0,
    );
    part(
      hall,
      new THREE.CylinderGeometry(3.1, 3.3, 0.5, 36),
      stone,
      0,
      drumY + 3.05,
      0,
    );
    const dome = part(
      hall,
      new THREE.SphereGeometry(3.1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2),
      stone,
      0,
      drumY + 3.3,
      0,
    );
    dome.scale.y = 1.24;
    // Ribs up the dome
    for (let k = 0; k < 4; k++) {
      const rib = part(
        hall,
        new THREE.TorusGeometry(3.12, 0.08, 5, 18, Math.PI),
        kerb,
        0,
        drumY + 3.3,
        0,
      );
      rib.rotation.y = (k * Math.PI) / 4;
      rib.scale.y = 1.24;
    }
    const domeTop = drumY + 3.3 + 3.1 * 1.24;
    part(
      hall,
      new THREE.CylinderGeometry(0.62, 0.8, 1.1, 16),
      stone,
      0,
      domeTop + 0.3,
      0,
    );
    part(
      hall,
      new THREE.SphereGeometry(0.72, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      stone,
      0,
      domeTop + 0.85,
      0,
    );
    part(
      hall,
      new THREE.SphereGeometry(0.3, 12, 8),
      metal,
      0,
      domeTop + 1.75,
      0,
    );
    part(
      hall,
      new THREE.ConeGeometry(0.14, 1.1, 8),
      metal,
      0,
      domeTop + 2.5,
      0,
    );
    const hallTop = domeTop + 3.05;
    // A small dome at each corner of the roof
    for (const [x, z] of [
      [wide - 1.3, depth - 1.2],
      [-wide + 1.3, depth - 1.2],
      [wide - 1.3, -depth + 1.2],
      [-wide + 1.3, -depth + 1.2],
    ] as const) {
      part(
        hall,
        new THREE.CylinderGeometry(0.95, 1.05, 1.2, 18),
        stone,
        x,
        roofY + 1.5,
        z,
      );
      part(
        hall,
        new THREE.CylinderGeometry(1.2, 1.2, 0.18, 18),
        kerb,
        x,
        roofY + 2.15,
        z,
      );
      part(
        hall,
        new THREE.SphereGeometry(1.02, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        stone,
        x,
        roofY + 2.24,
        z,
      ).scale.y = 1.2;
      part(
        hall,
        new THREE.SphereGeometry(0.17, 8, 6),
        metal,
        x,
        roofY + 3.6,
        z,
      );
    }

    // ---- The trees: a trunk, three boughs and a wide crown of leaves and blossom
    const free = kit.clearOf(0, PROPS);
    const crowns: {
      blossom: number;
      r: number;
      x: number;
      y: number;
      z: number;
    }[] = [];
    for (const [angle, far, tall, r, blossom, step] of TREES) {
      let a = FRONT + angle;
      for (let tries = 0; tries < 12; tries++) {
        if (free(Math.cos(a) * far * u, Math.sin(a) * far * u)) break;
        a += step * 0.07;
      }
      const x = Math.cos(a) * far * u;
      const z = Math.sin(a) * far * u;
      const trunk = part(
        body,
        new THREE.CylinderGeometry(0.3 * u, 0.62 * u, tall * u, 10),
        bark,
        x,
        (tall * u) / 2,
        z,
      );
      trunk.rotation.z = (rand() - 0.5) * 0.12;
      for (let k = 0; k < 3; k++) {
        const b = k * 2.1 + angle;
        const bough = part(
          body,
          new THREE.CylinderGeometry(0.14 * u, 0.26 * u, r * 0.9 * u, 6),
          bark,
          x + Math.cos(b) * r * 0.3 * u,
          (tall - 0.2) * u,
          z + Math.sin(b) * r * 0.3 * u,
        );
        bough.rotation.set(Math.sin(b) * 0.85, 0, -Math.cos(b) * 0.85);
      }
      const y = (tall + r * 0.22) * u;
      const heart = part(
        body,
        new THREE.SphereGeometry(r * 0.84 * u, 18, 12),
        hearts[blossom] as THREE.Material,
        x,
        y,
        z,
      );
      heart.scale.y = 0.56;
      crowns.push({ blossom, r: r * u, x, y, z });
    }
    const wanted = cells.length + 40;
    const onTrees = Math.max(170, Math.round(wanted * 0.72));
    const spread = crowns.reduce((sum, crown) => sum + crown.r * crown.r, 0);
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    for (const crown of crowns) {
      const count = Math.round((onTrees * crown.r * crown.r) / spread);
      const leaf = Math.min(
        2.7 * u,
        Math.max(0.8 * u, Math.sqrt((5 * crown.r * crown.r * 1.9) / count)),
      );
      for (let j = 0; j < count; j++) {
        const up = 1 - ((j + 0.5) / count) * 1.42;
        const flat = Math.sqrt(Math.max(0, 1 - up * up));
        const a = j * 2.399_96 + crown.x;
        const out = 1 + (rand() - 0.5) * 0.12;
        point.set(
          crown.x + Math.cos(a) * flat * crown.r * out,
          crown.y + up * crown.r * 0.56 * out + leaf * 0.3,
          crown.z + Math.sin(a) * flat * crown.r * out,
        );
        normal.set(
          Math.cos(a) * flat + (rand() - 0.5) * 0.3,
          up * 1.3 + 0.45,
          Math.sin(a) * flat + (rand() - 0.5) * 0.3,
        );
        const bloom = crown.blossom > 0 && rand() < 0.68;
        const frond = !bloom && rand() < 0.3;
        put(
          true,
          point,
          normal,
          leaf * (0.9 + rand() * 0.25),
          bloom ? BLOSSOM : frond ? FROND : LEAVES,
          bloom ? crown.blossom : rand() < 0.75 ? 0 : 4,
          { shape: frond ? 1 : 0 },
        );
      }
    }
    // Fallen flowers over the lawn, as many as the code still needs, clear of the hall
    const local = new THREE.Vector3();
    const cos = Math.cos(FRONT);
    const sin = Math.sin(FRONT);
    const underHall = (x: number, z: number) => {
      // Along the hall's front (its x) and out of its front (its z)
      local.set(x * sin - z * cos, 0, x * cos + z * sin + HALL.back * u);
      return (
        Math.abs(local.x) < (wide + 0.9) * u &&
        local.z > -(depth + 0.9) * u &&
        local.z < (depth + 4.6) * u
      );
    };
    const fallen = Math.max(50, wanted - kit.darkSpots.length);
    kit.strew(Math.round(fallen * 1.42), 0, PROPS, 1.6 * u, (x, z, across) => {
      if (underHall(x, z)) return;
      const deep = rand() < 0.96;
      point.set(x, 0.14 * across, z);
      normal.set((rand() - 0.5) * 0.3, 1, (rand() - 0.5) * 0.3);
      const leafy = rand() < 0.22;
      put(
        deep,
        point,
        normal,
        across * (0.95 + rand() * 0.2),
        leafy ? FROND : FLOWER,
        deep
          ? leafy
            ? 0
            : 1 + Math.floor(rand() * 3)
          : Math.floor(rand() * 3),
        { shape: 1 },
      );
    });

    // ---- Glossy buds on the crowns
    kit.hang((i, radius) => {
      const crown = crowns[i % crowns.length] as (typeof crowns)[number];
      const a = i * 2.399_96 + 0.7;
      const up = 0.92 - ((i * 0.37) % 0.6);
      const flat = Math.sqrt(1 - up * up);
      return new THREE.Vector3(
        crown.x + Math.cos(a) * flat * crown.r * 1.04,
        crown.y + up * crown.r * 0.6 + radius + 0.5 * u,
        crown.z + Math.sin(a) * flat * crown.r * 1.04,
      );
    });

    // ---- On the lawn: a glasshouse, an auto-rickshaw, a tumbler of coffee
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.12, 1.25);
      part(set, new THREE.BoxGeometry(5.6, 0.3, 3.2), kerb, 0, 0.15, 0);
      part(set, new THREE.BoxGeometry(5.2, 1.5, 2.8), glass, 0, 1.05, 0);
      const vault = part(
        set,
        new THREE.CylinderGeometry(1.4, 1.4, 5.2, 20, 1, false, 0, Math.PI),
        glass,
        0,
        1.8,
        0,
      );
      vault.rotation.z = Math.PI / 2;
      // The middle bay stands taller, under a dome
      part(set, new THREE.BoxGeometry(2, 2.6, 3.2), glass, 0, 1.6, 0);
      part(
        set,
        new THREE.SphereGeometry(1.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        glass,
        0,
        2.9,
        0,
      );
      part(set, new THREE.SphereGeometry(0.16, 8, 6), iron, 0, 4.5, 0);
      part(
        set,
        new THREE.CylinderGeometry(0.04, 0.04, 0.5, 5),
        iron,
        0,
        4.2,
        0,
      );
      // Green ironwork: posts, rails and the vault's ribs
      const rib = new THREE.TorusGeometry(1.42, 0.05, 5, 14, Math.PI);
      for (let k = 0; k <= 8; k++) {
        const x = -2.6 + k * 0.65;
        part(set, rib, ribs, x, 1.8, 0).rotation.y = Math.PI / 2;
        for (const z of [-1.4, 1.4]) {
          part(set, new THREE.BoxGeometry(0.07, 1.5, 0.07), ribs, x, 1.05, z);
        }
      }
      for (const z of [-1.4, 1.4]) {
        part(set, new THREE.BoxGeometry(5.3, 0.08, 0.08), ribs, 0, 1.8, z);
        part(set, new THREE.BoxGeometry(5.3, 0.08, 0.08), ribs, 0, 0.34, z);
      }
      const hoop = new THREE.TorusGeometry(1.52, 0.05, 5, 24);
      part(set, hoop, ribs, 0, 2.9, 0).rotation.x = Math.PI / 2;
      for (let k = 0; k < 4; k++) {
        const arc = part(
          set,
          new THREE.TorusGeometry(1.52, 0.045, 5, 14, Math.PI),
          ribs,
          0,
          2.9,
          0,
        );
        arc.rotation.y = (k * Math.PI) / 4;
      }
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], -0.5, 1.5);
      // The cab: a green body, a yellow hood on four posts, three wheels
      part(
        set,
        new THREE.BoxGeometry(2.5, 0.95, 1.6),
        autoBody,
        -0.25,
        0.92,
        0,
      );
      const nose = part(
        set,
        new THREE.CylinderGeometry(0.8, 0.8, 0.95, 16, 1, false, 0, Math.PI),
        autoBody,
        1,
        0.92,
        0,
      );
      nose.rotation.y = 0;
      nose.scale.set(1.15, 1, 1);
      part(set, new THREE.BoxGeometry(2.3, 0.12, 1.5), rubber, -0.25, 1.42, 0);
      for (const [x, z] of [
        [0.86, 0.7],
        [0.86, -0.7],
        [-1.4, 0.72],
        [-1.4, -0.72],
      ] as const) {
        part(set, new THREE.BoxGeometry(0.09, 1.2, 0.09), rubber, x, 2, z);
      }
      const hood = part(
        set,
        new THREE.CylinderGeometry(0.85, 0.85, 2.7, 16, 1, false, 0, Math.PI),
        autoTop,
        -0.25,
        2.5,
        0,
      );
      hood.rotation.z = Math.PI / 2;
      hood.scale.x = 0.5;
      part(
        set,
        new THREE.BoxGeometry(2.7, 0.14, 1.72),
        autoTop,
        -0.25,
        2.56,
        0,
      );
      part(set, new THREE.BoxGeometry(0.1, 1.1, 1.5), autoTop, -1.5, 2, 0);
      const screen = part(
        set,
        new THREE.BoxGeometry(0.06, 1, 1.36),
        glass,
        1.02,
        2.02,
        0,
      );
      screen.rotation.z = -0.24;
      part(set, new THREE.BoxGeometry(1, 0.5, 1.3), rubber, -0.7, 1.7, 0);
      part(set, new THREE.SphereGeometry(0.17, 10, 8), iron, 1.86, 1.1, 0);
      const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 18);
      for (const [x, z] of [
        [1.4, 0],
        [-1, 0.86],
        [-1, -0.86],
      ] as const) {
        part(set, wheel, rubber, x, 0.42, z).rotation.x = Math.PI / 2;
      }
      part(set, new THREE.BoxGeometry(0.7, 0.1, 0.4), rubber, 1.45, 0.86, 0);
    }
    const steamSpots: number[] = [];
    let steam: THREE.PointsMaterial | undefined;
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0, 1.25);
      (steel as THREE.Material).side = THREE.DoubleSide;
      // The saucer bowl, then the tumbler with its turned-out lip
      part(
        set,
        new THREE.LatheGeometry(
          [
            [0, 0.06],
            [1.1, 0.06],
            [1.45, 0.95],
            [1.8, 1.02],
            [1.8, 1.1],
            [1.36, 1.03],
            [1.02, 0.16],
            [0, 0.16],
          ].map(([r, y]) => new THREE.Vector2(r, y)),
          30,
        ),
        steel,
      );
      part(
        set,
        new THREE.LatheGeometry(
          [
            [0, 0.2],
            [0.74, 0.2],
            [0.94, 2.5],
            [1.3, 2.62],
            [1.3, 2.7],
            [0.88, 2.6],
            [0.7, 0.3],
            [0, 0.3],
          ].map(([r, y]) => new THREE.Vector2(r, y)),
          30,
        ),
        steel,
      );
      // Coffee, and its froth standing over the rim
      part(
        set,
        new THREE.CylinderGeometry(0.88, 0.86, 0.1, 24),
        coffee,
        0,
        2.4,
        0,
      );
      const froth = part(
        set,
        new THREE.SphereGeometry(0.86, 18, 10),
        iron,
        0,
        2.46,
        0,
      );
      froth.scale.y = 0.3;
      for (let k = 0; k < 6; k++) {
        steamSpots.push(
          Math.sin(k * 1.9) * 0.35,
          3.3 + k * 0.6,
          Math.cos(k * 2.3) * 0.3,
        );
      }
      const puffs = halos(steamSpots, 2.5 * u, 0xff_ff_ff);
      set.add(puffs.points);
      steam = puffs.material;
    }

    // ---- The finder eyes: a small dark dome inside each square of leaves
    for (const eye of kit.eyes) {
      const pavilion = new THREE.Group();
      part(
        pavilion,
        new THREE.BoxGeometry(2.9, 0.5, 2.9),
        kit.eyeDark[0],
        0,
        0.25,
        0,
      );
      part(
        pavilion,
        new THREE.CylinderGeometry(1.2, 1.3, 0.7, 20),
        kit.eyeDark[1],
        0,
        0.85,
        0,
      );
      part(
        pavilion,
        new THREE.SphereGeometry(1.25, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        kit.eyeDark[0],
        0,
        1.2,
        0,
      );
      pavilion.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(pavilion);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "stone") {
      // A balustrade: turned posts under a rail, a ball on a pier at each corner
      const baluster = new THREE.CylinderGeometry(0.14, 0.2, 0.7, 8);
      for (const p of bandRing(size, 0.6, 0.5)) {
        part(frame, baluster, stone, p.x, 0.45, p.z);
      }
      const r = tile - BAND * 0.5;
      for (let s = 0; s < 4; s++) {
        for (const y of [0.05, 0.84]) {
          const rail = part(
            frame,
            new THREE.BoxGeometry(r * 2, 0.14, 0.42),
            kerb,
          );
          rail.position.set(
            s % 2 ? (s === 1 ? r : -r) : 0,
            y + 0.07,
            s % 2 ? 0 : s === 0 ? r : -r,
          );
          rail.rotation.y = s % 2 ? Math.PI / 2 : 0;
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(frame, new THREE.BoxGeometry(0.9, 1.2, 0.9), stone, x, 0.6, z);
        part(frame, new THREE.SphereGeometry(0.42, 14, 10), stone, x, 1.56, z);
      }
    } else if (frameId === "redoxide") {
      // Strings of jasmine along both edges, a brass pot at each corner
      const bud = new THREE.SphereGeometry(0.17, 8, 6);
      for (const inset of [0.1, 0.9]) {
        for (const p of bandRing(size, 0.42, inset)) {
          part(frame, bud, iron, p.x, 0.14, p.z).scale.y = 1.2;
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.SphereGeometry(0.66, 16, 12),
          metal,
          x,
          0.56,
          z,
        ).scale.y = 0.86;
        part(
          frame,
          new THREE.CylinderGeometry(0.4, 0.3, 0.24, 14),
          metal,
          x,
          1.14,
          z,
        );
      }
    } else {
      // Flower beds: clipped box balls and blooms in rows, a lamp post at each corner
      const bush = new THREE.IcosahedronGeometry(0.52, 1);
      const hedge = standard(0x3a_7a_34, { roughness: 0.8 });
      const blooms = [0xd8_2a_1e, 0xe8_5a_98, 0x7a_52_d0, 0xf2_a6_1e].map(
        (color) => standard(color, { roughness: 0.7 }),
      );
      for (const [i, p] of bandRing(size, 1.5, 0.5).entries()) {
        part(frame, bush, hedge, p.x, 0.4, p.z).rotation.y = i;
      }
      const head = new THREE.IcosahedronGeometry(0.3, 1);
      for (const [row, inset] of [0.22, 0.78].entries()) {
        for (const [i, p] of bandRing(size, 0.75, inset, row * 0.5).entries()) {
          part(
            frame,
            head,
            blooms[(i + row * 2) % blooms.length] as THREE.Material,
            p.x,
            0.24,
            p.z,
          ).scale.y = 0.7;
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.CylinderGeometry(0.07, 0.11, 2.4, 8),
          rubber,
          x,
          1.2,
          z,
        );
        part(frame, new THREE.SphereGeometry(0.3, 12, 8), iron, x, 2.6, z);
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: (hallTop + 1.6) * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 2 ? BLOSSOM : LEAVES,
        colour: (cell.x + cell.y) % 2 ? 1 : 0,
        shape: 0,
      }),
      recolour(p) {
        lawn.color.setHex(p.floor);
        stone.color.setHex(p.stone);
        kerb.color.setHex(p.stone).multiplyScalar(0.72);
        trim.color.setHex(p.trim);
        for (const [i, heart] of hearts.entries()) {
          heart.color
            .setHex(p.darks[i % p.darks.length] as number)
            .multiplyScalar(2.1);
        }
      },
      onLight(light, time, left) {
        for (const heart of hearts) {
          heart.opacity = smooth(0.3, 0.85, left);
          heart.visible = heart.opacity > 0.02;
        }
        pane.emissiveIntensity = (WINDOWS[light] ?? 0) * left;
        glass.emissiveIntensity = (WINDOWS[light] ?? 0) * 0.3 * left;
        if (!steam) return;
        const drift = motion ? 0.8 + 0.2 * Math.sin(time * 1.3) : 1;
        steam.opacity = (STEAM[light] ?? 0.3) * drift * left;
      },
    });
  },
};

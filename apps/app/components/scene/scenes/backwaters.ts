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
  standard,
  TILE_UNIT,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Kerala backwaters: a thatched houseboat on pale green water under leaning
 * coconut palms, tufts of paddy at their feet; a fishing net on its poles, a
 * canoe of coconuts, a kingfisher on a mooring post. At each finder eye a
 * dark lily pad with its bud, inside a square of pads. No maps, no borders.
 *
 * At an angle the boat is free of the code. Every lily pad and lily on the
 * water, every palm leaf, panel of thatch and tuft of paddy has a second
 * pose flat inside one dark module and flies there as the scene turns to
 * face you (piece-kit.ts).
 */

interface WaterPalette extends KitPalette {
  /** The water's tint (light) */
  floor: number;
  hull: number;
  thatch: number;
  trim: number;
}

// darks: lily-pad green, deep teal, thatch brown, lily pink, paddy olive
const PALETTES: Record<string, WaterPalette> = {
  mixed: {
    darks: [0x1a_4a_2a, 0x0e_44_44, 0x5a_3a_14, 0x80_12_4a, 0x44_50_0e],
    pales: [0xc8_ea_c0, 0xff_d0_e0, 0xf0_e6_b0],
    lights: [0xf8_b4_d0, 0xf6_d8_8a, 0xb8_e6_c8, 0xfa_f0_c0],
    floor: 0xf2_fb_f6,
    hull: 0x5a_3a_20,
    thatch: 0xb8_8a_3a,
    trim: 0x1a_5a_4a,
  },
  monsoon: {
    darks: [0x0e_44_44, 0x10_3a_52, 0x1a_4a_3a, 0x1c_2e_5a, 0x14_4a_2a],
    pales: [0xc0_e8_e6, 0xc8_dc_f6, 0xd0_ee_d0],
    lights: [0xa8_e0_dc, 0xb8_d0_f6, 0xf6_d8_8a, 0xc0_ea_c8],
    floor: 0xf1_fa_fb,
    hull: 0x4a_3a_2a,
    thatch: 0xa8_8a_4a,
    trim: 0x10_44_52,
  },
  paddy: {
    darks: [0x3a_52_0e, 0x44_50_0e, 0x1a_4a_2a, 0x5a_4a_0a, 0x2a_56_14],
    pales: [0xe0_ee_a8, 0xf0_e8_a8, 0xcc_ea_b8],
    lights: [0xdc_ea_98, 0xf6_d8_8a, 0xc0_e6_a0, 0xf4_e6_a8],
    floor: 0xf8_fb_ea,
    hull: 0x5e_3e_20,
    thatch: 0xc0_94_3c,
    trim: 0x3a_5a_10,
  },
  lotus: {
    darks: [0x80_12_4a, 0x6a_10_3a, 0x1a_4a_2a, 0x84_1a_56, 0x5a_14_4a],
    pales: [0xff_d0_e2, 0xff_e0_d6, 0xd0_ea_c4],
    lights: [0xf8_b4_d0, 0xf6_d8_8a, 0xf8_c4_c8, 0xc0_e6_c0],
    floor: 0xff_f6_f9,
    hull: 0x5a_34_24,
    thatch: 0xb8_86_44,
    trim: 0x8a_14_4a,
  },
  dusk: {
    darks: [0x2a_24_66, 0x3a_22_6a, 0x12_3a_5a, 0x6a_2a_0c, 0x4a_1a_5a],
    pales: [0xdc_d4_f6, 0xff_dc_b8, 0xc8_dc_f6],
    lights: [0xd4_c8_f6, 0xf8_c8_8a, 0xb8_cc_f6, 0xf6_d8_8a],
    floor: 0xf8_f5_fd,
    hull: 0x4a_30_2a,
    thatch: 0xb0_80_4a,
    trim: 0x2a_24_66,
  },
  noir: {
    darks: [0x1c_20_1e, 0x1a_1c_1c, 0x28_24_18, 0x18_1a_1a, 0x2a_2e_20],
    pales: [0xe6_ea_d8, 0xee_e6_c8, 0xf4_f0_dc],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xe0_e6_d0, 0xe6_c8_70],
    floor: 0xf8_fa_f4,
    hull: 0x3a_32_2a,
    thatch: 0xa8_90_5a,
    trim: 0x1c_20_1e,
  },
};

const PAD = 0;
const LILY = 1;
const PALM = 2;
const THATCH = 3;
const PADDY = 4;
/** The lamps' and windows' glow, by light. */
const GLOW: Record<LightId, number> = { day: 0, golden: 1.2, night: 3.2 };
const HALO: Record<LightId, number> = { day: 0, golden: 0.3, night: 0.6 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 13, 3.6],
  [0.62, 13.2, 3.2],
  [0.02, 15.6, 2],
] as const;
/**
 * The palms: how far round from the front, how far out, how tall, how far
 * the head leans in towards the middle (in u), and which way to step clear
 * of a finder eye.
 */
const PALMS = [
  [Math.PI - 0.44, 10.4, 16.4, 4.4, -1],
  [Math.PI - 0.7, 12.4, 12.2, 1.4, -1],
  [Math.PI + 0.44, 10.4, 14.6, 4, 1],
  [Math.PI + 0.72, 12.6, 10.6, -1.6, 1],
  [Math.PI / 2 + 0.42, 12.6, 10.2, 3, 1],
  [-Math.PI / 2 - 0.42, 12.6, 11.4, 3.2, -1],
] as const;
/** The boat: its half length and half beam, how far forward it lies, its turn (in u, radians). */
const BOAT = { beam: 2, forward: 2.4, long: 7.6, turn: 0.2 };

function pieceTexture() {
  return atlasTexture([
    // A lily pad from above: round, a notch, veins from its middle
    (context, { grey }) => {
      const shade = context.createRadialGradient(-14, -16, 6, 0, 0, 62);
      shade.addColorStop(0, grey(244));
      shade.addColorStop(1, grey(170));
      context.fillStyle = shade;
      context.beginPath();
      context.moveTo(0, 0);
      context.arc(0, 0, 60, 0.32, Math.PI * 2 - 0.1);
      context.closePath();
      context.fill();
      context.strokeStyle = grey(120, 0.6);
      context.lineWidth = 2.5;
      for (let k = 1; k < 9; k++) {
        const a = 0.32 + (k / 9) * (Math.PI * 2 - 0.42);
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
        context.stroke();
      }
      context.strokeStyle = grey(110, 0.8);
      context.lineWidth = 4;
      context.beginPath();
      context.arc(0, 0, 58, 0.36, Math.PI * 2 - 0.14);
      context.stroke();
    },
    // A water lily from above: two rings of pointed petals, a bright middle
    (context, { ball, grey }) => {
      context.fillStyle = grey(110);
      context.beginPath();
      context.arc(0, 0, 50, 0, 7);
      context.fill();
      for (const [count, long, wide, tone, turn] of [
        [10, 62, 15, 190, 0],
        [8, 44, 13, 240, 0.4],
      ] as const) {
        for (let k = 0; k < count; k++) {
          context.save();
          context.rotate((k / count) * Math.PI * 2 + turn);
          context.fillStyle = grey(tone);
          context.beginPath();
          context.moveTo(0, 0);
          context.quadraticCurveTo(wide, -long * 0.5, 0, -long);
          context.quadraticCurveTo(-wide, -long * 0.5, 0, 0);
          context.fill();
          context.restore();
        }
      }
      ball(0, 0, 12, 250);
    },
    // A palm leaf: leaflets off a rib, long in the middle, short at the tip
    (context, { grey }) => {
      context.strokeStyle = grey(170);
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(0, -62);
      context.lineTo(0, 62);
      context.stroke();
      for (let k = 0; k < 13; k++) {
        const y = -56 + k * 9.4;
        const reach = 58 * Math.sin(((k + 1.4) / 15) * Math.PI) ** 0.7;
        for (const way of [-1, 1]) {
          context.fillStyle = grey(way > 0 ? 240 : 200);
          context.beginPath();
          context.moveTo(0, y - 4);
          context.lineTo(way * reach, y + 13);
          context.lineTo(0, y + 5);
          context.fill();
        }
      }
    },
    // A panel of thatch: rows of cut straw, each over the last
    (context, { grey }) => {
      context.fillStyle = grey(150);
      context.fillRect(-62, -62, 124, 124);
      for (let row = 0; row < 5; row++) {
        const y = -62 + row * 25;
        for (let k = 0; k < 16; k++) {
          const x = -62 + k * 8 + (row % 2) * 4;
          context.fillStyle = grey(176 + ((k * 37 + row * 53) % 70));
          context.fillRect(x, y, 6.4, 23);
        }
        context.fillStyle = grey(96, 0.9);
        context.fillRect(-62, y + 22, 124, 3);
      }
    },
    // A tuft of paddy: blades fanned from the foot, an ear or two
    (context, { ball, grey }) => {
      for (let k = 0; k < 11; k++) {
        const lean = (k - 5) * 0.16;
        context.strokeStyle = grey(180 + ((k * 29) % 64));
        context.lineWidth = 7;
        context.beginPath();
        context.moveTo(0, 62);
        context.quadraticCurveTo(
          Math.sin(lean) * 34,
          0,
          Math.sin(lean) * 104,
          -58 + Math.abs(k - 5) * 8,
        );
        context.stroke();
      }
      ball(-12, -44, 6, 244);
      ball(16, -40, 6, 244);
      ball(2, -54, 6, 244);
    },
  ]);
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  coir: { ground: "#c99a58", line: "#7a5224" },
  kasavu: { ground: "#fbf4e0", line: "#c79a26" },
  lilies: { ground: "#2c7a6c", line: "#dff3ea" },
};

/** Pale water with rings on it and the boat's wake at the middle, and the frame's band painted on it. */
function waterTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    const unit = TILE_UNIT;
    const scale = (size + 10) / 35;
    context.fillStyle = "#f8fdfa";
    context.fillRect(0, 0, px, px);
    // Long ripples across the water, very pale
    context.save();
    context.translate(px / 2, px / 2);
    context.rotate(Math.PI / 4 - BOAT.turn);
    context.lineWidth = 3;
    for (let k = -22; k <= 22; k++) {
      context.strokeStyle = `rgba(60,160,140,${k % 3 === 0 ? 0.17 : 0.09})`;
      context.beginPath();
      for (let x = -px; x <= px; x += 12) {
        const y = k * unit * 1.1 + Math.sin(x / 46 + k * 1.7) * 5;
        if (x === -px) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    // The boat's shape left on the water, and rings round it
    for (const [grow, alpha] of [
      [1.9, 0.14],
      [1.5, 0.2],
      [1.16, 0.3],
    ] as const) {
      context.strokeStyle = `rgba(40,140,120,${alpha})`;
      context.lineWidth = 4;
      context.beginPath();
      context.ellipse(
        0,
        -BOAT.forward * unit * scale,
        BOAT.long * unit * scale * grow * 0.96,
        BOAT.beam * unit * scale * grow * 1.3,
        0,
        0,
        7,
      );
      context.stroke();
    }
    context.fillStyle = "rgba(214,180,110,0.34)";
    context.beginPath();
    context.ellipse(
      0,
      -BOAT.forward * unit * scale,
      BOAT.long * unit * scale * 0.96,
      BOAT.beam * unit * scale,
      0,
      0,
      7,
    );
    context.fill();
    context.restore();
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.coir as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "kasavu") {
        // Cream cloth, a broad band of gold, fine gold lines beside it
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.14, length, width * 0.36);
        context.fillStyle = "rgba(255,236,170,0.5)";
        for (let x = 0; x < length; x += 6) {
          context.fillRect(x, width * 0.14, 2, width * 0.36);
        }
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.6, length, 4);
        context.fillRect(0, width * 0.7, length, 2);
        context.fillRect(0, width * 0.05, length, 2);
      } else if (frameId === "lilies") {
        // Deeper water: ripples and the shadows of pads
        context.strokeStyle = "rgba(223,243,234,0.4)";
        context.lineWidth = 2;
        for (let row = 0; row < 4; row++) {
          context.beginPath();
          for (let x = 0; x <= length; x += 10) {
            const y =
              width * (0.16 + row * 0.23) + Math.sin(x / 30 + row * 2) * 4;
            if (x === 0) context.moveTo(x, y);
            else context.lineTo(x, y);
          }
          context.stroke();
        }
      } else {
        // Woven coir: strands over and under, a darker selvedge each side
        const step = unit * 0.5;
        for (let x = 0, k = 0; x < length; x += step, k++) {
          for (let row = 0; row * step < width; row++) {
            const over = (k + row) % 2 === 0;
            context.fillStyle = over ? "#dcb271" : "#b88444";
            context.fillRect(x + 1, row * step + 1, step - 2, step - 2);
            context.fillStyle = "rgba(90,56,20,0.35)";
            if (over)
              context.fillRect(x + 1, row * step + step * 0.45, step - 2, 2);
            else context.fillRect(x + step * 0.45, row * step + 1, 2, step - 2);
          }
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 5);
        context.fillRect(0, width - 5, length, 5);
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

export const backwaters: SceneDefinition = {
  id: "backwaters",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -52, elevation: 42, color: 0xff_f2_dc, intensity: 2.3 },
  hemisphere: { sky: 0xd8_ee_f4, bounce: 0xdc_f0_dc, intensity: 0.56 },
  ground: 0xf2_fb_f6,
  snow: 0,
  hero: {
    ao: { intensity: 0.75, radius: 0.6 },
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.3, sunFaced: 1.02, skyAngled: 0.56, skyFaced: 0.36 },
    bloom: { strength: 0.6, radius: 0.3, threshold: 1.7 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "coir";
    const water = standard(0xff_ff_ff, {
      map: waterTexture(context.size, frameId),
      roughness: 0.5,
    });
    const kit = createPieceKit<WaterPalette>(context, {
      id: "backwaters",
      atlas: pieceTexture(),
      pictures: 5,
      shapes: [
        domeShape(0.1, 3),
        domeShape(0.34, 5),
        reliefShape((x, y) => 0.08 - 0.4 * x * x + 0.1 * y * y, 3),
      ],
      lift: 3.5,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.6,
      floor: water,
      warmth: { day: 0.55, golden: 0.4, night: 0.55 },
    });
    const { body, cells, half, part, put, rand, size, u } = kit;

    // ---- Materials
    const hull = standard(0x5a_3a_20, {
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const deck = standard(0xb8_8a_58, { roughness: 0.7 });
    const thatch = standard(0xb8_8a_3a, { roughness: 0.95 });
    const mat = standard(0xdc_be_84, { roughness: 0.85 });
    const cane = standard(0xc8_a0_5a, { roughness: 0.6 });
    const pane = standard(0x3a_2a_1c, {
      roughness: 0.5,
      emissive: 0xff_c0_60,
      emissiveIntensity: 0,
    });
    const flame = new THREE.MeshStandardMaterial({
      color: 0xff_e6_b0,
      emissive: 0xff_a8_40,
      emissiveIntensity: 0,
    });
    const metal = brass();
    const bark = standard(0x8a_78_60, { roughness: 0.9 });
    const nut = standard(0x5a_8a_2a, { roughness: 0.5 });
    const bank = standard(0xcf_dc_a4, { roughness: 0.95 });
    const net = standard(0x8a_7a_5a, { roughness: 0.8, wireframe: true });
    const teak = standard(0x8a_5a_2a, { roughness: 0.7 });
    const stoneGrey = standard(0x8a_8a_86, { roughness: 0.9 });
    const blue = standard(0x1a_8a_d0, { roughness: 0.4 });
    const orange = standard(0xf0_8a_2a, { roughness: 0.5 });
    const dark = standard(0x2a_26_24, { roughness: 0.6 });
    const pink = standard(0xf0_7a_b0, { roughness: 0.5 });
    const green = standard(0x3a_8a_4a, { roughness: 0.6 });
    const side = standard(0xee_f2_e6, { roughness: 0.95 });
    const trim = standard(0x1a_5a_4a, { roughness: 0.6 });

    /** A pole between two points */
    const pole = (
      to: THREE.Object3D,
      material: THREE.Material,
      from: THREE.Vector3,
      end: THREE.Vector3,
      radius: number,
    ) => {
      const along = end.clone().sub(from);
      const one = part(
        to,
        new THREE.CylinderGeometry(radius * 0.8, radius, along.length(), 7),
        material,
      );
      one.position.copy(from).addScaledVector(along, 0.5);
      one.quaternion.setFromUnitVectors(UP, along.normalize());
      return one;
    };
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

    // ---- The houseboat, side on to the view and a little turned (all in u)
    const boat = new THREE.Group();
    boat.rotation.y = Math.PI / 2 - FRONT + BOAT.turn;
    boat.position.set(
      Math.cos(FRONT) * BOAT.forward * u,
      0,
      Math.sin(FRONT) * BOAT.forward * u,
    );
    boat.scale.setScalar(u * 1.08);
    body.add(boat);
    boat.updateMatrix();
    const rim = 1.15;
    const shell = part(
      boat,
      new THREE.SphereGeometry(
        1,
        36,
        12,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      ),
      hull,
      0,
      rim,
      0,
    );
    shell.scale.set(BOAT.long, 1.5, BOAT.beam);
    part(
      boat,
      new THREE.CylinderGeometry(1, 1, 0.1, 36),
      deck,
      0,
      rim - 0.06,
      0,
    ).scale.set(BOAT.long * 0.97, 1, BOAT.beam * 0.95);
    const gunwale = part(
      boat,
      new THREE.TorusGeometry(1, 0.05, 6, 48),
      hull,
      0,
      rim,
      0,
    );
    gunwale.rotation.x = Math.PI / 2;
    gunwale.scale.set(BOAT.long, BOAT.beam, 2.4);
    // Its two prows, swept up
    for (const way of [-1, 1]) {
      const sweep = new THREE.QuadraticBezierCurve3(
        v(way * (BOAT.long - 1.3), rim - 0.2, 0),
        v(way * (BOAT.long + 0.5), rim + 0.2, 0),
        v(way * (BOAT.long + 0.7), rim + 2.3, 0),
      );
      part(boat, new THREE.TubeGeometry(sweep, 10, 0.3, 8), hull);
      part(
        boat,
        new THREE.SphereGeometry(0.34, 10, 8),
        hull,
        way * (BOAT.long + 0.7),
        rim + 2.3,
        0,
      );
    }
    // The cabin: cane posts, mat walls with windows, a vault of thatch and a second over it
    const cabin = 4.3;
    const wall = 1.35;
    const span = 1.55;
    for (const z of [-span, span]) {
      for (let k = 0; k <= 6; k++) {
        part(
          boat,
          new THREE.CylinderGeometry(0.07, 0.07, wall, 6),
          cane,
          -cabin + (k * cabin) / 3,
          rim + wall / 2,
          z * 0.96,
        );
      }
      part(
        boat,
        new THREE.BoxGeometry(cabin * 2, 0.62, 0.08),
        mat,
        0,
        rim + 0.31,
        z * 0.96,
      );
      for (let k = 0; k < 5; k++) {
        part(
          boat,
          new THREE.BoxGeometry(0.9, 0.5, 0.1),
          pane,
          -cabin + 0.9 + k * 1.7,
          rim + 0.98,
          z * 0.93,
        );
      }
    }
    const vault = (length: number, radius: number, rise: number, y: number) => {
      const roof = part(
        boat,
        new THREE.CylinderGeometry(
          radius,
          radius,
          length,
          24,
          1,
          false,
          0,
          Math.PI,
        ),
        thatch,
        0,
        y,
        0,
      );
      // Its axis along the boat, its round side up
      roof.rotation.z = Math.PI / 2;
      roof.scale.x = rise;
      return roof;
    };
    const roofY = rim + wall;
    const roofR = span + 0.28;
    const rise = 1.2;
    vault(cabin * 2 + 0.7, roofR, rise, roofY);
    vault(cabin * 0.95, roofR * 0.62, 1.15, roofY + roofR * rise * 0.62);
    // Cane hoops over the thatch, holding it down
    for (let k = 0; k < 6; k++) {
      const hoop = part(
        boat,
        new THREE.TorusGeometry(roofR + 0.06, 0.06, 5, 18, Math.PI),
        cane,
        -cabin + 0.3 + k * ((cabin * 2 - 0.6) / 5),
        roofY,
        0,
      );
      hoop.rotation.y = Math.PI / 2;
      hoop.scale.y = rise;
    }
    const boatTop = roofY + roofR * rise * 0.62 + roofR * 0.62 * 1.15;
    // A door at each end, a lantern at the bow, pots on the foredeck
    for (const way of [-1, 1]) {
      part(
        boat,
        new THREE.BoxGeometry(0.1, 1.5, 1.2),
        pane,
        way * (cabin + 0.36),
        rim + 0.75,
        0,
      );
    }
    part(
      boat,
      new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6),
      cane,
      BOAT.long - 1.5,
      rim + 0.75,
      0,
    );
    part(
      boat,
      new THREE.CylinderGeometry(0.2, 0.26, 0.1, 10),
      metal,
      BOAT.long - 1.5,
      rim + 1.5,
      0,
    );
    const lamp = part(
      boat,
      new THREE.SphereGeometry(0.22, 10, 8),
      flame,
      BOAT.long - 1.5,
      rim + 1.78,
      0,
    );
    lamp.castShadow = false;
    part(
      boat,
      new THREE.ConeGeometry(0.28, 0.24, 10),
      metal,
      BOAT.long - 1.5,
      rim + 2.08,
      0,
    );
    for (const [x, z, r] of [
      [-BOAT.long + 1.9, 0.4, 0.36],
      [-BOAT.long + 2.5, -0.3, 0.28],
    ] as const) {
      part(
        boat,
        new THREE.SphereGeometry(r, 12, 8),
        metal,
        x,
        rim + r * 0.8,
        z,
      ).scale.y = 0.85;
    }
    const lampAt = v(BOAT.long - 1.5, rim + 1.78, 0).applyMatrix4(boat.matrix);
    const lit = halos([lampAt.x, lampAt.y, lampAt.z], 5 * u, 0xff_c0_60);
    body.add(lit.points);

    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const wanted = cells.length + 40;
    // Panels of thatch over the two vaults
    const lay = (
      length: number,
      radius: number,
      lift: number,
      y: number,
      rows: number,
      columns: number,
    ) => {
      const panel = Math.max(
        (length / columns) * 1.2,
        ((radius * 2.6) / rows) * 1.1,
      );
      for (let row = 0; row < rows; row++) {
        const turn = Math.PI * (0.12 + (0.76 * (row + 0.5)) / rows);
        for (let k = 0; k < columns; k++) {
          const x =
            -length / 2 + ((k + 0.5 + (row % 2) * 0.3) / columns) * length;
          point
            .set(
              x,
              y + Math.sin(turn) * radius * lift + 0.04,
              Math.cos(turn) * radius,
            )
            .applyMatrix4(boat.matrix);
          normal
            .set(0, Math.sin(turn) * 1.1 + 0.2, Math.cos(turn))
            .transformDirection(boat.matrix);
          put(true, point, normal, panel * u, THATCH, 2, {
            shape: 2,
            spin: 0,
            shade: 0.8 + 0.2 * rand(),
          });
        }
      }
    };
    const columns = Math.min(18, Math.max(9, Math.round(wanted / 34)));
    lay(cabin * 2 + 0.7, roofR, rise, roofY, 4, columns);
    lay(
      cabin * 0.95,
      roofR * 0.62,
      1.15,
      roofY + roofR * rise * 0.62,
      3,
      Math.ceil(columns / 2),
    );

    // ---- The palms: a leaning trunk off a low bank, a head of leaves, coconuts
    const free = kit.clearOf(0, PROPS);
    const facingView = new THREE.Vector3(Math.cos(FRONT), 0.5, Math.sin(FRONT));
    let top = boatTop;
    const leaves = Math.min(16, Math.max(10, Math.round(wanted / 40)));
    const tufts = Math.min(26, Math.max(7, Math.round(wanted / 60)));
    for (const [angle, far, tall, lean, step] of PALMS) {
      let a = FRONT + angle;
      for (let tries = 0; tries < 12; tries++) {
        if (free(Math.cos(a) * far * u, Math.sin(a) * far * u)) break;
        a += step * 0.07;
      }
      const x = Math.cos(a) * far * u;
      const z = Math.sin(a) * far * u;
      const mound = part(
        body,
        new THREE.SphereGeometry(2.3 * u, 18, 8),
        bank,
        x,
        0,
        z,
      );
      mound.scale.y = 0.26;
      const head = v(
        x - Math.cos(a) * lean * u,
        tall * u,
        z - Math.sin(a) * lean * u,
      );
      const stem = new THREE.QuadraticBezierCurve3(
        v(x, 0.2 * u, z),
        v(
          x + Math.cos(a) * lean * 0.35 * u,
          tall * 0.55 * u,
          z + Math.sin(a) * lean * 0.35 * u,
        ),
        head,
      );
      part(body, new THREE.TubeGeometry(stem, 14, 0.3 * u, 8), bark);
      for (let k = 0; k < 4; k++) {
        part(
          body,
          new THREE.SphereGeometry(0.36 * u, 10, 8),
          nut,
          head.x + Math.cos(k * 1.7) * 0.42 * u,
          head.y - 0.5 * u,
          head.z + Math.sin(k * 1.7) * 0.42 * u,
        );
      }
      top = Math.max(top, tall + 2.2);
      // Its leaves, drooping all round, a few standing at the top
      const long = (tall > 13 ? 5.2 : 4.4) * u;
      for (let k = 0; k < leaves; k++) {
        const b = (k / leaves) * Math.PI * 2 + angle;
        const high = k % 3 === 0;
        const droop = high ? 1.5 : 0.62 + rand() * 0.2;
        normal.set(Math.cos(b) * 0.55, droop, Math.sin(b) * 0.55);
        point.set(
          head.x + Math.cos(b) * long * (high ? 0.3 : 0.44),
          head.y + long * (high ? 0.3 : -0.06),
          head.z + Math.sin(b) * long * (high ? 0.3 : 0.44),
        );
        put(true, point, normal, long, PALM, k % 4 === 1 ? 4 : 0, {
          shape: 2,
          spin: 0,
          shade: 0.82 + 0.18 * rand(),
        });
      }
      // Paddy at its foot
      for (let k = 0; k < tufts; k++) {
        const b = k * 2.399_96 + angle;
        const r = (0.7 + ((k * 0.61) % 1) * 1.5) * u;
        point.set(
          x + Math.cos(b) * r,
          (0.95 + rand() * 0.3) * u,
          z + Math.sin(b) * r,
        );
        normal.copy(facingView);
        normal.x += (rand() - 0.5) * 0.5;
        normal.z += (rand() - 0.5) * 0.5;
        put(true, point, normal, (1.5 + rand() * 0.5) * u, PADDY, 4, {
          shape: 2,
          spin: 0,
        });
      }
    }

    // ---- Lily pads and lilies over the water, as many as the code still needs
    const local = new THREE.Vector3();
    const inverse = boat.matrix.clone().invert();
    const underBoat = (x: number, z: number) => {
      local.set(x, 0, z).applyMatrix4(inverse);
      return (
        (local.x / (BOAT.long + 0.5)) ** 2 +
          (local.z / (BOAT.beam + 0.4)) ** 2 <
        1
      );
    };
    const floating = Math.max(70, wanted - kit.darkSpots.length);
    kit.strew(
      Math.round(floating * 1.14),
      0,
      PROPS,
      1.7 * u,
      (x, z, across) => {
        if (underBoat(x, z)) return;
        const deep = rand() < 0.96;
        const lily = rand() < 0.2;
        point.set(x, lily ? 0.16 * across : 0.05, z);
        normal.set((rand() - 0.5) * 0.1, 1, (rand() - 0.5) * 0.1);
        put(
          deep,
          point,
          normal,
          across * (lily ? 0.8 : 0.98 + rand() * 0.14),
          lily ? LILY : PAD,
          deep ? (lily ? 3 : rand() < 0.7 ? 0 : 1) : Math.floor(rand() * 3),
          { shape: lily ? 1 : 0 },
        );
      },
    );

    // ---- Glossy beads: floats along the boat's rail and its roof's ridge
    kit.hang(
      (i, radius) => {
        const ridge = i % 3 === 0;
        const t = ((i * 0.618) % 1) * 2 - 1;
        const sideways = i % 2 ? 1 : -1;
        return (
          ridge
            ? v(t * cabin * 0.4, boatTop + 0.1, 0)
            : v(
                t * BOAT.long * 0.92,
                rim + 0.12,
                sideways *
                  BOAT.beam *
                  Math.sqrt(Math.max(0, 1 - (t * 0.92) ** 2)),
              )
        )
          .applyMatrix4(boat.matrix)
          .add(v(0, radius, 0));
      },
      22,
      new THREE.SphereGeometry(1, 10, 8),
    );

    // ---- On the water: a fishing net on its poles, a canoe of coconuts, a kingfisher
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.5, 1.5);
      for (const [x, z] of [
        [-1, -0.8],
        [1, -0.8],
        [-1, 0.8],
        [1, 0.8],
      ] as const) {
        pole(set, teak, v(x, 0, z), v(x * 0.9, 1, z * 0.9), 0.13);
      }
      part(set, new THREE.BoxGeometry(2.5, 0.12, 2), deck, 0, 1.02, 0);
      // The frame: two legs to the pivot, a boom out over the water, another back
      const pivot = v(0.3, 5.4, 0);
      pole(set, teak, v(-0.2, 1.05, -0.8), pivot, 0.13);
      pole(set, teak, v(-0.2, 1.05, 0.8), pivot, 0.13);
      const tip = v(3.5, 4.2, 0);
      const tail = v(-2.7, 4.6, 0);
      pole(set, teak, tail, tip, 0.12);
      pole(set, teak, pivot, v(0.3, 6.1, 0), 0.1);
      pole(set, dark, v(0.3, 6.1, 0), tip, 0.025);
      pole(set, dark, v(0.3, 6.1, 0), tail, 0.025);
      // The net on four bowed arms, sagging at its middle
      const reach = 1.9;
      for (const [sx, sz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        pole(set, teak, tip, v(tip.x + sx * reach, 1.9, sz * reach), 0.08);
      }
      const mesh = new THREE.PlaneGeometry(reach * 2, reach * 2, 9, 9);
      mesh.rotateX(-Math.PI / 2);
      const spot = mesh.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < spot.count; i++) {
        const sag =
          (1 - (spot.getX(i) / reach) ** 2) * (1 - (spot.getZ(i) / reach) ** 2);
        spot.setY(i, -0.8 * sag);
      }
      const web = part(set, mesh, net, tip.x, 1.9, 0);
      web.castShadow = false;
      // Stones on ropes at the other end
      for (let k = 0; k < 3; k++) {
        const x = tail.x + k * 0.5;
        pole(set, dark, v(x, 4.58 - k * 0.04, 0), v(x, 3 + k * 0.4, 0), 0.02);
        part(
          set,
          new THREE.IcosahedronGeometry(0.26, 0),
          stoneGrey,
          x,
          2.9 + k * 0.4,
          0,
        );
      }
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], -0.3, 1.7);
      const canoe = part(
        set,
        new THREE.SphereGeometry(
          1,
          24,
          8,
          0,
          Math.PI * 2,
          Math.PI / 2,
          Math.PI / 2,
        ),
        hull,
        0,
        0.6,
        0,
      );
      canoe.scale.set(2.9, 0.75, 0.62);
      for (let k = 0; k < 7; k++) {
        part(
          set,
          new THREE.SphereGeometry(0.3, 10, 8),
          nut,
          -0.6 + (k % 4) * 0.5 - (k > 3 ? 0.1 : 0),
          k > 3 ? 0.86 : 0.5,
          (k % 2) * 0.24 - 0.12,
        );
      }
      pole(set, cane, v(-2.4, 0.7, 0.3), v(2.9, 1.5, -0.2), 0.05);
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.5, 1.5);
      part(
        set,
        new THREE.CylinderGeometry(0.15, 0.19, 2.3, 8),
        bark,
        0,
        1.15,
        0,
      );
      const bird = part(
        set,
        new THREE.SphereGeometry(0.34, 12, 10),
        blue,
        0,
        2.64,
        0,
      );
      bird.scale.set(1.25, 1, 0.9);
      part(
        set,
        new THREE.SphereGeometry(0.26, 10, 8),
        orange,
        0.1,
        2.56,
        0,
      ).scale.set(1, 0.9, 0.86);
      part(set, new THREE.SphereGeometry(0.24, 10, 8), blue, 0.3, 2.94, 0);
      const beak = part(
        set,
        new THREE.ConeGeometry(0.07, 0.5, 6),
        dark,
        0.68,
        2.92,
        0,
      );
      beak.rotation.z = -Math.PI / 2;
      const tailFeather = part(
        set,
        new THREE.BoxGeometry(0.4, 0.05, 0.2),
        blue,
        -0.5,
        2.5,
        0,
      );
      tailFeather.rotation.z = 0.5;
      // Two lilies open at the post's foot
      for (const [x, z] of [
        [0.9, 0.5],
        [-0.7, -0.6],
      ] as const) {
        part(
          set,
          new THREE.CylinderGeometry(0.62, 0.62, 0.04, 16),
          green,
          x,
          0.04,
          z,
        );
        for (let k = 0; k < 7; k++) {
          const petal = part(
            set,
            new THREE.SphereGeometry(0.16, 8, 6),
            pink,
            x + Math.cos(k * 0.9) * 0.2,
            0.24,
            z + Math.sin(k * 0.9) * 0.2,
          );
          petal.scale.set(0.7, 1.5, 0.7);
          petal.rotation.set(
            Math.sin(k * 0.9) * 0.5,
            0,
            -Math.cos(k * 0.9) * 0.5,
          );
        }
      }
    }

    // ---- The finder eyes: a dark lily pad with its bud inside each square of pads
    for (const eye of kit.eyes) {
      const pad = new THREE.Group();
      part(
        pad,
        new THREE.CylinderGeometry(1.46, 1.46, 0.22, 28),
        kit.eyeDark[0],
        0,
        0.11,
        0,
      );
      part(
        pad,
        new THREE.SphereGeometry(0.62, 14, 10),
        kit.eyeDark[1],
        0,
        0.7,
        0,
      ).scale.set(0.8, 1.3, 0.8);
      pad.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(pad);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "kasavu") {
      // Gold beads along the band of gold, a brass bowl of flowers at each corner
      const bead = new THREE.SphereGeometry(0.15, 8, 6);
      for (const p of bandRing(size, 0.5, 0.32)) {
        part(frame, bead, metal, p.x, 0.12, p.z);
      }
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.CylinderGeometry(0.86, 0.56, 0.4, 20),
          metal,
          x,
          0.22,
          z,
        );
        for (let k = 0; k < 5; k++) {
          part(
            frame,
            new THREE.SphereGeometry(0.2, 8, 6),
            k % 2 ? pink : orange,
            x + Math.cos(k * 1.26) * 0.42,
            0.46,
            z + Math.sin(k * 1.26) * 0.42,
          ).scale.y = 0.6;
        }
      }
    } else if (frameId === "lilies") {
      // Pads and open lilies all round
      const leaf = new THREE.CylinderGeometry(0.56, 0.56, 0.05, 14);
      const bloom = new THREE.IcosahedronGeometry(0.34, 1);
      for (const [i, p] of bandRing(size, 1.3, 0.5).entries()) {
        part(frame, leaf, green, p.x, 0.05, p.z);
        if (i % 2 === 0) {
          part(frame, bloom, pink, p.x, 0.26, p.z).scale.y = 0.6;
          part(
            frame,
            new THREE.SphereGeometry(0.12, 6, 6),
            orange,
            p.x,
            0.44,
            p.z,
          );
        }
      }
    } else {
      // A rope each side of the weave, a coconut at each corner
      const twist = new THREE.SphereGeometry(0.17, 8, 6);
      for (const inset of [0.08, 0.88]) {
        for (const p of bandRing(size, 0.3, inset)) {
          part(frame, twist, cane, p.x, 0.12, p.z).scale.set(1.2, 0.8, 1.2);
        }
      }
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.SphereGeometry(0.62, 16, 12),
          nut,
          x,
          0.56,
          z,
        ).scale.y = 1.12;
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: (top + 1.2) * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 3 === 0 ? LILY : PAD,
        colour: (cell.x + cell.y) % 3 === 0 ? 3 : 0,
        shape: (cell.x + cell.y) % 3 === 0 ? 1 : 0,
      }),
      recolour(p) {
        water.color.setHex(p.floor);
        hull.color.setHex(p.hull);
        thatch.color.setHex(p.thatch);
        trim.color.setHex(p.trim);
      },
      onLight(light, time, left) {
        const flicker = motion ? 0.9 + 0.1 * Math.sin(time * 6.1) : 1;
        pane.emissiveIntensity = (GLOW[light] ?? 0) * 0.6 * left;
        flame.emissiveIntensity = (GLOW[light] ?? 0) * 2.4 * flicker * left;
        lit.material.opacity = (HALO[light] ?? 0) * flicker * left;
      },
    });
  },
};

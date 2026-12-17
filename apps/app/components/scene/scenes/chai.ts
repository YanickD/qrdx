import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  alongBand,
  atCorners,
  atEyes,
  ballPicture,
  bandRails,
  CURL,
  foodScene,
  lathe,
  leafPicture,
  type Painter,
  paintCloth,
  paintQuietEdge,
  paintStripes,
  repeatMotif,
  STEAM,
  slicePicture,
  starPicture,
  steamOver,
  strewToFill,
} from "./food-kit";
import {
  atlasTexture,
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
 * Chai stall: a wooden counter under a striped awning, a big kettle on its
 * stove with steam at the spout, rows of small glasses of chai, two jars of
 * biscuits, a plate of them, strings of marigolds, a bare bulb; beside it
 * stacks of clay cups, a wire carrier of glasses, a plate of rusks. At each
 * finder eye a clay cup in a square of biscuits.
 *
 * At an angle the stall is free of the code. Every glass's round of chai,
 * biscuit, marigold, clay cup and spice has a second pose flat inside one
 * dark module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface ChaiPalette extends KitPalette {
  /** The floor's tint (light) */
  cloth: number;
  /** The kettle */
  metal: number;
  /** The awning's stripe and the counter's front */
  paint: number;
  /** The tile's trim line */
  trim: number;
}

// darks: chai, biscuit, marigold, clay, cardamom
const PALETTES: Record<string, ChaiPalette> = {
  mixed: {
    darks: [0x5a_32_10, 0x6b_4a_00, 0x7a_32_08, 0x6a_2c_14, 0x1f_3d_1a],
    pales: [0xf6_e3_b0, 0xff_f6_e0, 0xf2_e6_c0],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xe8_e0_a0],
    cloth: 0xfd_f7_ec,
    metal: 0xcc_d0_d6,
    paint: 0xc8_3c_2a,
    trim: 0x9c_2a_2a,
  },
  masala: {
    darks: [0x5e_30_12, 0x6a_3a_08, 0x6a_20_10, 0x4a_14_20, 0x5a_2a_08],
    pales: [0xf7_d6_c8, 0xff_f2_e8, 0xf6_e0_b8],
    lights: [0xf4_b0_8a, 0xf2_c8_6a, 0xf6_c0_b0, 0xf8_dc_a0],
    cloth: 0xfd_f2_ec,
    metal: 0xd8_a8_4a,
    paint: 0x1f_6a_6a,
    trim: 0x7a_20_28,
  },
  elaichi: {
    darks: [0x4a_3a_12, 0x3a_4a_08, 0x2a_4a_14, 0x16_30_1c, 0x1f_3d_1a],
    pales: [0xe2_f2_dc, 0xff_ff_f0, 0xf2_ee_c8],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    cloth: 0xf5_fb_ee,
    metal: 0xcc_d0_d6,
    paint: 0x3f_7a_34,
    trim: 0x3a_6a_2a,
  },
  kulhad: {
    darks: [0x6a_2c_14, 0x7a_36_10, 0x5e_24_12, 0x52_30_10, 0x6e_3a_0a],
    pales: [0xf6_d8_c0, 0xff_f4_e8, 0xf2_dc_b8],
    lights: [0xf0_b0_80, 0xf4_c8_8a, 0xf6_c4_a8, 0xf8_dc_b0],
    cloth: 0xfd_f3_e8,
    metal: 0xc2_6a_3c,
    paint: 0xb8_50_2a,
    trim: 0x8a_3a_22,
  },
  monsoon: {
    darks: [0x5a_3a_14, 0x1c_24_58, 0x26_30_6a, 0x18_1e_44, 0x1a_3a_4a],
    pales: [0xdc_e4_f8, 0xff_ff_ff, 0xf2_ea_d0],
    lights: [0xc8_d4_f6, 0xf2_d8_8a, 0xdc_dc_f8, 0xb8_cc_f0],
    cloth: 0xf6_f8_fd,
    metal: 0xcc_d0_d6,
    paint: 0x26_3a_8a,
    trim: 0x26_30_6a,
  },
  noir: {
    darks: [0x3a_28_12, 0x1e_1c_1a, 0x2a_24_1c, 0x30_26_10, 0x18_16_14],
    pales: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    cloth: 0xfa_f6_ee,
    metal: 0xc8_c8_c8,
    paint: 0x2a_28_26,
    trim: 0x1e_1c_1a,
  },
};

const CHAI = 0;
const BISCUIT = 1;
const MARIGOLD = 2;
const SPICE = 3;
const POD = 4;
/** The props in front of the stall: how far round from the front, how far out, how much room (in u). */
const PROPS = [
  [-0.6, 13.8, 3.8],
  [0.6, 13.8, 3.8],
  [0.02, 14.6, 3.6],
] as const;
/** The bulb's and the burner's glow, by light. */
const GLOW: Record<LightId, number> = { day: 0.8, golden: 1.6, night: 5 };
const HALO: Record<LightId, number> = { day: 0.12, golden: 0.3, night: 0.75 };

/** A biscuit: a scalloped edge, rows of holes. */
const biscuitPicture: Painter = (context, { grey }) => {
  context.fillStyle = grey(140);
  context.beginPath();
  for (let k = 0; k <= 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const r = 55 + 3.5 * Math.cos(a * 18);
    context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  context.fill();
  const face = context.createRadialGradient(-14, -16, 6, 0, 0, 52);
  face.addColorStop(0, grey(252));
  face.addColorStop(1, grey(196));
  context.fillStyle = face;
  context.beginPath();
  context.arc(0, 0, 48, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = grey(120, 0.75);
  for (let y = -24; y <= 24; y += 16) {
    for (let x = -24; x <= 24; x += 16) {
      context.beginPath();
      context.arc(x, y, 3.2, 0, Math.PI * 2);
      context.fill();
    }
  }
};

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  awning: { ground: "#fbf3e2", line: "#b0302a" },
  tiles: { ground: "#f4f7fa", line: "#2a5a9a" },
  jute: { ground: "#b8925c", line: "#7a5a30" },
};

/** The tiled floor over the whole tile, and the frame's band painted on it. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px) => {
    const unit = TILE_UNIT;
    paintCloth(context, px, "#fffdf7", "rgba(120,120,110,0.04)");
    // Old floor tiles: quarter rounds meeting at every fourth module, in pale blue and ochre
    repeatMotif(context, px, 4, (row, col) => {
      context.strokeStyle =
        (row + col) % 2 ? "rgba(60,110,160,0.17)" : "rgba(200,140,50,0.2)";
      context.lineWidth = 2.2;
      for (const r of [unit * 1.15, unit * 1.75]) {
        context.beginPath();
        context.arc(0, 0, r, 0, 7);
        context.stroke();
      }
      context.fillStyle = "rgba(190,80,50,0.16)";
      context.beginPath();
      context.arc(0, 0, unit * 0.3, 0, 7);
      context.fill();
    });
    // Where the counter stood, in pale gold, and the kettle's ring
    const uu = px / 35;
    context.save();
    context.translate(px / 2, px / 2);
    context.rotate(Math.PI / 2 + FRONT);
    context.strokeStyle = "rgba(214,168,74,0.28)";
    context.lineWidth = 4;
    context.strokeRect(-11 * uu, -5.5 * uu, 22 * uu, 11 * uu);
    context.lineWidth = 2;
    context.strokeRect(-10 * uu, -4.5 * uu, 20 * uu, 9 * uu);
    context.beginPath();
    context.arc(4.5 * uu, -0.5 * uu, 4.3 * uu, 0, 7);
    context.stroke();
    context.restore();
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.awning as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "tiles") {
        // Small blue tiles set point to point, a blue line each side
        context.fillStyle = art.line;
        for (let x = unit * 0.5; x < length; x += unit) {
          context.save();
          context.translate(x, width / 2);
          context.rotate(Math.PI / 4);
          context.fillRect(-unit * 0.3, -unit * 0.3, unit * 0.6, unit * 0.6);
          context.restore();
        }
        context.fillStyle = "#7ab0dc";
        for (let x = 0; x < length + unit; x += unit) {
          for (const y of [width * 0.14, width * 0.86]) {
            context.beginPath();
            context.arc(x, y, unit * 0.16, 0, 7);
            context.fill();
          }
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else if (frameId === "jute") {
        // Sacking: a coarse weave, a line of cream stitches each side
        for (let x = 0; x < length; x += 4) {
          context.fillStyle =
            (x / 4) % 2 ? "rgba(90,60,26,0.26)" : "rgba(240,214,160,0.22)";
          context.fillRect(x, 0, 2, width);
        }
        for (let y = 0; y < width; y += 4) {
          context.fillStyle =
            (y / 4) % 2 ? "rgba(90,60,26,0.22)" : "rgba(240,214,160,0.2)";
          context.fillRect(0, y, length, 2);
        }
        context.fillStyle = "#fbf0d8";
        for (let x = 4; x < length; x += unit * 0.5) {
          context.fillRect(x, width * 0.12, unit * 0.28, 3);
          context.fillRect(x, width * 0.88 - 3, unit * 0.28, 3);
        }
      } else {
        // The awning's stripes, leaning, a red line each side
        paintStripes(
          context,
          length,
          width,
          ["#c8402e", "#fbf3e2"],
          unit * 0.75,
          width * 0.4,
        );
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      }
    });
    paintQuietEdge(context, px, art.line);
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice, motion = false } = context;
  const frameId = choice?.frame ?? "awning";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.9,
  });
  const kit = createPieceKit<ChaiPalette>(context, {
    id: "chai",
    atlas: atlasTexture([
      slicePicture({ rim: 240, face: 165 }),
      biscuitPicture,
      ballPicture(46),
      starPicture(8),
      leafPicture(0.55),
    ]),
    pictures: 5,
    shapes: [domeShape(0.16, 4), domeShape(0.4, 5), reliefShape(CURL, 3)],
    lift: 4.2,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.25,
    roughness: 0.55,
    floor,
    warmth: { day: 0.7, golden: 0.35, night: 0.6 },
  });
  const { body, part, put, rand, u } = kit;

  // ---- Materials
  const wood = standard(0xa8_70_3c, { roughness: 0.8 });
  const dark = standard(0x6a_44_24, { roughness: 0.85 });
  const paint = standard(0xc8_3c_2a, { roughness: 0.7 });
  const cream = standard(0xfb_f3_e2, { roughness: 0.8 });
  const metal = standard(0xcc_d0_d6, { metalness: 0.8, roughness: 0.32 });
  metal.side = THREE.DoubleSide;
  const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.24 });
  const iron = standard(0x3a_3a_40, { metalness: 0.5, roughness: 0.6 });
  const glass = standard(0xea_f6_f6, {
    roughness: 0.08,
    transparent: true,
    opacity: 0.34,
  });
  const chai = standard(0xb8_7a_48, { roughness: 0.35 });
  const clay = standard(0xc0_6a_3a, { roughness: 0.9 });
  clay.side = THREE.DoubleSide;
  const baked = standard(0xd8_9a_48, { roughness: 0.8 });
  const lid = standard(0xc8_30_28, { roughness: 0.4 });
  const flame = standard(0xff_c0_60, {
    emissive: 0xff_8a_20,
    emissiveIntensity: 2,
  });
  const bulb = standard(0xff_f0_c8, {
    emissive: 0xff_c8_70,
    emissiveIntensity: 2,
  });
  const orange = standard(0xf0_82_18, { roughness: 0.7 });
  const yellow = standard(0xf6_b8_22, { roughness: 0.7 });
  const side = standard(0xf6_ee_e0, { roughness: 0.95 });
  const trim = standard(0x9c_2a_2a, { roughness: 0.6 });

  // ---- The stall's own frame: x to the view's right, z towards the viewer
  const stall = new THREE.Group();
  stall.rotation.y = Math.PI / 2 - FRONT;
  stall.scale.setScalar(u);
  body.add(stall);
  stall.updateMatrix();
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  /** A piece on the stall, at (x, y, z) in its frame, facing (nx, ny, nz) */
  const piece = (
    at: readonly [number, number, number],
    face: readonly [number, number, number],
    size: number,
    picture: number,
    colour: number,
    shape: number,
  ) => {
    point.set(...at).applyMatrix4(stall.matrix);
    normal.set(...face).transformDirection(stall.matrix);
    put(true, point, normal, size * u, picture, colour, { shape });
  };
  const box = (
    material: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => part(stall, new THREE.BoxGeometry(w, h, d), material, x, y, z);

  // ---- The counter
  const TOP = 6.5;
  box(wood, 22, 0.5, 11, 0, TOP - 0.25, 0);
  for (const x of [-10.2, 10.2]) {
    for (const z of [-4.7, 4.7])
      box(dark, 0.7, TOP - 0.5, 0.7, x, (TOP - 0.5) / 2, z);
  }
  box(paint, 22, 3.6, 0.25, 0, TOP - 2.3, 5.3);
  box(cream, 22.1, 0.3, 0.3, 0, TOP - 1.0, 5.32);
  box(cream, 22.1, 0.3, 0.3, 0, TOP - 3.6, 5.32);
  box(paint, 0.25, 3.6, 10.4, -10.9, TOP - 2.3, 0);
  box(paint, 0.25, 3.6, 10.4, 10.9, TOP - 2.3, 0);
  box(dark, 20, 0.3, 9, 0, 1.5, 0);

  // ---- The awning on its four poles: stripes by turns, a valance at its front edge
  const SLOPE = 0.44;
  for (const x of [-12, 12]) {
    part(
      stall,
      new THREE.CylinderGeometry(0.26, 0.3, 21, 10),
      dark,
      x,
      10.5,
      -6.5,
    );
    part(
      stall,
      new THREE.CylinderGeometry(0.22, 0.26, 18.6, 10),
      dark,
      x,
      9.3,
      -1.5,
    );
  }
  const STRIPES = 12;
  const stripe = 25 / STRIPES;
  for (let k = 0; k < STRIPES; k++) {
    const x = -12.5 + (k + 0.5) * stripe;
    const cloth = box(
      k % 2 ? cream : paint,
      stripe + 0.02,
      0.1,
      5.7,
      x,
      19.8,
      -4,
    );
    cloth.rotation.x = SLOPE;
    box(k % 2 ? paint : cream, stripe + 0.02, 1.2, 0.1, x, 17.95, -1.42);
  }

  // ---- The stove and the kettle
  const KX = -4.5;
  const KZ = -0.5;
  box(iron, 5.4, 1.3, 5.4, KX, TOP + 0.65, KZ);
  part(
    stall,
    new THREE.TorusGeometry(1.7, 0.22, 6, 24),
    iron,
    KX,
    TOP + 1.4,
    KZ,
  ).rotation.x = Math.PI / 2;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    part(
      stall,
      new THREE.ConeGeometry(0.24, 0.9, 6),
      flame,
      KX + Math.cos(a) * 1.7,
      TOP + 1.9,
      KZ + Math.sin(a) * 1.7,
    );
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    box(
      iron,
      0.3,
      1.0,
      0.3,
      KX + Math.cos(a) * 2.9,
      TOP + 1.8,
      KZ + Math.sin(a) * 2.9,
    );
  }
  const kettle = new THREE.Group();
  kettle.position.set(KX, TOP + 2.3, KZ);
  stall.add(kettle);
  lathe(
    kit,
    kettle,
    [
      [0, 0],
      [3.4, 0],
      [4.1, 0.4],
      [4.5, 1.0],
      [4.75, 1.8],
      [4.85, 2.6],
      [4.8, 3.3],
      [4.6, 4.0],
      [4.3, 4.7],
      [3.85, 5.3],
      [3.3, 5.8],
      [2.5, 6.2],
      [2.5, 6.45],
      [2.3, 6.9],
      [1.0, 7.3],
      [0, 7.4],
    ],
    metal,
    1,
    48,
  );
  part(kettle, new THREE.SphereGeometry(0.5, 14, 10), dark, 0, 7.8, 0);
  part(
    kettle,
    new THREE.TorusGeometry(2.52, 0.12, 6, 40),
    steel,
    0,
    6.3,
    0,
  ).rotation.x = Math.PI / 2;
  // Its spout, towards the glasses, and its handle over the lid
  const TIP = new THREE.Vector3(8.2, 6.9, 0);
  part(
    kettle,
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.0, 1.8, 0),
        new THREE.Vector3(6.0, 3.0, 0),
        new THREE.Vector3(7.0, 5.0, 0),
        TIP,
      ]),
      20,
      0.6,
      12,
    ),
    metal,
  );
  part(
    kettle,
    new THREE.TorusGeometry(3.3, 0.3, 8, 28, Math.PI),
    dark,
    0,
    6.0,
    0,
  );

  // ---- Rows of small glasses of chai, their rounds of chai the pieces
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const x = 2.2 + col * 1.5 + (row % 2) * 0.4;
      const z = 1.0 + row * 1.5;
      part(
        stall,
        new THREE.CylinderGeometry(0.64, 0.5, 1.7, 14, 1, true),
        glass,
        x,
        TOP + 0.85,
        z,
      );
      part(
        stall,
        new THREE.CylinderGeometry(0.56, 0.46, 1.25, 12),
        chai,
        x,
        TOP + 0.66,
        z,
      );
      piece([x, TOP + 1.34, z], [0, 1, 0.12], 1.4, CHAI, 0, 0);
    }
  }
  // ---- Two jars of biscuits, a plate of them by the stove
  for (const x of [5.2, 9.0]) {
    part(
      stall,
      new THREE.CylinderGeometry(1.7, 1.7, 3.6, 24, 1, true),
      glass,
      x,
      TOP + 1.8,
      -3.3,
    );
    for (let k = 0; k < 9; k++) {
      part(
        stall,
        new THREE.CylinderGeometry(1.1, 1.1, 0.26, 16),
        baked,
        x + Math.sin(k * 2.2) * 0.35,
        TOP + 0.2 + k * 0.3,
        -3.3 + Math.cos(k * 1.7) * 0.35,
      );
    }
    part(
      stall,
      new THREE.CylinderGeometry(1.85, 1.85, 0.5, 24),
      lid,
      x,
      TOP + 3.85,
      -3.3,
    );
    part(stall, new THREE.SphereGeometry(0.42, 12, 8), lid, x, TOP + 4.3, -3.3);
  }
  part(
    stall,
    new THREE.CylinderGeometry(2.6, 2.2, 0.2, 32),
    steel,
    -8.4,
    TOP + 0.1,
    3.3,
  );
  for (let k = 0; k < 18; k++) {
    const a = k * 2.4;
    const r = 0.3 + (k % 5) * 0.38;
    piece(
      [
        -8.4 + Math.cos(a) * r,
        TOP + 0.45 + (k % 4) * 0.22,
        3.3 + Math.sin(a) * r,
      ],
      [(rand() - 0.5) * 0.7, 1, 0.25 + (rand() - 0.5) * 0.7],
      1.9,
      BISCUIT,
      1,
      0,
    );
  }
  // Whole spices by the stove
  for (let k = 0; k < 10; k++) {
    piece(
      [
        -9.6 + (k % 5) * 1.1,
        TOP + 0.2,
        -3.6 + Math.floor(k / 5) * 1.3 + rand() * 0.4,
      ],
      [(rand() - 0.5) * 0.3, 1, 0.2],
      1.3,
      k % 2 ? SPICE : POD,
      k % 2 ? 3 : 4,
      k % 2 ? 0 : 2,
    );
  }
  // ---- Strings of marigolds and leaves: along the awning's edge and the counter's
  for (const [y, z, from, to, sag] of [
    [17.3, -1.3, -12.2, 12.2, 0.5],
    [TOP - 0.05, 5.55, -10.6, 10.6, 0.7],
  ] as const) {
    const count = Math.round((to - from) / 1.12);
    for (let k = 0; k <= count; k++) {
      const f = k / count;
      // Three swags between four ties
      const dip = Math.abs(Math.sin(f * Math.PI * 3)) * sag;
      const leafy = k % 4 === 2;
      piece(
        [from + f * (to - from), y - dip, z],
        [(rand() - 0.5) * 0.3, 0.25, 1],
        leafy ? 1.5 : 1.35,
        leafy ? POD : MARIGOLD,
        leafy ? 4 : 2,
        leafy ? 2 : 1,
      );
    }
  }
  // ---- A bare bulb under the awning's edge
  part(
    stall,
    new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5),
    dark,
    4.5,
    17.1,
    -2.0,
  );
  part(stall, new THREE.SphereGeometry(0.55, 14, 10), bulb, 4.5, 15.6, -2.0);
  const glow = halos([4.5, 15.6, -2.0], 4.2 * u, 0xff_d8_90);
  stall.add(glow.points);
  // Steam at the spout and the lid (in the world's frame: the stall sinks under it)
  const tip = TIP.clone().add(kettle.position).applyMatrix4(stall.matrix);
  const wisps = steamOver(
    kit.group,
    tip.x,
    tip.y + 0.6 * u,
    tip.z,
    3.4 * u,
    5,
    1.0 * u,
  );

  // ---- Biscuits, clay cups, glasses of chai, marigolds and spices strewn out to the frame
  strewToFill(
    kit,
    0,
    [
      ...PROPS,
      [Math.PI, 0, 9.4],
      [Math.PI / 2, 6.5, 6],
      [-Math.PI / 2, 6.5, 6],
    ],
    1.7 * u,
    () => {
      const r = rand();
      if (r < 0.3) return { picture: BISCUIT, colour: 1, shape: 0 };
      if (r < 0.5)
        return { picture: CHAI, colour: rand() < 0.5 ? 0 : 3, shape: 0 };
      if (r < 0.7) return { picture: MARIGOLD, colour: 2, shape: 1 };
      if (r < 0.85) return { picture: SPICE, colour: 3, shape: 0 };
      return { picture: POD, colour: 4, shape: 2 };
    },
  );

  // ---- Glossy beads along the counter's front edge
  kit.hang((i, radius) => {
    const at = point
      .set(-10.4 + ((i * 7) % 21), TOP + 0.02, i % 2 ? 4.95 : -4.95)
      .applyMatrix4(stall.matrix)
      .clone();
    at.y += radius;
    return at;
  });

  // ---- In front: stacks of clay cups, a wire carrier of glasses, a plate of rusks
  const cup = (
    to: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    tilt = 0,
  ) => {
    const one = lathe(
      kit,
      to,
      [
        [0, 0],
        [0.8, 0],
        [0.95, 0.3],
        [1.3, 1.5],
        [1.2, 1.5],
        [0.82, 0.2],
        [0, 0.2],
      ],
      clay,
      1,
      20,
    );
    one.position.set(x, y, z);
    one.rotation.z = tilt;
    return one;
  };
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.25);
    for (let k = 0; k < 7; k++) cup(set, -1.2, k * 0.5, -0.3);
    for (let k = 0; k < 4; k++) cup(set, 1.5, k * 0.5, -0.8);
    cup(set, 0.6, 0, 1.6);
    part(
      set,
      new THREE.CylinderGeometry(1.14, 1.14, 0.05, 18),
      chai,
      0.6,
      1.3,
      1.6,
    );
    cup(set, -2.2, 0.9, 1.9, Math.PI / 2 - 0.15);
  }
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.35, 1.25);
    // The carrier: a wire base, a tall loop for a handle, six glasses
    part(set, new THREE.BoxGeometry(4.6, 0.12, 3.2), steel, 0, 0.3, 0);
    const loop = part(
      set,
      new THREE.TorusGeometry(2.25, 0.07, 6, 28, Math.PI),
      steel,
      0,
      0.4,
      0,
    );
    loop.scale.y = 1.9;
    for (let k = 0; k < 6; k++) {
      const x = -1.5 + (k % 3) * 1.5;
      const z = k < 3 ? -0.8 : 0.8;
      part(
        set,
        new THREE.CylinderGeometry(0.64, 0.5, 1.7, 14, 1, true),
        glass,
        x,
        1.22,
        z,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.56, 0.46, 1.25, 12),
        chai,
        x,
        1.02,
        z,
      );
      part(
        set,
        new THREE.TorusGeometry(0.66, 0.045, 5, 16),
        steel,
        x,
        1.3,
        z,
      ).rotation.x = Math.PI / 2;
    }
  }
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.5, 1.2);
    part(
      set,
      new THREE.CylinderGeometry(2.9, 2.5, 0.16, 40),
      steel,
      0,
      0.08,
      0,
    );
    for (let k = 0; k < 5; k++) {
      const rusk = part(
        set,
        new THREE.BoxGeometry(2.2, 0.36, 0.9),
        baked,
        -0.6 + (k % 2) * 0.3,
        0.36 + k * 0.3,
        -0.5 + (k % 3) * 0.25,
      );
      rusk.rotation.y = k * 0.5;
    }
    for (let k = 0; k < 4; k++) {
      part(
        set,
        new THREE.CylinderGeometry(0.75, 0.75, 0.2, 16),
        baked,
        1.5,
        0.28 + k * 0.22,
        1.0,
      );
    }
  }

  // ---- The finder eyes: a clay cup of chai inside each square of biscuits
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.CylinderGeometry(1.46, 1.0, 1.2, 24),
      kit.eyeDark[0],
      0,
      0.6,
      0,
    );
    part(
      to,
      new THREE.CylinderGeometry(1.22, 1.22, 0.08, 24),
      kit.eyeDark[1],
      0,
      1.22,
      0,
    );
  });

  // ---- The frame's things on the painted band
  if (frameId === "tiles") {
    bandRails(kit, steel);
    atCorners(kit, (to) => {
      cup(to, 0, 0, 0).scale.setScalar(0.8);
    });
  } else if (frameId === "jute") {
    // A rope along each edge, a stack of biscuits at each corner
    for (const inset of [0.06, 0.94]) {
      alongBand(kit, new THREE.SphereGeometry(0.17, 8, 6), [baked], {
        step: 0.3,
        inset,
        y: 0.12,
      });
    }
    atCorners(kit, (to) => {
      for (let k = 0; k < 4; k++) {
        part(
          to,
          new THREE.CylinderGeometry(0.8, 0.8, 0.2, 16),
          baked,
          0,
          0.12 + k * 0.22,
          0,
        );
      }
    });
  } else {
    // A string of marigolds along the awning's inner edge, a clay cup at each corner
    alongBand(kit, new THREE.IcosahedronGeometry(0.34, 1), [orange, yellow], {
      step: 0.7,
      inset: 0.86,
      y: 0.2,
      scale: [1, 0.62, 1],
    });
    atCorners(kit, (to) => {
      cup(to, 0, 0, 0).scale.setScalar(0.8);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: 22.6 * u,
    eyePiece: () => ({ picture: BISCUIT, colour: 1, shape: 0 }),
    recolour(p) {
      floor.color.setHex(p.cloth);
      metal.color.setHex(p.metal);
      paint.color.setHex(p.paint);
      trim.color.setHex(p.trim);
    },
    onLight(light, time, left) {
      const drift = motion ? 0.8 + 0.2 * Math.sin(time * 1.3) : 1;
      const flicker = motion ? 0.9 + 0.1 * Math.sin(time * 9.1) : 1;
      wisps.opacity = (STEAM[light] ?? 0.3) * 1.2 * drift * left;
      flame.emissiveIntensity = (GLOW[light] ?? 1) * flicker;
      bulb.emissiveIntensity = (GLOW[light] ?? 1) * 1.2;
      glow.material.opacity = (HALO[light] ?? 0.2) * left;
    },
  });
}

export const chai: SceneDefinition = foodScene("chai", 0xfd_f7_ec, build);

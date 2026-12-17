import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  bowl,
  CURL,
  chunkPicture,
  foodScene,
  lathe,
  leafPicture,
  type Painter,
  paintCloth,
  paintQuietEdge,
  repeatMotif,
  STEAM,
  slicePicture,
  speckle,
  steamOver,
  strewToFill,
} from "./food-kit";
import { paintTexture } from "./parts";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  FRONT,
  type KitPalette,
  paintBand,
  reliefShape,
  smooth,
  standard,
  TILE_UNIT,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Masala dosa: one long thin crisp dosa rolled into a tall cone, standing on
 * a banana leaf in a steel plate on its stand; its lower edge is lifted at
 * one side, where the potato masala is heaped and spills onto the leaf, and
 * the bowls of sambar and chutney stand on the leaf in front of it. Beside
 * it filter coffee in its tumbler and cup, a plate of vadas, a pail of
 * sambar. At each finder eye a steel bowl in a square of vadas.
 *
 * At an angle the dosa is free of the code. Every curry leaf, red chilli,
 * cluster of mustard seeds, vada and roasted patch has a second pose flat
 * inside one dark module and flies there as the scene turns to face you
 * (piece-kit.ts).
 */

interface DosaPalette extends KitPalette {
  /** The cloth's tint (light) */
  cloth: number;
  /** The stand, the bowls and the tumbler */
  metal: number;
  /** The tile's trim line */
  trim: number;
}

// darks: roasted batter, curry leaf, red chilli, mustard seed, sambar
const PALETTES: Record<string, DosaPalette> = {
  mixed: {
    darks: [0x6a_44_10, 0x1f_3d_1a, 0x6a_1a_10, 0x2e_22_10, 0x7a_3a_08],
    pales: [0xf6_e3_b0, 0xff_f6_e0, 0xe2_f2_dc],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xd8_ec_a0],
    cloth: 0xfd_f8_ec,
    metal: 0xdc_e0_e6,
    trim: 0x2c_5a_26,
  },
  ghee: {
    darks: [0x6b_4a_00, 0x5e_3a_10, 0x7a_3a_08, 0x4a_30_0c, 0x6e_44_0a],
    pales: [0xf8_e6_a8, 0xff_f6_e0, 0xf6_d8_90],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xee_c8_70, 0xf8_e4_a8],
    cloth: 0xfe_f6_e0,
    metal: 0xdc_ae_50,
    trim: 0x9a_6a_2a,
  },
  leaf: {
    darks: [0x4a_48_10, 0x1f_3d_1a, 0x2a_4a_14, 0x16_30_1c, 0x3a_4a_08],
    pales: [0xe2_f2_dc, 0xff_ff_f0, 0xf2_ee_c8],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    cloth: 0xf5_fb_ee,
    metal: 0xdc_e0_e6,
    trim: 0x2c_5a_26,
  },
  chilli: {
    darks: [0x6a_30_10, 0x4a_14_20, 0x6a_1a_10, 0x3a_12_18, 0x7a_2a_08],
    pales: [0xf7_d6_c8, 0xff_f2_e8, 0xf6_e0_b8],
    lights: [0xf4_b0_8a, 0xf2_c8_6a, 0xf6_c0_b0, 0xf8_dc_a0],
    cloth: 0xfd_f2_ec,
    metal: 0xdc_e0_e6,
    trim: 0x7a_20_28,
  },
  coffee: {
    darks: [0x4a_2c_14, 0x3a_24_14, 0x5a_30_12, 0x2a_1a_10, 0x52_38_1c],
    pales: [0xf2_e2_c8, 0xff_f8_ee, 0xe8_d4_b4],
    lights: [0xe8_c8_9a, 0xf2_d8_a8, 0xd8_b8_8a, 0xf6_e6_c8],
    cloth: 0xfb_f5_ea,
    metal: 0xd8_c0_8a,
    trim: 0x4a_2c_14,
  },
  noir: {
    darks: [0x3a_28_12, 0x1e_1c_1a, 0x2a_24_1c, 0x18_16_14, 0x30_26_10],
    pales: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    cloth: 0xfa_f6_ee,
    metal: 0xd6_d8_dc,
    trim: 0x1e_1c_1a,
  },
};

const ROAST = 0;
const LEAF = 1;
const CHILLI = 2;
const SEEDS = 3;
const VADA = 4;
/** The props beside the stand: how far round from the front, how far out, how much room (in u). */
const PROPS = [
  [-0.58, 13.6, 3.8],
  [0.58, 13.6, 4],
  [0.03, 14.4, 3.6],
] as const;
/** Where the cone stands on the leaf, and the three bowls: towards the viewer, and along the leaf (in u). */
const CONE = [-3.4, -1.6] as const;
const BOWLS = [
  [6.6, -4.8],
  [7.7, 0.1],
  [6.0, 5.2],
] as const;

/** A dried chilli: a curved pod and its stem. */
const podPicture: Painter = (context, { grey }) => {
  const pod = (width: number, tone: number, shift: number) => {
    context.strokeStyle = grey(tone);
    context.lineWidth = width;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-46 + shift, 40 + shift);
    context.bezierCurveTo(-30, -8 + shift, 6 + shift, -34, 44, -44 + shift);
    context.stroke();
  };
  pod(27, 95, 0);
  pod(21, 170, 0);
  pod(6, 240, -4);
  context.strokeStyle = grey(150);
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(-46, 40);
  context.lineTo(-56, 56);
  context.stroke();
};

/** A cluster of mustard seeds. */
const seedsPicture: Painter = (_context, { ball }) => {
  const random = speckle(31);
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4;
    const r = 8 + Math.sqrt(k) * 12;
    ball(Math.cos(a) * r, Math.sin(a) * r, 10 + random() * 4, 200);
  }
};

/** The dosa's own skin: thin and golden, lacy with small bubbles, roasted darker in rings as the batter was spread. */
function dosaTexture(rand: () => number) {
  const texture = paintTexture(512, 512, (context) => {
    // v runs up the cone: paler at the lower edge, well roasted near the tip
    const ground = context.createLinearGradient(0, 512, 0, 0);
    ground.addColorStop(0, "#f6cf7c");
    ground.addColorStop(0.4, "#efb450");
    ground.addColorStop(1, "#d98f2c");
    context.fillStyle = ground;
    context.fillRect(0, 0, 512, 512);
    // The rings the ladle left
    for (let k = 0; k < 46; k++) {
      const y = rand() * 512;
      context.strokeStyle =
        k % 3
          ? `rgba(176,96,20,${0.1 + rand() * 0.16})`
          : `rgba(255,232,160,${0.2 + rand() * 0.2})`;
      context.lineWidth = 2 + rand() * 9;
      context.beginPath();
      context.moveTo(0, y);
      context.bezierCurveTo(170, y + 6, 340, y - 6, 512, y);
      context.stroke();
    }
    // Roasted patches, small and many
    for (let k = 0; k < 260; k++) {
      context.fillStyle = [
        "rgba(170,92,22,0.22)",
        "rgba(140,70,14,0.18)",
        "rgba(255,226,150,0.3)",
      ][k % 3] as string;
      context.beginPath();
      context.ellipse(
        rand() * 512,
        rand() * 512,
        5 + rand() * 20,
        2 + rand() * 6,
        (rand() - 0.5) * 0.4,
        0,
        7,
      );
      context.fill();
    }
    // The lace: fine bubbles, a dark rim and a light middle
    for (let k = 0; k < 2600; k++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 0.8 + rand() * 2.2;
      context.fillStyle = "rgba(150,78,16,0.42)";
      context.beginPath();
      context.arc(x, y, r + 0.7, 0, 7);
      context.fill();
      context.fillStyle = "rgba(255,236,176,0.75)";
      context.beginPath();
      context.arc(x - 0.3, y - 0.3, r * 0.7, 0, 7);
      context.fill();
    }
  });
  texture.repeat.set(2, 1);
  return texture;
}

/** The shade a thing standing on the leaf leaves round its foot: towards the viewer and along the leaf, and its radius (in u). */
type Foot = readonly [number, number, number];

/** A banana leaf, cut to shape in the alpha, darker where the dosa and the bowls stand on it. */
function leafTexture(feet: readonly Foot[]) {
  const texture = paintTexture(512, 256, (context) => {
    context.clearRect(0, 0, 512, 256);
    const shade = context.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, "#3f8f36");
    shade.addColorStop(0.5, "#4a9a3c");
    shade.addColorStop(1, "#33782e");
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(6, 128);
    context.bezierCurveTo(60, -10, 440, -6, 506, 128);
    context.bezierCurveTo(440, 262, 60, 266, 6, 128);
    context.fill();
    context.globalCompositeOperation = "source-atop";
    context.strokeStyle = "rgba(200,236,150,0.4)";
    context.lineWidth = 1.5;
    for (let x = -40; x < 560; x += 9) {
      context.beginPath();
      context.moveTo(x, 128);
      context.lineTo(x + 34, 0);
      context.moveTo(x, 128);
      context.lineTo(x + 34, 256);
      context.stroke();
    }
    context.fillStyle = "#cfe8a0";
    context.fillRect(0, 124, 512, 8);
    // The leaf is 31 by 18: x along it, y away from the viewer
    for (const [towards, sideways, radius] of feet) {
      context.save();
      context.translate(
        (sideways / 31 + 0.5) * 512,
        (0.5 - towards / 18) * 256,
      );
      context.scale(512 / 31, 256 / 18);
      // Dark at the foot itself, then a softer shade that falls towards the viewer's right
      for (const [reach, shift, deep] of [
        [1.3, 0, 0.9],
        [1.9, 0.36, 0.62],
      ] as const) {
        const foot = context.createRadialGradient(
          -radius * shift,
          -radius * shift,
          radius * 0.9,
          -radius * shift,
          -radius * shift,
          radius * reach,
        );
        foot.addColorStop(0, `rgba(2,16,4,${deep})`);
        foot.addColorStop(0.45, `rgba(2,16,4,${deep * 0.66})`);
        foot.addColorStop(1, "rgba(2,16,4,0)");
        context.fillStyle = foot;
        context.beginPath();
        context.arc(-radius * shift, -radius * shift, radius * reach, 0, 7);
        context.fill();
      }
      context.restore();
    }
    context.globalCompositeOperation = "source-over";
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  leaf: { ground: "#3f7a34", line: "#2c5a26" },
  kolam: { ground: "#8a3a22", line: "#fff6e6" },
  steel: { ground: "#d2d6dc", line: "#6a7078" },
};

/** The cloth over the whole tile with its kolam of dots and loops, and the frame's band. */
function clothTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px) => {
    const unit = TILE_UNIT;
    paintCloth(context, px, "#fffdf6");
    // A kolam: dots on a grid, a loop round every other one
    repeatMotif(context, px, 2, (row, col) => {
      context.fillStyle = "rgba(150,90,50,0.22)";
      context.beginPath();
      context.arc(0, 0, unit * 0.1, 0, 7);
      context.fill();
      if ((row + col) % 2 === 0) {
        context.strokeStyle = "rgba(170,70,40,0.16)";
        context.lineWidth = 2;
        context.beginPath();
        for (let k = 0; k <= 32; k++) {
          const a = (k / 32) * Math.PI * 2;
          const r = unit * (0.62 + 0.3 * Math.cos(a * 4));
          context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        context.stroke();
      }
    });
    // The leaf's outline left on the cloth at the middle, in pale green
    const uu = px / 35;
    context.save();
    context.translate(px / 2, px / 2);
    context.rotate(Math.PI / 2 + FRONT);
    context.strokeStyle = "rgba(90,150,70,0.3)";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-15 * uu, 0);
    context.bezierCurveTo(-11 * uu, -11 * uu, 11 * uu, -11 * uu, 15 * uu, 0);
    context.bezierCurveTo(11 * uu, 11 * uu, -11 * uu, 11 * uu, -15 * uu, 0);
    context.stroke();
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-15 * uu, 0);
    context.lineTo(15 * uu, 0);
    context.stroke();
    context.restore();
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.leaf as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "kolam") {
        // White dots and loops on red earth
        context.strokeStyle = art.line;
        context.fillStyle = art.line;
        context.lineWidth = 2.5;
        for (let x = unit; x < length; x += unit * 2) {
          context.beginPath();
          for (let k = 0; k <= 40; k++) {
            const a = (k / 40) * Math.PI * 2;
            const r = unit * (0.66 + 0.34 * Math.cos(a * 4));
            context.lineTo(x + Math.cos(a) * r, width / 2 + Math.sin(a) * r);
          }
          context.stroke();
          for (const [dx, dy] of [
            [0, 0],
            [unit, -width * 0.3],
            [unit, width * 0.3],
          ] as const) {
            context.beginPath();
            context.arc(x + dx, width / 2 + dy, unit * 0.11, 0, 7);
            context.fill();
          }
        }
      } else if (frameId === "steel") {
        // Brushed steel: fine streaks along it, a dark line each side
        for (let k = 0; k < 60; k++) {
          context.fillStyle =
            k % 2 ? "rgba(255,255,255,0.35)" : "rgba(110,118,130,0.2)";
          context.fillRect(0, ((k * 37) % 100) * 0.01 * width, length, 1.5);
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else {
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
      }
    });
    paintQuietEdge(context, px, frameId === "kolam" ? art.ground : art.line);
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice, motion = false } = context;
  const frameId = choice?.frame ?? "leaf";
  const cloth = standard(0xff_ff_ff, {
    map: clothTexture(context.size, frameId),
    roughness: 0.92,
  });
  const kit = createPieceKit<DosaPalette>(context, {
    id: "dosa",
    atlas: atlasTexture([
      chunkPicture,
      leafPicture(0.62),
      podPicture,
      seedsPicture,
      slicePicture({ hole: 13, seeds: 12, rim: 150 }),
    ]),
    pictures: 5,
    shapes: [domeShape(0.3, 5), reliefShape(CURL, 3)],
    lift: 4.2,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.25,
    roughness: 0.55,
    floor: cloth,
    warmth: { day: 0.7, golden: 0.35, night: 0.6 },
  });
  const { body, part, put, rand, u } = kit;

  // ---- Materials
  const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.24 });
  steel.side = THREE.DoubleSide;
  const skin = standard(0xff_ff_ff, {
    map: dosaTexture(rand),
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const leaf = standard(0xff_ff_ff, {
    map: leafTexture([
      [CONE[0], CONE[1], 5.6],
      ...BOWLS.map(([n, l]) => [n, l, 1.9] as const),
    ]),
    alphaTest: 0.5,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const green = standard(0x3f_7a_34, { roughness: 0.6 });
  const potato = standard(0xf2_c8_4a, { roughness: 0.9, flatShading: true });
  const turmeric = standard(0xe0_a0_26, { roughness: 0.9, flatShading: true });
  const sambar = standard(0xc8_64_1e, { roughness: 0.4 });
  const coconut = standard(0xf6_f4_ea, { roughness: 0.6 });
  const tomato = standard(0xb8_32_1c, { roughness: 0.45 });
  const coffee = standard(0x6a_3c_1e, { roughness: 0.4 });
  const froth = standard(0xe2_c4_9a, { roughness: 0.7 });
  const fried = standard(0xc8_86_2a, { roughness: 0.75 });
  const white = standard(0xff_fb_f0, { roughness: 0.5 });
  const seed = standard(0x2e_22_10, { roughness: 0.5 });
  const side = standard(0xf6_ee_e0, { roughness: 0.95 });
  const trim = standard(0x2c_5a_26, { roughness: 0.6 });

  // ---- The steel stand and the leaf on it
  const plateY = 5.6;
  lathe(
    kit,
    body,
    [
      [0, 0],
      [5.0, 0],
      [5.2, 0.3],
      [4.0, 0.7],
      [1.4, 1.5],
      [1.1, 3.0],
      [1.5, 4.6],
      [3.4, plateY - 0.3],
      [10.6, plateY - 0.3],
      [11.6, plateY + 0.45],
      [11.9, plateY + 0.45],
      [11.9, plateY + 0.62],
      [11.4, plateY + 0.62],
      [10.4, plateY],
      [0, plateY],
    ],
    steel,
    u,
    56,
  );
  // Along the dosa (level, across the view), and towards the viewer
  const along = new THREE.Vector3(-Math.sin(FRONT), 0, Math.cos(FRONT));
  const near = new THREE.Vector3(Math.cos(FRONT), 0, Math.sin(FRONT));
  // The leaf lies in the plate, rides up over its rim and droops past it
  const leafY = plateY + 0.14;
  {
    const shape = new THREE.PlaneGeometry(31 * u, 18 * u, 44, 18);
    shape.rotateX(-Math.PI / 2);
    const position = shape.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const d = Math.hypot(position.getX(i), position.getZ(i)) / u;
      const over = Math.max(0, d - 12);
      position.setY(i, (0.62 * smooth(9.4, 11.6, d) - over * over * 0.09) * u);
    }
    shape.computeVertexNormals();
    const mesh = part(body, shape, leaf, 0, leafY * u, 0);
    mesh.rotation.y = -(FRONT + Math.PI / 2);
  }

  // ---- The dosa: one thin crisp sheet rolled into a tall cone, standing on
  // the leaf, its lower edge lifted at one side where the potato shows
  const H = 16.6;
  const RB = 5.6;
  const ARCH = 5.6;
  const OPEN = 0.78;
  const WIDE = 0.8;
  const baseY = leafY + 0.04;
  const centre = near
    .clone()
    .multiplyScalar(CONE[0] * u)
    .addScaledVector(along, CONE[1] * u);
  /** How high the sheet's lower edge is lifted, `a` round from the front */
  const edgeAt = (a: number) => {
    const off = (a - OPEN) / WIDE;
    return Math.abs(off) < 1 ? ARCH * (1 - off * off) ** 1.5 : 0;
  };
  /** A point of the cone `a` round and `y` up (in u), `out` off its skin */
  const onCone = (a: number, y: number, out = 0, grow = 1) => {
    const r = (RB * (1 - y / H) * grow + 0.06 + out) * u;
    return new THREE.Vector3(0, (baseY + y) * u, 0)
      .add(centre)
      .addScaledVector(near, Math.cos(a) * r)
      .addScaledVector(along, Math.sin(a) * r);
  };
  {
    // 1.12 turns, so the sheet's last edge overlaps its first
    const sheet = new THREE.PlaneGeometry(1, 1, 72, 12);
    const position = sheet.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const t = position.getX(i) + 0.5;
      const a = OPEN + Math.PI + (t - 0.5) * Math.PI * 2 * 1.12;
      const low = edgeAt(((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const y = low + (position.getY(i) + 0.5) * (H - low);
      const at = onCone(a, y, 0, 1 + 0.07 * t);
      position.setXYZ(i, at.x, at.y, at.z);
    }
    sheet.computeVertexNormals();
    part(body, sheet, skin);
  }
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const scatter = (
    count: number,
    size: number,
    picture: number,
    colour: number,
    shape: number,
  ) => {
    for (let i = 0; i < count; i++) {
      // Even over the skin the view can see (less of it near the tip), clear of the lifted edge
      let a = 0;
      let y = 0;
      do {
        a = (rand() - 0.5) * 3.3;
        y = H * (1 - Math.sqrt(1 - (0.05 + rand() * 0.75)));
      } while (y < edgeAt(a) + 1.2);
      point.copy(onCone(a, y, 0.22, 1.04));
      normal.set(0, RB, 0).addScaledVector(near, H * Math.cos(a));
      normal.addScaledVector(along, H * Math.sin(a));
      put(
        true,
        point,
        normal,
        size * (0.85 + rand() * 0.3) * u,
        picture,
        colour,
        { shape },
      );
    }
  };
  scatter(8, 1.5, ROAST, 0, 1);
  scatter(24, 2.1, LEAF, 1, 1);
  scatter(9, 2.3, CHILLI, 2, 1);
  scatter(12, 1.3, SEEDS, 3, 0);

  // ---- Potato masala: heaped inside the cone, spilling out onto the leaf where the edge is lifted
  for (let k = 0; k < 96; k++) {
    const a = OPEN + ((k * 0.618) % 1) * 1.16 - 0.58;
    const far = 1.4 + ((k * 0.381) % 1) ** 0.8 * 6.6;
    const size = 0.42 + (k % 4) * 0.13;
    // Heaped high inside, one lump deep at the far end
    const heap = Math.max(0, 1 - far / 8.2);
    const y = size * 0.6 + heap * (k % 5) * 0.62;
    point
      .set(0, (baseY + y) * u, 0)
      .add(centre)
      .addScaledVector(near, Math.cos(a) * far * u)
      .addScaledVector(along, Math.sin(a) * far * u);
    const lump = part(
      body,
      new THREE.IcosahedronGeometry(size * u, k % 3 ? 0 : 1),
      k % 4 === 1 ? turmeric : potato,
      point.x,
      point.y,
      point.z,
    );
    lump.rotation.set(k, k * 2, k * 0.7);
    lump.scale.set(1.15, 0.8, 1);
    if (k % 2 === 0) {
      part(
        body,
        new THREE.SphereGeometry((k % 4 ? 0.16 : 0.24) * u, 6, 5),
        k % 4 ? seed : green,
        point.x + 0.2 * u,
        point.y + size * 0.74 * u,
        point.z + 0.12 * u,
      );
    }
  }

  // ---- The three bowls on the leaf in front of it: sambar, coconut chutney, tomato chutney
  for (const [k, fill] of [sambar, coconut, tomato].entries()) {
    const [n, l] = BOWLS[k] as readonly [number, number];
    const cup = bowl(kit, body, 0, 0, steel, fill, 2.0, 1.7);
    cup.position
      .copy(near)
      .multiplyScalar(n * u)
      .addScaledVector(along, l * u);
    cup.position.y = (leafY + 0.03) * u;
    cup.scale.setScalar(u);
    for (let j = 0; j < 4; j++) {
      part(
        cup,
        new THREE.SphereGeometry(0.2, 6, 5),
        j % 2 ? seed : green,
        Math.cos(j * 2.1 + k) * 0.8,
        1.54,
        Math.sin(j * 2.1 + k) * 0.8,
      ).scale.y = 0.5;
    }
  }

  // ---- Leaves, chillies, mustard seeds and vadas strewn out to the frame, as many as the code still needs
  strewToFill(kit, 6.4 * u, PROPS, 1.7 * u, () => {
    const r = rand();
    if (r < 0.38) return { picture: LEAF, colour: 1, shape: 1 };
    if (r < 0.58) return { picture: CHILLI, colour: 2, shape: 1 };
    if (r < 0.74) return { picture: SEEDS, colour: 3, shape: 0, size: 0.8 };
    return { picture: VADA, colour: rand() < 0.6 ? 0 : 4, shape: 0 };
  });

  // ---- Glossy beads along the stand's rim
  kit.hang((i, radius) => {
    const a = i * 2.399_96 + 0.4;
    return new THREE.Vector3(
      Math.cos(a) * 11.6 * u,
      (plateY + 0.62) * u + radius,
      Math.sin(a) * 11.6 * u,
    );
  });

  // ---- Beside it: filter coffee, a plate of vadas, a pail of sambar
  let steam: THREE.PointsMaterial | undefined;
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0, 1.3);
    // The cup it is cooled in, and the tumbler standing in it
    lathe(
      kit,
      set,
      [
        [0, 0.05],
        [1.7, 0.05],
        [2.3, 1.25],
        [2.6, 1.3],
        [2.6, 1.4],
        [2.2, 1.36],
        [1.6, 0.2],
        [0, 0.2],
      ],
      steel,
      1,
      32,
    );
    lathe(
      kit,
      set,
      [
        [0, 0.2],
        [0.85, 0.2],
        [1.0, 3.0],
        [1.35, 3.2],
        [1.35, 3.3],
        [0.95, 3.16],
        [0, 3.0],
      ],
      steel,
      1,
      28,
    );
    part(
      set,
      new THREE.CylinderGeometry(0.95, 0.95, 0.05, 24),
      coffee,
      0,
      3.14,
      0,
    );
    part(
      set,
      new THREE.CylinderGeometry(0.7, 0.7, 0.06, 20),
      froth,
      0.1,
      3.16,
      0,
    );
    steam = steamOver(set, 0, 3.9, 0, 2.6 * u);
  }
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.3, 1.2);
    part(
      set,
      new THREE.CylinderGeometry(3.3, 2.9, 0.16, 40),
      steel,
      0,
      0.08,
      0,
    );
    const mat = part(
      set,
      new THREE.CylinderGeometry(2.7, 2.7, 0.05, 6),
      green,
      0,
      0.19,
      0,
    );
    mat.scale.set(1.1, 1, 0.9);
    for (const [x, z, y, tilt] of [
      [-1.0, -0.5, 0.75, 0],
      [0.9, -0.9, 0.75, 0],
      [0, -0.6, 1.6, 0.35],
    ] as const) {
      const vada = part(
        set,
        new THREE.TorusGeometry(0.72, 0.52, 10, 22),
        fried,
        x,
        y,
        z,
      );
      vada.rotation.set(Math.PI / 2 + tilt, 0, 0);
    }
    bowl(kit, set, 0.3, 1.6, steel, coconut, 1.0, 0.8);
  }
  let wisps: THREE.PointsMaterial | undefined;
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.5, 1.2);
    lathe(
      kit,
      set,
      [
        [0, 0.1],
        [1.5, 0.1],
        [1.6, 0.3],
        [2.0, 2.4],
        [2.15, 2.5],
        [2.0, 2.6],
        [1.85, 2.4],
        [0, 2.2],
      ],
      steel,
      1,
      32,
    );
    part(
      set,
      new THREE.CylinderGeometry(1.86, 1.86, 0.05, 28),
      sambar,
      0,
      2.3,
      0,
    );
    for (let j = 0; j < 5; j++) {
      part(
        set,
        new THREE.SphereGeometry(0.26, 8, 6),
        j % 2 ? green : tomato,
        Math.cos(j * 1.9) * 1.1,
        2.34,
        Math.sin(j * 1.9) * 1.1,
      ).scale.y = 0.5;
    }
    // Its bail and a ladle
    const bail = part(
      set,
      new THREE.TorusGeometry(2.05, 0.08, 6, 28, Math.PI),
      steel,
      0,
      2.5,
      0,
    );
    bail.rotation.x = -0.5;
    const ladle = part(
      set,
      new THREE.CylinderGeometry(0.09, 0.09, 3.6, 8),
      steel,
      0.9,
      3.5,
      0,
    );
    ladle.rotation.z = -0.5;
    wisps = steamOver(set, 0, 3.0, 0, 2.4 * u, 5);
  }

  // ---- The finder eyes: a steel bowl inside each square of vadas
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.CylinderGeometry(1.46, 1.05, 1.0, 28),
      kit.eyeDark[0],
      0,
      0.5,
      0,
    );
    part(
      to,
      new THREE.CylinderGeometry(1.2, 1.2, 0.08, 24),
      kit.eyeDark[1],
      0,
      1.02,
      0,
    );
  });

  // ---- The frame's things on the painted band
  if (frameId === "kolam") {
    alongBand(kit, new THREE.SphereGeometry(0.17, 8, 6), [white], {
      step: 0.6,
      inset: 0.08,
      y: 0.12,
    });
    alongBand(kit, new THREE.SphereGeometry(0.17, 8, 6), [white], {
      step: 0.6,
      inset: 0.92,
      y: 0.12,
    });
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.SphereGeometry(0.8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        fried,
        0,
        0.02,
        0,
      ).scale.y = 0.6;
    });
  } else if (frameId === "steel") {
    bandRails(kit, steel);
    alongBand(kit, new THREE.SphereGeometry(0.2, 10, 8), [steel], {
      step: 1.5,
      inset: 0.5,
      y: 0.06,
      scale: [1, 0.5, 1],
    });
    atCorners(kit, (to) => {
      bowl(kit, to, 0, 0, steel, sambar, 1.05, 0.9);
    });
  } else {
    // A string of jasmine along the leaf's inner edge, a bowl of chutney at each corner
    alongBand(kit, new THREE.SphereGeometry(0.2, 8, 6), [white], {
      step: 0.5,
      inset: 0.88,
      y: 0.16,
      scale: [1, 1.3, 1],
    });
    atCorners(kit, (to, k) => {
      bowl(kit, to, 0, 0, steel, k % 2 ? tomato : coconut, 1.05, 0.9);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (baseY + H + 1.6) * u,
    eyePiece: (cell) => ({
      picture: VADA,
      colour: (cell.x + cell.y) % 2 ? 0 : 4,
      shape: 0,
    }),
    recolour(p) {
      cloth.color.setHex(p.cloth);
      steel.color.setHex(p.metal);
      trim.color.setHex(p.trim);
    },
    onLight(light, time, left) {
      const drift = motion ? 0.8 + 0.2 * Math.sin(time * 1.3) : 1;
      const strength = (STEAM[light] ?? 0.3) * drift * left;
      if (steam) steam.opacity = strength;
      if (wisps) wisps.opacity = strength;
    },
  });
}

export const dosa: SceneDefinition = foodScene("dosa", 0xfd_f8_ec, build);

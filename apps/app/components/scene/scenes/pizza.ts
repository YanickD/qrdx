import * as THREE from "three";
import { paintTexture } from "./parts";
import {
  ANGLED,
  atlasTexture,
  bandCorners,
  bandRing,
  createPieceKit,
  domeShape,
  FRONT,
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
 * Pizza: a large pizza lying on its wooden peel, the peel's front edge on
 * the cloth and its back propped on a block so the pizza tilts gently
 * towards the view; flat slices of pepperoni, basil, mushrooms and olives on
 * melted, blistered cheese; one big slice lifted high by its crust on long
 * strings of cheese; tomatoes, olives and basil strewn on a checked cloth; a
 * shaker of chilli flakes, a bowl of olives and a cutter beside it. At each
 * finder eye a square of pepperoni round a tomato.
 *
 * At an angle the pizza is free of the code. Every topping has a second pose
 * flat inside one dark module and flies there as the scene turns to face you
 * (piece-kit.ts).
 */

interface PizzaPalette extends KitPalette {
  cheese: number;
  /** The cloth's tint (light) */
  cloth: number;
  sauce: number;
  trim: number;
}

// darks: the sauce under the code, basil, olive, mushroom, pepperoni and tomato
const PALETTES: Record<string, PizzaPalette> = {
  mixed: {
    darks: [0x4a_16_0e, 0x1c_3d_16, 0x1c_18_26, 0x4a_30_18, 0x7c_18_10],
    pales: [0xff_f2_c8, 0xf6_e3_b0, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_e6_a0, 0xf8_dc_a0],
    cheese: 0xf8_dc_8c,
    cloth: 0xff_fa_f2,
    sauce: 0xb8_32_1c,
    trim: 0xc8_28_1e,
  },
  pepperoni: {
    darks: [0x4a_10_10, 0x5a_1a_0c, 0x30_10_1a, 0x6a_1c_10, 0x7c_1a_0e],
    pales: [0xff_f2_c8, 0xf6_e3_b0, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xf8_c8_a0, 0xf4_e6_a0, 0xf6_b8_98],
    cheese: 0xf8_d8_88,
    cloth: 0xff_f6_f0,
    sauce: 0xc0_2c_1a,
    trim: 0xc8_28_1e,
  },
  verde: {
    darks: [0x24_48_1a, 0x1c_3d_16, 0x16_30_1c, 0x3a_4a_12, 0x2a_4a_14],
    pales: [0xf2_f6_d0, 0xe2_f2_dc, 0xff_ff_ff],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    cheese: 0xf2_e6_a8,
    cloth: 0xf8_fb_ee,
    sauce: 0x6a_8a_2a,
    trim: 0x3a_6a_2a,
  },
  funghi: {
    darks: [0x4a_30_18, 0x3a_2a_14, 0x2a_20_18, 0x5a_3a_1c, 0x4a_24_10],
    pales: [0xf6_ea_d0, 0xf2_e2_b4, 0xff_ff_ff],
    lights: [0xf2_d8_a0, 0xf6_e3_b0, 0xee_c8_90, 0xf8_ec_c8],
    cheese: 0xf6_e6_b4,
    cloth: 0xfb_f6_ea,
    sauce: 0xd8_c0_90,
    trim: 0x8a_5a_2a,
  },
  olive: {
    darks: [0x1c_18_26, 0x2a_1a_30, 0x16_14_1c, 0x30_20_3a, 0x24_1a_2c],
    pales: [0xec_e4_f6, 0xf6_e3_b0, 0xff_ff_ff],
    lights: [0xdc_d0_f2, 0xf2_d8_8a, 0xe8_dc_f8, 0xc8_c0_ec],
    cheese: 0xf6_e2_a0,
    cloth: 0xf8_f6_fb,
    sauce: 0xa8_30_24,
    trim: 0x4a_30_6a,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    cheese: 0xf4_dc_90,
    cloth: 0xf8_f4_ec,
    sauce: 0x9a_2a_1c,
    trim: 0x1e_1b_1c,
  },
};

const PEPPERONI = 0;
const OLIVE = 1;
const BASIL = 2;
const MUSHROOM = 3;
const TOMATO = 4;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 13.4, 3],
  [0.62, 13.4, 3.6],
  [0.02, 14.4, 3.2],
] as const;
/** How far the pizza tilts towards the view, from lying flat. */
const TILT = (17 * Math.PI) / 180;
/** How far the lifted slice's crust is raised above the pizza's own plane. */
const RAISE = (38 * Math.PI) / 180;

function pieceTexture() {
  let seed = 5;
  const random = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  return atlasTexture([
    // A slice of pepperoni, flat: an even face, a darker curled edge, flecks
    // of fat, a sheen across one side
    (context, { grey }) => {
      context.fillStyle = grey(112);
      context.beginPath();
      context.arc(0, 0, 59, 0, 7);
      context.fill();
      context.fillStyle = grey(150);
      context.beginPath();
      context.arc(0, 0, 54, 0, 7);
      context.fill();
      context.fillStyle = grey(206);
      context.beginPath();
      context.arc(0, 0, 49, 0, 7);
      context.fill();
      for (let k = 0; k < 26; k++) {
        const a = random() * 7;
        const d = Math.sqrt(random()) * 43;
        context.fillStyle = random() < 0.62 ? grey(248, 0.6) : grey(128, 0.45);
        context.beginPath();
        context.ellipse(
          Math.cos(a) * d,
          Math.sin(a) * d,
          1.6 + random() * 3.4,
          1.2 + random() * 2.2,
          random() * 3,
          0,
          7,
        );
        context.fill();
      }
      // The sheen: a soft pale band, and a thin bright line inside the edge
      const sheen = context.createLinearGradient(-40, -44, 6, 4);
      sheen.addColorStop(0, grey(255, 0));
      sheen.addColorStop(0.45, grey(255, 0.42));
      sheen.addColorStop(1, grey(255, 0));
      context.fillStyle = sheen;
      context.beginPath();
      context.ellipse(-16, -18, 30, 13, -0.75, 0, 7);
      context.fill();
      context.strokeStyle = grey(255, 0.55);
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(0, 0, 46, 3.5, 4.9);
      context.stroke();
    },
    // A ring of olive
    (context, { ball }) => {
      ball(0, 0, 56, 190);
      context.globalCompositeOperation = "destination-out";
      context.beginPath();
      context.arc(2, 2, 21, 0, 7);
      context.fill();
      context.globalCompositeOperation = "source-over";
    },
    // A basil leaf: a pointed oval, a midrib, veins, a gloss
    (context, { grey }) => {
      const shade = context.createLinearGradient(-30, -40, 30, 40);
      shade.addColorStop(0, grey(250));
      shade.addColorStop(1, grey(150));
      context.fillStyle = shade;
      context.beginPath();
      context.moveTo(0, 60);
      context.bezierCurveTo(-52, 30, -40, -36, 0, -60);
      context.bezierCurveTo(40, -36, 52, 30, 0, 60);
      context.fill();
      context.strokeStyle = grey(110, 0.8);
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, 58);
      context.lineTo(0, -54);
      context.stroke();
      context.lineWidth = 1.6;
      for (let k = 0; k < 5; k++) {
        const y = 40 - k * 20;
        for (const side of [-1, 1]) {
          context.beginPath();
          context.moveTo(0, y);
          context.quadraticCurveTo(side * 16, y - 8, side * 30, y - 20);
          context.stroke();
        }
      }
    },
    // A slice of mushroom: a cap over a stem, gills under the cap
    (context, { grey }) => {
      context.fillStyle = grey(226);
      context.beginPath();
      context.moveTo(-58, 4);
      context.bezierCurveTo(-56, -62, 56, -62, 58, 4);
      context.bezierCurveTo(40, 16, 22, 10, 16, 14);
      context.lineTo(20, 52);
      context.bezierCurveTo(8, 60, -8, 60, -20, 52);
      context.lineTo(-16, 14);
      context.bezierCurveTo(-22, 10, -40, 16, -58, 4);
      context.fill();
      context.strokeStyle = grey(130, 0.8);
      context.lineWidth = 2;
      for (let x = -46; x <= 46; x += 8) {
        context.beginPath();
        context.moveTo(x, 6);
        context.lineTo(x * 0.6, -14);
        context.stroke();
      }
      context.strokeStyle = grey(255);
      context.lineWidth = 5;
      context.beginPath();
      context.arc(0, 2, 50, 3.5, 5.2);
      context.stroke();
    },
    // A small tomato from above: a lit ball, a five-pointed calyx
    (context, { ball, grey }) => {
      ball(0, 0, 57, 204);
      context.fillStyle = grey(96);
      context.beginPath();
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const r = k % 2 === 0 ? 26 : 8;
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.fill();
      context.fillStyle = grey(255, 0.55);
      context.beginPath();
      context.ellipse(-24, -26, 13, 8, -0.7, 0, 7);
      context.fill();
    },
  ]);
}

/**
 * Melted cheese over the whole pie (tinted by the cheese): pools of cream
 * and gold, sauce showing through towards the edge, browned blisters with
 * dark rims, small bubbles that catch the light.
 */
function cheeseTexture(rand: () => number) {
  const texture = paintTexture(512, 512, (context) => {
    context.fillStyle = "#f4ead2";
    context.fillRect(0, 0, 512, 512);
    // Sauce at the edge, under the cheese
    const edge = context.createRadialGradient(256, 256, 190, 256, 256, 256);
    edge.addColorStop(0, "rgba(200,60,30,0)");
    edge.addColorStop(1, "rgba(200,60,30,0.75)");
    context.fillStyle = edge;
    context.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 300; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 10 + rand() * 34;
      const pick = rand();
      const far = Math.hypot(x - 256, y - 256) / 256;
      const glow = context.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(
        0,
        pick < 0.5
          ? "rgba(255,255,250,0.8)"
          : pick < 0.8
            ? "rgba(226,160,60,0.5)"
            : `rgba(196,56,28,${0.25 + 0.4 * far})`,
      );
      glow.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = glow;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Browned blisters: a toasted patch with a darker rim, some charred
    for (let i = 0; i < 120; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rx = 6 + rand() * 17;
      const ry = rx * (0.6 + rand() * 0.4);
      const turn = rand() * 3;
      const char = rand() < 0.25;
      context.fillStyle = char
        ? `rgba(92,48,20,${0.5 + rand() * 0.3})`
        : `rgba(168,98,36,${0.35 + rand() * 0.3})`;
      context.beginPath();
      context.ellipse(x, y, rx, ry, turn, 0, 7);
      context.fill();
      context.strokeStyle = `rgba(110,58,22,${0.4 + rand() * 0.3})`;
      context.lineWidth = 1.5 + rand() * 1.5;
      context.beginPath();
      context.ellipse(x, y, rx, ry, turn, 0, 7);
      context.stroke();
      context.fillStyle = "rgba(255,246,220,0.5)";
      context.beginPath();
      context.ellipse(
        x - rx * 0.3,
        y - ry * 0.3,
        rx * 0.3,
        ry * 0.22,
        turn,
        0,
        7,
      );
      context.fill();
    }
    for (let i = 0; i < 160; i++) {
      context.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.4})`;
      context.beginPath();
      context.arc(rand() * 512, rand() * 512, 1 + rand() * 2.2, 0, 7);
      context.fill();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** The crust's bake: gold with darker freckles and a few charred bubbles (tinted by the crust). */
function crustTexture(rand: () => number) {
  const texture = paintTexture(512, 64, (context) => {
    context.fillStyle = "#fff6e4";
    context.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 110; i++) {
      const char = rand() < 0.2;
      context.fillStyle = char
        ? `rgba(96,52,22,${0.3 + rand() * 0.3})`
        : `rgba(178,112,44,${0.12 + rand() * 0.2})`;
      context.beginPath();
      context.ellipse(
        rand() * 512,
        rand() * 64,
        3 + rand() * (char ? 7 : 16),
        3 + rand() * 7,
        rand() * 3,
        0,
        7,
      );
      context.fill();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  gingham: { ground: "#fffaf4", line: "#c8281e" },
  tomatoes: { ground: "#f6efd8", line: "#3f7a34" },
  board: { ground: "#b5793f", line: "#7a4a22" },
};

/** The checked cloth over the whole tile, and the frame's band painted on it. */
function clothTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    const unit = TILE_UNIT;
    context.fillStyle = "#fffdf9";
    context.fillRect(0, 0, px, px);
    // Gingham: pale stripes two modules wide, both ways
    context.fillStyle = "rgba(200,40,30,0.06)";
    for (let i = 0; i < px; i += unit * 4) {
      context.fillRect(i, 0, unit * 2, px);
      context.fillRect(0, i, px, unit * 2);
    }
    // The pizza's ring and its cuts left at the middle, in pale gold
    const r = 9.2 * unit * (size / 25);
    context.strokeStyle = "rgba(206,150,60,0.28)";
    context.lineWidth = 6;
    context.beginPath();
    context.arc(px / 2, px / 2, r, 0, 7);
    context.stroke();
    context.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI + 0.4;
      context.beginPath();
      context.moveTo(px / 2 - Math.cos(a) * r, px / 2 - Math.sin(a) * r);
      context.lineTo(px / 2 + Math.cos(a) * r, px / 2 + Math.sin(a) * r);
      context.stroke();
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.gingham as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "board") {
        // Wood: long streaks of grain, a few knots
        for (let k = 0; k < 46; k++) {
          const y = ((k * 37) % 100) / 100;
          context.strokeStyle = `rgba(110,62,26,${0.18 + ((k * 13) % 10) / 40})`;
          context.lineWidth = 1 + (k % 3);
          context.beginPath();
          context.moveTo(0, y * width);
          for (let x = 0; x <= length; x += unit * 3) {
            context.lineTo(x, y * width + Math.sin(x * 0.01 + k) * 4);
          }
          context.stroke();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else if (frameId === "tomatoes") {
        // A vine along the middle, leaves off it
        context.strokeStyle = art.line;
        context.lineWidth = 3;
        context.beginPath();
        for (let x = 0; x <= length; x += 6) {
          context.lineTo(x, width * (0.5 + 0.16 * Math.sin(x / (unit * 0.8))));
        }
        context.stroke();
        context.fillStyle = "rgba(63,122,52,0.55)";
        for (let x = unit; x < length; x += unit * 2.5) {
          context.beginPath();
          context.ellipse(x, width * 0.24, unit * 0.5, unit * 0.22, 0.6, 0, 7);
          context.ellipse(
            x + unit,
            width * 0.78,
            unit * 0.5,
            unit * 0.22,
            -0.6,
            0,
            7,
          );
          context.fill();
        }
      } else {
        // Bold gingham: half-module checks
        const check = unit * 0.5;
        for (let x = 0; x < length; x += check) {
          for (let y = 0; y < width; y += check) {
            const cx = Math.round(x / check) % 2;
            const cy = Math.round(y / check) % 2;
            if (cx + cy === 0) continue;
            context.fillStyle =
              cx + cy === 2 ? art.line : "rgba(200,40,30,0.5)";
            context.fillRect(x, y, check, check);
          }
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

export const pizza: SceneDefinition = {
  id: "pizza",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_f0_dc, intensity: 2.2 },
  hemisphere: { sky: 0xe0_e6_f2, bounce: 0xff_ee_d8, intensity: 0.5 },
  ground: 0xff_fa_f2,
  snow: 0,
  hero: {
    ao: { intensity: 0.7, radius: 0.6 },
    environment: 0.46,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build(context) {
    const frameId = context.choice?.frame ?? "gingham";
    const cloth = standard(0xff_ff_ff, {
      map: clothTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<PizzaPalette>(context, {
      id: "pizza",
      atlas: pieceTexture(),
      pictures: 5,
      shapes: [
        // Pepperoni and mushrooms lie flat, their edges a little curled
        reliefShape(
          (x, y) => 0.02 + 0.07 * Math.min(1, (x * x + y * y) * 4) ** 2,
          4,
        ),
        domeShape(0.24, 5),
        reliefShape((x, y) => 0.12 - 0.6 * x * x + 0.1 * y * y, 3),
      ],
      lift: 2.9,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.5,
      floor: cloth,
      warmth: { day: 0.7, golden: 0.35, night: 0.6 },
    });
    const { body, cells, half, part, put, rand, size, tile, u } = kit;

    // ---- Materials
    const wood = standard(0xb5_79_3f, { roughness: 0.75 });
    const crust = standard(0xd8_9a_48, {
      map: crustTexture(rand),
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const sauce = standard(0xb8_32_1c, { roughness: 0.55 });
    const cheese = standard(0xf8_dc_8c, {
      map: cheeseTexture(rand),
      roughness: 0.5,
    });
    const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.24 });
    const glass = standard(0xf4_f0_e6, { roughness: 0.08 });
    const flakes = standard(0xa8_32_1c, { roughness: 0.9 });
    const red = standard(0xc8_28_1e, { roughness: 0.35 });
    const green = standard(0x3f_7a_34, { roughness: 0.6 });
    const black = standard(0x26_20_2c, { roughness: 0.3 });
    const side = standard(0xf6_ee_e4, { roughness: 0.95 });
    const trim = standard(0xc8_28_1e, { roughness: 0.6 });

    // ---- The pizza's own frame: across (level), out of its face, and up its slope
    const lean = new THREE.Vector3(
      Math.cos(FRONT) * Math.sin(TILT),
      Math.cos(TILT),
      Math.sin(FRONT) * Math.sin(TILT),
    );
    const level = new THREE.Vector3(0, 1, 0).cross(lean).normalize();
    const slope = new THREE.Vector3().crossVectors(level, lean).normalize();
    if (slope.y < 0) {
      slope.negate();
      level.negate();
    }
    const R = 11.9;
    const PEEL = 13.3;
    // The peel's front edge rests on the cloth; the pizza sits back of the middle
    const centre = new THREE.Vector3(
      -Math.cos(FRONT) * 4 * u,
      (PEEL * Math.sin(TILT) + 0.7 * Math.cos(TILT) + 0.06) * u,
      -Math.sin(FRONT) * 4 * u,
    );
    const pie = new THREE.Group();
    // Local x is level, local y out of the face, local z down the slope
    pie.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(level, lean, slope.clone().negate()),
    );
    pie.position.copy(centre);
    body.add(pie);
    /** A point on the pizza: `x` across, `up` the slope, `out` proud of it (in u) */
    const onPie = (x: number, up: number, out: number) =>
      centre
        .clone()
        .addScaledVector(level, x * u)
        .addScaledVector(slope, up * u)
        .addScaledVector(lean, out * u);
    // The peel, its handle towards the front, the block that props its back
    part(
      pie,
      new THREE.CylinderGeometry(PEEL * u, PEEL * u, 0.4 * u, 56),
      wood,
      0,
      -0.5 * u,
      0,
    );
    {
      const handle = new THREE.Group();
      handle.rotation.y = 0.16;
      pie.add(handle);
      part(
        handle,
        new THREE.BoxGeometry(8 * u, 0.4 * u, 2.4 * u),
        wood,
        (PEEL + 3.4) * u,
        -0.5 * u,
        0,
      );
      part(
        handle,
        new THREE.CylinderGeometry(1.2 * u, 1.2 * u, 0.4 * u, 20),
        wood,
        (PEEL + 7.4) * u,
        -0.5 * u,
        0,
      );
    }
    {
      const under = onPie(0, 6.5, -0.7);
      const block = part(
        body,
        new THREE.BoxGeometry(19 * u, under.y, 4.5 * u),
        standard(0x8a_58_2c, { roughness: 0.8 }),
        under.x,
        under.y / 2 - 0.05 * u,
        under.z,
      );
      block.rotation.y = Math.atan2(-level.z, level.x);
    }
    // Where the slice was cut from: towards the back, a little to one side
    const cut = Math.atan2(-0.42, -0.9);
    const wide = 0.92;
    const rest = Math.PI * 2 - wide;
    /** A sector of a disc `r` across and `h` thick: the pie without the slice, or the slice */
    const sector = (r: number, h: number, slice: boolean) =>
      new THREE.CylinderGeometry(
        r * u,
        r * u,
        h * u,
        slice ? 12 : 52,
        1,
        false,
        slice ? cut - wide / 2 : cut + wide / 2,
        slice ? wide : rest,
      );
    /** The raised edge of the crust along an arc, a little flattened */
    const edge = (to: THREE.Object3D, slice: boolean) => {
      const from = slice ? cut - wide / 2 : cut + wide / 2;
      const span = slice ? wide : rest;
      const steps = slice ? 8 : 48;
      const points: THREE.Vector3[] = [];
      for (let k = 0; k <= steps; k++) {
        const a = from + (span * k) / steps;
        points.push(
          new THREE.Vector3(Math.sin(a) * R * u, 0, Math.cos(a) * R * u),
        );
      }
      const geometry = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        steps * 2,
        1.05 * u,
        10,
      );
      const uv = geometry.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) {
        uv.setX(k, uv.getX(k) * (slice ? 1 : 7));
      }
      const rim = part(to, geometry, crust, 0, 0.3 * u, 0);
      rim.scale.y = 0.66;
      // Rounded ends where it was cut
      for (const a of [from, from + span]) {
        part(
          to,
          new THREE.SphereGeometry(1.05 * u, 10, 8),
          crust,
          Math.sin(a) * R * u,
          0.3 * u,
          Math.cos(a) * R * u,
        ).scale.y = 0.66;
      }
    };
    /** Crust, sauce and cheese for the pie or the slice */
    const bake = (to: THREE.Object3D, slice: boolean) => {
      part(to, sector(R, 0.5, slice), crust);
      part(to, sector(11.2, 0.12, slice), sauce, 0, 0.3 * u, 0);
      part(
        to,
        sector(10.7, 0.14, slice),
        [sauce, cheese, sauce],
        0,
        0.38 * u,
        0,
      );
      edge(to, slice);
    };
    bake(pie, false);
    // Crumbs and a smear of sauce on the bare peel where the slice lay
    for (let k = 0; k < 9; k++) {
      const a = cut + (((k * 0.37) % 1) - 0.5) * wide * 0.7;
      const r = 3 + ((k * 2.9) % 7);
      part(
        pie,
        new THREE.SphereGeometry((0.16 + (k % 3) * 0.07) * u, 6, 5),
        k % 3 ? crust : sauce,
        Math.sin(a) * r * u,
        -0.28 * u,
        Math.cos(a) * r * u,
      ).scale.y = 0.5;
    }
    // The slice: lifted off the pie and raised by its crust, its point trailing
    const lifted = new THREE.Group();
    lifted.position.set(
      Math.sin(cut) * 1.2 * u,
      5.2 * u,
      Math.cos(cut) * 1.2 * u,
    );
    lifted.quaternion.setFromAxisAngle(
      new THREE.Vector3(-Math.cos(cut), 0, Math.sin(cut)),
      RAISE,
    );
    pie.add(lifted);
    bake(lifted, true);
    lifted.updateMatrix();
    pie.updateMatrix();
    const toWorld = new THREE.Matrix4().multiplyMatrices(
      pie.matrix,
      lifted.matrix,
    );
    const sliceNormal = new THREE.Vector3(0, 1, 0)
      .applyQuaternion(lifted.quaternion)
      .applyQuaternion(pie.quaternion);
    const sliceTop = new THREE.Vector3(
      Math.sin(cut) * (R + 1) * u,
      0.9 * u,
      Math.cos(cut) * (R + 1) * u,
    ).applyMatrix4(toWorld).y;
    // Long strings of cheese from the slice's cut sides and its point down to the pie
    const strand = standard(0xf8_e2_9c, { roughness: 0.35 });
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(
      pie.quaternion.clone().invert(),
    );
    const blob = new THREE.SphereGeometry(1, 8, 6);
    const inward = new THREE.Vector3(-Math.sin(cut), 0, -Math.cos(cut));
    /** A string from a point of the pie (in its own plane) up to the same point of the slice */
    const pull = (a: number, r: number, thick: number, sag: number) => {
      const from = new THREE.Vector3(
        Math.sin(a) * r * u,
        0.4 * u,
        Math.cos(a) * r * u,
      );
      const to = from.clone().applyMatrix4(lifted.matrix);
      const length = from.distanceTo(to);
      // It bows towards the slice's point and sags a little
      const middle = from
        .clone()
        .lerp(to, 0.45)
        .addScaledVector(inward, length * sag)
        .addScaledVector(down, length * sag * 0.5);
      const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
      const rings = 16;
      const tube = new THREE.TubeGeometry(curve, rings, thick * u, 6);
      // Stretched thin along its middle, thick where it leaves the cheese
      const position = tube.attributes.position as THREE.BufferAttribute;
      const at = new THREE.Vector3();
      const spot = new THREE.Vector3();
      for (let ring = 0; ring <= rings; ring++) {
        curve.getPointAt(ring / rings, at);
        const t = (ring / rings) * 2 - 1;
        const thin = 0.3 + 1.5 * t ** 4 + 0.5 * t * t;
        for (let k = 0; k <= 6; k++) {
          const i = ring * 7 + k;
          spot.fromBufferAttribute(position, i).sub(at).multiplyScalar(thin);
          position.setXYZ(i, at.x + spot.x, at.y + spot.y, at.z + spot.z);
        }
      }
      tube.computeVertexNormals();
      part(pie, tube, strand);
      for (const end of [from, to]) {
        part(pie, blob, strand, end.x, end.y, end.z).scale.set(
          thick * 3 * u,
          thick * 1.2 * u,
          thick * 3 * u,
        );
      }
    };
    for (let k = 0; k < 6; k++) {
      const r = 1.6 + k * 1.75 + ((k * 0.61) % 0.6);
      for (const sideOf of [-1, 1]) {
        if ((k + (sideOf > 0 ? 2 : 0)) % 5 === 4) continue;
        pull(
          cut + sideOf * (wide / 2 - 0.02),
          r,
          0.13 + ((k * 0.37 + sideOf + 1) % 0.08),
          0.08 + ((k * 0.23) % 0.16),
        );
      }
    }
    for (let k = 0; k < 4; k++) {
      pull(cut + (k - 1.5) * 0.16, 1.2 + ((k * 1.7) % 3), 0.16, 0.05);
    }

    // ---- Toppings
    /** A topping at (`x`, `z`) in the pizza's own plane; on the lifted slice if it falls in the cut */
    const top = (
      x: number,
      z: number,
      across: number,
      picture: number,
      colour: number,
      shape: number,
    ) => {
      const off =
        Math.abs(
          ((Math.atan2(x, z) - cut + Math.PI * 3) % (Math.PI * 2)) - Math.PI,
        ) -
        wide / 2;
      // Nothing lies across the cut
      const r = Math.hypot(x, z);
      if (Math.abs(off) * r < across * 0.5 && r > across * 0.4) return;
      const local = new THREE.Vector3(
        x * u,
        (shape === 1 ? 0.6 : shape === 2 ? 0.56 : 0.5) * u,
        z * u,
      );
      const onSlice = off < 0;
      put(
        true,
        local.applyMatrix4(onSlice ? toWorld : pie.matrix),
        onSlice ? sliceNormal : lean,
        across * u,
        picture,
        colour,
        {
          shape,
        },
      );
    };
    const bigOnes = 30;
    for (let i = 0; i < bigOnes; i++) {
      const r = 9.6 * Math.sqrt((i + 0.6) / bigOnes);
      const a = i * 2.399_96;
      const kind = i % 5;
      if (kind === 3) {
        top(Math.sin(a) * r, Math.cos(a) * r, 3.4, BASIL, 1, 2);
      } else if (kind === 4) {
        top(Math.sin(a) * r, Math.cos(a) * r, 2.6, MUSHROOM, 3, 0);
      } else {
        top(
          Math.sin(a) * r,
          Math.cos(a) * r,
          3.3 + rand() * 0.4,
          PEPPERONI,
          4,
          0,
        );
      }
    }
    const wanted = cells.length + 40;
    const rings = Math.min(
      220,
      Math.max(24, Math.round((wanted - bigOnes) * 0.2)),
    );
    const small = Math.min(1.35, Math.sqrt((280 * 0.4) / rings));
    for (let i = 0; i < rings; i++) {
      const r = 10 * Math.sqrt(rand());
      const a = rand() * Math.PI * 2;
      top(Math.sin(a) * r, Math.cos(a) * r, small, OLIVE, 2, 1);
    }
    // Tomatoes, olives and basil strewn on the cloth, as many as the code still needs
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    kit.strew(
      Math.max(50, wanted - kit.darkSpots.length),
      0,
      PROPS,
      1.6 * u,
      (x, z, across) => {
        const pick = rand();
        const picture = pick < 0.4 ? TOMATO : pick < 0.7 ? BASIL : OLIVE;
        point.set(x, picture === BASIL ? 0.08 : 0.22 * across, z);
        normal.set((rand() - 0.5) * 0.4, 1, (rand() - 0.5) * 0.4);
        put(
          true,
          point,
          normal,
          across * (0.95 + rand() * 0.25),
          picture,
          picture === TOMATO ? 4 : picture === BASIL ? 1 : 2,
          { shape: picture === BASIL ? 2 : 1 },
        );
      },
    );

    // ---- Glossy accents along the crust
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      const r = 9.8 * Math.sqrt(((i * 0.618) % 1) * 0.9 + 0.1);
      return onPie(Math.sin(a) * r, -Math.cos(a) * r, 0.5).addScaledVector(
        lean,
        radius,
      );
    });

    // ---- Beside it: a shaker of chilli flakes, a bowl of olives, a cutter
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0, 1.25);
      part(set, new THREE.CylinderGeometry(1.1, 1.2, 3, 24), glass, 0, 1.5, 0);
      part(
        set,
        new THREE.CylinderGeometry(1.12, 1.22, 1.9, 24),
        flakes,
        0,
        1.0,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(1.16, 1.16, 0.5, 24),
        steel,
        0,
        3.2,
        0,
      );
      const cap = part(
        set,
        new THREE.SphereGeometry(1.16, 20, 10, 0, 7, 0, 1.57),
        steel,
        0,
        3.44,
        0,
      );
      cap.scale.y = 0.5;
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.3, 1.2);
      const dish = part(
        set,
        new THREE.CylinderGeometry(2.3, 1.4, 1.3, 32, 1, true),
        wood,
        0,
        0.7,
        0,
      );
      (dish.material as THREE.Material).side = THREE.DoubleSide;
      part(
        set,
        new THREE.CylinderGeometry(1.4, 1.4, 0.12, 24),
        wood,
        0,
        0.1,
        0,
      );
      const olive = new THREE.SphereGeometry(0.5, 12, 8);
      for (let k = 0; k < 12; k++) {
        const a = k * 2.4;
        const r = 0.4 + (k % 4) * 0.42;
        part(
          set,
          olive,
          k % 3 ? black : green,
          Math.cos(a) * r,
          1.15 + (k % 2) * 0.2,
          Math.sin(a) * r,
        ).scale.y = 1.25;
      }
      for (let k = 0; k < 3; k++) {
        part(
          set,
          new THREE.SphereGeometry(0.72, 14, 10),
          red,
          2.9 + k * 0.9,
          0.7,
          1.2 - k * 0.9,
        );
        part(
          set,
          new THREE.ConeGeometry(0.3, 0.2, 5),
          green,
          2.9 + k * 0.9,
          1.44,
          1.2 - k * 0.9,
        );
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.5, 1.2);
      const wheel = part(
        set,
        new THREE.CylinderGeometry(1.7, 1.7, 0.08, 36),
        steel,
        0,
        1.7,
        0,
      );
      wheel.rotation.x = Math.PI / 2;
      const grip = part(
        set,
        new THREE.CylinderGeometry(0.32, 0.4, 3.6, 12),
        wood,
        2.6,
        2.6,
        0,
      );
      grip.rotation.z = -1.05;
      part(
        set,
        new THREE.BoxGeometry(1.6, 0.5, 0.3),
        steel,
        0.7,
        1.9,
        0,
      ).rotation.z = 0.5;
    }

    // ---- The finder eyes: a tomato inside each square of pepperoni
    for (const eye of kit.eyes) {
      const fruit = new THREE.Group();
      const ball = part(
        fruit,
        new THREE.SphereGeometry(1.42, 24, 14),
        kit.eyeDark[0],
        0,
        0.95,
        0,
      );
      ball.scale.y = 0.78;
      const calyx = part(
        fruit,
        new THREE.ConeGeometry(0.62, 0.25, 5),
        kit.eyeDark[1],
        0,
        2.08,
        0,
      );
      calyx.rotation.y = 0.4;
      fruit.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(fruit);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    const fruit = new THREE.IcosahedronGeometry(0.56, 1);
    if (frameId === "board") {
      // A rail each side of the board, a head of garlic at each corner
      const dark = standard(0x7a_4a_22, { roughness: 0.75 });
      for (const inset of [0.06, 0.94]) {
        const r = tile - BAND * inset;
        for (let s = 0; s < 4; s++) {
          const rail = part(
            frame,
            new THREE.BoxGeometry(r * 2 + 0.2, 0.2, 0.2),
            dark,
          );
          rail.position.set(
            s % 2 ? (s === 1 ? r : -r) : 0,
            0.1,
            s % 2 ? 0 : s === 0 ? r : -r,
          );
          rail.rotation.y = s % 2 ? Math.PI / 2 : 0;
        }
      }
      const white = standard(0xf6_f0_e2, { roughness: 0.6 });
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.SphereGeometry(0.8, 14, 10),
          white,
          x,
          0.6,
          z,
        ).scale.y = 0.8;
        part(frame, new THREE.ConeGeometry(0.2, 0.6, 6), white, x, 1.4, z);
      }
    } else if (frameId === "tomatoes") {
      // Tomatoes on the vine all round, a basil leaf between each
      for (const [i, p] of bandRing(size, 1.5, 0.5).entries()) {
        part(frame, fruit, red, p.x, 0.5, p.z).rotation.y = i;
        part(
          frame,
          new THREE.ConeGeometry(0.26, 0.16, 5),
          green,
          p.x,
          1.06,
          p.z,
        );
      }
      const leafShape = new THREE.SphereGeometry(0.42, 8, 6);
      for (const p of bandRing(size, 1.5, 0.5, 0.5)) {
        const one = part(frame, leafShape, green, p.x, 0.12, p.z);
        one.scale.set(1.5, 0.25, 0.8);
        one.rotation.y = p.x * 0.7 + p.z;
      }
    } else {
      // Gingham is the painting; a tomato at each corner
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.SphereGeometry(0.95, 16, 12),
          red,
          x,
          0.8,
          z,
        ).scale.y = 0.85;
        part(frame, new THREE.ConeGeometry(0.4, 0.2, 5), green, x, 1.66, z);
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: sliceTop + 1.2 * u,
      eyePiece: () => ({ picture: PEPPERONI, colour: 4, shape: 0 }),
      recolour(p) {
        cloth.color.setHex(p.cloth);
        cheese.color.setHex(p.cheese);
        sauce.color.setHex(p.sauce);
        trim.color.setHex(p.trim);
      },
    });
  },
};

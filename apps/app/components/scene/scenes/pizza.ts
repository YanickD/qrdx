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
 * Pizza: a large pizza propped up on its wooden peel so it faces the view,
 * pepperoni, basil, mushrooms and olives on melted cheese, one slice lifted
 * clear on strings of cheese; tomatoes, olives and basil strewn on a checked
 * cloth; a shaker of chilli flakes, a bowl of olives and a cutter beside it.
 * At each finder eye a square of pepperoni round a tomato.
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
/** How far the pizza leans back from upright towards the view, from lying flat. */
const TILT = (42 * Math.PI) / 180;

function pieceTexture() {
  let seed = 5;
  const random = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  return atlasTexture([
    // A slice of pepperoni: a cupped round, a darker rim, flecks of fat
    (context, { grey }) => {
      const shade = context.createRadialGradient(-14, -16, 6, 0, 0, 58);
      shade.addColorStop(0, grey(236));
      shade.addColorStop(0.7, grey(196));
      shade.addColorStop(1, grey(120));
      context.fillStyle = shade;
      context.beginPath();
      context.arc(0, 0, 58, 0, 7);
      context.fill();
      context.strokeStyle = grey(255, 0.5);
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, 0, 52, 3.4, 5.2);
      context.stroke();
      for (let k = 0; k < 16; k++) {
        const a = random() * 7;
        const d = Math.sqrt(random()) * 44;
        context.fillStyle = random() < 0.6 ? grey(255, 0.4) : grey(130, 0.35);
        context.beginPath();
        context.arc(Math.cos(a) * d, Math.sin(a) * d, 2 + random() * 4, 0, 7);
        context.fill();
      }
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

/** Melted cheese: blotches of cream and gold, browned spots, sauce showing through (tinted by the cheese). */
function cheeseTexture(rand: () => number) {
  const texture = paintTexture(512, 512, (context) => {
    context.fillStyle = "#f6f0e0";
    context.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 10 + rand() * 38;
      const pick = rand();
      const glow = context.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(
        0,
        pick < 0.5
          ? "rgba(255,255,255,0.75)"
          : pick < 0.8
            ? "rgba(214,150,60,0.45)"
            : "rgba(190,60,30,0.5)",
      );
      glow.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = glow;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Browned blisters
    for (let i = 0; i < 90; i++) {
      context.fillStyle = `rgba(140,80,30,${0.2 + rand() * 0.3})`;
      context.beginPath();
      context.ellipse(
        rand() * 512,
        rand() * 512,
        3 + rand() * 9,
        2 + rand() * 6,
        rand() * 3,
        0,
        7,
      );
      context.fill();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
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
        domeShape(0.1, 4),
        domeShape(0.42, 5),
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
    const crust = standard(0xd8_9a_48, { roughness: 0.85 });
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
    const centre = new THREE.Vector3(
      -Math.cos(FRONT) * 1.5 * u,
      (R * Math.sin(TILT) + 2.3) * u,
      -Math.sin(FRONT) * 1.5 * u,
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
    // The peel and its handle, the legs that prop it
    part(
      pie,
      new THREE.CylinderGeometry(13.3 * u, 13.3 * u, 0.4 * u, 56),
      wood,
      0,
      -0.5 * u,
      0,
    );
    part(
      pie,
      new THREE.BoxGeometry(9 * u, 0.4 * u, 2.6 * u),
      wood,
      17 * u,
      -0.5 * u,
      0,
    );
    for (const x of [-6, 6]) {
      const top = onPie(x, 5, -0.6);
      const foot = new THREE.Vector3(
        top.x - Math.cos(FRONT) * 5 * u,
        0,
        top.z - Math.sin(FRONT) * 5 * u,
      );
      const leg = part(
        body,
        new THREE.CylinderGeometry(0.4 * u, 0.4 * u, top.distanceTo(foot), 10),
        wood,
      );
      leg.position.lerpVectors(top, foot, 0.5);
      leg.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        top.clone().sub(foot).normalize(),
      );
    }
    // Crust, sauce, cheese
    part(
      pie,
      new THREE.CylinderGeometry(R * u, R * u, 0.5 * u, 56),
      crust,
      0,
      0,
      0,
    );
    const rim = part(
      pie,
      new THREE.TorusGeometry(R * u, 1.0 * u, 10, 56),
      crust,
      0,
      0.3 * u,
      0,
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.z = 0.62;
    part(
      pie,
      new THREE.CylinderGeometry(11.2 * u, 11.2 * u, 0.12 * u, 56),
      sauce,
      0,
      0.3 * u,
      0,
    );
    part(
      pie,
      new THREE.CylinderGeometry(10.7 * u, 10.7 * u, 0.14 * u, 56),
      [sauce, cheese, sauce],
      0,
      0.38 * u,
      0,
    );
    // Where a slice was cut: the peel shows; the slice hangs above it on cheese
    const cut = Math.atan2(-0.5, -0.85);
    const wide = 0.74;
    part(
      pie,
      new THREE.CylinderGeometry(
        12.9 * u,
        12.9 * u,
        0.2 * u,
        10,
        1,
        false,
        cut - wide / 2,
        wide,
      ),
      wood,
      0,
      0.42 * u,
      0,
    );
    const lifted = new THREE.Group();
    const away = new THREE.Vector3(
      Math.sin(cut) * 3 * u,
      6.4 * u,
      Math.cos(cut) * 3 * u,
    );
    lifted.position.copy(away);
    pie.add(lifted);
    part(
      lifted,
      new THREE.CylinderGeometry(
        R * u,
        R * u,
        0.5 * u,
        10,
        1,
        false,
        cut - wide / 2,
        wide,
      ),
      crust,
    );
    part(
      lifted,
      new THREE.CylinderGeometry(
        10.7 * u,
        10.7 * u,
        0.16 * u,
        10,
        1,
        false,
        cut - wide / 2,
        wide,
      ),
      [sauce, cheese, sauce],
      0,
      0.36 * u,
      0,
    );
    const strand = standard(0xf8_e6_a8, { roughness: 0.4 });
    for (let k = 0; k < 11; k++) {
      const a =
        cut + (k % 2 ? -1 : 1) * (wide / 2) * (0.5 + ((k * 0.37) % 0.5));
      const r = (2 + ((k * 2.7) % 8)) * u;
      const from = new THREE.Vector3(Math.sin(a) * r, 0.4 * u, Math.cos(a) * r);
      const to = from.clone().add(away);
      const pull = part(
        pie,
        new THREE.CylinderGeometry(0.1 * u, 0.32 * u, from.distanceTo(to), 6),
        strand,
      );
      pull.position.lerpVectors(from, to, 0.5);
      pull.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        to.clone().sub(from).normalize(),
      );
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
      const inCut =
        Math.abs(
          ((Math.atan2(x, z) - cut + Math.PI * 3) % (Math.PI * 2)) - Math.PI,
        ) <
        wide / 2;
      const local = new THREE.Vector3(
        x * u,
        (shape === 1 ? 0.6 : 0.52) * u,
        z * u,
      );
      if (inCut) local.add(away);
      pie.updateMatrix();
      put(
        true,
        local.applyMatrix4(pie.matrix),
        lean,
        across * u,
        picture,
        colour,
        {
          shape,
        },
      );
    };
    const bigOnes = 46;
    for (let i = 0; i < bigOnes; i++) {
      const r = 9.6 * Math.sqrt((i + 0.6) / bigOnes);
      const a = i * 2.399_96;
      const kind = i % 5;
      if (kind === 3) {
        top(Math.sin(a) * r, Math.cos(a) * r, 3, BASIL, 1, 2);
      } else if (kind === 4) {
        top(Math.sin(a) * r, Math.cos(a) * r, 2.3, MUSHROOM, 3, 0);
      } else {
        top(
          Math.sin(a) * r,
          Math.cos(a) * r,
          2.6 + rand() * 0.3,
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
    const small = Math.min(1.1, Math.sqrt((280 * 0.4) / rings));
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
      top: (R * Math.sin(TILT) * 2 + 2.3 + 6.5) * u,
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

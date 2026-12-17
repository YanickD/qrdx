import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  bandRails,
  fillFloor,
  innerLine,
  type Picture,
  starPicture,
  turned,
  UNIT,
} from "./festive-bits";
import { paintTexture } from "./parts";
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
import type { SceneDefinition } from "./types";

/**
 * Eid: a tower of three brass lanterns with coloured glass, one on another,
 * under a pointed dome and a crescent; four slender posts round it, each
 * with a small lantern, and strings of stars, crescents and little lanterns
 * between them; a stepped plinth laid with star tiles; a tray of dates with
 * a coffee pot, a stand of sweets, a low table with a lantern. At each
 * finder eye a small dome inside a square of stars. No figures.
 *
 * At an angle the tower is free of the code. Every star, crescent, little
 * lantern and date has a second pose flat inside one dark module and flies
 * there as the scene turns to face you (piece-kit.ts).
 */

interface EidPalette extends KitPalette {
  /** The floor's tint (light) */
  floor: number;
  /** The lanterns' glass, bright */
  glass: number[];
  metal: number;
  stone: number;
  trim: number;
}

const PALETTES: Record<string, EidPalette> = {
  mixed: {
    darks: [0x0e_3a_4a, 0x14_24_6a, 0x4a_14_6a, 0x0e_4a_30, 0x6a_24_08],
    pales: [0xd0_f0_e8, 0xd8_e0_ff, 0xf6_ec_c0],
    lights: [0xa8_e0_d4, 0xf6_d8_8a, 0xb8_c8_f6, 0xe0_c8_f6],
    glass: [0x1e_b4_a0, 0x3a_7a_f0, 0xb0_5a_f0, 0x3a_c4_6a, 0xf0_a0_20],
    floor: 0xfb_fa_f4,
    metal: 0xd8_a8_4a,
    stone: 0xf4_ef_e6,
    trim: 0x0e_5a_6a,
  },
  emerald: {
    darks: [0x0e_4a_30, 0x0e_3a_4a, 0x1a_4a_1a, 0x0a_44_38, 0x2a_4a_10],
    pales: [0xd0_f4_e0, 0xe4_f4_c8, 0xd0_f0_e8],
    lights: [0xa8_e4_c4, 0xf6_d8_8a, 0xc8_ec_a8, 0xa8_e0_d4],
    glass: [0x28_b4_5a, 0x1e_b4_a0, 0x6a_c8_3a, 0x1e_9a_6a, 0xa0_d8_4a],
    floor: 0xf6_fb_f4,
    metal: 0xd8_a8_4a,
    stone: 0xf0_f2_e8,
    trim: 0x0e_6a_44,
  },
  sapphire: {
    darks: [0x14_24_6a, 0x0e_3a_5a, 0x1a_1a_5a, 0x10_30_5a, 0x2a_1c_6a],
    pales: [0xd8_e0_ff, 0xd0_ec_ff, 0xe4_dc_ff],
    lights: [0xb8_c8_f6, 0xf6_d8_8a, 0xa8_d8_f6, 0xd0_c8_f8],
    glass: [0x3a_7a_f0, 0x1e_9a_e0, 0x5a_5a_f0, 0x28_b4_d8, 0x8a_a8_f8],
    floor: 0xf6_f8_fd,
    metal: 0xd4_b0_5a,
    stone: 0xee_f0_f4,
    trim: 0x1a_3a_9a,
  },
  amethyst: {
    darks: [0x4a_14_6a, 0x3a_1a_7a, 0x6a_10_60, 0x2a_1c_6a, 0x5a_1a_50],
    pales: [0xe8_d8_ff, 0xff_d8_f0, 0xd8_dc_ff],
    lights: [0xd8_c0_f6, 0xf6_d8_8a, 0xf6_b8_e0, 0xc0_c4_f8],
    glass: [0xb0_5a_f0, 0x8a_3a_d8, 0xd0_4a_b8, 0x6a_5a_f0, 0xd8_a0_f8],
    floor: 0xfa_f6_fe,
    metal: 0xd8_a8_4a,
    stone: 0xf2_ee_f4,
    trim: 0x6a_2a_b8,
  },
  rose: {
    darks: [0x6a_10_30, 0x7a_10_48, 0x5a_14_20, 0x6a_24_08, 0x4a_10_40],
    pales: [0xff_d8_dc, 0xff_e4_d0, 0xff_d0_e4],
    lights: [0xf8_b8_c0, 0xf6_d8_8a, 0xf8_c8_a8, 0xf6_b8_d8],
    glass: [0xe8_3a_5a, 0xf0_6a_9a, 0xd8_2a_3a, 0xf0_8a_4a, 0xf8_a0_b8],
    floor: 0xff_f8_f6,
    metal: 0xe0_a0_80,
    stone: 0xf6_ee_ea,
    trim: 0xa8_1e_4a,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    glass: [0xf2_c1_4e, 0xee_dc_a8, 0xc8_9a_3a, 0xf6_d8_8a, 0xe6_c8_70],
    floor: 0xfa_f8_f4,
    metal: 0xd6_b0_5a,
    stone: 0xf2_f0_ec,
    trim: 0x1e_1b_1c,
  },
};

const STAR = 0;
const CRESCENT = 1;
const LANTERN = 2;
const DATE = 3;
/** The glass's glow and the lanterns' halos, by light. */
const GLOW: Record<LightId, number> = { day: 0.3, golden: 0.7, night: 1.5 };
const HALO: Record<LightId, number> = { day: 0.12, golden: 0.24, night: 0.36 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.6, 13.8, 3.4],
  [0.6, 13.8, 3.2],
  [0.02, 14.8, 2.6],
] as const;

/** A crescent moon with a small star between its horns. */
const crescent: Picture = (context, { ball, grey }) => {
  const shade = context.createLinearGradient(-50, -50, 40, 50);
  shade.addColorStop(0, grey(250));
  shade.addColorStop(1, grey(170));
  context.fillStyle = shade;
  context.beginPath();
  context.arc(-4, 0, 57, 0, 7);
  context.fill();
  context.globalCompositeOperation = "destination-out";
  context.beginPath();
  context.arc(18, -6, 44, 0, 7);
  context.fill();
  context.globalCompositeOperation = "source-over";
  ball(28, -8, 12, 236);
};

/** A little lantern from the side: a ring to hang by, a pointed cap, a windowed body, a foot. */
const lantern: Picture = (context, { grey }) => {
  context.strokeStyle = grey(200);
  context.lineWidth = 6;
  context.beginPath();
  context.arc(0, -52, 7, 0, 7);
  context.stroke();
  context.fillStyle = grey(170);
  context.beginPath();
  context.moveTo(0, -48);
  context.bezierCurveTo(8, -40, 34, -34, 36, -22);
  context.lineTo(-36, -22);
  context.bezierCurveTo(-34, -34, -8, -40, 0, -48);
  context.fill();
  context.fillStyle = grey(140);
  context.beginPath();
  context.moveTo(-34, -22);
  context.lineTo(34, -22);
  context.lineTo(26, 40);
  context.lineTo(-26, 40);
  context.fill();
  // Its windows, lit
  context.fillStyle = grey(250);
  for (const x of [-20, 0, 20]) {
    context.beginPath();
    context.moveTo(x - 7, 32);
    context.lineTo(x - 7, -6);
    context.quadraticCurveTo(x, -18, x + 7, -6);
    context.lineTo(x + 7, 32);
    context.fill();
  }
  context.fillStyle = grey(190);
  context.fillRect(-32, 40, 64, 10);
  context.fillRect(-14, 50, 28, 8);
};

/** A date: a glossy oval with a few wrinkles. */
const date: Picture = (context, { grey }) => {
  const shade = context.createRadialGradient(-12, -20, 4, 0, 0, 60);
  shade.addColorStop(0, grey(240));
  shade.addColorStop(0.5, grey(196));
  shade.addColorStop(1, grey(120));
  context.fillStyle = shade;
  context.beginPath();
  context.ellipse(0, 0, 40, 59, 0, 0, 7);
  context.fill();
  context.strokeStyle = grey(110, 0.6);
  context.lineWidth = 2.5;
  for (const x of [-16, 2, 18]) {
    context.beginPath();
    context.moveTo(x, -40);
    context.quadraticCurveTo(x + 8, 0, x - 2, 42);
    context.stroke();
  }
  context.fillStyle = grey(255, 0.55);
  context.beginPath();
  context.ellipse(-14, -26, 8, 16, 0.3, 0, 7);
  context.fill();
};

/** An eight-pointed star of two squares, drawn as a path about (x, y). */
function star8(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
) {
  context.beginPath();
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const d = k % 2 === 0 ? r : r * 0.765;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    if (k === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
}

/** The lanterns' fretwork over their glass: a star in a frame on every side (tinted by the glass). */
function fretTexture() {
  const texture = paintTexture(128, 128, (context) => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 128, 128);
    context.strokeStyle = "#3a2608";
    context.lineWidth = 7;
    context.strokeRect(6, 6, 116, 116);
    star8(context, 64, 64, 40);
    context.stroke();
    context.lineWidth = 5;
    for (const [x, y] of [
      [6, 6],
      [122, 6],
      [6, 122],
      [122, 122],
    ] as const) {
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(64 + (x - 64) * 0.52, 64 + (y - 64) * 0.52);
      context.stroke();
    }
    context.beginPath();
    context.arc(64, 64, 14, 0, 7);
    context.stroke();
  });
  texture.repeat.set(6, 2);
  return texture;
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  stars: { ground: "#0e3a4a", line: "#e8b84a" },
  arches: { ground: "#fbf3e2", line: "#0e5a6a" },
  lanterns: { ground: "#14204a", line: "#e8b84a" },
};

/** A pale lattice of stars over the whole tile, the tower's light at its middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    context.fillStyle = "#fffefb";
    context.fillRect(0, 0, px, px);
    const glow = context.createRadialGradient(
      px / 2,
      px / 2,
      0,
      px / 2,
      px / 2,
      px * 0.4,
    );
    glow.addColorStop(0, "rgba(255,210,120,0.3)");
    glow.addColorStop(0.5, "rgba(255,228,176,0.14)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, px, px);
    // Stars on a square grid, joined by pale lines: a tiled floor
    const step = UNIT * 5;
    const from = px / 2 - Math.ceil(px / 2 / step) * step;
    context.lineWidth = 2;
    for (let x = from; x <= px; x += step) {
      for (let y = from; y <= px; y += step) {
        context.strokeStyle = "rgba(30,140,150,0.2)";
        star8(context, x, y, step * 0.3);
        context.stroke();
        context.fillStyle = "rgba(214,160,60,0.13)";
        star8(context, x, y, step * 0.16);
        context.fill();
        context.strokeStyle = "rgba(214,160,60,0.24)";
        star8(context, x + step / 2, y + step / 2, step * 0.13);
        context.stroke();
        context.strokeStyle = "rgba(30,140,150,0.12)";
        context.beginPath();
        context.moveTo(x + step * 0.3, y);
        context.lineTo(x + step * 0.7, y);
        context.moveTo(x, y + step * 0.3);
        context.lineTo(x, y + step * 0.7);
        context.stroke();
      }
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.stars as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "arches") {
        // A row of pointed arches in three deep colours, gold round each
        const colours = ["#0e5a6a", "#4a2a8a", "#8a3a1a"];
        const step = UNIT * 1.75;
        for (let x = step * 0.1, k = 0; x < length; x += step, k++) {
          context.fillStyle = colours[k % colours.length] as string;
          context.strokeStyle = "#d8a84a";
          context.lineWidth = 3;
          context.beginPath();
          context.moveTo(x, width * 0.92);
          context.lineTo(x, width * 0.5);
          context.quadraticCurveTo(
            x + step * 0.02,
            width * 0.22,
            x + step * 0.4,
            width * 0.1,
          );
          context.quadraticCurveTo(
            x + step * 0.78,
            width * 0.22,
            x + step * 0.8,
            width * 0.5,
          );
          context.lineTo(x + step * 0.8, width * 0.92);
          context.closePath();
          context.fill();
          context.stroke();
        }
      } else if (frameId === "lanterns") {
        // A night sky under the lanterns: small gold stars, a line each side
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.06, length, 3);
        context.fillRect(0, width * 0.94 - 3, length, 3);
        for (let x = UNIT * 0.4, k = 0; x < length; x += UNIT * 0.8, k++) {
          context.beginPath();
          context.arc(
            x,
            width * (k % 2 ? 0.2 : 0.8),
            UNIT * (0.05 + (k % 3) * 0.02),
            0,
            7,
          );
          context.fill();
        }
      } else {
        // Gold stars of two squares, one after another, a small star between
        context.strokeStyle = art.line;
        context.fillStyle = art.line;
        context.lineWidth = 3;
        context.fillRect(0, width * 0.06, length, 3);
        context.fillRect(0, width * 0.94 - 3, length, 3);
        const step = UNIT * 1.5;
        for (let x = step / 2; x < length; x += step) {
          star8(context, x, width / 2, width * 0.3);
          context.stroke();
          star8(context, x, width / 2, width * 0.12);
          context.fill();
          star8(context, x + step / 2, width / 2, width * 0.07);
          context.fill();
        }
      }
    });
    innerLine(context, px, at, size, art.line);
  });
}

export const eid: SceneDefinition = {
  id: "eid",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_ee_d8, intensity: 2.1 },
  hemisphere: { sky: 0xe0_e4_f4, bounce: 0xff_ea_d0, intensity: 0.5 },
  ground: 0xfb_fa_f4,
  snow: 0,
  hero: {
    ao: { intensity: 0.7, radius: 0.6 },
    environment: 0.46,
    exposure: 1,
    light: { sunAngled: 2.1, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.45, radius: 0.3, threshold: 1.9 },
    snowfall: 0,
  },
  build(context) {
    const frameId = context.choice?.frame ?? "stars";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.9,
    });
    const kit = createPieceKit<EidPalette>(context, {
      id: "eid",
      atlas: atlasTexture([starPicture(8, 0.72), crescent, lantern, date]),
      pictures: 4,
      shapes: [
        reliefShape((x, y) => 0.05 - 0.14 * (x * x + y * y), 3),
        domeShape(0.36, 5),
      ],
      lift: 3.3,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.6,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.9 },
    });
    const { body, half, part, put, rand, size } = kit;
    // The tower and all round it, a little larger than the kit's measure
    const u = kit.u * 1.18;

    // ---- Materials
    const metal = brass();
    (metal as THREE.Material).side = THREE.DoubleSide;
    const fret = fretTexture();
    const glass = Array.from({ length: 5 }, () =>
      standard(0x1e_b4_a0, {
        map: fret,
        emissive: 0x1e_b4_a0,
        emissiveMap: fret,
        emissiveIntensity: 0.3,
        roughness: 0.3,
      }),
    );
    const stone = standard(0xf4_ef_e6, { roughness: 0.8 });
    const dark = standard(0x4a_24_10, { roughness: 0.4 });
    const cream = standard(0xf4_e6_c4, { roughness: 0.7 });
    const green = standard(0x8a_b0_5a, { roughness: 0.7 });
    const side = standard(0xf4_ee_e4, { roughness: 0.95 });
    const trim = standard(0x0e_5a_6a, { roughness: 0.6 });

    /** A six-sided lantern standing at `y`: rings, glass, bars. Lengths times `s`. */
    const fanoos = (
      to: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      r: number,
      h: number,
      pane: THREE.Material,
      s: number,
    ) => {
      const ring = new THREE.CylinderGeometry(
        r * 1.1 * s,
        r * 1.1 * s,
        0.3 * s,
        6,
      );
      part(to, ring, metal, x, (y + 0.15) * s, z);
      part(to, ring, metal, x, (y + h + 0.45) * s, z);
      part(
        to,
        new THREE.CylinderGeometry(r * 0.94 * s, r * 0.94 * s, h * s, 6),
        pane,
        x,
        (y + 0.3 + h / 2) * s,
        z,
      ).castShadow = false;
      const bar = new THREE.BoxGeometry(0.2 * s, h * s, 0.2 * s);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        part(
          to,
          bar,
          metal,
          x + Math.sin(a) * r * 0.98 * s,
          (y + 0.3 + h / 2) * s,
          z + Math.cos(a) * r * 0.98 * s,
        ).rotation.y = a;
      }
    };

    // ---- The plinth: two eight-sided steps
    part(
      body,
      new THREE.CylinderGeometry(7.7 * u, 7.9 * u, 0.9 * u, 8),
      stone,
      0,
      0.45 * u,
      0,
    );
    part(
      body,
      new THREE.CylinderGeometry(5.6 * u, 5.8 * u, 0.9 * u, 8),
      stone,
      0,
      1.35 * u,
      0,
    );

    // ---- The tower: three lanterns, a pointed dome, a crescent
    const lamps: number[] = [];
    fanoos(body, 0, 1.8, 0, 3.3, 5, glass[0] as THREE.Material, u);
    turned(
      kit,
      body,
      metal,
      [
        [3.7, 0],
        [3.75, 0.2],
        [2.9, 0.9],
        [2.8, 1.1],
      ],
      7.4,
      6,
      u,
    );
    fanoos(body, 0, 8.5, 0, 2.5, 4, glass[1] as THREE.Material, u);
    turned(
      kit,
      body,
      metal,
      [
        [2.85, 0],
        [2.9, 0.2],
        [2.15, 0.8],
        [2.05, 1.0],
      ],
      13.1,
      6,
      u,
    );
    fanoos(body, 0, 14.1, 0, 1.8, 3, glass[2] as THREE.Material, u);
    lamps.push(0, 4.6 * u, 0, 0, 10.8 * u, 0, 0, 15.9 * u, 0);
    turned(
      kit,
      body,
      metal,
      [
        [2.1, 0],
        [2.3, 0.5],
        [2.1, 1.2],
        [1.4, 2.0],
        [0.6, 2.7],
        [0.2, 3.3],
        [0.16, 4.0],
        [0, 4.0],
      ],
      17.7,
      24,
      u,
    );
    {
      const moon = new THREE.Shape();
      moon.absarc(0, 0, 1, 0.9005, Math.PI * 2 - 0.9005, false);
      moon.absarc(0.38, 0, 0.82, Math.PI * 2 - 1.2724, 1.2724, true);
      const geometry = new THREE.ExtrudeGeometry(moon, {
        depth: 0.22,
        bevelEnabled: false,
      });
      geometry.translate(0, 0, -0.11);
      // Horns up
      geometry.rotateZ(Math.PI / 2);
      geometry.scale(1.7 * u, 1.7 * u, 1.7 * u);
      const finial = part(body, geometry, metal, 0, 23.2 * u, 0);
      finial.rotation.y = Math.PI / 2 - FRONT;
    }

    // ---- Four posts with small lanterns, and strings of pieces between them and the tower
    const towards = new THREE.Vector3(Math.cos(FRONT), 0.3, Math.sin(FRONT));
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const cord = standard(0x8a_6a_2a, { roughness: 0.6 });
    /** A string from `a` to `b`, sagging by `sag`, with `count` pieces hung along it */
    const string = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      sag: number,
      count: number,
      across: number,
    ) => {
      const middle = a.clone().lerp(b, 0.5);
      middle.y -= sag;
      const curve = new THREE.QuadraticBezierCurve3(a, middle, b);
      part(body, new THREE.TubeGeometry(curve, 16, 0.05 * u, 5), cord);
      for (let j = 0; j < count; j++) {
        curve.getPoint((j + 1) / (count + 1), point);
        point.y -= across * 0.62;
        normal
          .set(point.x, 0, point.z)
          .normalize()
          .multiplyScalar(0.35)
          .add(towards);
        const picture = [STAR, CRESCENT, LANTERN][j % 3] as number;
        put(true, point, normal, across, picture, (j + count) % 5, {
          shape: 0,
          spin: picture === STAR ? rand() * 6 : 0,
        });
      }
    };
    const posts: THREE.Vector3[] = [];
    for (let k = 0; k < 4; k++) {
      const a = FRONT + Math.PI / 4 + (k * Math.PI) / 2;
      const x = Math.cos(a) * 9.4 * u;
      const z = Math.sin(a) * 9.4 * u;
      part(
        body,
        new THREE.CylinderGeometry(0.9 * u, 1.1 * u, 0.3 * u, 16),
        metal,
        x,
        0.15 * u,
        z,
      );
      part(
        body,
        new THREE.CylinderGeometry(0.14 * u, 0.2 * u, 9.6 * u, 10),
        metal,
        x,
        4.8 * u,
        z,
      );
      fanoos(
        body,
        x,
        9.6,
        z,
        0.85,
        1.5,
        glass[(k + 1) % 5] as THREE.Material,
        u,
      );
      part(
        body,
        new THREE.ConeGeometry(1.0 * u, 1.1 * u, 6),
        metal,
        x,
        12.25 * u,
        z,
      );
      part(
        body,
        new THREE.SphereGeometry(0.22 * u, 8, 6),
        metal,
        x,
        12.95 * u,
        z,
      );
      lamps.push(x, 10.6 * u, z);
      posts.push(new THREE.Vector3(x, 9.5 * u, z));
    }
    for (const [k, post] of posts.entries()) {
      const a = FRONT + Math.PI / 4 + (k * Math.PI) / 2;
      string(
        new THREE.Vector3(
          Math.cos(a) * 2.6 * u,
          13.4 * u,
          Math.sin(a) * 2.6 * u,
        ),
        post,
        1.6 * u,
        6,
        1.5 * u,
      );
      string(post, posts[(k + 1) % 4] as THREE.Vector3, 2.4 * u, 7, 1.4 * u);
    }
    const lit = halos(lamps, 6 * u, 0xff_c8_70);
    body.add(lit.points);

    // ---- Star tiles on the plinth's two steps
    const up = new THREE.Vector3(0, 1, 0);
    for (const [r, y, count, across] of [
      [6.7, 0.92, 14, 1.6],
      [4.65, 1.82, 10, 1.45],
    ] as const) {
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2;
        point.set(Math.cos(a) * r * u, y * u, Math.sin(a) * r * u);
        put(true, point, up, across * u, STAR, k % 5, { shape: 0, spin: a });
      }
    }

    // ---- Stars, crescents, lanterns and dates over the floor
    fillFloor(kit, PROPS, 8.6 * u, 1.9 * u, (x, z, across) => {
      const pick = rand();
      const picture =
        pick < 0.46
          ? STAR
          : pick < 0.64
            ? CRESCENT
            : pick < 0.8
              ? LANTERN
              : DATE;
      point.set(x, picture === DATE ? 0.1 : 0.06, z);
      normal.set((rand() - 0.5) * 0.16, 1, (rand() - 0.5) * 0.16);
      put(
        true,
        point,
        picture === DATE ? up : normal,
        across * (picture === DATE ? 0.9 : 1.08),
        picture,
        picture === DATE ? 4 : Math.floor(rand() * 4),
        { shape: picture === DATE ? 1 : 0 },
      );
    });

    // ---- Glossy beads on the plinth's steps and the tower's first ledge
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      const [y, r] = (
        [
          [0.9, 7.3],
          [1.8, 5.3],
          [8.4, 3.2],
        ] as const
      )[i % 3] as readonly [number, number];
      return new THREE.Vector3(
        Math.cos(a) * r * u,
        y * u + radius,
        Math.sin(a) * r * u,
      );
    });

    // ---- Beside it: dates and a coffee pot, a stand of sweets, a lantern on a low table
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(2.7, 2.4, 0.16, 32),
        metal,
        0,
        0.08,
        0,
      );
      const fruit = new THREE.SphereGeometry(0.42, 10, 8);
      for (let k = 0; k < 14; k++) {
        const top = k > 9;
        const a = k * 2.4;
        const one = part(
          set,
          fruit,
          dark,
          -0.9 + Math.cos(a) * (top ? 0.4 : 1.0),
          top ? 0.92 : 0.46,
          Math.sin(a) * (top ? 0.4 : 1.0),
        );
        one.scale.set(1.5, 0.9, 0.9);
        one.rotation.y = a;
      }
      turned(
        kit,
        set,
        metal,
        [
          [0, 0],
          [0.9, 0],
          [1.0, 0.2],
          [0.62, 1.2],
          [0.5, 1.9],
          [0.8, 2.6],
          [0.86, 2.8],
          [0.5, 3.2],
          [0.14, 3.6],
          [0.12, 3.9],
          [0, 4.0],
        ],
        0.16,
        20,
        1,
      ).position.set(1.5, 0, 0.2);
      const spout = part(
        set,
        new THREE.ConeGeometry(0.34, 1.5, 10),
        metal,
        2.5,
        2.7,
        0.2,
      );
      spout.rotation.z = -1.05;
      const grip = part(
        set,
        new THREE.TorusGeometry(0.62, 0.09, 6, 14, Math.PI),
        metal,
        0.72,
        2.0,
        0.2,
      );
      grip.rotation.z = Math.PI / 2;
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      turned(
        kit,
        set,
        metal,
        [
          [0, 0],
          [1.5, 0],
          [1.6, 0.2],
          [0.4, 0.55],
          [0.32, 1.5],
          [2.5, 1.9],
          [2.6, 2.1],
          [0, 2.1],
        ],
        0,
        28,
        1,
      );
      const ball = new THREE.SphereGeometry(0.56, 12, 8);
      for (let k = 0; k < 13; k++) {
        const tier = k < 7 ? 0 : k < 11 ? 1 : 2;
        const a = k * (tier ? 1.7 : 0.9);
        const r = [1.55, 0.85, 0.3][tier] as number;
        part(
          set,
          ball,
          k % 3 === 1 ? green : cream,
          Math.cos(a) * r,
          2.5 + tier * 0.72,
          Math.sin(a) * r,
        ).scale.y = 0.8;
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.3, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(1.9, 1.9, 0.26, 8),
        stone,
        0,
        1.3,
        0,
      );
      for (let k = 0; k < 4; k++) {
        const a = k * (Math.PI / 2) + 0.4;
        part(
          set,
          new THREE.CylinderGeometry(0.14, 0.1, 1.2, 8),
          metal,
          Math.cos(a) * 1.4,
          0.6,
          Math.sin(a) * 1.4,
        );
      }
      fanoos(set, 0, 1.43, 0, 0.9, 1.7, glass[4] as THREE.Material, 1);
      part(set, new THREE.ConeGeometry(1.05, 1.0, 6), metal, 0, 4.23, 0);
      part(set, new THREE.TorusGeometry(0.3, 0.06, 6, 14), metal, 0, 4.95, 0);
    }

    // ---- The finder eyes: a small pointed dome inside each square of stars
    for (const eye of kit.eyes) {
      const one = new THREE.Group();
      part(
        one,
        new THREE.CylinderGeometry(1.46, 1.46, 0.3, 8),
        kit.eyeDark[1],
        0,
        0.15,
        0,
      );
      turned(
        kit,
        one,
        kit.eyeDark[0],
        [
          [1.2, 0],
          [1.32, 0.4],
          [1.1, 1.0],
          [0.5, 1.6],
          [0.12, 2.1],
          [0, 2.5],
        ],
        0.3,
        20,
        1,
      );
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "lanterns") {
      // A row of small lanterns all round, alight
      const box = new THREE.CylinderGeometry(0.4, 0.4, 0.8, 6);
      const cap = new THREE.ConeGeometry(0.52, 0.42, 6);
      for (const [i, p] of bandRing(size, 1.7, 0.5).entries()) {
        const pane = part(
          frame,
          box,
          glass[i % 5] as THREE.Material,
          p.x,
          0.5,
          p.z,
        );
        pane.castShadow = false;
        part(frame, cap, metal, p.x, 1.1, p.z);
        part(
          frame,
          new THREE.CylinderGeometry(0.5, 0.5, 0.1, 6),
          metal,
          p.x,
          0.06,
          p.z,
        );
      }
    } else {
      bandRails(kit, metal);
      for (const [x, z] of bandCorners(size)) {
        part(frame, new THREE.SphereGeometry(0.62, 16, 10), metal, x, 0.5, z);
        part(frame, new THREE.ConeGeometry(0.2, 0.6, 8), metal, x, 1.3, z);
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 25.6 * u,
      eyePiece: (cell) => ({
        picture: STAR,
        colour: (cell.x + cell.y) % 2 ? 1 : 3,
        shape: 0,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        metal.color.setHex(p.metal);
        stone.color.setHex(p.stone);
        trim.color.setHex(p.trim);
        for (const [i, pane] of glass.entries()) {
          const colour = p.glass[i % p.glass.length] as number;
          pane.color.setHex(colour);
          pane.emissive.setHex(colour);
        }
      },
      onLight(light, _time, left) {
        // The band's lanterns stay alight when faced, but low: they are outside the code
        for (const pane of glass) {
          pane.emissiveIntensity = (GLOW[light] ?? 0.3) * (0.3 + 0.7 * left);
        }
        lit.material.opacity = (HALO[light] ?? 0.2) * left;
      },
    });
  },
};

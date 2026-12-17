import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  bandRails,
  fillFloor,
  flameMaterial,
  flameShape,
  innerLine,
  leafPicture,
  type Picture,
  seeded,
  turned,
  UNIT,
} from "./festive-bits";
import {
  ANGLED,
  atlasTexture,
  bandCorners,
  bandRing,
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
 * Halloween: a heap of carved pumpkins lit from inside, grinning at you,
 * under a crooked bare tree with bats about its boughs; fat candles between
 * them, a bubbling cauldron, a pointed hat with a broom and a bowl of
 * sweets. A pale cobweb floor. At each finder eye a pumpkin from above.
 * No figures.
 *
 * At an angle the heap and the tree are free of the code. Every bat in the
 * air and every pumpkin, bat, leaf and sweet on the floor has a second pose
 * flat inside one dark module and flies there as the scene turns to face you
 * (piece-kit.ts).
 */

interface HalloweenPalette extends KitPalette {
  floor: number;
  /** The carved faces' light */
  glow: number;
  /** The pumpkins' skin, bright */
  skin: number;
  trim: number;
}

// darks: pumpkin brown, purple, moss, soot, blood
const PALETTES: Record<string, HalloweenPalette> = {
  mixed: {
    darks: [0x7a_32_08, 0x4a_14_6a, 0x1c_40_14, 0x22_1c_1a, 0x6a_10_10],
    pales: [0xff_e0_b0, 0xe8_d8_ff, 0xe0_f0_c8],
    lights: [0xf8_b8_6a, 0xd8_c0_f6, 0xc8_e4_a0, 0xf6_d8_8a],
    skin: 0xf0_7a_14,
    glow: 0xff_9a_20,
    floor: 0xfb_f6_ec,
    trim: 0x3a_1a_52,
  },
  pumpkin: {
    darks: [0x7a_32_08, 0x6a_24_10, 0x6b_4a_00, 0x70_3c_04, 0x5a_2a_08],
    pales: [0xff_e0_b0, 0xff_f0_c8, 0xff_d8_b8],
    lights: [0xf8_b8_6a, 0xf6_d8_8a, 0xf8_c8_98, 0xf8_e4_a8],
    skin: 0xf0_7a_14,
    glow: 0xff_a8_30,
    floor: 0xff_f8_ea,
    trim: 0x7a_32_08,
  },
  midnight: {
    darks: [0x3a_1a_7a, 0x4a_14_6a, 0x1a_24_6a, 0x5a_1a_50, 0x2a_1a_4a],
    pales: [0xe8_d8_ff, 0xd8_dc_ff, 0xff_d8_f0],
    lights: [0xd8_c0_f6, 0xc0_c4_f8, 0xf6_d8_8a, 0xf6_b8_e0],
    skin: 0x8a_4a_d8,
    glow: 0xc8_a0_ff,
    floor: 0xf8_f6_fe,
    trim: 0x3a_1a_7a,
  },
  moss: {
    darks: [0x1c_40_14, 0x14_40_2a, 0x2a_4a_10, 0x16_30_1c, 0x3a_3a_0a],
    pales: [0xe0_f0_c8, 0xf2_f6_d0, 0xd0_f0_dc],
    lights: [0xc8_e4_a0, 0xb8_e4_c0, 0xf2_e2_8a, 0xe4_f0_b8],
    skin: 0x7a_b0_2a,
    glow: 0xb8_ff_50,
    floor: 0xf8_fb_ee,
    trim: 0x1c_40_14,
  },
  blood: {
    darks: [0x6a_10_10, 0x7a_10_30, 0x5a_10_14, 0x7a_1c_10, 0x4a_10_1c],
    pales: [0xff_d8_d0, 0xff_e0_c8, 0xff_d0_d8],
    lights: [0xf8_b0_a0, 0xf8_b8_c0, 0xf6_c8_4e, 0xf8_c8_b0],
    skin: 0xc8_24_1e,
    glow: 0xff_70_40,
    floor: 0xff_f6_f2,
    trim: 0x6a_10_10,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    skin: 0x34_2e_30,
    glow: 0xff_b0_40,
    floor: 0xfa_f6_ee,
    trim: 0x1e_1b_1c,
  },
};

const GOURD = 0;
const BAT = 1;
const LEAF = 2;
const SWEET = 3;
/** The faces' and flames' glow and the halos, by light. */
const GLOW: Record<LightId, number> = { day: 1.5, golden: 2.8, night: 4.4 };
const HALO: Record<LightId, number> = { day: 0.12, golden: 0.3, night: 0.3 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 13.8, 3.2],
  [0.62, 13.8, 3.2],
  [0.02, 14.6, 3.2],
] as const;
/** The heap: across the view, up, towards the viewer, radius (u), turn of the face, tilt. */
const HEAP = [
  [0, 0, 0, 4.3, 0, 0],
  [-5.6, 0, 1.6, 2.9, 0.3, 0],
  [5.5, 0, 1.4, 2.7, -0.3, 0],
  [-2.6, 0, 5.4, 2.2, 0.12, 0],
  [2.9, 0, 5.2, 2.0, -0.16, 0],
  [-0.4, 6.5, 0.2, 2.5, 0.08, 0.1],
  [-3.6, 4.1, -0.6, 1.9, 0.4, -0.2],
  [3.5, 3.9, -0.8, 1.8, -0.4, 0.2],
  [0.2, 0, 7.4, 1.4, 0, 0],
] as const;
/** The tree's boughs: (across, up, towards) points and how thick, in u. */
const BOUGHS: readonly (readonly [
  number,
  readonly (readonly [number, number, number])[],
])[] = [
  [
    0.8,
    [
      [1.5, 0, -7.5],
      [0.6, 5, -7],
      [1.8, 10, -6.4],
      [0.4, 14.5, -5.6],
      [1, 18, -4.6],
    ],
  ],
  [
    0.42,
    [
      [1.2, 12, -6.2],
      [-2.5, 14.6, -5],
      [-6, 15.4, -3.4],
      [-9, 17.6, -2.4],
    ],
  ],
  [
    0.4,
    [
      [0.8, 15, -5.6],
      [4, 17, -4.4],
      [7.4, 17.4, -2.6],
      [9.6, 19.6, -2],
    ],
  ],
  [
    0.34,
    [
      [1, 18, -4.6],
      [-1.6, 20.5, -2.6],
      [-3.4, 21, 0],
      [-3.6, 19.6, 2],
    ],
  ],
  [
    0.32,
    [
      [1, 18, -4.6],
      [2.6, 21.4, -3.6],
      [5.4, 22.6, -1.6],
      [6.4, 21.4, 0.6],
    ],
  ],
  [
    0.26,
    [
      [-6, 15.4, -3.4],
      [-7, 13.6, -1.6],
      [-7.4, 11.6, -0.6],
    ],
  ],
  [
    0.26,
    [
      [7.4, 17.4, -2.6],
      [8.4, 15.4, -0.8],
      [8.2, 13.4, 0],
    ],
  ],
];

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  web: { ground: "#2c1a44", line: "#e8dcf6" },
  candy: { ground: "#f08a1c", line: "#241a1a" },
  fence: { ground: "#3a4a2a", line: "#1e2a14" },
};

/** A pumpkin from above: fat lobes round a stalk. */
const gourdPicture: Picture = (context, { ball, grey }) => {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ball(Math.cos(a) * 30, Math.sin(a) * 30, 28, 206);
  }
  ball(0, 0, 22, 190);
  context.fillStyle = grey(96);
  context.beginPath();
  context.arc(0, 0, 9, 0, 7);
  context.fill();
};

/** A bat with its wings spread. */
const batPicture: Picture = (context, { grey }) => {
  const shade = context.createLinearGradient(0, -40, 0, 30);
  shade.addColorStop(0, grey(226));
  shade.addColorStop(1, grey(160));
  context.fillStyle = shade;
  for (const s of [-1, 1]) {
    context.beginPath();
    context.moveTo(s * 4, -12);
    context.quadraticCurveTo(s * 30, -46, s * 61, -20);
    context.quadraticCurveTo(s * 52, -4, s * 50, 16);
    context.quadraticCurveTo(s * 40, 0, s * 31, 20);
    context.quadraticCurveTo(s * 22, 4, s * 12, 24);
    context.lineTo(s * 4, 12);
    context.fill();
    context.strokeStyle = grey(120, 0.6);
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(s * 6, -10);
    context.lineTo(s * 50, 14);
    context.moveTo(s * 6, -10);
    context.lineTo(s * 31, 18);
    context.stroke();
  }
  context.fillStyle = grey(130);
  context.beginPath();
  context.ellipse(0, 4, 10, 20, 0, 0, 7);
  context.arc(0, -18, 10, 0, 7);
  context.moveTo(-9, -22);
  context.lineTo(-7, -36);
  context.lineTo(-1, -26);
  context.moveTo(9, -22);
  context.lineTo(7, -36);
  context.lineTo(1, -26);
  context.fill();
};

/** A wrapped sweet: a striped round with a twist of paper each end. */
const sweetPicture: Picture = (context, { ball, grey }) => {
  context.fillStyle = grey(232);
  for (const s of [-1, 1]) {
    context.beginPath();
    context.moveTo(s * 26, 0);
    context.lineTo(s * 60, -24);
    context.lineTo(s * 54, 0);
    context.lineTo(s * 60, 24);
    context.fill();
  }
  ball(0, 0, 32, 200);
  context.strokeStyle = grey(250, 0.75);
  context.lineWidth = 6;
  for (const x of [-14, 2, 18]) {
    context.beginPath();
    context.moveTo(x - 8, -28);
    context.lineTo(x + 2, 28);
    context.stroke();
  }
};

/** A ribbed pumpkin, `r` across the middle. */
function gourdShape(r: number, ribs = 10, squat = 0.8) {
  const geometry = new THREE.SphereGeometry(r, 40, 18);
  const at = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    const z = at.getZ(i);
    const y = at.getY(i);
    const swell = 1 + 0.055 * Math.cos(ribs * Math.atan2(z, x));
    // A dimple at the stalk and underneath
    const dip = 1 - 0.16 * (Math.abs(y) / r) ** 6;
    at.setXYZ(i, x * swell, y * squat * dip, z * swell);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A pale cobweb over the whole tile and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    context.fillStyle = "#fffdf8";
    context.fillRect(0, 0, px, px);
    // The web: spokes from the middle, sagging threads between them
    context.strokeStyle = "rgba(90,70,120,0.13)";
    context.lineWidth = 2.5;
    const spokes = 16;
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2 + 0.2;
      context.beginPath();
      context.moveTo(px / 2, px / 2);
      context.lineTo(px / 2 + Math.cos(a) * px, px / 2 + Math.sin(a) * px);
      context.stroke();
    }
    for (let r = UNIT * 2.2; r < px * 0.75; r += UNIT * 2.2) {
      context.beginPath();
      for (let k = 0; k <= spokes; k++) {
        const a = (k / spokes) * Math.PI * 2 + 0.2;
        const b = a - Math.PI / spokes;
        const x = px / 2 + Math.cos(a) * r;
        const y = px / 2 + Math.sin(a) * r;
        if (k === 0) {
          context.moveTo(x, y);
        } else {
          context.quadraticCurveTo(
            px / 2 + Math.cos(b) * r * 0.9,
            px / 2 + Math.sin(b) * r * 0.9,
            x,
            y,
          );
        }
      }
      context.stroke();
    }
    const art =
      FRAME_ART[frameId] ?? (FRAME_ART.web as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      context.strokeStyle = art.line;
      context.fillStyle = art.line;
      if (frameId === "candy") {
        // Slanted stripes, a dark line each side
        for (let x = -width; x < length; x += UNIT * 0.9) {
          context.beginPath();
          context.moveTo(x, width);
          context.lineTo(x + width * 0.7, 0);
          context.lineTo(x + width * 0.7 + UNIT * 0.42, 0);
          context.lineTo(x + UNIT * 0.42, width);
          context.fill();
        }
      } else if (frameId === "fence") {
        // Dark grass under a fence: blades along the inner edge
        for (let x = 0; x < length; x += UNIT * 0.16) {
          context.beginPath();
          context.moveTo(x, width);
          context.lineTo(
            x + UNIT * 0.06,
            width * (0.55 + 0.3 * ((x * 7.3) % 1)),
          );
          context.lineTo(x + UNIT * 0.12, width);
          context.fill();
        }
      } else {
        // Threads of web looping along a deep purple band
        context.lineWidth = 2;
        context.globalAlpha = 0.8;
        for (let x = 0; x < length; x += UNIT * 1.2) {
          for (const drop of [0.34, 0.6, 0.86]) {
            context.beginPath();
            context.moveTo(x, width * 0.08);
            context.quadraticCurveTo(
              x + UNIT * 0.6,
              width * drop * 1.5,
              x + UNIT * 1.2,
              width * 0.08,
            );
            context.stroke();
          }
          context.beginPath();
          context.moveTo(x, 0);
          context.lineTo(x, width * 0.2);
          context.stroke();
        }
        context.globalAlpha = 1;
      }
    });
    innerLine(
      context,
      px,
      at,
      size,
      frameId === "candy" ? "#241a1a" : art.ground,
    );
  });
}

export const halloween: SceneDefinition = {
  id: "halloween",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 38, color: 0xff_e8_c8, intensity: 2.1 },
  hemisphere: { sky: 0xdc_dc_f0, bounce: 0xff_e0_c0, intensity: 0.5 },
  ground: 0xfb_f6_ec,
  snow: 0,
  hero: {
    ao: { intensity: 0.75, radius: 0.6 },
    environment: 0.44,
    exposure: 1,
    light: { sunAngled: 2.1, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.55, radius: 0.32, threshold: 1.7 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "web";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<HalloweenPalette>(context, {
      id: "halloween",
      atlas: atlasTexture([
        gourdPicture,
        batPicture,
        leafPicture(48),
        sweetPicture,
      ]),
      pictures: 4,
      shapes: [
        domeShape(0.3, 5),
        reliefShape((x, y) => 0.07 - 0.22 * x * x + 0.05 * y * y, 3),
      ],
      lift: 3.4,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.62,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.9 },
    });
    const { body, half, part, put, size, u } = kit;
    const rand = seeded(31);

    // ---- Materials
    const skin = standard(0xf0_7a_14, { roughness: 0.42 });
    const stalk = standard(0x4a_5a_24, { roughness: 0.8 });
    const fire = new THREE.MeshStandardMaterial({
      color: 0xff_e0_90,
      emissive: 0xff_9a_20,
      emissiveIntensity: 4,
      side: THREE.DoubleSide,
    });
    const flame = flameMaterial();
    const bark = standard(0x2a_22_26, { roughness: 0.9 });
    const wax = standard(0xf4_ec_dc, { roughness: 0.5 });
    const iron = standard(0x24_22_28, { roughness: 0.45, metalness: 0.5 });
    const brew = new THREE.MeshStandardMaterial({
      color: 0x8a_e0_3a,
      emissive: 0x5a_c0_20,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    });
    const felt = standard(0x2a_20_3a, { roughness: 0.85 });
    const band = standard(0xf0_8a_1c, { roughness: 0.5 });
    const straw = standard(0xd8_b0_5a, { roughness: 0.9 });
    const wood = standard(0x5a_3a_24, { roughness: 0.8 });
    const side = standard(0xf0_e8_dc, { roughness: 0.95 });
    const trim = standard(0x3a_1a_52, { roughness: 0.6 });

    const across = new THREE.Vector3(-Math.sin(FRONT), 0, Math.cos(FRONT));
    const toward = new THREE.Vector3(Math.cos(FRONT), 0, Math.sin(FRONT));
    const spot = (s: number, y: number, c: number) =>
      new THREE.Vector3(
        (across.x * s + toward.x * c) * u,
        y * u,
        (across.z * s + toward.z * c) * u,
      );

    // ---- Shapes of a carved face (in a square 2 across, facing +z)
    const cut = (points: readonly (readonly [number, number])[]) => {
      const shape = new THREE.Shape();
      for (const [k, [x, y]] of points.entries()) {
        if (k === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      return new THREE.ShapeGeometry(shape);
    };
    const eyeCut = cut([
      [-0.5, -0.36],
      [0.5, -0.2],
      [0.1, 0.5],
    ]);
    const eyeCutR = cut([
      [0.5, -0.36],
      [-0.5, -0.2],
      [-0.1, 0.5],
    ]);
    const noseCut = cut([
      [-0.3, -0.3],
      [0.3, -0.3],
      [0, 0.34],
    ]);
    const toothCut = cut([
      [-0.5, 0.42],
      [0.5, 0.42],
      [0.36, -0.42],
      [0, -0.1],
      [-0.36, -0.42],
    ]);
    const glows: number[] = [];

    // ---- The heap of pumpkins, every face turned to the viewer
    for (const [k, [s, y, c, r, turn, tilt]] of HEAP.entries()) {
      const one = new THREE.Group();
      const squat = k % 3 === 2 ? 0.92 : 0.8;
      one.position.copy(spot(s, y + r * squat * 0.97, c));
      one.rotation.y = -FRONT + Math.PI / 2 - turn;
      one.rotation.z = tilt;
      body.add(one);
      part(one, gourdShape(r * u, 9 + (k % 3), squat), skin);
      const stem = part(
        one,
        new THREE.CylinderGeometry(0.1 * r * u, 0.17 * r * u, 0.5 * r * u, 7),
        stalk,
        0,
        (squat * 0.86 + 0.2) * r * u,
        0,
      );
      stem.rotation.z = 0.25;
      // The face: each cut sits on the skin and looks outward
      const onSkin = (
        geometry: THREE.BufferGeometry,
        yaw: number,
        pitch: number,
        wide: number,
        roll = 0,
      ) => {
        const reach = r * u * 1.045;
        const cutOut = part(one, geometry, fire);
        cutOut.castShadow = false;
        cutOut.position.set(
          Math.sin(yaw) * Math.cos(pitch) * reach,
          Math.sin(pitch) * reach * squat,
          Math.cos(yaw) * Math.cos(pitch) * reach,
        );
        cutOut.rotation.order = "YXZ";
        cutOut.rotation.set(-pitch * 0.9, yaw, roll);
        cutOut.scale.setScalar(wide * r * u);
      };
      onSkin(eyeCut, -0.36, 0.3, 0.3);
      onSkin(eyeCutR, 0.36, 0.3, 0.3);
      onSkin(noseCut, 0, 0.05, 0.2);
      for (let t = -3; t <= 3; t++) {
        const x = t * 0.15;
        onSkin(
          toothCut,
          x,
          -0.34 + 0.9 * x * x,
          0.16,
          x * 1.2 + (t % 2 ? Math.PI : 0),
        );
      }
      const front = spot(s, y + r * squat, c).addScaledVector(
        toward,
        r * u * 1.1,
      );
      glows.push(front.x, front.y, front.z);
    }

    // ---- Fat candles between the pumpkins
    for (const [s, c, tall] of [
      [-8.2, 3.6, 2.6],
      [8.0, 3.4, 2.0],
      [-5.0, 6.6, 1.6],
      [5.2, 6.6, 2.4],
      [-8.6, -1.2, 3.4],
      [8.4, -1.4, 3.0],
    ] as const) {
      const at = spot(s, 0, c);
      part(
        body,
        new THREE.CylinderGeometry(0.55 * u, 0.6 * u, tall * u, 12),
        wax,
        at.x,
        (tall / 2) * u,
        at.z,
      );
      part(
        body,
        new THREE.TorusGeometry(0.5 * u, 0.12 * u, 6, 12),
        wax,
        at.x,
        tall * u,
        at.z,
      ).rotation.x = Math.PI / 2;
      part(
        body,
        flameShape(0.3 * u),
        flame,
        at.x,
        (tall + 0.7) * u,
        at.z,
      ).castShadow = false;
      glows.push(at.x, (tall + 0.8) * u, at.z);
    }
    const lit = halos(glows, 1.9 * u, 0xff_a0_40);
    body.add(lit.points);

    // ---- The crooked tree behind, bats about its boughs
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const curves = BOUGHS.map(([thick, points]) => {
      const curve = new THREE.CatmullRomCurve3(
        points.map(([s, y, c]) => spot(s, y, c)),
      );
      part(body, new THREE.TubeGeometry(curve, 30, thick * u, 7), bark);
      const tip = curve.getPoint(1);
      const end = part(
        body,
        new THREE.ConeGeometry(thick * u, 2.2 * u, 6),
        bark,
        tip.x,
        tip.y,
        tip.z,
      );
      end.quaternion.setFromUnitVectors(up, curve.getTangent(1));
      end.translateY(1.1 * u);
      return curve;
    });
    const foot = spot(1.5, 0, -7.5);
    part(
      body,
      new THREE.ConeGeometry(1.7 * u, 2.6 * u, 8),
      bark,
      foot.x,
      1.3 * u,
      foot.z,
    );
    let bat = 0;
    for (const [k, curve] of curves.entries()) {
      if (k === 0) continue;
      for (let t = 0.2; t <= 1.001; t += k > 4 ? 0.4 : 0.2) {
        const at = curve.getPoint(Math.min(1, t));
        for (let j = 0; j < 2; j++) {
          point
            .set(
              (rand() - 0.5) * 3.4 * u,
              (rand() - 0.3) * 2.6 * u,
              (rand() - 0.5) * 3.4 * u,
            )
            .add(at);
          normal
            .copy(toward)
            .multiplyScalar(0.9)
            .add(
              new THREE.Vector3(rand() - 0.5, 0.5 + rand() * 0.5, rand() - 0.5),
            )
            .normalize();
          put(
            true,
            point,
            normal,
            (1.7 + rand() * 0.7) * u,
            BAT,
            [3, 1, 3, 4, 3][bat % 5] as number,
            {
              shape: 1,
              spin: (rand() - 0.5) * 0.7,
            },
          );
          bat++;
        }
      }
    }

    // ---- Small pumpkins, bats, leaves and sweets across the floor
    fillFloor(kit, PROPS, 10.6 * u, 1.9 * u, (x, z, room) => {
      const pick = rand();
      const picture =
        pick < 0.3 ? GOURD : pick < 0.52 ? BAT : pick < 0.8 ? LEAF : SWEET;
      const raised = picture === GOURD;
      point.set(x, raised ? 0.1 : 0.06, z);
      put(
        true,
        point,
        up,
        room * (picture === GOURD ? 0.98 : picture === BAT ? 1.2 : 1.08),
        picture,
        picture === GOURD
          ? rand() < 0.7
            ? 0
            : 2
          : picture === BAT
            ? rand() < 0.6
              ? 3
              : 1
            : Math.floor(rand() * 5),
        { shape: raised ? 0 : 1, spin: rand() * 6 },
      );
    });
    // And round the heap's foot, where the floor is in shade
    kit.strew(22, 0, [], 2.3 * u, (x, z, room) => {
      const d = Math.hypot(x, z);
      if (d > 10.4 * u || d < 7.4 * u) return;
      point.set(x, 0.06, z);
      put(true, point, up, room * 0.95, LEAF, Math.floor(rand() * 5), {
        shape: 1,
        spin: rand() * 6,
      });
    });

    // ---- Glossy beads at the big pumpkin's foot
    kit.hang((i, radius) => {
      const a = FRONT + (i % 2 ? 1 : -1) * (0.3 + Math.floor(i / 2) * 0.22);
      return new THREE.Vector3(
        Math.cos(a) * 8.6 * u,
        radius,
        Math.sin(a) * 8.6 * u,
      );
    });

    // ---- Beside it: a cauldron, a hat with a broom, a bowl of sweets with candles
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.0);
      turned(
        kit,
        set,
        iron,
        [
          [0, 0.5],
          [1.4, 0.6],
          [2.4, 1.4],
          [2.7, 2.6],
          [2.3, 3.6],
          [2.6, 3.9],
          [2.6, 4.1],
          [2.1, 4.1],
          [2.0, 3.8],
          [0, 3.7],
        ],
        0,
        28,
        1,
      );
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.5;
        part(
          set,
          new THREE.ConeGeometry(0.3, 1.1, 6),
          iron,
          Math.cos(a) * 1.6,
          0.5,
          Math.sin(a) * 1.6,
        ).rotation.x = Math.PI;
      }
      part(
        set,
        new THREE.CylinderGeometry(2.05, 2.05, 0.1, 24),
        brew,
        0,
        3.85,
        0,
      );
      for (const [x, z, r] of [
        [-0.8, 0.4, 0.5],
        [0.6, -0.5, 0.42],
        [0.5, 0.9, 0.34],
        [-0.3, -1.0, 0.3],
        [1.2, 0.2, 0.26],
      ] as const) {
        part(set, new THREE.SphereGeometry(r, 12, 8), brew, x, 3.9, z);
      }
      for (const [x, y, r] of [
        [0.3, 5.0, 0.3],
        [-0.6, 5.8, 0.22],
        [0.5, 6.5, 0.16],
      ] as const) {
        part(
          set,
          new THREE.SphereGeometry(r, 10, 8),
          brew,
          x,
          y,
          0.2,
        ).castShadow = false;
      }
      const ladle = part(
        set,
        new THREE.CylinderGeometry(0.09, 0.09, 4.2, 6),
        wood,
        1.5,
        5.0,
        -0.6,
      );
      ladle.rotation.z = -0.5;
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      // A pointed hat, its tip bent, a bright band and buckle
      part(
        set,
        new THREE.CylinderGeometry(2.7, 2.8, 0.14, 28),
        felt,
        0,
        0.1,
        0,
      );
      turned(
        kit,
        set,
        felt,
        [
          [1.7, 0.1],
          [1.5, 1.0],
          [1.0, 2.6],
          [0.5, 3.9],
          [0.2, 4.5],
        ],
        0,
        20,
        1,
      );
      const tip = part(
        set,
        new THREE.ConeGeometry(0.24, 1.4, 8),
        felt,
        0.4,
        4.9,
        0,
      );
      tip.rotation.z = -0.9;
      part(
        set,
        new THREE.CylinderGeometry(1.62, 1.72, 0.5, 20),
        band,
        0,
        0.5,
        0,
      );
      // The broom laid beside it
      const stick = part(
        set,
        new THREE.CylinderGeometry(0.1, 0.1, 6.4, 6),
        wood,
        0.4,
        0.3,
        2.6,
      );
      stick.rotation.z = Math.PI / 2;
      const brush = part(
        set,
        new THREE.ConeGeometry(0.8, 2.4, 10),
        straw,
        -3.2,
        0.5,
        2.6,
      );
      brush.rotation.z = -Math.PI / 2;
      brush.scale.z = 0.6;
      part(
        set,
        new THREE.CylinderGeometry(0.34, 0.34, 0.3, 8),
        band,
        -2.2,
        0.36,
        2.6,
      ).rotation.z = Math.PI / 2;
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.1, 1.15);
      // A pumpkin bowl of sweets, a candle each side
      part(set, gourdShape(1.9, 9, 0.7), skin, 0, 1.3, 0);
      part(
        set,
        new THREE.CylinderGeometry(1.45, 1.45, 0.3, 20),
        iron,
        0,
        2.5,
        0,
      );
      const colours = [band, brew, wax, felt];
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4;
        const d = k < 8 ? 1.0 : 0.4;
        const sweet = part(
          set,
          new THREE.SphereGeometry(0.4, 10, 8),
          colours[k % 4] as THREE.Material,
          Math.cos(a) * d,
          k < 8 ? 2.8 : 3.2,
          Math.sin(a) * d,
        );
        sweet.scale.y = 0.7;
      }
      for (const [x, tall] of [
        [-3.0, 2.2],
        [3.0, 1.5],
        [3.9, 0.9],
      ] as const) {
        part(
          set,
          new THREE.CylinderGeometry(0.42, 0.46, tall, 10),
          wax,
          x,
          tall / 2,
          0.4,
        );
        part(set, flameShape(0.24), flame, x, tall + 0.55, 0.4).castShadow =
          false;
      }
    }

    // ---- The finder eyes: a pumpkin from above inside each square
    for (const eye of kit.eyes) {
      const one = new THREE.Group();
      part(one, gourdShape(1.44, 8, 0.5), kit.eyeDark[0], 0, 0.7, 0);
      part(
        one,
        new THREE.CylinderGeometry(0.22, 0.3, 0.5, 7),
        kit.eyeDark[1],
        0,
        1.5,
        0,
      );
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "fence") {
      // A picket fence all round, a small pumpkin at each corner
      const picket = new THREE.BoxGeometry(0.24, 0.9, 0.1);
      const tipOf = new THREE.ConeGeometry(0.17, 0.3, 4);
      for (const p of bandRing(size, 0.62, 0.5, 0.2)) {
        part(frame, picket, wax, p.x, 0.45, p.z);
        part(frame, tipOf, wax, p.x, 1.05, p.z).rotation.y = Math.PI / 4;
      }
      bandRails(kit, wax, [0.5], 0.1);
      for (const [x, z] of bandCorners(size)) {
        part(frame, gourdShape(0.7, 8, 0.75), skin, x, 0.55, z);
      }
    } else if (frameId === "candy") {
      bandRails(kit, iron, [0.04, 0.96], 0.12);
      for (const [x, z] of bandCorners(size)) {
        part(
          frame,
          new THREE.SphereGeometry(0.6, 14, 10),
          band,
          x,
          0.5,
          z,
        ).scale.y = 0.75;
      }
    } else {
      bandRails(kit, felt, [0.04, 0.96], 0.12);
      for (const [x, z] of bandCorners(size)) {
        part(frame, gourdShape(0.7, 8, 0.75), skin, x, 0.55, z);
        part(
          frame,
          new THREE.CylinderGeometry(0.08, 0.12, 0.3, 6),
          stalk,
          x,
          1.15,
          z,
        );
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 24 * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 2 ? GOURD : LEAF,
        colour: (cell.x + cell.y) % 2 ? 0 : 2,
        shape: (cell.x + cell.y) % 2 ? 0 : 1,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        skin.color.setHex(p.skin);
        fire.emissive.setHex(p.glow);
        lit.material.color.setHex(p.glow);
        trim.color.setHex(p.trim);
      },
      onLight(light, time, left) {
        const flicker = motion
          ? 0.88 + 0.08 * Math.sin(time * 6.1) + 0.04 * Math.sin(time * 12.7)
          : 1;
        fire.emissiveIntensity = (GLOW[light] ?? GLOW.day) * flicker * left;
        flame.emissiveIntensity =
          (GLOW[light] ?? GLOW.day) * 1.2 * flicker * left;
        lit.material.opacity = (HALO[light] ?? 0.3) * flicker * left;
      },
    });
  },
};

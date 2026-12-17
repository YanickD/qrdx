import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  bandRails,
  blossomPicture,
  fillFloor,
  innerLine,
  type Picture,
  seeded,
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
  type KitPalette,
  paintBand,
  reliefShape,
  standard,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Holi: three tiers of brass plates heaped with coloured powder, puffs of
 * colour bursting above every heap and a plume over the top one; splashes,
 * small heaps and flowers across a white floor; two brass water guns, a pail
 * of coloured water with water balloons, a plate of sweets with a tumbler.
 * At each finder eye a heap on a plate inside a square of small heaps.
 *
 * At an angle the stand and its heaps are free of the code. Every puff,
 * splash, small heap and flower has a second pose flat inside one dark
 * module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface HoliPalette extends KitPalette {
  /** The floor's tint (light) */
  floor: number;
  metal: number;
  /** The heaps on the plates, bright */
  powders: number[];
  trim: number;
}

const PALETTES: Record<string, HoliPalette> = {
  mixed: {
    darks: [0x6a_10_48, 0x14_30_7a, 0x0e_4a_36, 0x7a_2c_08, 0x4a_14_6a],
    pales: [0xff_d0_e4, 0xff_f0_b0, 0xc8_ec_ff],
    lights: [0xf8_b0_cc, 0xf6_d8_6a, 0xa8_dc_f6, 0xb8_ec_c0],
    powders: [
      0xe8_28_6a, 0xf6_c2_1e, 0x1e_8a_e0, 0x28_b4_5a, 0x8a_3a_d8, 0xf0_7a_1c,
    ],
    floor: 0xff_fe_fc,
    metal: 0xd8_a8_4a,
    trim: 0xc8_1e_5a,
  },
  gulal: {
    darks: [0x6a_10_48, 0x7a_10_30, 0x5a_10_60, 0x7a_20_40, 0x4a_10_50],
    pales: [0xff_d0_e4, 0xff_dc_d8, 0xf4_d0_ff],
    lights: [0xf8_b0_cc, 0xf8_c0_b8, 0xf0_b8_f0, 0xf6_d0_dc],
    powders: [
      0xe8_28_6a, 0xf0_50_8a, 0xc8_1e_9a, 0xe8_3a_4a, 0xf5_82_b4, 0xb0_1e_6a,
    ],
    floor: 0xff_f8_fa,
    metal: 0xd8_a8_4a,
    trim: 0xc8_1e_5a,
  },
  sunshine: {
    darks: [0x6a_32_06, 0x7a_2c_08, 0x6b_4a_00, 0x6a_20_10, 0x5a_3a_04],
    pales: [0xff_f0_b0, 0xff_e0_c0, 0xff_f8_d8],
    lights: [0xf6_d8_6a, 0xf8_c0_8a, 0xf6_e4_9a, 0xf8_d0_a0],
    powders: [
      0xf6_c2_1e, 0xf0_8a_1c, 0xf6_a8_1e, 0xe8_64_1c, 0xf8_d8_4a, 0xd8_50_1e,
    ],
    floor: 0xff_fc_f0,
    metal: 0xdc_ae_50,
    trim: 0xd8_70_1a,
  },
  teal: {
    darks: [0x0e_3a_5a, 0x14_30_7a, 0x0e_4a_36, 0x10_40_5a, 0x1a_2a_6a],
    pales: [0xc8_ec_ff, 0xd0_f4_e8, 0xe0_e8_ff],
    lights: [0xa8_dc_f6, 0xb0_ec_d8, 0xc0_d0_f8, 0xb8_ec_c0],
    powders: [
      0x1e_8a_e0, 0x1e_b4_b4, 0x28_b4_5a, 0x3a_6a_e8, 0x5a_d0_c8, 0x1e_9a_8a,
    ],
    floor: 0xf6_fc_fd,
    metal: 0xd4_b0_5a,
    trim: 0x1a_7a_9a,
  },
  violet: {
    darks: [0x4a_14_6a, 0x3a_1a_7a, 0x6a_10_60, 0x2a_1c_6a, 0x5a_1a_50],
    pales: [0xe8_d8_ff, 0xff_d8_f0, 0xd8_dc_ff],
    lights: [0xd8_c0_f6, 0xf6_b8_e0, 0xc0_c4_f8, 0xe4_d0_f8],
    powders: [
      0x8a_3a_d8, 0xb4_4a_e0, 0x5a_4a_e8, 0xd0_4a_b8, 0xa8_7a_f0, 0x6a_2a_b8,
    ],
    floor: 0xfa_f6_fe,
    metal: 0xd8_a8_4a,
    trim: 0x6a_2a_b8,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    powders: [
      0x3a_34_36, 0xc8_9a_3a, 0x5a_54_56, 0xe6_c8_70, 0x2a_26_28, 0x8a_84_86,
    ],
    floor: 0xfa_f8_f4,
    metal: 0xd6_b0_5a,
    trim: 0x1e_1b_1c,
  },
};

const SPLASH = 0;
const PUFF = 1;
const MOUND = 2;
const FLOWER = 3;
/** The haze over the stand, by light. */
const HAZE: Record<LightId, number> = { day: 0.42, golden: 0.46, night: 0.26 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.6, 13.6, 3.4],
  [0.6, 13.6, 3.6],
  [0.02, 14.6, 2.8],
] as const;
/** The stand's plates: height, radius, heaps, each heap's radius and height, how far out they sit. */
const TIERS = [
  [1.2, 9.4, 7, 2.3, 3.5, 6.5],
  [7.4, 6.3, 5, 1.9, 3.0, 4.0],
  [12.8, 3.7, 1, 3.0, 4.8, 0],
] as const;

/** A splash: a blot with arms that end in drops. */
const splash: Picture = (context, { grey }) => {
  const random = seeded(11);
  context.fillStyle = grey(212);
  context.strokeStyle = grey(212);
  context.lineJoin = "round";
  context.lineWidth = 9;
  context.beginPath();
  const arms = 11;
  for (let k = 0; k <= arms * 2; k++) {
    const a = (k / (arms * 2)) * Math.PI * 2;
    const r = k % 2 === 0 ? 34 + random() * 18 : 22 + random() * 6;
    context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  context.closePath();
  context.fill();
  context.stroke();
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * Math.PI * 2 + (random() - 0.5) * 0.2;
    const r = 50 + random() * 8;
    context.beginPath();
    context.arc(Math.cos(a) * r, Math.sin(a) * r, 2.5 + random() * 4, 0, 7);
    context.fill();
  }
  context.fillStyle = grey(250, 0.6);
  context.beginPath();
  context.ellipse(-10, -12, 16, 9, -0.6, 0, 7);
  context.fill();
  context.fillStyle = grey(140, 0.45);
  context.beginPath();
  context.ellipse(10, 14, 18, 10, -0.6, 0, 7);
  context.fill();
};

/** A puff of powder: one soft cloud, lighter above, with a few curls in it. */
const puff: Picture = (context, { grey }) => {
  const blobs = [
    [0, 8, 38],
    [-28, 14, 27],
    [28, 16, 26],
    [-14, -18, 30],
    [16, -22, 28],
    [-38, -4, 18],
    [40, -6, 17],
    [0, -40, 19],
  ] as const;
  context.fillStyle = grey(232);
  for (const [x, y, r] of blobs) {
    context.beginPath();
    context.arc(x, y, r, 0, 7);
    context.fill();
  }
  context.globalCompositeOperation = "source-atop";
  const shade = context.createLinearGradient(-20, -60, 20, 60);
  shade.addColorStop(0, grey(255, 0.7));
  shade.addColorStop(0.5, grey(255, 0));
  shade.addColorStop(1, grey(130, 0.55));
  context.fillStyle = shade;
  context.fillRect(-64, -64, 128, 128);
  context.strokeStyle = grey(255, 0.4);
  context.lineWidth = 5;
  for (const [x, y, r] of blobs.slice(0, 5)) {
    context.beginPath();
    context.arc(x, y, r * 0.62, 3.6, 5.6);
    context.stroke();
  }
  context.globalCompositeOperation = "source-over";
};

/** A small heap of powder from above: lighter at its tip, grainy. */
const mound: Picture = (context, { grey }) => {
  const random = seeded(23);
  const shade = context.createRadialGradient(-8, -10, 2, 0, 0, 58);
  shade.addColorStop(0, grey(250));
  shade.addColorStop(0.45, grey(210));
  shade.addColorStop(1, grey(130));
  context.fillStyle = shade;
  context.beginPath();
  context.arc(0, 0, 58, 0, 7);
  context.fill();
  for (let k = 0; k < 70; k++) {
    const a = random() * 7;
    const d = Math.sqrt(random()) * 54;
    context.fillStyle = random() < 0.5 ? grey(255, 0.4) : grey(110, 0.35);
    context.beginPath();
    context.arc(Math.cos(a) * d, Math.sin(a) * d, 1 + random() * 2, 0, 7);
    context.fill();
  }
};

/** A soft round of haze. */
function hazeTexture() {
  const texture = paintTexture(64, 64, (context) => {
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,0.85)");
    glow.addColorStop(0.4, "rgba(255,255,255,0.5)");
    glow.addColorStop(0.75, "rgba(255,255,255,0.14)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

const POWDERS = [
  "#e8286a",
  "#f6c21e",
  "#1e8ae0",
  "#28b45a",
  "#8a3ad8",
  "#f07a1c",
];
const FRAME_ART: Record<string, { ground: string; line: string }> = {
  splashes: { ground: "#fffdfa", line: "#c81e5a" },
  thalis: { ground: "#6a1048", line: "#e8b84a" },
  bunting: { ground: "#fff6e2", line: "#b0502a" },
};

/** A white floor with pale splashes of colour, the stand's ring at its middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    const random = seeded(7 + size);
    context.fillStyle = "#fffefc";
    context.fillRect(0, 0, px, px);
    const pale = [
      "232,40,106",
      "246,194,30",
      "30,138,224",
      "40,180,90",
      "138,58,216",
      "240,122,28",
    ];
    // Pale splashes: a soft blot, a few drops flung off it
    for (let i = 0; i < 34; i++) {
      const x = random() * px;
      const y = random() * px;
      const r = (1.6 + random() * 2.6) * UNIT;
      const tint = pale[i % pale.length] as string;
      const blot = context.createRadialGradient(x, y, 0, x, y, r);
      blot.addColorStop(0, `rgba(${tint},0.2)`);
      blot.addColorStop(0.6, `rgba(${tint},0.12)`);
      blot.addColorStop(1, `rgba(${tint},0)`);
      context.fillStyle = blot;
      context.fillRect(x - r, y - r, r * 2, r * 2);
      context.fillStyle = `rgba(${tint},0.16)`;
      for (let k = 0; k < 7; k++) {
        const a = random() * 7;
        const d = r * (0.7 + random() * 0.7);
        context.beginPath();
        context.arc(
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          UNIT * (0.08 + random() * 0.16),
          0,
          7,
        );
        context.fill();
      }
    }
    // The plates' rings left at the middle, in pale gold
    context.strokeStyle = "rgba(206,150,60,0.3)";
    for (const [r, line] of [
      [9.4, 5],
      [6.3, 3],
      [3.7, 2],
    ] as const) {
      context.lineWidth = line;
      context.beginPath();
      context.arc(px / 2, px / 2, r * UNIT * (size / 25), 0, 7);
      context.stroke();
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.splashes as { ground: string; line: string });
    let side = 0;
    paintBand(context, px, (length, width) => {
      const seed = seeded(31 + side++);
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "thalis") {
        // Deep cloth under the plates: a gold line each side, gold dots
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.07, length, 3);
        context.fillRect(0, width * 0.93 - 3, length, 3);
        for (let x = UNIT * 0.5; x < length; x += UNIT) {
          context.beginPath();
          context.arc(x, width * 0.16, UNIT * 0.07, 0, 7);
          context.arc(x, width * 0.84, UNIT * 0.07, 0, 7);
          context.fill();
        }
      } else if (frameId === "bunting") {
        // Plain flags hanging off a cord at the outer edge
        const step = UNIT * 1.6;
        for (let x = -step / 2, k = 0; x < length; x += step, k++) {
          context.fillStyle = POWDERS[k % POWDERS.length] as string;
          context.beginPath();
          context.moveTo(x + step * 0.06, width * 0.14);
          context.lineTo(x + step * 0.94, width * 0.14);
          context.lineTo(x + step / 2, width * 0.9);
          context.fill();
        }
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.1, length, 4);
      } else {
        // Bold splashes of every colour, thrown all along the band
        for (let k = 0; k < length / (UNIT * 0.42); k++) {
          const x = seed() * length;
          const y = seed() * width;
          const r = UNIT * (0.25 + seed() * seed() * 1.1);
          context.fillStyle = POWDERS[k % POWDERS.length] as string;
          context.globalAlpha = 0.6 + seed() * 0.4;
          context.beginPath();
          context.arc(x, y, r, 0, 7);
          context.fill();
          for (let j = 0; j < 5; j++) {
            const a = seed() * 7;
            context.beginPath();
            context.arc(
              x + Math.cos(a) * r * (1.3 + seed()),
              y + Math.sin(a) * r * (1.3 + seed()),
              r * (0.12 + seed() * 0.2),
              0,
              7,
            );
            context.fill();
          }
        }
        context.globalAlpha = 1;
      }
    });
    innerLine(context, px, at, size, art.line);
  });
}

export const holi: SceneDefinition = {
  id: "holi",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 42, color: 0xff_f4_e4, intensity: 2.2 },
  hemisphere: { sky: 0xe6_ea_f6, bounce: 0xff_ee_e0, intensity: 0.55 },
  ground: 0xff_fe_fc,
  snow: 0,
  hero: {
    ao: { intensity: 0.7, radius: 0.6 },
    environment: 0.46,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.55, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build(context) {
    const frameId = context.choice?.frame ?? "splashes";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<HoliPalette>(context, {
      id: "holi",
      atlas: atlasTexture([splash, puff, mound, blossomPicture(5, 40, 24, 13)]),
      pictures: 4,
      shapes: [
        reliefShape((x, y) => 0.05 - 0.14 * (x * x + y * y), 3),
        domeShape(0.4, 5),
        domeShape(0.2, 4),
      ],
      lift: 3.6,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.3,
      roughness: 0.85,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.7 },
    });
    const { body, half, part, put, rand, size, u } = kit;

    // ---- Materials
    const metal = brass();
    (metal as THREE.Material).side = THREE.DoubleSide;
    const heaps = Array.from({ length: 6 }, () =>
      standard(0xe8_28_6a, { roughness: 0.95 }),
    );
    const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.26 });
    (steel as THREE.Material).side = THREE.DoubleSide;
    const wood = standard(0x8a_4a_22, { roughness: 0.7 });
    const sweet = standard(0xe8_b0_5a, { roughness: 0.7 });
    const cream = standard(0xf6_e8_c8, { roughness: 0.5 });
    const side = standard(0xf6_f0_ea, { roughness: 0.95 });
    const trim = standard(0xc8_1e_5a, { roughness: 0.6 });

    // ---- The stand: a foot, a turned stem, three plates
    turned(kit, body, metal, [
      [0, 0],
      [4.2, 0],
      [4.4, 0.35],
      [2.6, 0.8],
      [1.1, 1.3],
      [0.9, 3.4],
      [1.5, 3.9],
      [0.85, 4.5],
      [0.8, 7.0],
      [1.4, 7.5],
      [0.75, 8.1],
      [0.7, 12.4],
      [1.2, 12.9],
      [0, 13.2],
    ]);
    /** A heap of powder: a soft cone */
    const heapShape = (r: number, h: number) =>
      new THREE.LatheGeometry(
        [
          [r, 0],
          [r * 0.82, h * 0.16],
          [r * 0.56, h * 0.46],
          [r * 0.3, h * 0.76],
          [r * 0.12, h * 0.94],
          [0, h],
        ].map(
          ([x, y]) => new THREE.Vector2((x as number) * u, (y as number) * u),
        ),
        18,
      );
    const towards = new THREE.Vector3(
      Math.cos(FRONT) * 0.9,
      0.45,
      Math.sin(FRONT) * 0.9,
    );
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    /** A puff of colour in the air, turned to the view */
    const burst = (
      x: number,
      y: number,
      z: number,
      across: number,
      colour: number,
    ) => {
      point.set(x, y, z);
      normal
        .copy(towards)
        .add(
          new THREE.Vector3(
            rand() - 0.5,
            rand() - 0.5,
            rand() - 0.5,
          ).multiplyScalar(0.5),
        );
      put(true, point, normal, across, PUFF, colour, { shape: 2 });
    };
    const haze: number[][] = [[], [], [], []];
    let heap = 0;
    for (const [y, r, count, hr, hh, ring] of TIERS) {
      turned(
        kit,
        body,
        metal,
        [
          [0.7, 0],
          [r * 0.62, 0.12],
          [r * 0.94, 0.42],
          [r, 0.78],
          [r + 0.18, 0.78],
          [r + 0.18, 0.94],
          [r - 0.14, 0.94],
          [r * 0.9, 0.56],
          [r * 0.6, 0.3],
          [0.7, 0.22],
        ],
        y,
        48,
      );
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + y * 0.7 + FRONT;
        const x = Math.cos(a) * ring * u;
        const z = Math.sin(a) * ring * u;
        part(
          body,
          heapShape(hr, hh),
          heaps[heap % heaps.length] as THREE.Material,
          x,
          (y + 0.3) * u,
          z,
        );
        // Puffs bursting off it; the top heap throws a plume
        const top = (y + 0.3 + hh) * u;
        const puffs = count === 1 ? 34 : 4;
        for (let j = 0; j < puffs; j++) {
          const rise = count === 1 ? 0.4 + (j / puffs) * 7.4 : 0.2 + rand() * 2;
          const wide = count === 1 ? 1.2 + rise * 0.7 : hr * 0.9;
          const turn = rand() * Math.PI * 2;
          const far = Math.sqrt(rand()) * wide * u;
          burst(
            x + Math.cos(turn) * far,
            top + rise * u,
            z + Math.sin(turn) * far,
            (count === 1 ? 2.4 + rise * 0.34 : 1.8 + rand() * 0.9) * u,
            count === 1 ? j % 5 : heap % 5,
          );
        }
        (haze[heap % 4] as number[]).push(x, top + 1.4 * u, z);
        heap++;
      }
    }
    // The haze: soft rounds of colour over the heaps and up the plume
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4;
      (haze[k % 4] as number[]).push(
        Math.cos(a) * (1 + k * 0.32) * u,
        (17 + k * 0.62) * u,
        Math.sin(a) * (1 + k * 0.32) * u,
      );
    }
    const hazeMap = hazeTexture();
    const mists = haze.map((spots) => {
      const material = new THREE.PointsMaterial({
        map: hazeMap,
        size: (10 * u) / Math.tan((ANGLED.fov / 2) * (Math.PI / 180)),
        transparent: true,
        depthWrite: false,
        sizeAttenuation: true,
        opacity: 0.3,
      });
      const points = new THREE.Points(
        new THREE.BufferGeometry().setAttribute(
          "position",
          new THREE.Float32BufferAttribute(spots, 3),
        ),
        material,
      );
      points.frustumCulled = false;
      body.add(points);
      return material;
    });

    // ---- Splashes, small heaps and flowers across the floor
    const up = new THREE.Vector3(0, 1, 0);
    fillFloor(kit, PROPS, 10.4 * u, 1.9 * u, (x, z, across) => {
      const pick = rand();
      const picture = pick < 0.5 ? SPLASH : pick < 0.72 ? MOUND : FLOWER;
      point.set(x, picture === MOUND ? 0.1 : 0.06, z);
      normal.set((rand() - 0.5) * 0.2, 1, (rand() - 0.5) * 0.2);
      put(
        true,
        point,
        picture === MOUND ? up : normal,
        across * (picture === SPLASH ? 1.22 : picture === MOUND ? 0.92 : 1.05),
        picture,
        Math.floor(rand() * 5),
        { shape: picture === MOUND ? 1 : 0 },
      );
    });
    // And under the plates, where the floor is in shade
    kit.strew(26, 0, [], 2.4 * u, (x, z, across) => {
      if (Math.hypot(x, z) > 10 * u || Math.hypot(x, z) < 4.8 * u) return;
      point.set(x, 0.06, z);
      put(true, point, up, across * 0.9, SPLASH, Math.floor(rand() * 5), {
        shape: 0,
      });
    });

    // ---- Glossy beads round the plates' rims
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      const [y, r] = TIERS[i % 3] as (typeof TIERS)[number];
      return new THREE.Vector3(
        Math.cos(a) * (r + 0.1) * u,
        (y + 0.94) * u + radius,
        Math.sin(a) * (r + 0.1) * u,
      );
    });

    // ---- Beside it: two brass water guns, a pail with water balloons, sweets
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0, 1.2);
      for (const [turn, lift] of [
        [0.5, 0.55],
        [-0.55, 1.3],
      ] as const) {
        const gun = new THREE.Group();
        gun.rotation.set(0, turn, Math.PI / 2 - (lift > 1 ? 0.22 : 0));
        gun.position.set(0, lift, 0);
        set.add(gun);
        part(gun, new THREE.CylinderGeometry(0.5, 0.5, 4.2, 18), metal);
        part(
          gun,
          new THREE.CylinderGeometry(0.56, 0.56, 0.3, 18),
          metal,
          0,
          1.6,
          0,
        );
        part(
          gun,
          new THREE.CylinderGeometry(0.56, 0.56, 0.3, 18),
          metal,
          0,
          -1.6,
          0,
        );
        part(gun, new THREE.ConeGeometry(0.5, 1, 14), metal, 0, 2.6, 0);
        part(
          gun,
          new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8),
          steel,
          0,
          -3.1,
          0,
        );
        const grip = part(
          gun,
          new THREE.CylinderGeometry(0.24, 0.24, 1.5, 10),
          wood,
          0,
          -4.2,
          0,
        );
        grip.rotation.z = Math.PI / 2;
      }
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.3, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(1.9, 1.4, 2.6, 28, 1, true),
        steel,
        -0.6,
        1.3,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(1.4, 1.4, 0.1, 24),
        steel,
        -0.6,
        0.06,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(1.74, 1.74, 0.06, 24),
        heaps[0] as THREE.Material,
        -0.6,
        2.2,
        0,
      );
      const bail = part(
        set,
        new THREE.TorusGeometry(1.9, 0.07, 6, 24, Math.PI),
        steel,
        -0.6,
        2.6,
        0,
      );
      bail.rotation.x = -0.5;
      const balloon = new THREE.SphereGeometry(0.72, 14, 10);
      for (let k = 0; k < 6; k++) {
        const top = k > 3;
        part(
          set,
          balloon,
          heaps[(k + 1) % heaps.length] as THREE.Material,
          2.1 + (top ? 0.5 + (k - 4) * 0.9 : (k % 2) * 1.3),
          top ? 1.75 : 0.7,
          top ? 0.2 : k < 2 ? -0.7 : 0.7,
        ).scale.y = 0.9;
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.2, 1.15);
      part(
        set,
        new THREE.CylinderGeometry(2.4, 2.1, 0.16, 32),
        metal,
        -0.6,
        0.08,
        0,
      );
      const moon = new THREE.SphereGeometry(0.8, 14, 8, 0, Math.PI);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05;
        const one = part(
          set,
          moon,
          sweet,
          -0.6 + Math.cos(a) * 1.2,
          0.22 + (k % 2) * 0.12,
          Math.sin(a) * 1.2,
        );
        one.rotation.set(-Math.PI / 2, 0, a);
        one.scale.set(1, 1, 0.55);
      }
      part(
        set,
        new THREE.CylinderGeometry(0.62, 0.48, 1.7, 18),
        steel,
        2.5,
        0.85,
        0.2,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.56, 0.56, 0.05, 16),
        cream,
        2.5,
        1.62,
        0.2,
      );
    }

    // ---- The finder eyes: a heap on a plate inside each square of small heaps
    for (const eye of kit.eyes) {
      const one = new THREE.Group();
      part(
        one,
        new THREE.CylinderGeometry(1.46, 1.1, 0.3, 24),
        kit.eyeDark[1],
        0,
        0.15,
        0,
      );
      part(
        one,
        new THREE.ConeGeometry(1.2, 1.5, 18),
        kit.eyeDark[0],
        0,
        1.05,
        0,
      );
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    const cone = new THREE.ConeGeometry(0.5, 0.8, 12);
    if (frameId === "thalis") {
      // A row of small brass plates, a heap of colour on each
      const plate = new THREE.CylinderGeometry(0.66, 0.5, 0.14, 16);
      for (const [i, p] of bandRing(size, 1.55, 0.5).entries()) {
        part(frame, plate, metal, p.x, 0.07, p.z);
        part(
          frame,
          cone,
          heaps[i % heaps.length] as THREE.Material,
          p.x,
          0.54,
          p.z,
        );
      }
    } else if (frameId === "bunting") {
      bandRails(kit, metal);
      for (const [x, z] of bandCorners(size)) {
        part(frame, new THREE.SphereGeometry(0.6, 16, 10), metal, x, 0.5, z);
      }
    } else {
      // Splashes are the painting; a heap of colour on a plate at each corner
      for (const [i, [x, z]] of bandCorners(size).entries()) {
        part(
          frame,
          new THREE.CylinderGeometry(1.1, 0.9, 0.16, 20),
          metal,
          x,
          0.08,
          z,
        );
        part(
          frame,
          new THREE.ConeGeometry(0.9, 1.3, 16),
          heaps[(i * 2) % heaps.length] as THREE.Material,
          x,
          0.8,
          z,
        );
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 25.5 * u,
      eyePiece: (cell) => ({
        picture: MOUND,
        colour: (cell.x + cell.y) % 5,
        shape: 1,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        metal.color.setHex(p.metal);
        trim.color.setHex(p.trim);
        for (const [i, material] of heaps.entries()) {
          material.color.setHex(p.powders[i % p.powders.length] as number);
        }
        for (const [i, material] of mists.entries()) {
          material.color.setHex(p.powders[i % p.powders.length] as number);
        }
      },
      onLight(light, _time, left) {
        for (const material of mists) {
          material.opacity = (HAZE[light] ?? 0.3) * left;
        }
      },
    });
  },
};

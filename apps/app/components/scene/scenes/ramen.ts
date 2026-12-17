import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  bowl,
  eggHalf,
  foodScene,
  lathe,
  type Painter,
  paintCloth,
  paintQuietEdge,
  paintRings,
  repeatMotif,
  STEAM,
  slicePicture,
  speckle,
  steamOver,
  sticksPicture,
  strewToFill,
  viewFrame,
} from "./food-kit";
import { paintTexture } from "./parts";
import {
  atlasTexture,
  brass,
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
import type { SceneDefinition } from "./types";

/**
 * Ramen: a big bowl of broth and noodles, a tangle of them lifted high on a
 * pair of chopsticks, halves of soft egg, sheets of seaweed standing at the
 * rim, slices of pork, mushrooms, bamboo shoots, spring onion, steam; beside
 * it a plate of dumplings, an iron teapot and a cup, a spoon on its tray. At
 * each finder eye a small bowl in a square of spring onion.
 *
 * At an angle the bowl is free of the code. Every slice of pork, ring of
 * spring onion, mushroom, square of seaweed, bamboo shoot and wave painted
 * on the bowl has a second pose flat inside one dark module and flies there
 * as the scene turns to face you (piece-kit.ts).
 */

interface RamenPalette extends KitPalette {
  /** The bowl's glaze */
  bowl: number;
  /** The floor's tint (light) */
  cloth: number;
  /** The tile's trim line */
  trim: number;
}

// darks: braised pork, spring onion, mushroom, seaweed and the bowl's waves, bamboo shoot
const PALETTES: Record<string, RamenPalette> = {
  mixed: {
    darks: [0x5a_30_10, 0x18_3c_14, 0x3e_26_14, 0x1c_28_50, 0x5c_3e_00],
    pales: [0xf6_e3_b0, 0xff_f6_e0, 0xe2_f2_dc],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xd8_ec_a0],
    bowl: 0x24_30_6a,
    cloth: 0xfb_f8_f0,
    trim: 0x24_30_6a,
  },
  shoyu: {
    darks: [0x4a_2c_14, 0x3a_24_14, 0x5a_30_12, 0x2a_1a_10, 0x52_38_1c],
    pales: [0xf2_e2_c8, 0xff_f8_ee, 0xe8_d4_b4],
    lights: [0xe8_c8_9a, 0xf2_d8_a8, 0xd8_b8_8a, 0xf6_e6_c8],
    bowl: 0x2e_1e_16,
    cloth: 0xfb_f5_ea,
    trim: 0x4a_2c_14,
  },
  miso: {
    darks: [0x6b_4a_00, 0x5e_3a_10, 0x7a_3a_08, 0x4a_30_0c, 0x6e_44_0a],
    pales: [0xf8_e6_a8, 0xff_f6_e0, 0xf6_d8_90],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xee_c8_70, 0xf8_e4_a8],
    bowl: 0xa8_4a_22,
    cloth: 0xfe_f6_e0,
    trim: 0x9a_5a_1a,
  },
  matcha: {
    darks: [0x4a_3a_12, 0x1f_4a_1a, 0x2a_4a_14, 0x16_30_1c, 0x3a_4a_08],
    pales: [0xe2_f2_dc, 0xff_ff_f0, 0xf2_ee_c8],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    bowl: 0x2a_4a_2a,
    cloth: 0xf5_fb_ee,
    trim: 0x2a_5a_2a,
  },
  spicy: {
    darks: [0x5e_30_12, 0x4a_14_20, 0x6a_14_10, 0x3a_12_18, 0x6a_20_10],
    pales: [0xf7_d6_c8, 0xff_f2_e8, 0xf6_e0_b8],
    lights: [0xf4_b0_8a, 0xf2_c8_6a, 0xf6_c0_b0, 0xf8_dc_a0],
    bowl: 0x8a_1a_1a,
    cloth: 0xfd_f2_ec,
    trim: 0x8a_1a_1a,
  },
  noir: {
    darks: [0x3a_28_12, 0x1e_1c_1a, 0x2a_24_1c, 0x18_16_14, 0x30_26_10],
    pales: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    bowl: 0x1e_1c_1a,
    cloth: 0xfa_f6_ee,
    trim: 0x1e_1c_1a,
  },
};

const PORK = 0;
const ONION = 1;
const MUSHROOM = 2;
const SEAWEED = 3;
const BAMBOO = 4;
const WAVE = 5;
/** The props beside the bowl: how far round from the front, how far out, how much room (in u). */
const PROPS = [
  [-0.58, 13.8, 4],
  [0.6, 13.8, 3.8],
  [0.02, 14.6, 3.4],
] as const;

/** A square of seaweed: a rough edge, flecks. */
const sheetPicture: Painter = (context, { grey }) => {
  const random = speckle(17);
  context.fillStyle = grey(70);
  context.fillRect(-56, -56, 112, 112);
  const face = context.createLinearGradient(-50, -50, 50, 50);
  face.addColorStop(0, grey(140));
  face.addColorStop(1, grey(95));
  context.fillStyle = face;
  context.fillRect(-50, -50, 100, 100);
  for (let k = 0; k < 70; k++) {
    context.fillStyle = k % 2 ? grey(200, 0.4) : grey(50, 0.4);
    context.fillRect(
      -48 + random() * 92,
      -48 + random() * 92,
      2 + random() * 5,
      2 + random() * 3,
    );
  }
};

/** A wave as it is painted on a bowl: a fan of arcs. */
const wavePicture: Painter = (context, { grey }) => {
  for (const [k, r] of [58, 45, 32, 19, 7].entries()) {
    context.fillStyle = grey(k % 2 ? 150 : 240);
    context.beginPath();
    context.arc(0, 30, r, Math.PI, Math.PI * 2);
    context.closePath();
    context.fill();
  }
};

/** The broth: gold going deeper to the rim, rounds of oil on it. */
function brothTexture(rand: () => number) {
  const texture = paintTexture(512, 512, (context) => {
    const depth = context.createRadialGradient(256, 256, 20, 256, 256, 256);
    depth.addColorStop(0, "#e8b25a");
    depth.addColorStop(0.75, "#d79a44");
    depth.addColorStop(1, "#b87a2c");
    context.fillStyle = depth;
    context.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 150; k++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 3 + rand() * 12;
      context.fillStyle = "rgba(250,220,140,0.3)";
      context.beginPath();
      context.arc(x, y, r, 0, 7);
      context.fill();
      context.strokeStyle = "rgba(255,244,200,0.55)";
      context.lineWidth = 1.5;
      context.stroke();
    }
    for (let k = 0; k < 90; k++) {
      context.fillStyle =
        k % 3 ? "rgba(200,60,30,0.5)" : "rgba(255,250,230,0.7)";
      context.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  waves: { ground: "#24306a", line: "#f4f1e6" },
  bamboo: { ground: "#cfae6a", line: "#7a5a24" },
  lacquer: { ground: "#a8201c", line: "#e8c05a" },
};

/** Scales of waves, overlapping, each a few arcs. */
function paintWaves(
  context: CanvasRenderingContext2D,
  length: number,
  width: number,
  r: number,
  colour: string,
) {
  context.strokeStyle = colour;
  context.lineWidth = 1.8;
  for (let row = 0; row * r * 0.5 < width + r; row++) {
    for (let x = row % 2 ? 0 : -r; x < length + r; x += r * 2) {
      for (const f of [1, 0.66, 0.33]) {
        context.beginPath();
        context.arc(x + r, row * r * 0.5, r * f, 0, Math.PI);
        context.stroke();
      }
    }
  }
}

/** The floor over the whole tile, and the frame's band painted on it. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px) => {
    const unit = TILE_UNIT;
    paintCloth(context, px, "#fffdf8", "rgba(120,120,130,0.035)");
    // A six-pointed leaf star in fine lines, every 3 modules
    repeatMotif(context, px, 3, (row, col) => {
      context.strokeStyle =
        (row + col) % 2 ? "rgba(50,70,150,0.16)" : "rgba(190,60,50,0.14)";
      context.lineWidth = 1.8;
      for (let k = 0; k < 6; k++) {
        context.rotate(Math.PI / 3);
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(0, unit * 1.1);
        context.lineTo(unit * 0.55, unit * 0.55);
        context.closePath();
        context.stroke();
      }
    });
    // The bowl's ring left on the floor at the middle, in pale gold
    paintRings(context, px, size, [
      [11.6, 5],
      [10.8, 1.5],
      [4.4, 3],
      [3.6, 1.5],
    ]);
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.waves as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "bamboo") {
        // A mat of slats, bound by two green threads
        for (let x = 0; x < length; x += unit * 0.4) {
          context.fillStyle = "rgba(110,80,30,0.5)";
          context.fillRect(x, 0, 2, width);
          context.fillStyle = "rgba(255,240,190,0.3)";
          context.fillRect(x + 4, 0, 2, width);
        }
        context.fillStyle = "#4a7a3a";
        context.fillRect(0, width * 0.22, length, 4);
        context.fillRect(0, width * 0.78 - 4, length, 4);
      } else if (frameId === "lacquer") {
        // Red lacquer: a gold line each side, gold dots between
        context.fillStyle = art.line;
        context.fillRect(0, width * 0.12, length, 3);
        context.fillRect(0, width * 0.88 - 3, length, 3);
        for (let x = unit * 0.5; x < length; x += unit) {
          context.beginPath();
          context.arc(x, width / 2, unit * 0.13, 0, 7);
          context.fill();
        }
      } else {
        // White waves on indigo, a white line each side
        paintWaves(
          context,
          length,
          width,
          unit * 0.6,
          "rgba(244,241,230,0.85)",
        );
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      }
    });
    paintQuietEdge(context, px, frameId === "bamboo" ? art.line : art.ground);
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice, motion = false } = context;
  const frameId = choice?.frame ?? "waves";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.9,
  });
  const kit = createPieceKit<RamenPalette>(context, {
    id: "ramen",
    atlas: atlasTexture([
      slicePicture({ swirl: true, rim: 150, face: 225 }),
      slicePicture({ hole: 24, rim: 170, face: 235 }),
      slicePicture({ spokes: 6, rim: 110, face: 195 }),
      sheetPicture,
      sticksPicture,
      wavePicture,
    ]),
    pictures: 6,
    shapes: [
      domeShape(0.14, 4),
      domeShape(0.36, 5),
      reliefShape(() => 0.03, 2),
    ],
    lift: 4.4,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.2,
    roughness: 0.5,
    floor,
    warmth: { day: 0.7, golden: 0.35, night: 0.6 },
  });
  const { part, put, rand, u } = kit;

  // ---- Materials
  const glaze = standard(0x24_30_6a, {
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  const china = standard(0xf8_f6_f0, { roughness: 0.3 });
  const broth = standard(0xff_ff_ff, {
    map: brothTexture(rand),
    roughness: 0.22,
  });
  const noodle = standard(0xf4_dc_94, { roughness: 0.55 });
  const white = standard(0xfb_f8_ee, { roughness: 0.45 });
  const yolk = standard(0xf0_8a_1e, { roughness: 0.4 });
  const seaweed = standard(0x1c_2a_1c, { roughness: 0.8 });
  const stick = standard(0x8a_4a_22, { roughness: 0.6 });
  const iron = standard(0x2a_2e_34, { metalness: 0.4, roughness: 0.6 });
  const gold = brass();
  const tea = standard(0x9a_b8_4a, { roughness: 0.3 });
  const dough = standard(0xf4_e6_c4, { roughness: 0.6 });
  const seared = standard(0xc8_86_2a, { roughness: 0.7 });
  const soy = standard(0x3a_1e_10, { roughness: 0.25 });
  const oil = standard(0xc8_32_1c, { roughness: 0.3 });
  const tray = standard(0x2a_22_20, { roughness: 0.5 });
  const side = standard(0xf6_ee_e0, { roughness: 0.95 });
  const trim = standard(0x24_30_6a, { roughness: 0.6 });

  // ---- The bowl in the view's own frame
  const view = viewFrame(kit, FRONT);
  const RIM = 8.6;
  const BROTH = 7.7;
  lathe(
    kit,
    view.group,
    [
      [0, 0.9],
      [3.8, 0.9],
      [3.8, 1.1],
      [7.5, 2.6],
      [10.2, 5.2],
      [11.4, 8.2],
      [11.6, RIM],
      [11.2, RIM],
      [10.7, BROTH],
    ],
    glaze,
    1,
    64,
  );
  lathe(
    kit,
    view.group,
    [
      [3.6, 0],
      [4.4, 0],
      [4.3, 0.95],
      [3.7, 1.0],
    ],
    china,
    1,
    40,
  );
  for (const [r, y] of [
    [11.62, RIM - 0.05],
    [11.22, 7.7],
  ] as const) {
    part(
      view.group,
      new THREE.TorusGeometry(r, 0.13, 6, 64),
      china,
      0,
      y,
      0,
    ).rotation.x = Math.PI / 2;
  }
  const soup = part(
    view.group,
    new THREE.CircleGeometry(10.75, 56),
    broth,
    0,
    BROTH,
    0,
  );
  soup.rotation.x = -Math.PI / 2;

  // ---- Noodles: a nest in the broth, a tangle lifted on the chopsticks
  for (let k = 0; k < 11; k++) {
    const R = 2.2 + (k % 5) * 1.05;
    const cx = Math.sin(k * 1.7) * 1.6 - 1.2;
    const cz = Math.cos(k * 2.3) * 1.4 + 0.4;
    const points: THREE.Vector3[] = [];
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 2;
      const r = R * (1 + 0.2 * Math.sin(3 * a + k));
      points.push(
        new THREE.Vector3(
          cx + Math.cos(a) * r,
          BROTH + 0.2 + 0.22 * Math.sin(5 * a + k) + (k % 3) * 0.18,
          cz + Math.sin(a) * r,
        ),
      );
    }
    part(
      view.group,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points, true),
        70,
        0.3,
        6,
        true,
      ),
      noodle,
    );
  }
  const GRIP = new THREE.Vector3(-1.6, 17.4, 0.2);
  for (let k = 0; k < 11; k++) {
    const sx = -1.6 + Math.sin(k * 2.1) * 2.6;
    const sz = 0.4 + Math.cos(k * 1.3) * 2.2;
    const lean = (k - 5) * 0.14;
    part(
      view.group,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx, BROTH, sz),
          new THREE.Vector3(
            sx * 0.7 + GRIP.x * 0.3 + Math.sin(k) * 0.5,
            10.5,
            sz * 0.7,
          ),
          new THREE.Vector3(
            GRIP.x + lean * 0.6 + Math.cos(k * 3) * 0.3,
            14.2,
            GRIP.z + Math.sin(k * 2) * 0.3,
          ),
          new THREE.Vector3(GRIP.x + lean, GRIP.y + 0.35, GRIP.z + 0.25),
          new THREE.Vector3(GRIP.x + lean * 1.3, GRIP.y - 0.6, GRIP.z - 0.8),
          new THREE.Vector3(
            GRIP.x + lean * 1.6 + Math.sin(k * 5) * 0.3,
            GRIP.y - 2.4 - (k % 3) * 0.7,
            GRIP.z - 1.1,
          ),
        ]),
        40,
        0.29,
        6,
      ),
      noodle,
    );
  }
  for (const [dz, dy, turn] of [
    [0.55, 0.12, 0.0],
    [-0.45, -0.1, 0.07],
  ] as const) {
    const along = new THREE.Vector3(
      1,
      0.36 + turn,
      -0.12 + dz * 0.1,
    ).normalize();
    const one = part(
      view.group,
      new THREE.CylinderGeometry(0.26, 0.13, 17, 8),
      stick,
    );
    one.position.copy(GRIP).addScaledVector(along, 6.6);
    one.position.y += dy;
    one.position.z += dz;
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
  }

  // ---- On the broth: eggs, seaweed standing at the rim
  for (const [x, z, turn] of [
    [5.6, 3.6, 0.5],
    [3.4, 6.0, -0.3],
  ] as const) {
    const egg = eggHalf(kit, view.group, white, yolk);
    egg.position.set(x, BROTH + 0.75, z);
    egg.rotation.set(0.25, turn, -0.2);
    egg.scale.setScalar(2.0);
  }
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const lay = (
    x: number,
    y: number,
    z: number,
    face: readonly [number, number, number],
    size: number,
    picture: number,
    colour: number,
    shape: number,
    spin?: number,
  ) => {
    put(
      true,
      view.at(x, y, z),
      view.facing(...face),
      size * u,
      picture,
      colour,
      {
        shape,
        spin,
      },
    );
  };
  for (const [k, x] of [-4.4, -0.6, 3.2].entries()) {
    const sheet = part(
      view.group,
      new THREE.BoxGeometry(3.7, 5.6, 0.1),
      seaweed,
      x,
      10.4,
      -8.0 + Math.abs(k - 1) * 0.5,
    );
    sheet.rotation.set(-0.3, (1 - k) * 0.22, 0);
    sheet.updateMatrix();
    for (const dy of [-1.35, 1.35]) {
      point.set(0, dy, 0.12).applyMatrix4(sheet.matrix);
      normal.set(0, 0, 1).transformDirection(sheet.matrix);
      lay(
        point.x,
        point.y,
        point.z,
        [normal.x, normal.y, normal.z],
        2.7,
        SEAWEED,
        3,
        2,
        0,
      );
    }
  }
  // Pork in a fan, mushrooms, bamboo shoots, spring onion over everything
  for (let k = 0; k < 5; k++) {
    lay(
      -7.0 + k * 1.55,
      BROTH + 0.5 + k * 0.14,
      4.6 - k * 0.5,
      [-0.3, 1, 0.3],
      4.8,
      PORK,
      0,
      0,
    );
  }
  for (let k = 0; k < 6; k++) {
    lay(
      5.4 + Math.cos(k * 1.1) * 2.0,
      BROTH + 0.5,
      -3.4 + Math.sin(k * 1.1) * 2.0,
      [0.1, 1, 0.3],
      2.9,
      MUSHROOM,
      2,
      1,
    );
  }
  for (let k = 0; k < 7; k++) {
    lay(
      -6.6 + (k % 4) * 0.9,
      BROTH + 0.45 + (k % 2) * 0.2,
      -4.6 + Math.floor(k / 4) * 1.4,
      [0, 1, 0.3],
      2.8,
      BAMBOO,
      4,
      0,
      0.9 + k * 0.1,
    );
  }
  for (let k = 0; k < 46; k++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 9.4;
    lay(
      Math.cos(a) * r,
      BROTH + 0.75 + rand() * 0.35,
      Math.sin(a) * r,
      [(rand() - 0.5) * 0.5, 1, 0.2 + (rand() - 0.5) * 0.5],
      1.45,
      ONION,
      1,
      0,
    );
  }
  // The waves painted round the bowl
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    for (const [y, r, size] of [
      [6.7, 10.95, 2.9],
      [4.2, 9.35, 2.4],
    ] as const) {
      const turn = a + (y < 5 ? Math.PI / 24 : 0);
      lay(
        Math.cos(turn) * r,
        y,
        Math.sin(turn) * r,
        [Math.cos(turn), -0.42, Math.sin(turn)],
        size,
        WAVE,
        3,
        2,
        0,
      );
    }
  }

  // ---- Spring onion, mushrooms, pork, seaweed and bamboo strewn out to the frame, as many as the code still needs
  strewToFill(kit, 5.0 * u, PROPS, 1.7 * u, () => {
    const r = rand();
    if (r < 0.34) return { picture: ONION, colour: 1, shape: 0, size: 0.72 };
    if (r < 0.52) return { picture: MUSHROOM, colour: 2, shape: 1 };
    if (r < 0.66) return { picture: PORK, colour: 0, shape: 0 };
    if (r < 0.84) return { picture: SEAWEED, colour: 3, shape: 2, size: 0.85 };
    return { picture: BAMBOO, colour: 4, shape: 0 };
  });

  // ---- Glossy beads round the bowl's rim
  kit.hang((i, radius) => {
    const a = i * 2.399_96 + 0.4;
    return new THREE.Vector3(
      Math.cos(a) * 11.4 * u,
      RIM * u + radius,
      Math.sin(a) * 11.4 * u,
    );
  });

  // ---- Beside it: dumplings, a teapot and a cup, a spoon on its tray
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.3, 1.25);
    const plate = part(
      set,
      new THREE.CylinderGeometry(3.4, 3.0, 0.24, 40),
      china,
      0,
      0.12,
      0,
    );
    plate.scale.z = 0.8;
    for (let k = 0; k < 5; k++) {
      const one = part(
        set,
        new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        k % 2 ? dough : seared,
        -2.0 + k * 1.0,
        0.24,
        -0.4 + (k % 2) * 0.2,
      );
      one.scale.set(0.55, 0.62, 1.25);
      one.rotation.y = 0.2;
    }
    bowl(kit, set, 1.2, 1.9, china, soy, 0.9, 0.6);
  }
  let steam: THREE.PointsMaterial | undefined;
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.25);
    lathe(
      kit,
      set,
      [
        [0, 0],
        [1.6, 0],
        [2.5, 0.8],
        [2.7, 1.8],
        [2.2, 2.9],
        [1.2, 3.3],
        [1.2, 3.5],
        [0, 3.6],
      ],
      iron,
      1,
      32,
    );
    part(set, new THREE.SphereGeometry(0.32, 10, 8), iron, 0, 3.8, 0);
    const spout = part(
      set,
      new THREE.CylinderGeometry(0.22, 0.4, 2.0, 10),
      iron,
      2.9,
      2.4,
      0,
    );
    spout.rotation.z = -0.9;
    part(
      set,
      new THREE.TorusGeometry(2.1, 0.13, 6, 24, Math.PI),
      gold,
      0,
      3.1,
      0,
    );
    bowl(kit, set, -0.4, 3.0, china, tea, 1.1, 1.3);
    steam = steamOver(set, -0.4, 4.6, 3.0, 2.2 * u, 5);
  }
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.45, 1.2);
    part(set, new THREE.BoxGeometry(5.6, 0.2, 2.8), tray, 0, 0.1, 0);
    const scoop = part(
      set,
      new THREE.SphereGeometry(
        1,
        16,
        10,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      ),
      china,
      -1.4,
      0.75,
      0,
    );
    scoop.scale.set(1.0, 0.55, 0.75);
    (scoop.material as THREE.Material).side = THREE.DoubleSide;
    const handle = part(
      set,
      new THREE.BoxGeometry(2.6, 0.14, 0.5),
      china,
      0.5,
      0.95,
      0,
    );
    handle.rotation.z = 0.22;
    bowl(kit, set, 1.9, 0.1, china, oil, 0.75, 0.6);
  }
  // The bowl's own steam (in the world's frame: the bowl sinks under it)
  const wisps = steamOver(kit.group, -2 * u, 12 * u, -3 * u, 6 * u, 6, 1.9 * u);

  // ---- The finder eyes: a small bowl inside each square of spring onion
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.CylinderGeometry(1.46, 0.9, 1.1, 28),
      kit.eyeDark[0],
      0,
      0.55,
      0,
    );
    part(
      to,
      new THREE.CylinderGeometry(1.22, 1.22, 0.08, 24),
      kit.eyeDark[1],
      0,
      1.12,
      0,
    );
  });

  // ---- The frame's things on the painted band
  if (frameId === "bamboo") {
    bandRails(kit, stick, [0.04, 0.96], 0.22);
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.CylinderGeometry(0.5, 0.5, 0.9, 12),
        stick,
        0,
        0.45,
        0,
      );
    });
  } else if (frameId === "lacquer") {
    alongBand(kit, new THREE.SphereGeometry(0.18, 8, 6), [gold], {
      step: 1,
      inset: 0.5,
      y: 0.1,
    });
    atCorners(kit, (to) => {
      part(to, new THREE.SphereGeometry(0.6, 16, 12), gold, 0, 0.5, 0);
    });
  } else {
    bandRails(kit, china);
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.SphereGeometry(0.85, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        china,
        0,
        0.02,
        0,
      ).scale.y = 0.6;
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: 24.2 * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? ONION : SEAWEED,
      colour: (cell.x + cell.y) % 2 ? 1 : 3,
      shape: (cell.x + cell.y) % 2 ? 0 : 2,
    }),
    recolour(p) {
      floor.color.setHex(p.cloth);
      glaze.color.setHex(p.bowl);
      trim.color.setHex(p.trim);
    },
    onLight(light, time, left) {
      const drift = motion ? 0.8 + 0.2 * Math.sin(time * 1.3) : 1;
      const strength = (STEAM[light] ?? 0.3) * drift * left;
      if (steam) steam.opacity = strength;
      wisps.opacity = strength * 1.3;
    },
  });
}

export const ramen: SceneDefinition = foodScene("ramen", 0xfb_f8_f0, build);

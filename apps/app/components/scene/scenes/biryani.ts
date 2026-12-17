import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  bowl,
  CURL,
  chunkPicture,
  curlPicture,
  foodScene,
  grainsTexture,
  lathe,
  leafPicture,
  paintCloth,
  paintDotRows,
  paintQuietEdge,
  paintRings,
  repeatMotif,
  STEAM,
  starPicture,
  steamOver,
  strewToFill,
} from "./food-kit";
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
 * Biryani: a copper handi on a ring, heaped with saffron rice, fried onions,
 * mint, pieces in masala, whole spices and halves of boiled egg; beside it a
 * bowl of raita, a bowl of salan and a plate of onion rings and lemon. At
 * each finder eye a small handi in a square of fried onions.
 *
 * At an angle the handi is free of the code. Every curl of onion, mint leaf,
 * piece and star of spice has a second pose flat inside one dark module and
 * flies there as the scene turns to face you (piece-kit.ts).
 */

interface BiryaniPalette extends KitPalette {
  /** The cloth's tint (light) */
  cloth: number;
  /** The handi */
  metal: number;
  /** The tile's trim line */
  trim: number;
}

// darks: fried onion, mint, masala, whole spice, saffron
const PALETTES: Record<string, BiryaniPalette> = {
  mixed: {
    darks: [0x5e_38_10, 0x1f_3d_1a, 0x6a_24_10, 0x4a_2c_10, 0x7a_36_08],
    pales: [0xf6_e3_b0, 0xff_f6_e0, 0xf2_e6_c0],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xe8_e0_a0],
    cloth: 0xfd_f6_ea,
    metal: 0xc2_6a_3c,
    trim: 0x9c_2a_2a,
  },
  saffron: {
    darks: [0x6b_4a_00, 0x7a_36_08, 0x6e_44_0a, 0x5e_3a_10, 0x6a_2c_08],
    pales: [0xf8_e6_a8, 0xff_f6_e0, 0xf6_d8_90],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xf8_e4_a8],
    cloth: 0xfe_f6_e0,
    metal: 0xd8_a8_4a,
    trim: 0xb0_6a_1a,
  },
  mint: {
    darks: [0x5a_3a_12, 0x1f_3d_1a, 0x2a_4a_14, 0x16_30_1c, 0x3a_4a_08],
    pales: [0xe2_f2_dc, 0xff_ff_f0, 0xf2_ee_c8],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    cloth: 0xf5_fb_ee,
    metal: 0xc2_6a_3c,
    trim: 0x3a_6a_2a,
  },
  masala: {
    darks: [0x5e_30_12, 0x4a_14_20, 0x6a_20_10, 0x5a_2a_08, 0x3a_12_18],
    pales: [0xf7_d6_c8, 0xff_f2_e8, 0xf6_e0_b8],
    lights: [0xf4_b0_8a, 0xf2_c8_6a, 0xf6_c0_b0, 0xf8_dc_a0],
    cloth: 0xfd_f2_ec,
    metal: 0xb8_5a_38,
    trim: 0x7a_20_28,
  },
  indigo: {
    darks: [0x5a_3a_14, 0x1c_24_58, 0x26_30_6a, 0x18_1e_44, 0x2a_1c_50],
    pales: [0xdc_e4_f8, 0xff_ff_ff, 0xf2_ea_d0],
    lights: [0xc8_d4_f6, 0xf2_d8_8a, 0xdc_dc_f8, 0xb8_cc_f0],
    cloth: 0xf6_f8_fd,
    metal: 0xd4_d8_de,
    trim: 0x26_30_6a,
  },
  noir: {
    darks: [0x3a_28_12, 0x1e_1c_1a, 0x2a_24_1c, 0x30_26_10, 0x18_16_14],
    pales: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    cloth: 0xfa_f6_ee,
    metal: 0xc8_a0_5a,
    trim: 0x1e_1c_1a,
  },
};

const ONION = 0;
const MINT = 1;
const PIECE = 2;
const SPICE = 3;
/** The props beside the handi: how far round from the front, how far out, how much room (in u). */
const PROPS = [
  [-0.56, 13.4, 4],
  [0.58, 13.5, 4],
  [0.03, 14.3, 3.8],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  cloth: { ground: "#9c2a2a", line: "#f6e6c4" },
  lattice: { ground: "#1f5a5a", line: "#e8c46a" },
  petals: { ground: "#fbeee6", line: "#c0566a" },
};

/** The printed cloth over the whole tile, and the frame's band painted on it. */
function clothTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px) => {
    const unit = TILE_UNIT;
    paintCloth(context, px);
    // Eight-pointed stars and small diamonds by turns, every 3 modules
    repeatMotif(context, px, 3, (row, col) => {
      if ((row + col) % 2 === 0) {
        context.strokeStyle = "rgba(40,110,110,0.2)";
        context.lineWidth = 2;
        for (let k = 0; k < 2; k++) {
          context.rotate(Math.PI / 4);
          context.strokeRect(
            -unit * 0.55,
            -unit * 0.55,
            unit * 1.1,
            unit * 1.1,
          );
        }
        context.fillStyle = "rgba(214,150,50,0.3)";
        context.beginPath();
        context.arc(0, 0, unit * 0.18, 0, 7);
        context.fill();
      } else {
        context.fillStyle = "rgba(190,70,50,0.17)";
        context.rotate(Math.PI / 4);
        context.fillRect(-unit * 0.3, -unit * 0.3, unit * 0.6, unit * 0.6);
      }
    });
    // The handi's ring left on the cloth at the middle, in pale gold
    paintRings(context, px, size, [
      [10.2, 5],
      [9.2, 1.5],
      [5.2, 3],
      [1.6, 2],
    ]);
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.cloth as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "lattice") {
        // A lattice of gold diagonals, a gold line each side
        context.strokeStyle = art.line;
        context.lineWidth = 2;
        for (let x = -width; x < length + width; x += unit * 0.75) {
          context.beginPath();
          context.moveTo(x, 0);
          context.lineTo(x + width, width);
          context.moveTo(x + width, 0);
          context.lineTo(x, width);
          context.stroke();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else if (frameId === "petals") {
        // Rose petals strewn on cream, a rose line each side
        for (let k = 0; k < length / 9; k++) {
          const x = (k * 9 + ((k * 53) % 17)) % length;
          const y = width * (0.14 + (((k * 37) % 100) / 100) * 0.72);
          context.fillStyle = ["#e8809a", "#f2a8b8", "#d8506e", "#f6c4cc"][
            k % 4
          ] as string;
          context.beginPath();
          context.ellipse(x, y, unit * 0.3, unit * 0.18, k * 1.7, 0, 7);
          context.fill();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      } else {
        // The red cloth's border: a chain of cream diamonds, a dot between each, two lines
        context.strokeStyle = art.line;
        context.lineWidth = 2.5;
        context.strokeRect(-4, width * 0.1, length + 8, width * 0.8);
        for (let x = unit * 0.75; x < length; x += unit * 1.5) {
          context.save();
          context.translate(x, width * 0.5);
          context.rotate(Math.PI / 4);
          context.fillStyle = art.line;
          context.fillRect(
            -unit * 0.36,
            -unit * 0.36,
            unit * 0.72,
            unit * 0.72,
          );
          context.fillStyle = "#e8a83a";
          context.fillRect(-unit * 0.15, -unit * 0.15, unit * 0.3, unit * 0.3);
          context.restore();
          context.fillStyle = "#e8a83a";
          context.beginPath();
          context.arc(x + unit * 0.75, width * 0.5, unit * 0.12, 0, 7);
          context.fill();
        }
        paintDotRows(context, length, width, art.line, unit * 0.5, unit * 0.06);
      }
    });
    paintQuietEdge(context, px, art.line === "#f6e6c4" ? art.ground : art.line);
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice, motion = false } = context;
  const frameId = choice?.frame ?? "cloth";
  const cloth = standard(0xff_ff_ff, {
    map: clothTexture(context.size, frameId),
    roughness: 0.92,
  });
  const kit = createPieceKit<BiryaniPalette>(context, {
    id: "biryani",
    atlas: atlasTexture([
      curlPicture,
      leafPicture(),
      chunkPicture,
      starPicture(8),
    ]),
    pictures: 4,
    shapes: [domeShape(0.34, 5), reliefShape(CURL, 3)],
    lift: 4.4,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.25,
    roughness: 0.55,
    floor: cloth,
    warmth: { day: 0.7, golden: 0.35, night: 0.6 },
  });
  const { body, part, put, rand, u } = kit;

  // ---- Materials
  const metal = standard(0xc2_6a_3c, { metalness: 0.85, roughness: 0.3 });
  metal.side = THREE.DoubleSide;
  const gold = brass();
  const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.24 });
  const china = standard(0xf8_f6_f0, { roughness: 0.3 });
  const rice = standard(0xff_ff_ff, {
    map: grainsTexture(
      rand,
      "#f3dfa6",
      ["#fffdf2", "#fff6d8", "#f7d66e", "#f0a030", "#ffffff", "#e9c46a"],
      5200,
      11,
    ),
    roughness: 0.85,
  });
  const white = standard(0xfb_f8_ee, { roughness: 0.45 });
  const yolk = standard(0xf2_a8_1e, { roughness: 0.5 });
  const raita = standard(0xf7_f5_ec, { roughness: 0.4 });
  const salan = standard(0x9a_3a_14, { roughness: 0.3 });
  const green = standard(0x4a_8a_2a, { roughness: 0.5 });
  const red = standard(0xc8_50_2a, { roughness: 0.6 });
  const onion = standard(0xd9_9a_c4, { roughness: 0.45 });
  const lemon = standard(0xf2_d2_4a, { roughness: 0.5 });
  const side = standard(0xf6_ee_e0, { roughness: 0.95 });
  const trim = standard(0x9c_2a_2a, { roughness: 0.6 });

  // ---- The ring it stands on, the handi, its two ring handles
  lathe(
    kit,
    body,
    [
      [5.4, 0],
      [5.9, 0.3],
      [5.2, 1.3],
      [4.6, 1.3],
      [4.8, 0.3],
      [4.4, 0],
    ],
    gold,
    u,
  );
  const rimY = 11.6;
  lathe(
    kit,
    body,
    [
      [0, 1.1],
      [3.6, 1.1],
      [6.8, 1.8],
      [9.2, 3.6],
      [10.3, 6.0],
      [9.7, 8.1],
      [8.2, 9.5],
      [7.5, 10.1],
      [7.6, 10.7],
      [8.9, rimY - 0.2],
      [9.3, rimY],
      [9.0, rimY + 0.25],
      [7.6, rimY - 0.5],
      [0, rimY - 0.5],
    ],
    metal,
    u,
    64,
  );
  // Three bands turned into its shoulder
  for (const [r, y] of [
    [10.32, 6.0],
    [9.74, 8.1],
    [7.62, 10.4],
  ] as const) {
    part(
      body,
      new THREE.TorusGeometry(r * u, 0.14 * u, 6, 64),
      gold,
      0,
      y * u,
      0,
    ).rotation.x = Math.PI / 2;
  }
  for (const sideways of [-1, 1]) {
    const a = FRONT + (sideways * Math.PI) / 2;
    const ring = part(
      body,
      new THREE.TorusGeometry(1.5 * u, 0.28 * u, 8, 24),
      gold,
      Math.cos(a) * 10.5 * u,
      7.0 * u,
      Math.sin(a) * 10.5 * u,
    );
    ring.rotation.y = Math.PI / 2 - a;
  }

  // ---- The rice, heaped over the rim
  const heapR = 8.3;
  const heapH = 5.4;
  const heapY = rimY - 0.4;
  const heap = part(
    body,
    new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    rice,
    0,
    heapY * u,
    0,
  );
  heap.scale.set(heapR * u, heapH * u, heapR * u);
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  /** A spot on the heap: `down` from its top (0 to 1), `round` it, `out` proud of it (in u) */
  const onHeap = (down: number, round: number, out: number) => {
    const tilt = down * 1.45;
    normal
      .set(
        (Math.sin(tilt) * Math.cos(round)) / heapR,
        Math.cos(tilt) / heapH,
        (Math.sin(tilt) * Math.sin(round)) / heapR,
      )
      .normalize();
    point
      .set(
        Math.sin(tilt) * Math.cos(round) * heapR * u,
        (heapY + Math.cos(tilt) * heapH) * u,
        Math.sin(tilt) * Math.sin(round) * heapR * u,
      )
      .addScaledVector(normal, out * u);
  };
  const scatter = (
    count: number,
    size: number,
    picture: number,
    colour: number,
    shape: number,
    deep = true,
  ) => {
    for (let i = 0; i < count; i++) {
      onHeap(0.08 + 0.92 * Math.sqrt(rand()), rand() * Math.PI * 2, 0.5);
      normal.x += (rand() - 0.5) * 0.5;
      normal.z += (rand() - 0.5) * 0.5;
      put(
        deep,
        point,
        normal,
        size * (0.85 + rand() * 0.3) * u,
        picture,
        colour,
        {
          shape,
        },
      );
    }
  };
  scatter(46, 3.1, ONION, 0, 1);
  scatter(30, 2.7, MINT, 1, 1);
  scatter(11, 3.0, PIECE, 2, 0);
  scatter(10, 2.4, SPICE, 3, 0);
  scatter(12, 2.2, ONION, 4, 1);
  scatter(16, 1.9, ONION, 0, 1, false);
  // Halves of boiled egg, their cut faces up
  for (const [down, round] of [
    [0.7, FRONT - 1.0],
    [0.5, FRONT - 0.25],
    [0.72, FRONT + 0.5],
    [0.52, FRONT + 1.35],
    [0.4, FRONT + 3.2],
  ] as const) {
    onHeap(down, round, 0.5);
    const egg = new THREE.Group();
    egg.position.copy(point);
    egg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    egg.rotateY(round * 3);
    egg.scale.setScalar(2.2 * u);
    const half = part(
      egg,
      new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      white,
    );
    half.scale.set(0.8, -0.55, 1.1);
    (half.material as THREE.Material).side = THREE.DoubleSide;
    part(egg, new THREE.CircleGeometry(1, 24), white, 0, 0.01, 0)
      .rotateX(-Math.PI / 2)
      .scale.set(0.8, 1.1, 1);
    part(
      egg,
      new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      yolk,
      0,
      0.01,
      0.1,
    ).scale.y = 0.35;
    body.add(egg);
  }

  // A brass serving spoon stood in the rice
  {
    const spoon = new THREE.Group();
    spoon.position.set(
      Math.cos(FRONT + 2.0) * 3.2 * u,
      (heapY + heapH * 0.8) * u,
      Math.sin(FRONT + 2.0) * 3.2 * u,
    );
    spoon.rotation.set(0, -(FRONT + 2.0), -0.95);
    spoon.scale.setScalar(u);
    part(
      spoon,
      new THREE.CylinderGeometry(0.2, 0.26, 6.4, 10),
      gold,
      0,
      3.2,
      0,
    );
    part(spoon, new THREE.SphereGeometry(0.5, 12, 8), gold, 0, 6.5, 0);
    body.add(spoon);
  }

  // ---- Fried onions, mint and whole spices strewn out to the frame, as many as the code still needs
  strewToFill(kit, 6.6 * u, PROPS, 1.7 * u, () => {
    const r = rand();
    if (r < 0.42)
      return { picture: ONION, colour: rand() < 0.8 ? 0 : 4, shape: 1 };
    if (r < 0.74) return { picture: MINT, colour: 1, shape: 1 };
    if (r < 0.9) return { picture: SPICE, colour: 3, shape: 0 };
    return { picture: PIECE, colour: 2, shape: 0 };
  });

  // ---- Glossy beads along the handi's rim
  kit.hang((i, radius) => {
    const a = i * 2.399_96 + 0.4;
    return new THREE.Vector3(
      Math.cos(a) * 9.2 * u,
      (rimY + 0.2) * u + radius,
      Math.sin(a) * 9.2 * u,
    );
  });

  // ---- Beside it: raita, salan with its steam, a plate of onion rings and lemon
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.25);
    part(
      set,
      new THREE.CylinderGeometry(3.2, 2.8, 0.14, 40),
      steel,
      0,
      0.07,
      0,
    );
    bowl(kit, set, 0, 0, china, raita, 2.3, 1.7);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const r = 0.5 + (k % 3) * 0.55;
      part(
        set,
        new THREE.CylinderGeometry(0.2, 0.2, 0.08, 8),
        k % 3 ? green : red,
        Math.cos(a) * r,
        1.52,
        Math.sin(a) * r,
      );
    }
    const sprig = part(
      set,
      new THREE.SphereGeometry(0.5, 10, 8),
      green,
      0,
      1.56,
      0,
    );
    sprig.scale.set(1, 0.2, 0.6);
  }
  let steam: THREE.PointsMaterial | undefined;
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0, 1.25);
    part(set, new THREE.CylinderGeometry(3.1, 2.7, 0.14, 40), gold, 0, 0.07, 0);
    bowl(kit, set, 0, 0, metal, salan, 2.3, 1.7);
    for (let k = 0; k < 3; k++) {
      const pod = part(
        set,
        new THREE.CapsuleGeometry(0.17, 1.5, 4, 10),
        green,
        -0.7 + k * 0.7,
        1.6,
        (k % 2) * 0.5 - 0.2,
      );
      pod.rotation.set(Math.PI / 2, 0, 0.6 + k * 0.5);
    }
    steam = steamOver(set, 0, 2.4, 0, 2.6 * u);
  }
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.4, 1.2);
    part(
      set,
      new THREE.CylinderGeometry(2.9, 2.5, 0.16, 40),
      steel,
      0,
      0.08,
      0,
    );
    for (let k = 0; k < 4; k++) {
      const ring = part(
        set,
        new THREE.TorusGeometry(0.85 - k * 0.08, 0.13, 6, 24),
        onion,
        -1.1 + k * 0.5,
        0.3 + k * 0.1,
        -0.5 + (k % 2) * 0.5,
      );
      ring.rotation.set(Math.PI / 2 - 0.2 * k, 0, 0);
    }
    for (let k = 0; k < 2; k++) {
      const wedge = part(
        set,
        new THREE.SphereGeometry(0.75, 14, 10, 0, Math.PI * 0.6),
        lemon,
        1.2 + k * 0.4,
        0.2,
        0.8 - k * 1.2,
      );
      wedge.rotation.set(-Math.PI / 2, 0, k);
    }
    const pod = part(
      set,
      new THREE.CapsuleGeometry(0.18, 1.7, 4, 10),
      green,
      0.2,
      0.34,
      1.5,
    );
    pod.rotation.set(Math.PI / 2, 0, 1.3);
  }
  // The handi's own steam (in the world's frame: the handi sinks under it)
  const wisps = steamOver(
    kit.group,
    0,
    (heapY + heapH + 1.2) * u,
    0,
    5 * u,
    5,
    1.5 * u,
  );

  // ---- The finder eyes: a small handi inside each square of fried onions
  atEyes(kit, (to) => {
    lathe(
      kit,
      to,
      [
        [0, 0],
        [0.9, 0],
        [1.4, 0.45],
        [1.46, 0.85],
        [1.15, 1.25],
        [1.3, 1.42],
        [1.0, 1.42],
        [0, 1.42],
      ],
      kit.eyeDark[0],
      1,
      28,
    );
    part(
      to,
      new THREE.SphereGeometry(0.98, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      kit.eyeDark[1],
      0,
      1.4,
      0,
    ).scale.y = 0.5;
  });

  // ---- The frame's things on the painted band
  if (frameId === "lattice") {
    bandRails(kit, gold);
    atCorners(kit, (to) => {
      part(to, new THREE.SphereGeometry(0.62, 18, 12), gold, 0, 0.5, 0);
      part(to, new THREE.SphereGeometry(0.2, 10, 8), gold, 0, 1.14, 0);
    });
  } else if (frameId === "petals") {
    const petal = new THREE.SphereGeometry(0.42, 10, 8);
    const pinks = [0xe8_80_9a, 0xd8_50_6e, 0xf2_a8_b8].map((color) =>
      standard(color, { roughness: 0.6 }),
    );
    for (const [row, inset] of [0.28, 0.72].entries()) {
      alongBand(kit, petal, pinks, {
        step: 0.9,
        inset,
        offset: row * 0.45,
        y: 0.1,
        scale: [1, 0.22, 0.62],
      });
    }
    alongBand(kit, new THREE.SphereGeometry(0.3, 8, 6), [green], {
      step: 2.7,
      inset: 0.5,
      y: 0.1,
      scale: [1.5, 0.3, 0.7],
    });
  } else {
    // Brass beads along the cloth's inner edge, a small copper dome at each corner
    alongBand(kit, new THREE.SphereGeometry(0.2, 8, 6), [gold], {
      step: 0.75,
      inset: 0.9,
      y: 0.16,
    });
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.SphereGeometry(0.9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        metal,
        0,
        0.02,
        0,
      ).scale.y = 0.7;
      part(to, new THREE.SphereGeometry(0.2, 10, 8), gold, 0, 0.72, 0);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (heapY + heapH + 3.2) * u,
    eyePiece: (cell) => ({
      picture: ONION,
      colour: (cell.x + cell.y) % 2 ? 0 : 4,
      shape: 1,
    }),
    recolour(p) {
      cloth.color.setHex(p.cloth);
      metal.color.setHex(p.metal);
      trim.color.setHex(p.trim);
    },
    onLight(light, time, left) {
      const drift = motion ? 0.8 + 0.2 * Math.sin(time * 1.3) : 1;
      const strength = (STEAM[light] ?? 0.3) * drift * left;
      if (steam) steam.opacity = strength;
      wisps.opacity = strength * 0.8;
    },
  });
}

export const biryani: SceneDefinition = foodScene("biryani", 0xfd_f6_ea, build);

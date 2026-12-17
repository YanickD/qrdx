import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  bowl,
  CURL,
  foodScene,
  lathe,
  leafPicture,
  paintCloth,
  paintQuietEdge,
  paintRings,
  petalPicture,
  slicePicture,
  sticksPicture,
  strewToFill,
} from "./food-kit";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  type KitPalette,
  paintBand,
  reliefShape,
  standard,
  TILE_UNIT,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Burger: a tall burger on a wooden board, two patties, two slices of cheese
 * melting over them, lettuce, tomato, onion and pickles, a seeded bun and a
 * pick through it with an olive; beside it a carton of fries, a milkshake
 * with cream and a cherry, two pots of sauce. At each finder eye a small bun
 * in a square of pickles and tomato.
 *
 * At an angle the burger is free of the code. Every slice of pickle and
 * tomato, ring of onion, leaf of lettuce, drip of cheese and chip has a
 * second pose flat inside one dark module and flies there as the scene turns
 * to face you (piece-kit.ts).
 */

interface BurgerPalette extends KitPalette {
  /** The bun */
  bun: number;
  /** The paper's tint (light) */
  cloth: number;
  /** The fries' carton and the straw */
  paint: number;
  /** The tile's trim line */
  trim: number;
}

// darks: grilled brown, pickle and lettuce, tomato, red onion, cheese
const PALETTES: Record<string, BurgerPalette> = {
  mixed: {
    darks: [0x5a_34_10, 0x24_48_1a, 0x6a_14_10, 0x4a_1a_4a, 0x6b_4a_00],
    pales: [0xff_f4_d8, 0xff_fa_ee, 0xf6_e6_b8],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xd8_ec_a0],
    bun: 0xd8_94_3c,
    cloth: 0xfe_f9_f0,
    paint: 0xc8_28_1e,
    trim: 0xb0_2a_22,
  },
  classic: {
    darks: [0x5a_34_10, 0x4a_30_0c, 0x6e_44_0a, 0x52_30_10, 0x6b_4a_00],
    pales: [0xf8_e6_a8, 0xff_f6_e0, 0xf6_d8_90],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xee_c8_70, 0xf8_e4_a8],
    bun: 0xdc_9c_44,
    cloth: 0xfe_f6_e2,
    paint: 0xe8_a8_2a,
    trim: 0x9a_6a_2a,
  },
  garden: {
    darks: [0x4a_3a_12, 0x24_48_1a, 0x2a_4a_14, 0x16_30_1c, 0x3a_4a_08],
    pales: [0xe2_f2_dc, 0xff_ff_f0, 0xf2_ee_c8],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    bun: 0xd8_a0_4a,
    cloth: 0xf6_fb_ee,
    paint: 0x3f_7a_34,
    trim: 0x3a_6a_2a,
  },
  ketchup: {
    darks: [0x5e_30_12, 0x4a_14_20, 0x6a_14_10, 0x3a_12_18, 0x6a_20_10],
    pales: [0xf7_d6_c8, 0xff_f2_e8, 0xf6_e0_b8],
    lights: [0xf4_b0_8a, 0xf2_c8_6a, 0xf6_c0_b0, 0xf8_dc_a0],
    bun: 0xd0_8a_3a,
    cloth: 0xfd_f2_ec,
    paint: 0xc8_28_1e,
    trim: 0x8a_1a_1a,
  },
  smoky: {
    darks: [0x2a_26_2c, 0x1c_24_30, 0x6a_2a_08, 0x3a_1a_3a, 0x6a_40_00],
    pales: [0xe6_e2_ea, 0xff_ff_ff, 0xf2_e6_c8],
    lights: [0xf2_b8_5a, 0xf6_d8_8a, 0xdc_d8_e6, 0xf4_c8_8a],
    bun: 0x4a_42_42,
    cloth: 0xf7_f6_f9,
    paint: 0x2a_26_2c,
    trim: 0x2a_26_2c,
  },
  noir: {
    darks: [0x3a_28_12, 0x1e_1c_1a, 0x2a_24_1c, 0x18_16_14, 0x30_26_10],
    pales: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    bun: 0xc8_a0_60,
    cloth: 0xfa_f6_ee,
    paint: 0x1e_1c_1a,
    trim: 0x1e_1c_1a,
  },
};

const PICKLE = 0;
const TOMATO = 1;
const ONION = 2;
const LETTUCE = 3;
const DRIP = 4;
const CHIPS = 5;
/** The props beside the board: how far round from the front, how far out, how much room (in u). */
const PROPS = [
  [-0.58, 13.6, 3.8],
  [0.6, 13.6, 3.6],
  [0.02, 14.4, 3.6],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  diner: { ground: "#fbf6ec", line: "#1f5a5a" },
  sauces: { ground: "#fff4dc", line: "#c8281e" },
  bun: { ground: "#c98a3a", line: "#8a5a1e" },
};

/** The paper over the whole tile, and the frame's band painted on it. */
function paperTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px) => {
    const unit = TILE_UNIT;
    paintCloth(context, px, "#fffefa", "rgba(120,120,120,0.03)");
    // Pinstripes crossing on the slant, red one way and blue the other
    context.lineWidth = 1.6;
    for (let k = -px; k < px * 2; k += unit * 2) {
      context.strokeStyle = "rgba(200,60,50,0.17)";
      context.beginPath();
      context.moveTo(k, 0);
      context.lineTo(k + px, px);
      context.stroke();
      context.strokeStyle = "rgba(50,100,160,0.15)";
      context.beginPath();
      context.moveTo(k + px, 0);
      context.lineTo(k, px);
      context.stroke();
    }
    // The board's ring left on the paper at the middle, in pale gold
    paintRings(context, px, size, [
      [11, 5],
      [10.2, 1.5],
      [8.2, 3],
      [2, 2],
    ]);
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.diner as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "sauces") {
        // A line of ketchup and a line of mustard, squeezed in waves
        for (const [colour, y, phase] of [
          ["#c8281e", 0.34, 0],
          ["#eab020", 0.68, 1.6],
        ] as const) {
          context.strokeStyle = colour;
          context.lineWidth = unit * 0.34;
          context.lineCap = "round";
          context.beginPath();
          for (let x = -unit; x <= length + unit; x += 4) {
            context.lineTo(
              x,
              width * y + Math.sin(x / (unit * 0.42) + phase) * width * 0.12,
            );
          }
          context.stroke();
        }
      } else if (frameId === "bun") {
        // A seeded crust
        for (let k = 0; k < length / 7; k++) {
          const x = (k * 7 + ((k * 53) % 11)) % length;
          const y = width * (0.12 + (((k * 37) % 100) / 100) * 0.76);
          context.fillStyle = k % 3 ? "#fff1cc" : "#f6dfa6";
          context.beginPath();
          context.ellipse(x, y, unit * 0.2, unit * 0.1, k * 1.9, 0, 7);
          context.fill();
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else {
        // Two rows of checks, a line each side
        const cell = width / 2;
        context.fillStyle = art.line;
        for (let x = 0; x < length; x += cell) {
          const odd = Math.round(x / cell) % 2;
          context.fillRect(x, odd ? 0 : cell, cell, cell);
        }
        context.fillStyle = "#e8b83a";
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      }
    });
    paintQuietEdge(context, px, art.line);
  });
}

/** A ruffled ring of lettuce, drooping at its edge. */
function ruffle(radius: number, waves: number) {
  const ring = new THREE.RingGeometry(radius * 0.4, radius, 96, 4);
  ring.rotateX(-Math.PI / 2);
  const position = ring.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const t = (Math.hypot(x, z) / radius - 0.4) / 0.6;
    position.setY(
      i,
      radius * t * (0.07 * Math.sin(Math.atan2(z, x) * waves) - 0.09 * t),
    );
  }
  ring.computeVertexNormals();
  return ring;
}

/** A square of cheese draped over a round patty `radius` across. */
function drape(across: number, radius: number) {
  const sheet = new THREE.PlaneGeometry(across, across, 16, 16);
  sheet.rotateX(-Math.PI / 2);
  const position = sheet.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const r = Math.hypot(x, z);
    if (r <= radius) continue;
    const over = r - radius;
    const pull = (radius + over * 0.3) / r;
    position.setXYZ(i, x * pull, -over * 0.95, z * pull);
  }
  sheet.computeVertexNormals();
  return sheet;
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "diner";
  const paper = standard(0xff_ff_ff, {
    map: paperTexture(context.size, frameId),
    roughness: 0.9,
  });
  const kit = createPieceKit<BurgerPalette>(context, {
    id: "burger",
    atlas: atlasTexture([
      slicePicture({ seeds: 12, rim: 120, face: 205 }),
      slicePicture({ spokes: 6, seeds: 10, rim: 150 }),
      slicePicture({ hole: 30, rim: 150, face: 225 }),
      leafPicture(1.15),
      petalPicture,
      sticksPicture,
    ]),
    pictures: 6,
    shapes: [domeShape(0.14, 4), reliefShape(CURL, 3)],
    lift: 4.2,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.25,
    roughness: 0.5,
    floor: paper,
    warmth: { day: 0.7, golden: 0.35, night: 0.6 },
  });
  const { body, part, put, rand, u } = kit;

  // ---- Materials
  const wood = standard(0xb5_79_3f, { roughness: 0.75 });
  const bun = standard(0xd8_94_3c, { roughness: 0.5 });
  const crumb = standard(0xf6_e2_b0, { roughness: 0.85 });
  const patty = standard(0x4e_2c_18, { roughness: 0.92 });
  const cheese = standard(0xf8_b8_2c, {
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const lettuce = standard(0x6a_b0_3a, {
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const steel = standard(0xdc_e0_e6, { metalness: 0.9, roughness: 0.24 });
  const olive = standard(0x5a_7a_22, { roughness: 0.35 });
  const red = standard(0xc8_28_1e, { roughness: 0.4 });
  const mustard = standard(0xea_b0_20, { roughness: 0.45 });
  const paint = standard(0xc8_28_1e, { roughness: 0.7 });
  const card = standard(0xfb_f6_ec, { roughness: 0.8 });
  const china = standard(0xf8_f6_f0, { roughness: 0.3 });
  const chip = standard(0xf2_c0_4a, { roughness: 0.7 });
  const glass = standard(0xee_f6_f8, {
    roughness: 0.08,
    transparent: true,
    opacity: 0.32,
  });
  const shake = standard(0xf2_a8_b8, { roughness: 0.5 });
  const cream = standard(0xff_fb_f2, { roughness: 0.6 });
  const side = standard(0xf6_ee_e4, { roughness: 0.95 });
  const trim = standard(0xb0_2a_22, { roughness: 0.6 });

  // ---- The board, then the burger from the bottom up
  lathe(
    kit,
    body,
    [
      [0, 0],
      [10.8, 0],
      [11, 0.2],
      [11, 0.6],
      [10.7, 0.8],
      [0, 0.8],
    ],
    wood,
    u,
    48,
  );
  const disc = (
    material: THREE.Material,
    radius: number,
    from: number,
    to: number,
    round = 0.35,
  ) =>
    lathe(
      kit,
      body,
      [
        [0, from],
        [radius - round, from],
        [radius, from + round],
        [radius, to - round],
        [radius - round, to],
        [0, to],
      ],
      material,
      u,
      48,
    );
  /** Heights in the stack, stretched above the bottom bun so that it stands tall */
  const at = (y: number) => 2.9 + (y - 2.9) * 1.45;
  disc(bun, 8.2, 0.8, 2.9, 0.7);
  disc(crumb, 7.9, 2.9, 3.05, 0.05);
  part(body, ruffle(9.5 * u, 13), lettuce, 0, at(3.3) * u, 0);
  disc(patty, 8.3, at(3.3), at(5.0));
  part(body, drape(15.6 * u, 8.25 * u), cheese, 0, at(5.08) * u, 0).rotation.y =
    0.4;
  disc(crumb, 6.5, at(5.1), at(6.4), 0.2);
  disc(patty, 8.1, at(6.4), at(8.0));
  part(body, drape(15.2 * u, 8.05 * u), cheese, 0, at(8.08) * u, 0).rotation.y =
    1.15;
  part(body, ruffle(9.2 * u, 11), lettuce, 0, at(8.75) * u, 0).rotation.y = 0.5;
  // The top bun: a dome, a little askew
  const crown = new THREE.Group();
  crown.position.set(0.3 * u, at(8.7) * u, -0.2 * u);
  crown.rotation.set(0.05, 0, -0.07);
  body.add(crown);
  const dome = part(
    crown,
    new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    bun,
    0,
    0.2 * u,
    0,
  );
  dome.scale.set(8.4 * u, 5.3 * u, 8.4 * u);
  part(
    crown,
    new THREE.CylinderGeometry(8.4 * u, 8.0 * u, 0.5 * u, 48),
    bun,
    0,
    0,
    0,
  );
  crown.updateMatrix();
  // The pick through it: an olive and a small tomato
  part(
    crown,
    new THREE.CylinderGeometry(0.1 * u, 0.1 * u, 7 * u, 6),
    steel,
    0,
    7.5 * u,
    0,
  );
  const fruit = part(
    crown,
    new THREE.SphereGeometry(1.0 * u, 16, 12),
    olive,
    0,
    8.6 * u,
    0,
  );
  fruit.scale.y = 1.25;
  part(crown, new THREE.SphereGeometry(0.4 * u, 10, 8), red, 0, 9.75 * u, 0);
  part(crown, new THREE.SphereGeometry(1.15 * u, 16, 12), red, 0, 6.4 * u, 0);
  part(crown, new THREE.SphereGeometry(0.3 * u, 8, 6), steel, 0, 11.0 * u, 0);

  // ---- What pokes out between the layers
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  /** Pieces round the stack at height `y`, `r` out, facing `up` as well as out */
  const round = (
    count: number,
    y: number,
    r: number,
    up: number,
    size: number,
    picture: number,
    colour: number,
    shape: number,
    turn = 0,
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + turn + (rand() - 0.5) * 0.12;
      point.set(
        Math.cos(a) * r * u,
        (at(y) + (rand() - 0.5) * 0.2) * u,
        Math.sin(a) * r * u,
      );
      normal.set(Math.cos(a), up + (rand() - 0.5) * 0.2, Math.sin(a));
      put(
        true,
        point,
        normal,
        size * (0.9 + rand() * 0.2) * u,
        picture,
        colour,
        {
          shape,
          spin:
            picture === DRIP || picture === LETTUCE
              ? (rand() - 0.5) * 0.4
              : undefined,
        },
      );
    }
  };
  round(18, 3.1, 9.0, -0.25, 3.4, LETTUCE, 1, 1);
  round(12, 4.6, 8.45, -0.02, 2.5, DRIP, 4, 1, 0.3);
  round(9, 5.75, 7.6, 2.2, 4.6, TOMATO, 2, 0);
  round(8, 6.25, 7.9, 1.6, 3.8, ONION, 3, 0, 0.35);
  round(12, 7.6, 8.25, -0.02, 2.4, DRIP, 4, 1, 0.1);
  round(12, 8.55, 8.2, 1.4, 3.0, PICKLE, 1, 0, 0.2);
  round(16, 8.75, 8.9, -0.2, 3.2, LETTUCE, 1, 1, 0.2);
  // Sesame seeds on the bun (pale: they shrink away)
  for (let i = 0; i < 80; i++) {
    const tilt = 0.12 + 1.15 * Math.sqrt(rand());
    const a = rand() * Math.PI * 2;
    normal.set(
      (Math.sin(tilt) * Math.cos(a)) / 8.4,
      Math.cos(tilt) / 5.3,
      (Math.sin(tilt) * Math.sin(a)) / 8.4,
    );
    point
      .set(
        Math.sin(tilt) * Math.cos(a) * 8.4 * u,
        (0.2 + Math.cos(tilt) * 5.3) * u,
        Math.sin(tilt) * Math.sin(a) * 8.4 * u,
      )
      .applyMatrix4(crown.matrix);
    put(
      false,
      point,
      normal.transformDirection(crown.matrix),
      1.0 * u,
      LETTUCE,
      0,
      {
        shape: 0,
      },
    );
  }

  // ---- Pickles, tomato, onion, lettuce and chips strewn out to the frame, as many as the code still needs
  strewToFill(kit, 11.3 * u, PROPS, 1.7 * u, () => {
    const r = rand();
    if (r < 0.24) return { picture: PICKLE, colour: 1, shape: 0 };
    if (r < 0.46) return { picture: TOMATO, colour: 2, shape: 0 };
    if (r < 0.62) return { picture: ONION, colour: 3, shape: 0 };
    if (r < 0.8) return { picture: CHIPS, colour: 4, shape: 0 };
    return { picture: LETTUCE, colour: 1, shape: 1 };
  });

  // ---- Glossy beads round the board's edge
  kit.hang((i, radius) => {
    const a = i * 2.399_96 + 0.4;
    return new THREE.Vector3(
      Math.cos(a) * 10.2 * u,
      0.8 * u + radius,
      Math.sin(a) * 10.2 * u,
    );
  });

  // ---- Beside it: a carton of fries, a milkshake, two pots of sauce
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.5, 1.25);
    const carton = part(
      set,
      new THREE.CylinderGeometry(2.3, 1.5, 4.2, 4, 1, true),
      paint,
      0,
      2.1,
      0,
    );
    (carton.material as THREE.Material).side = THREE.DoubleSide;
    carton.rotation.y = Math.PI / 4;
    carton.scale.z = 0.62;
    const band = part(
      set,
      new THREE.CylinderGeometry(2.14, 1.98, 0.9, 4, 1, true),
      card,
      0,
      3.0,
      0,
    );
    band.rotation.y = Math.PI / 4;
    band.scale.set(1.02, 1, 0.64);
    for (let k = 0; k < 26; k++) {
      const stick = part(
        set,
        new THREE.BoxGeometry(0.34, 3.6 + (k % 4) * 0.5, 0.34),
        chip,
        -1.4 + (k % 7) * 0.46,
        4.2 + (k % 3) * 0.2,
        -0.5 + (k % 3) * 0.5,
      );
      stick.rotation.set((k % 5) * 0.09 - 0.18, k, ((k % 7) - 3) * 0.1);
    }
  }
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0, 1.25);
    lathe(
      kit,
      set,
      [
        [0, 0],
        [1.5, 0],
        [1.6, 0.2],
        [0.5, 0.5],
        [0.45, 1.2],
        [1.2, 1.9],
        [1.9, 6.4],
        [2.0, 6.4],
      ],
      glass,
      1,
      28,
    );
    lathe(
      kit,
      set,
      [
        [0, 1.6],
        [1.05, 2.0],
        [1.7, 6.2],
        [0, 6.2],
      ],
      shake,
      1,
      24,
    );
    for (const [r, y] of [
      [1.75, 6.6],
      [1.3, 7.5],
      [0.8, 8.2],
    ] as const) {
      part(set, new THREE.SphereGeometry(r, 16, 10), cream, 0, y, 0).scale.y =
        0.7;
    }
    part(set, new THREE.SphereGeometry(0.55, 14, 10), red, 0.1, 8.95, 0);
    const straw = part(
      set,
      new THREE.CylinderGeometry(0.16, 0.16, 6.5, 8),
      paint,
      1.0,
      7.0,
      0.3,
    );
    straw.rotation.z = -0.3;
  }
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.4, 1.2);
    part(
      set,
      new THREE.CylinderGeometry(3.0, 2.7, 0.16, 6),
      wood,
      0,
      0.08,
      0,
    ).scale.z = 0.75;
    bowl(kit, set, -1.2, 0, china, red, 1.15, 0.95);
    bowl(kit, set, 1.3, 0.2, china, mustard, 1.15, 0.95);
    for (let k = 0; k < 4; k++) {
      const stick = part(
        set,
        new THREE.BoxGeometry(0.32, 0.32, 2.6),
        chip,
        -0.6 + k * 0.4,
        0.36,
        1.55 + (k % 2) * 0.2,
      );
      stick.rotation.y = 1.2 + k * 0.25;
    }
  }

  // ---- The finder eyes: a small bun inside each square of pickles and tomato
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.CylinderGeometry(1.46, 1.4, 0.5, 24),
      kit.eyeDark[1],
      0,
      0.25,
      0,
    );
    part(
      to,
      new THREE.SphereGeometry(1.44, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      kit.eyeDark[0],
      0,
      0.5,
      0,
    ).scale.y = 0.62;
  });

  // ---- The frame's things on the painted band
  if (frameId === "sauces") {
    atCorners(kit, (to, k) => {
      part(
        to,
        new THREE.SphereGeometry(0.8, 16, 12),
        k % 2 ? mustard : red,
        0,
        0.6,
        0,
      );
    });
  } else if (frameId === "bun") {
    const seed = new THREE.SphereGeometry(0.2, 8, 6);
    for (const [row, inset] of [0.25, 0.75].entries()) {
      alongBand(kit, seed, [cream], {
        step: 0.85,
        inset,
        offset: row * 0.4,
        y: 0.06,
        scale: [1.6, 0.45, 0.8],
      });
    }
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.CylinderGeometry(0.85, 0.85, 0.24, 20),
        olive,
        0,
        0.12,
        0,
      );
    });
  } else {
    bandRails(kit, steel);
    atCorners(kit, (to) => {
      part(to, new THREE.SphereGeometry(0.62, 18, 12), steel, 0, 0.5, 0);
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: 23.4 * u,
    eyePiece: (cell) =>
      (cell.x + cell.y) % 2
        ? { picture: PICKLE, colour: 1, shape: 0 }
        : { picture: TOMATO, colour: 2, shape: 0 },
    recolour(p) {
      paper.color.setHex(p.cloth);
      bun.color.setHex(p.bun);
      paint.color.setHex(p.paint);
      trim.color.setHex(p.trim);
    },
  });
}

export const burger: SceneDefinition = foodScene("burger", 0xfe_f9_f0, build);

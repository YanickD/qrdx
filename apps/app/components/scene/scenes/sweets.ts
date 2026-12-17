import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  ballPicture,
  bandRails,
  bowl,
  CURL,
  diamondPicture,
  foodScene,
  lathe,
  paintCloth,
  paintDotRows,
  paintQuietEdge,
  paintRings,
  petalPicture,
  repeatMotif,
  spiralPicture,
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
 * Thali of sweets: three silver thalis on one stand, jalebis and barfi with
 * silver leaf on the lowest, gulab jamun on the middle one, a pyramid of
 * laddoos on top, rose petals over them; beside it a bowl of gulab jamun in
 * syrup, an open box of barfi, a plate of kaju katli. At each finder eye a
 * laddoo in a square of barfi.
 *
 * At an angle the stand is free of the code. Every jalebi, laddoo, gulab
 * jamun, diamond of barfi and rose petal has a second pose flat inside one
 * dark module and flies there as the scene turns to face you (piece-kit.ts).
 */

interface SweetsPalette extends KitPalette {
  /** The cloth's tint (light) */
  cloth: number;
  /** The stand and its thalis */
  metal: number;
  /** The box of sweets */
  paint: number;
  /** The tile's trim line */
  trim: number;
}

// darks: jalebi, laddoo, gulab jamun, pistachio barfi, rose
const PALETTES: Record<string, SweetsPalette> = {
  mixed: {
    darks: [0x7a_32_08, 0x6b_4a_00, 0x3e_1c_10, 0x24_48_1a, 0x6a_14_30],
    pales: [0xf8_ee_d8, 0xff_fa_f0, 0xf6_e0_e6],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xf4_b0_6a, 0xf2_c4_d0],
    cloth: 0xfe_f8_f0,
    metal: 0xdc_df_e4,
    paint: 0xa8_1e_6a,
    trim: 0x8a_1a_5a,
  },
  kesar: {
    darks: [0x7a_32_08, 0x6b_4a_00, 0x6e_44_0a, 0x5e_3a_10, 0x7a_3e_00],
    pales: [0xf8_e6_a8, 0xff_f6_e0, 0xf6_d8_90],
    lights: [0xf2_c1_4e, 0xf6_d8_8a, 0xee_c8_70, 0xf8_e4_a8],
    cloth: 0xfe_f6_e0,
    metal: 0xdc_ae_50,
    paint: 0xd8_7a_1a,
    trim: 0xb0_6a_1a,
  },
  pista: {
    darks: [0x3a_4a_08, 0x4a_48_10, 0x16_30_1c, 0x24_48_1a, 0x2a_4a_14],
    pales: [0xe2_f2_dc, 0xff_ff_f0, 0xf2_ee_c8],
    lights: [0xd8_ec_a0, 0xf2_e2_8a, 0xc8_e8_b8, 0xee_f2_c0],
    cloth: 0xf5_fb_ee,
    metal: 0xdc_df_e4,
    paint: 0x3f_7a_34,
    trim: 0x3a_6a_2a,
  },
  rose: {
    darks: [0x7a_1a_3a, 0x6a_14_30, 0x4a_10_28, 0x5a_1a_4a, 0x7a_20_28],
    pales: [0xf8_dc_e4, 0xff_f4_f6, 0xf6_e0_d0],
    lights: [0xf2_b0_c0, 0xf6_c8_b0, 0xf4_c4_d8, 0xf8_dc_c0],
    cloth: 0xfe_f4_f4,
    metal: 0xdc_df_e4,
    paint: 0xc0_3a_6a,
    trim: 0x8a_1a_3a,
  },
  chocolate: {
    darks: [0x4a_2c_14, 0x3e_1c_10, 0x5a_30_12, 0x2a_1a_10, 0x52_38_1c],
    pales: [0xf2_e2_c8, 0xff_f8_ee, 0xe8_d4_b4],
    lights: [0xe8_c8_9a, 0xf2_d8_a8, 0xd8_b8_8a, 0xf6_e6_c8],
    cloth: 0xfb_f5_ea,
    metal: 0xd8_c0_8a,
    paint: 0x4a_2c_14,
    trim: 0x4a_2c_14,
  },
  noir: {
    darks: [0x3a_28_12, 0x1e_1c_1a, 0x2a_24_1c, 0x18_16_14, 0x30_26_10],
    pales: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    cloth: 0xfa_f6_ee,
    metal: 0xd6_d8_dc,
    paint: 0x1e_1c_1a,
    trim: 0x1e_1c_1a,
  },
};

const JALEBI = 0;
const LADDOO = 1;
const JAMUN = 2;
const BARFI = 3;
const PETAL = 4;
/** The props beside the stand: how far round from the front, how far out, how much room (in u). */
const PROPS = [
  [-0.58, 13.7, 3.8],
  [0.6, 13.8, 4],
  [0.02, 14.5, 3.5],
] as const;
/** The three thalis: radius and height (in u). */
const TIERS = [
  [11.2, 2.6],
  [7.9, 8.3],
  [4.9, 13.6],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  zari: { ground: "#8a1a5a", line: "#e8c05a" },
  silver: { ground: "#e2e5ea", line: "#8a9098" },
  diamonds: { ground: "#fff6e6", line: "#c0862a" },
};

/** The silk over the whole tile, and the frame's band painted on it. */
function clothTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px) => {
    const unit = TILE_UNIT;
    paintCloth(context, px, "#fffdfa", "rgba(160,110,110,0.04)");
    // A small woven mango motif, turned by rows, every 3 modules
    repeatMotif(context, px, 3, (row, col) => {
      context.rotate(((row + col) % 4) * (Math.PI / 2));
      context.fillStyle =
        (row + col) % 2 ? "rgba(200,70,120,0.15)" : "rgba(214,160,60,0.22)";
      context.beginPath();
      context.moveTo(0, unit * 0.7);
      context.bezierCurveTo(
        -unit * 0.75,
        unit * 0.2,
        -unit * 0.5,
        -unit * 0.7,
        0,
        -unit * 0.55,
      );
      context.bezierCurveTo(
        unit * 0.5,
        -unit * 0.45,
        unit * 0.3,
        unit * 0.05,
        unit * 0.45,
        unit * 0.45,
      );
      context.bezierCurveTo(
        unit * 0.3,
        unit * 0.3,
        unit * 0.1,
        unit * 0.45,
        0,
        unit * 0.7,
      );
      context.fill();
    });
    // The thalis' rings left on the silk at the middle, in pale gold
    paintRings(context, px, size, [
      [11.3, 5],
      [10.4, 1.5],
      [7.9, 3],
      [4.9, 2.5],
      [1.2, 2],
    ]);
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.zari as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "silver") {
        // Beaten silver: rows of small dents, a line each side
        for (let row = 0; row < 5; row++) {
          for (let x = (row % 2) * unit * 0.2; x < length; x += unit * 0.4) {
            const y = width * (0.18 + row * 0.16);
            context.fillStyle = "rgba(255,255,255,0.75)";
            context.beginPath();
            context.arc(x - 1, y - 1, unit * 0.12, 0, 7);
            context.fill();
            context.fillStyle = "rgba(120,128,140,0.3)";
            context.beginPath();
            context.arc(x + 1, y + 1, unit * 0.1, 0, 7);
            context.fill();
          }
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 4);
        context.fillRect(0, width - 4, length, 4);
      } else if (frameId === "diamonds") {
        // Diamonds of barfi in a row: pistachio, rose and saffron by turns
        for (const [k, x] of Array.from(
          { length: Math.ceil(length / (unit * 1.2)) + 1 },
          (_, i) => i * unit * 1.2,
        ).entries()) {
          context.fillStyle = ["#6a9a3a", "#d8607e", "#e8a83a"][
            k % 3
          ] as string;
          context.beginPath();
          context.moveTo(x, width * 0.16);
          context.lineTo(x + unit * 0.5, width * 0.5);
          context.lineTo(x, width * 0.84);
          context.lineTo(x - unit * 0.5, width * 0.5);
          context.closePath();
          context.fill();
          context.fillStyle = "rgba(255,255,255,0.8)";
          context.fillRect(
            x - unit * 0.12,
            width * 0.5 - unit * 0.12,
            unit * 0.24,
            unit * 0.24,
          );
        }
        context.fillStyle = art.line;
        context.fillRect(0, 0, length, 3);
        context.fillRect(0, width - 3, length, 3);
      } else {
        // Silk with a gold border: a zigzag between two lines, dots at the edges
        context.strokeStyle = art.line;
        context.lineWidth = 3;
        context.strokeRect(-4, width * 0.16, length + 8, width * 0.68);
        context.lineWidth = 2.5;
        context.beginPath();
        for (let x = 0; x < length + unit; x += unit * 0.5) {
          context.lineTo(
            x,
            width * (Math.round(x / (unit * 0.5)) % 2 ? 0.26 : 0.74),
          );
        }
        context.stroke();
        paintDotRows(context, length, width, art.line, unit * 0.5, unit * 0.07);
      }
    });
    paintQuietEdge(context, px, frameId === "zari" ? art.ground : art.line);
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "zari";
  const cloth = standard(0xff_ff_ff, {
    map: clothTexture(context.size, frameId),
    roughness: 0.9,
  });
  const kit = createPieceKit<SweetsPalette>(context, {
    id: "sweets",
    atlas: atlasTexture([
      spiralPicture,
      ballPicture(70, 215),
      ballPicture(6, 190),
      diamondPicture,
      petalPicture,
    ]),
    pictures: 5,
    shapes: [domeShape(0.12, 4), domeShape(0.46, 6), reliefShape(CURL, 3)],
    lift: 4.4,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.25,
    roughness: 0.45,
    floor: cloth,
    warmth: { day: 0.7, golden: 0.35, night: 0.6 },
  });
  const { body, part, put, rand, u } = kit;

  // ---- Materials
  const metal = standard(0xe8_ea_ee, { metalness: 0.62, roughness: 0.26 });
  metal.side = THREE.DoubleSide;
  const leaf = standard(0xf2_f4_f6, { metalness: 0.9, roughness: 0.3 });
  const heart = standard(0xe0_90_28, { roughness: 0.8 });
  const syrup = standard(0xc8_86_2a, { roughness: 0.15 });
  const jamun = standard(0x5a_26_14, { roughness: 0.3 });
  const laddoo = standard(0xf0_96_20, { roughness: 0.8 });
  const katli = standard(0xf6_ec_d6, { roughness: 0.6 });
  const pink = standard(0xf0_8a_a8, { roughness: 0.6 });
  const green = standard(0x7a_a8_4a, { roughness: 0.6 });
  const rose = standard(0xc8_28_4a, { roughness: 0.5 });
  const paint = standard(0xa8_1e_6a, { roughness: 0.7 });
  const card = standard(0xfb_f6_ec, { roughness: 0.8 });
  const side = standard(0xf6_ee_e4, { roughness: 0.95 });
  const trim = standard(0x8a_1a_5a, { roughness: 0.6 });

  // ---- The stand: a foot, a stem, three thalis, a bud on top
  lathe(
    kit,
    body,
    [
      [0, 0],
      [4.6, 0],
      [4.9, 0.3],
      [3.4, 0.8],
      [1.2, 1.6],
      [0.7, 2.3],
      [0.7, 14],
    ],
    metal,
    u,
    40,
  );
  for (const [R, y] of TIERS) {
    lathe(
      kit,
      body,
      [
        [0, y - 0.3],
        [R - 0.9, y - 0.3],
        [R, y + 0.5],
        [R + 0.25, y + 0.5],
        [R + 0.25, y + 0.66],
        [R - 0.1, y + 0.66],
        [R - 0.95, y],
        [0, y],
      ],
      metal,
      u,
      64,
    );
    // Beads round its rim
    for (let k = 0; k < Math.round(R * 4.4); k++) {
      const a = (k / Math.round(R * 4.4)) * Math.PI * 2;
      part(
        body,
        new THREE.SphereGeometry(0.2 * u, 6, 5),
        metal,
        Math.cos(a) * (R + 0.25) * u,
        (y + 0.7) * u,
        Math.sin(a) * (R + 0.25) * u,
      );
    }
  }

  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  /** Pieces in a ring: `r` out, at height `y`, leaning out by `lean` */
  const ring = (
    count: number,
    r: number,
    y: number,
    lean: number,
    size: number,
    picture: number,
    colour: number,
    shape: number,
    turn = 0,
    deep = true,
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + turn + (rand() - 0.5) * 0.1;
      point.set(
        Math.cos(a) * r * u,
        (y + (rand() - 0.5) * 0.15) * u,
        Math.sin(a) * r * u,
      );
      normal.set(Math.cos(a) * lean, 1, Math.sin(a) * lean);
      put(
        deep,
        point,
        normal,
        size * (0.92 + rand() * 0.16) * u,
        picture,
        colour,
        {
          shape,
        },
      );
    }
  };
  // The lowest thali: jalebis round the edge, barfi inside them
  const [low, mid, high] = TIERS;
  ring(17, 9.0, low[1] + 1.1, 0.75, 3.9, JALEBI, 0, 0);
  ring(13, 6.3, low[1] + 0.8, 0.4, 2.9, BARFI, 3, 0, 0.2);
  ring(9, 4.0, low[1] + 0.7, 0.3, 2.6, BARFI, 4, 0, 0.5);
  ring(10, 7.7, low[1] + 1.5, 0.5, 1.7, PETAL, 4, 2, 0.1);
  // The middle one: gulab jamun, pale diamonds of kaju katli between
  ring(13, 6.2, mid[1] + 1.3, 0.7, 2.9, JAMUN, 2, 1);
  ring(8, 3.7, mid[1] + 1.2, 0.4, 2.7, JAMUN, 2, 1, 0.3);
  ring(9, 4.9, mid[1] + 1.0, 0.5, 2.2, BARFI, 1, 0, 0.2, false);
  ring(8, 5.2, mid[1] + 2.4, 0.6, 1.5, PETAL, 4, 2, 0.4);
  // The top one: laddoos in a pyramid
  part(
    body,
    new THREE.ConeGeometry(3.6 * u, 4.6 * u, 24),
    heart,
    0,
    (high[1] + 2.3) * u,
    0,
  );
  ring(8, 3.3, high[1] + 1.3, 0.9, 2.9, LADDOO, 1, 1);
  ring(5, 1.9, high[1] + 3.1, 1.0, 2.8, LADDOO, 1, 1, 0.4);
  point.set(0, (high[1] + 4.9) * u, 0);
  put(true, point, normal.set(0.2, 1, 0.3), 2.9 * u, LADDOO, 1, { shape: 1 });
  ring(5, 2.6, high[1] + 2.9, 1.2, 1.4, PETAL, 4, 2, 0.9);

  // ---- Sweets and petals strewn out to the frame, as many as the code still needs
  strewToFill(kit, 5.2 * u, PROPS, 1.7 * u, () => {
    const r = rand();
    if (r < 0.26) return { picture: PETAL, colour: 4, shape: 2 };
    if (r < 0.46) return { picture: JALEBI, colour: 0, shape: 0 };
    if (r < 0.64) return { picture: LADDOO, colour: 1, shape: 1 };
    if (r < 0.82)
      return { picture: BARFI, colour: rand() < 0.6 ? 3 : 4, shape: 0 };
    return { picture: JAMUN, colour: 2, shape: 1 };
  });

  // ---- Glossy beads on the thalis' rims
  kit.hang((i, radius) => {
    const [R, y] = TIERS[i % 3] as readonly [number, number];
    const a = i * 2.399_96 + 0.4;
    return new THREE.Vector3(
      Math.cos(a) * (R - 0.5) * u,
      (y + 0.3) * u + radius,
      Math.sin(a) * (R - 0.5) * u,
    );
  });

  // ---- Beside it: gulab jamun in syrup, an open box of barfi, a plate of kaju katli
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.25);
    part(
      set,
      new THREE.CylinderGeometry(3.2, 2.8, 0.14, 40),
      metal,
      0,
      0.07,
      0,
    );
    bowl(kit, set, 0, 0, metal, syrup, 2.6, 1.7);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05;
      const r = k === 5 ? 0 : 1.35;
      part(
        set,
        new THREE.SphereGeometry(0.72, 14, 10),
        jamun,
        Math.cos(a) * r,
        1.6,
        Math.sin(a) * r,
      );
      part(
        set,
        new THREE.SphereGeometry(0.14, 6, 5),
        green,
        Math.cos(a) * r,
        2.32,
        Math.sin(a) * r,
      );
    }
  }
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.5, 1.2);
    part(set, new THREE.BoxGeometry(5.4, 1.0, 5.4), paint, 0, 0.5, 0);
    part(set, new THREE.BoxGeometry(5.0, 0.1, 5.0), card, 0, 1.02, 0);
    const cover = part(
      set,
      new THREE.BoxGeometry(5.5, 0.3, 5.5),
      paint,
      0,
      2.6,
      3.3,
    );
    cover.rotation.x = 1.15;
    for (let k = 0; k < 9; k++) {
      const x = -1.6 + (k % 3) * 1.6;
      const z = -1.6 + Math.floor(k / 3) * 1.6;
      part(
        set,
        new THREE.BoxGeometry(1.36, 0.7, 1.36),
        [pink, green, katli][k % 3] as THREE.Material,
        x,
        1.4,
        z,
      );
      part(set, new THREE.BoxGeometry(0.9, 0.04, 0.9), leaf, x, 1.77, z);
    }
  }
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.4, 1.2);
    part(
      set,
      new THREE.CylinderGeometry(3.0, 2.6, 0.16, 40),
      metal,
      0,
      0.08,
      0,
    );
    for (let k = 0; k < 4; k++) {
      const one = part(
        set,
        new THREE.BoxGeometry(1.7, 0.3, 1.7),
        katli,
        -1.0 + (k % 2) * 1.5,
        0.32 + Math.floor(k / 2) * 0.32,
        -0.5 + (k % 2) * 0.4,
      );
      one.rotation.y = Math.PI / 4 + k * 0.2;
      one.scale.x = 0.62;
      if (k > 1) {
        const foil = part(set, new THREE.BoxGeometry(1.1, 0.03, 1.1), leaf);
        foil.position.copy(one.position).setY(one.position.y + 0.17);
        foil.rotation.y = one.rotation.y;
        foil.scale.x = 0.62;
      }
    }
    part(set, new THREE.SphereGeometry(0.8, 14, 10), laddoo, 1.4, 0.95, 1.1);
    part(set, new THREE.SphereGeometry(0.8, 14, 10), laddoo, 0.1, 0.95, 1.6);
    for (let k = 0; k < 5; k++) {
      part(
        set,
        new THREE.SphereGeometry(0.42, 10, 8),
        rose,
        -1.6 + Math.cos(k * 1.26) * 0.35,
        0.5 + (k === 0 ? 0.3 : 0),
        1.4 + Math.sin(k * 1.26) * 0.35,
      ).scale.y = 0.7;
    }
  }

  // ---- The finder eyes: a laddoo inside each square of barfi
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.SphereGeometry(1.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      kit.eyeDark[0],
      0,
      0,
      0,
    ).scale.y = 0.85;
    part(to, new THREE.SphereGeometry(0.3, 8, 6), kit.eyeDark[1], 0, 1.2, 0);
  });

  // ---- The frame's things on the painted band
  if (frameId === "silver") {
    bandRails(kit, metal);
    atCorners(kit, (to) => {
      part(to, new THREE.SphereGeometry(0.62, 18, 12), metal, 0, 0.5, 0);
    });
  } else if (frameId === "diamonds") {
    atCorners(kit, (to) => {
      part(to, new THREE.SphereGeometry(0.8, 16, 12), laddoo, 0, 0.7, 0);
    });
  } else {
    const gold = standard(0xe8_c0_5a, { metalness: 0.85, roughness: 0.28 });
    for (const inset of [0.08, 0.92]) {
      alongBand(kit, new THREE.SphereGeometry(0.16, 8, 6), [gold], {
        step: 0.5,
        inset,
        y: 0.12,
      });
    }
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.SphereGeometry(0.85, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        gold,
        0,
        0.02,
        0,
      ).scale.y = 0.7;
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (high[1] + 5.6 + 3) * u,
    eyePiece: (cell) => ({
      picture: BARFI,
      colour: (cell.x + cell.y) % 2 ? 3 : 4,
      shape: 0,
    }),
    recolour(p) {
      cloth.color.setHex(p.cloth);
      metal.color.setHex(p.metal);
      paint.color.setHex(p.paint);
      trim.color.setHex(p.trim);
    },
  });
}

export const sweets: SceneDefinition = foodScene("sweets", 0xfe_f8_f0, build);

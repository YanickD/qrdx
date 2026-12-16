import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells, finderOrigins, functionMask } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import {
  clothTexture,
  frameFlowers,
  frameMacarons,
  frameRibbon,
} from "./cake-frames";
import { Cards, cardDepth, lushCards } from "./cards";
import { paintTexture } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Celebration cake: three round tiers on a stand, on a damask tablecloth:
 * fondant sides, chocolate poured over each tier's edge, piped rosettes
 * round every rim and foot, berries heaped on top and tumbling down one
 * side, sugar pearls studding the sides, candles alight on top, a teapot
 * and cup, a cut slice and a tower of macarons beside it, a square of
 * piped rosettes round a glazed petit four at each finder eye.
 *
 * At an angle the cake is free of the code. Every dark piece (a chocolate
 * rosette, a berry, a truffle, a piped star) has a second pose, lying flat
 * inside one dark module, and flies there as the scene turns to face you;
 * the pale pieces shrink away under the dark modules' beds, the cake sinks
 * into the cloth, and a square of chocolate exactly on each dark module
 * fades in under the pieces. The light modules are the tablecloth.
 */

interface CakePalette {
  /** Pale sugar pieces on light modules (still light from above) */
  sugars: number[];
  /** The dark tops: glaze and what sits on it (lightness ≤ 0.3) */
  darks: number[];
  icing: number;
  ribbon: number;
  /** The tiers' sides (light; never seen from above) */
  sides: number[];
}

const PALETTES: Record<string, CakePalette> = {
  mixed: {
    darks: [
      0x3b_24_18, 0x6a_14_28, 0x22_2a_6a, 0x1f_48_26, 0x4a_1c_5c, 0x2a_16_12,
    ],
    icing: 0xfa_f3_ea,
    sides: [0xf7_d6_de, 0xd6_ef_e2, 0xf6_e8_b8, 0xe6_dc_f6],
    ribbon: 0xc0_56_6a,
    sugars: [0xf7_d6_de, 0xf6_e3_b0, 0xcf_ec_dd, 0xd3_e2_f6, 0xff_ff_ff],
  },
  chocolate: {
    darks: [0x3b_24_18, 0x2e_1b_12, 0x45_2a_1c, 0x24_14_0e],
    icing: 0xfb_f6_ee,
    sides: [0xf3_e6_d2, 0xee_dc_c4, 0xf6_ee_e2],
    ribbon: 0x9a_6a_2a,
    sugars: [0xf6_e6_c8, 0xff_ff_ff, 0xf0_dc_b8],
  },
  berry: {
    darks: [0x5a_14_24, 0x4a_10_1e, 0x63_1a_2c, 0x3d_10_1c],
    icing: 0xfc_f1_f2,
    sides: [0xf7_d0_da, 0xfa_e0_e6, 0xf4_c4_d0],
    ribbon: 0xb8_2a_4a,
    sugars: [0xfb_dd_e6, 0xff_ff_ff, 0xf7_c6_d4],
  },
  blueberry: {
    darks: [0x1f_25_50, 0x19_1f_44, 0x26_2c_5c, 0x15_1a_38],
    icing: 0xf3_f4_fb,
    sides: [0xdf_dc_f4, 0xd6_e2_f6, 0xe8_e2_f8],
    ribbon: 0x3a_4a_9a,
    sugars: [0xdc_e6_f8, 0xff_ff_ff, 0xe6_dc_f6],
  },
  pistachio: {
    darks: [0x1f_3a_22, 0x1a_33_1e, 0x25_42_26, 0x16_2c_19],
    icing: 0xf7_f8_ee,
    sides: [0xdc_ee_d6, 0xe8_f2_d8, 0xd2_ea_dc],
    ribbon: 0x4a_7a_3a,
    sugars: [0xe2_f2_dc, 0xff_ff_ff, 0xf2_ee_c8],
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_22, 0x18_16_17, 0x2c_26_24],
    icing: 0xf8_f3_e8,
    sides: [0xf3_ee_e2, 0xee_e6_d6, 0xf6_f2_ea],
    ribbon: 0xb0_8a_3a,
    sugars: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
  },
};

/** The candles' glow, by light. */
const GLOW: Record<LightId, number> = { day: 2.4, golden: 6, night: 13 };

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/**
 * Fondant: smooth sugar paste with a soft satin play of light and a few
 * faint smoothing marks (tinted by the material; light values only).
 */
function fondantTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#f4f4f4";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 20 + rand() * 60;
      const glow = context.createRadialGradient(x, y, 0, x, y, r);
      const light = rand() < 0.5;
      glow.addColorStop(
        0,
        light ? "rgba(255,255,255,0.45)" : "rgba(200,200,200,0.12)",
      );
      glow.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = glow;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Faint smoothing marks
    context.strokeStyle = "rgba(255,255,255,0.35)";
    for (let i = 0; i < 10; i++) {
      context.lineWidth = 1 + rand() * 2;
      context.beginPath();
      const y = rand() * 256;
      context.moveTo(0, y);
      context.bezierCurveTo(
        80,
        y + (rand() - 0.5) * 20,
        170,
        y + (rand() - 0.5) * 20,
        256,
        y,
      );
      context.stroke();
    }
  });
}

/** A fine woven cloth (light values only; plain under the code). */
function linenTexture(): THREE.CanvasTexture {
  return paintTexture(64, 64, (context) => {
    context.fillStyle = "#f7f1e8";
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = "rgba(160,130,100,0.08)";
    for (let i = 0; i < 64; i += 4) {
      context.fillRect(i, 0, 1, 64);
      context.fillRect(0, i, 64, 1);
    }
  });
}

/** How much brighter the dark pieces are at an angle than facing you. */
const LIFT = 2.3;
/** Facing you, the pieces' own tones are lifted and held between these (linear). */
const FACED_LIFT = 4.2;
const FACED_RANGE: [number, number] = [0.07, 0.17];
/** A candle's flame down on the code: a small warm dot in a corner of a dark module. */
const FLAME_FACED = 0.14;
/** The warm fill beside the sun at an angle, by light. */
const WARMTH: Record<LightId, number> = { day: 0.6, golden: 0.3, night: 0 };
/** How glossy the dragées are, by light. */
const GLOSS: Record<LightId, number> = { day: 1, golden: 1, night: 0.15 };
/** Piece pictures in the piece texture, side by side. */
const PIECES = 5;
const ROSETTE = 0;
const RASPBERRY = 1;
const BLUEBERRY = 2;
const TRUFFLE = 3;
const STAR = 4;
/** The props beside the cake, as a multiple of their modelled size. */
const PROP = 1.2;
const ANGLED = { yaw: 45, pitch: 28, fov: 22, zoom: 1, targetY: 0 };

const smooth = (from: number, to: number, t: number) => {
  const f = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return f * f * (3 - 2 * f);
};

/**
 * Five pieces, painted, seen from above: a piped rosette, a raspberry, a
 * blueberry, a truffle with a drizzle, and a piped star. Greys (the card's
 * colour tints them), lit from the upper left; outline in the alpha.
 */
function pieceTexture(): THREE.CanvasTexture {
  const S = 128;
  const texture = paintTexture(S * PIECES, S, (context) => {
    context.clearRect(0, 0, S * PIECES, S);
    const grey = (tone: number, alpha = 1) => {
      const v = Math.round(Math.min(255, Math.max(0, tone)));
      return `rgba(${v},${v},${v},${alpha})`;
    };
    const at = (picture: number, draw: () => void) => {
      context.save();
      context.translate(picture * S + S / 2, S / 2);
      draw();
      context.restore();
    };
    /** A ball lit from the upper left */
    const ball = (x: number, y: number, r: number, tone: number) => {
      const shade = context.createRadialGradient(
        x - r * 0.35,
        y - r * 0.4,
        r * 0.1,
        x,
        y,
        r,
      );
      shade.addColorStop(0, grey(tone + 40));
      shade.addColorStop(0.5, grey(tone));
      shade.addColorStop(1, grey(tone - 80));
      context.fillStyle = shade;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    };
    // A piped rosette: a scalloped round, a spiral ridge winding to its middle
    at(ROSETTE, () => {
      context.fillStyle = grey(150);
      context.beginPath();
      for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        const r = 57 + 5 * Math.cos(a * 12);
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.fill();
      for (const [width, tone, shift] of [
        [15, 96, 2.5],
        [11, 232, 0],
        [4, 255, -2.5],
      ] as const) {
        context.strokeStyle = grey(tone);
        context.lineWidth = width;
        context.lineCap = "round";
        context.beginPath();
        for (let k = 0; k <= 140; k++) {
          const f = k / 140;
          const a = f * Math.PI * 2 * 3.1;
          const r = 3 + f * 47;
          context.lineTo(
            Math.cos(a) * r + shift * 0.6,
            Math.sin(a) * r + shift,
          );
        }
        context.stroke();
      }
    });
    // A raspberry: a round of small drupelets, each a lit bead
    at(RASPBERRY, () => {
      context.fillStyle = grey(96);
      context.beginPath();
      context.arc(0, 0, 58, 0, Math.PI * 2);
      context.fill();
      for (const [ring, count] of [
        [47, 13],
        [29, 9],
        [11, 4],
      ] as const) {
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + ring;
          ball(Math.cos(a) * ring, Math.sin(a) * ring, 11.5, 214);
        }
      }
    });
    // A blueberry: a bloomed ball with its small crown
    at(BLUEBERRY, () => {
      ball(0, 0, 58, 196);
      context.fillStyle = grey(74);
      context.beginPath();
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const r = k % 2 === 0 ? 19 : 9;
        context.lineTo(8 + Math.cos(a) * r, 6 + Math.sin(a) * r);
      }
      context.fill();
      context.fillStyle = grey(255, 0.55);
      context.beginPath();
      context.ellipse(-24, -26, 15, 9, -0.7, 0, Math.PI * 2);
      context.fill();
    });
    // A truffle: a dusted ball under a zigzag of drizzle
    at(TRUFFLE, () => {
      ball(0, 0, 58, 178);
      context.strokeStyle = grey(250);
      context.lineWidth = 6.5;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.beginPath();
      for (let k = 0; k <= 8; k++) {
        const y = -40 + k * 10;
        const reach = Math.sqrt(Math.max(0, 54 * 54 - y * y)) * 0.86;
        context.lineTo(k % 2 === 0 ? -reach : reach, y);
      }
      context.stroke();
    });
    // A piped star: eight ridges from a point, a shaded valley between each
    at(STAR, () => {
      for (let k = 0; k < 8; k++) {
        context.save();
        context.rotate((k / 8) * Math.PI * 2);
        for (const [side, tone] of [
          [-1, 236],
          [1, 132],
        ] as const) {
          context.fillStyle = grey(tone);
          context.beginPath();
          context.moveTo(0, 0);
          context.lineTo(0, -60);
          context.quadraticCurveTo(side * 26, -44, side * 21, -21);
          context.closePath();
          context.fill();
        }
        context.restore();
      }
      ball(0, 0, 9, 240);
    });
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Chocolate poured over a tier's edge: a band with drips of many lengths (white on clear). */
function dripTexture(): THREE.CanvasTexture {
  const texture = paintTexture(512, 128, (context) => {
    context.clearRect(0, 0, 512, 128);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 512, 26);
    let seed = 13;
    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    for (let x = 8; x < 512; x += 15 + random() * 9) {
      const long = 20 + random() ** 2 * 86;
      const wide = 5 + random() * 3.5;
      context.beginPath();
      context.roundRect(x - wide, 10, wide * 2, long, wide);
      context.fill();
      // A fatter bead at the drip's end
      context.beginPath();
      context.arc(x, 10 + long - wide, wide * 1.25, 0, Math.PI * 2);
      context.fill();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A soft round glow, for the candles' halos. */
function haloTexture(): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.18, "rgba(255,255,255,0.55)");
    glow.addColorStop(0.5, "rgba(255,255,255,0.14)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** A piece's card: a low dome over its round picture, moved along z only (see Cards). */
function domeShape(segments: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, segments, segments);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) - 0.5;
    position.setZ(i, 0.42 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) * 4)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export const cake: SceneDefinition = {
  id: "cake",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_f4_e6, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.5 },
  ground: 0xfa_f3_ea,
  snow: 0,
  hero: {
    ao: { intensity: 0.75, radius: 0.6 },
    environment: 0.42,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.6, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const tile = tileHalf(size);
    // Everything about the cake scales with the tile (1 for a 25-module code)
    const u = (tile * 2) / 35;
    const group = new THREE.Group();
    const flatness = { value: 0 };
    const tidy = { value: 0 };
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(rand() * list.length)] as T;

    // ---- Materials
    const fondant = fondantTexture(rand);
    const sideMap = fondant.clone();
    sideMap.repeat.set(6, 1);
    const icingMap = fondant.clone();
    icingMap.repeat.set(3, 3);
    const icing = standard(0xff_fa_f2, { map: icingMap, roughness: 0.6 });
    const cloth = standard(0xff_ff_ff, {
      map: clothTexture(size, rand),
      roughness: 0.92,
    });
    const sides = [0, 1, 2, 3].map(() =>
      standard(0xf7_d6_de, { map: sideMap, roughness: 0.55 }),
    );
    const ribbon = new THREE.MeshPhysicalMaterial({
      color: 0xc0_56_6a,
      roughness: 0.42,
      sheen: 1,
      sheenColor: new THREE.Color(0xff_e0_e8),
      sheenRoughness: 0.3,
    });
    const gold = standard(0xd6_b0_5a, { metalness: 0.75, roughness: 0.3 });
    const pearl = standard(0xff_fb_f4, { roughness: 0.25 });
    const china = standard(0xfb_f8_f2, { roughness: 0.3 });
    const sponge = standard(0xf0_d2_96, {
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const tea = standard(0x9a_52_20, { roughness: 0.3 });
    const wax = standard(0xfb_f4_e6, { roughness: 0.5 });
    const flame = new THREE.MeshStandardMaterial({
      color: 0xff_e6_b0,
      emissive: 0xff_b0_50,
      emissiveIntensity: 6,
    });
    // The glaze poured over each tier, and the squares of it under the code
    const glaze = new THREE.MeshPhysicalMaterial({
      color: 0x5a_36_22,
      roughness: 0.3,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
    });
    const drips = new THREE.MeshPhysicalMaterial({
      color: 0x5a_36_22,
      map: dripTexture(),
      alphaTest: 0.5,
      roughness: 0.3,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
    });
    const bed = standard(0x3b_24_18, {
      roughness: 0.8,
      transparent: true,
      opacity: 0,
    });
    const eyeBed = standard(0x3b_24_18, { roughness: 0.8 });
    const fancy = standard(0x3b_24_18, { roughness: 0.7 });
    const fancyTop = standard(0x5a_14_24, { roughness: 0.7 });
    const pieceMap = pieceTexture();
    const card = () =>
      new THREE.MeshStandardMaterial({
        map: pieceMap,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.45,
      });
    const darkPieces = card();
    const palePieces = card();
    const glossy = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.5,
      });
    const SLOTS = 4;
    const beadsDark = Array.from({ length: SLOTS }, () => glossy(0xa0_18_28));
    const beadsLight = Array.from({ length: SLOTS }, () => glossy(0xf2_c1_4e));
    const glossies = [...beadsDark, ...beadsLight];
    flattenAsItFaces(
      [darkPieces, bed, eyeBed, fancy, fancyTop, cloth, ...glossies],
      flatness,
    );
    const lift = { value: LIFT };
    lushCards(darkPieces, tidy, {
      atlas: PIECES,
      lift,
      faced: FACED_LIFT,
      facedRange: FACED_RANGE,
      calm: 0.25,
      puff: 0.3,
      tips: 0.2,
      up: 0.6,
    });
    lushCards(palePieces, tidy, {
      atlas: PIECES,
      lift: { value: 1.15 },
      puff: 0.3,
      up: 0.6,
    });
    const pieceShadow = cardDepth(pieceMap, tidy, PIECES);

    // ---- The cake's form: a stand, three round tiers
    const standY = 2.2 * u;
    const tiers = [
      { r: 10 * u, h: 5.8 * u },
      { r: 7.3 * u, h: 5 * u },
      { r: 4.8 * u, h: 4.4 * u },
    ].map((tier, k, list) => {
      const foot =
        standY + list.slice(0, k).reduce((sum, below) => sum + below.h, 0);
      return { ...tier, foot, top: foot + tier.h };
    });
    const crown = (tiers[2] as (typeof tiers)[number]).top;
    const body = new THREE.Group();
    body.userData.keep = true;
    const add = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material | THREE.Material[],
      y: number,
    ) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      body.add(mesh);
      return mesh;
    };
    // The stand: a foot, a stem and a plate with a gilt rim
    add(
      new THREE.CylinderGeometry(4.6 * u, 5.4 * u, 0.5 * u, 40),
      china,
      0.25 * u,
    );
    add(
      new THREE.CylinderGeometry(1.6 * u, 3.4 * u, 1.3 * u, 32),
      china,
      1.1 * u,
    );
    add(
      new THREE.CylinderGeometry(11.6 * u, 10.2 * u, 0.5 * u, 64),
      china,
      standY - 0.25 * u,
    );
    add(
      new THREE.TorusGeometry(11.6 * u, 0.12 * u, 8, 80),
      gold,
      standY,
    ).rotation.x = Math.PI / 2;
    for (const [k, tier] of tiers.entries()) {
      add(
        new THREE.CylinderGeometry(tier.r, tier.r, tier.h, 72),
        [sides[k % sides.length] as THREE.Material, icing, icing],
        tier.foot + tier.h / 2,
      );
      // The glaze on top and its drips down the side
      add(
        new THREE.CylinderGeometry(
          tier.r + 0.06 * u,
          tier.r + 0.06 * u,
          0.14 * u,
          72,
        ),
        glaze,
        tier.top + 0.05 * u,
      );
      const long = Math.min(tier.h * 0.52, 2.6 * u);
      const skirt = new THREE.CylinderGeometry(
        tier.r + 0.07 * u,
        tier.r + 0.07 * u,
        long,
        72,
        1,
        true,
      );
      const uv = skirt.attributes.uv as THREE.BufferAttribute;
      const repeats = Math.max(
        2,
        Math.round((tier.r * 2 * Math.PI) / (10 * u)),
      );
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, uv.getX(i) * repeats + k * 0.37);
      }
      add(skirt, drips, tier.top - long / 2 + 0.1 * u).castShadow = false;
      // A ribbon round its foot
      add(
        new THREE.CylinderGeometry(
          tier.r + 0.05 * u,
          tier.r + 0.05 * u,
          0.55 * u,
          72,
          1,
          true,
        ),
        ribbon,
        tier.foot + 0.3 * u,
      );
    }
    // Candles on the top tier, alight
    const candleSpots: number[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const tall = (2.6 + (i % 3) * 0.5) * u;
      const x = Math.cos(a) * 3.1 * u;
      const z = Math.sin(a) * 3.1 * u;
      const stick = add(
        new THREE.CylinderGeometry(0.16 * u, 0.16 * u, tall, 10),
        i % 2 === 0 ? wax : (sides[(i + 1) % sides.length] as THREE.Material),
        crown + tall / 2,
      );
      stick.position.x = x;
      stick.position.z = z;
      candleSpots.push(x, crown + tall + 0.34 * u, z);
    }
    const pointScale = 1 / Math.tan((ANGLED.fov / 2) * (Math.PI / 180));
    const halo = new THREE.PointsMaterial({
      map: haloTexture(),
      size: 3.2 * u * pointScale,
      color: 0xff_c8_70,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const candleGlow = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(candleSpots, 3),
      ),
      halo,
    );
    candleGlow.frustumCulled = false;
    body.add(candleGlow);
    group.add(body);
    const warm = new THREE.DirectionalLight(0xff_c8_90, 0);
    warm.position.set(-60, 52, 78);
    group.add(warm);

    // ---- The code's modules
    const eyes = finderOrigins(size);
    const inEye = (x: number, y: number) =>
      eyes.some((e) => x >= e.x && x < e.x + 7 && y >= e.y && y < e.y + 7);
    const inEyeMiddle = (x: number, y: number) =>
      eyes.some(
        (e) => x >= e.x + 2 && x <= e.x + 4 && y >= e.y + 2 && y <= e.y + 4,
      );
    const cells: { x: number; y: number }[] = [];
    const borderCells: { x: number; y: number }[] = [];
    const bedGeometry = new THREE.PlaneGeometry(1, 1);
    bedGeometry.rotateX(-Math.PI / 2);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!dark[y]?.[x]) continue;
        const eye = inEye(x, y);
        const plate = new THREE.Mesh(bedGeometry, eye ? eyeBed : bed);
        plate.position.set(x - half + 0.5, 0.02, y - half + 0.5);
        plate.receiveShadow = true;
        group.add(plate);
        if (!eye) cells.push({ x, y });
        else if (!inEyeMiddle(x, y)) borderCells.push({ x, y });
      }
    }

    // ---- The pieces on the cake
    const across = new THREE.Vector3();
    const upward = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const outward = new THREE.Vector3();
    /** A piece `size` across, its middle at `middle`, its face along `normal` */
    const facing = (
      middle: THREE.Vector3,
      normal: THREE.Vector3,
      spin: number,
      size: number,
    ) => {
      across.crossVectors(worldUp, normal);
      if (across.lengthSq() < 0.0001) across.set(1, 0, 0);
      across.normalize();
      upward.crossVectors(normal, across).normalize();
      across.applyAxisAngle(normal, spin);
      upward.applyAxisAngle(normal, spin);
      return new THREE.Matrix4()
        .makeBasis(
          across.clone().multiplyScalar(size),
          upward.clone().multiplyScalar(size),
          normal.clone().multiplyScalar(size),
        )
        .setPosition(middle.clone().addScaledVector(upward, -size / 2));
    };
    interface Spot {
      colour: number;
      matrix: THREE.Matrix4;
      picture: number;
      shade: number;
    }
    const darkSpots: Spot[] = [];
    const paleSpots: Spot[] = [];
    /** A piece lying on a level surface at (`azimuth`, `r`, `y`) */
    const onTop = (
      deep: boolean,
      azimuth: number,
      r: number,
      y: number,
      size: number,
      picture: number,
      colour: number,
    ) => {
      (deep ? darkSpots : paleSpots).push({
        matrix: facing(
          new THREE.Vector3(Math.cos(azimuth) * r, y, Math.sin(azimuth) * r),
          worldUp,
          rand() * 6,
          size,
        ),
        picture,
        colour,
        shade: 0.82 + 0.18 * rand(),
      });
    };
    /** A piece stuck on a tier's side */
    const onSide = (
      deep: boolean,
      azimuth: number,
      r: number,
      y: number,
      size: number,
      picture: number,
      colour: number,
    ) => {
      outward.set(Math.cos(azimuth), 0.12, Math.sin(azimuth)).normalize();
      (deep ? darkSpots : paleSpots).push({
        matrix: facing(
          new THREE.Vector3(Math.cos(azimuth) * r, y, Math.sin(azimuth) * r),
          outward.clone(),
          rand() * 6,
          size,
        ),
        picture,
        colour,
        shade: 0.78 + 0.22 * rand(),
      });
    };
    const berry = () => (rand() < 0.55 ? RASPBERRY : BLUEBERRY);
    const berryColour = (picture: number) => (picture === RASPBERRY ? 1 : 2);
    for (const [k, tier] of tiers.entries()) {
      // Rosettes round the rim, chocolate and cream by turns
      const rim = Math.round((tier.r * 2 * Math.PI) / (2.15 * u));
      for (let i = 0; i < rim; i++) {
        const deep = i % 2 === 0;
        onTop(
          deep,
          (i / rim) * Math.PI * 2 + k,
          tier.r - 1.05 * u,
          tier.top + 0.14 * u,
          2.2 * u,
          deep ? ROSETTE : i % 4 === 1 ? ROSETTE : STAR,
          deep ? (k === 1 ? 3 : 0) : i,
        );
      }
      // A piped border of small stars round its foot, on the ledge below
      const foot = Math.round(((tier.r + 0.7 * u) * 2 * Math.PI) / (1.25 * u));
      for (let i = 0; i < foot; i++) {
        const deep = i % 3 === 0;
        onTop(
          deep,
          (i / foot) * Math.PI * 2,
          tier.r + 0.68 * u,
          tier.foot + (k === 0 ? 0.05 * u : 0.16 * u),
          1.25 * u,
          STAR,
          deep ? 4 : i,
        );
      }
      // Berries here and there on the ledge
      if (k > 0) {
        const below = tiers[k - 1] as (typeof tiers)[number];
        for (let i = 0; i < 12 - k * 2; i++) {
          const picture = berry();
          onTop(
            true,
            rand() * Math.PI * 2,
            tier.r + 1.3 * u + rand() * (below.r - tier.r - 3.4 * u),
            tier.foot + 0.3 * u,
            (1.25 + rand() * 0.3) * u,
            picture,
            berryColour(picture),
          );
        }
      }
    }
    // Berries heaped on top, inside the candles
    for (let i = 0; i < 15; i++) {
      const picture = i % 5 === 4 ? TRUFFLE : berry();
      const r = Math.sqrt(i / 15) * 2.4 * u;
      onTop(
        true,
        i * 2.4,
        r,
        crown + 0.2 * u + (1 - r / (2.4 * u)) * 0.9 * u,
        (1.5 + rand() * 0.3) * u,
        picture,
        picture === TRUFFLE ? 0 : berryColour(picture),
      );
    }
    // Berries tumbling down the front, from the top tier to the plate
    const front = Math.PI / 2 - (ANGLED.yaw * Math.PI) / 180;
    for (let i = 0; i < 46; i++) {
      const f = i / 45;
      const azimuth = front - 0.75 + f * 1.3 + (rand() - 0.5) * 0.22;
      const y = crown - f * (crown - standY) + (rand() - 0.5) * 0.8 * u;
      const tier =
        tiers.find((one) => y < one.top && y >= one.foot) ?? tiers[0];
      if (!tier) continue;
      const picture = i % 6 === 5 ? ROSETTE : berry();
      const size = (1.35 + rand() * 0.5) * u;
      // On a ledge when it's near one, else on the side
      if (y > tier.top - 0.9 * u && tier !== tiers[2]) {
        onTop(
          true,
          azimuth,
          tier.r - (0.9 + rand()) * u,
          tier.top + 0.25 * u,
          size,
          picture,
          picture === ROSETTE ? 0 : berryColour(picture),
        );
      } else {
        onSide(
          true,
          azimuth,
          tier.r + 0.2 * u,
          y,
          size,
          picture,
          picture === ROSETTE ? 0 : berryColour(picture),
        );
      }
    }
    // Pearls and truffle dots studding the sides, as many as the code needs
    const sideArea = tiers.reduce(
      (sum, tier) => sum + tier.r * 2 * Math.PI * (tier.h - 3.4 * u),
      0,
    );
    const wanted = Math.max(60, cells.length - darkSpots.length + 40);
    const pitch = Math.min(2.1 * u, Math.sqrt((sideArea * 0.5) / wanted));
    for (const tier of tiers) {
      const rows = Math.max(1, Math.floor((tier.h - 3.4 * u) / (pitch * 0.86)));
      const columns = Math.max(6, Math.round((tier.r * 2 * Math.PI) / pitch));
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const deep = (row + column) % 2 === 0;
          onSide(
            deep,
            ((column + (row % 2) * 0.5) / columns) * Math.PI * 2,
            tier.r + 0.06 * u,
            tier.foot + 0.95 * u + (row + 0.5) * pitch * 0.86,
            pitch * (deep ? 0.66 : 0.5),
            deep
              ? ([TRUFFLE, RASPBERRY, BLUEBERRY, TRUFFLE, BLUEBERRY, ROSETTE][
                  (row * 2 + column) % 6
                ] as number)
              : BLUEBERRY,
            deep ? row * 2 + column : column,
          );
        }
      }
    }
    // Shuffled, so the pieces of neighbouring modules come from all over the cake
    for (let i = darkSpots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [darkSpots[i], darkSpots[j]] = [
        darkSpots[j] as Spot,
        darkSpots[i] as Spot,
      ];
    }

    // Fewer facets a piece when a long link needs thousands of them
    const facets =
      cells.length + darkSpots.length + paleSpots.length > 2400 ? 3 : 4;
    const modulePieces = new Cards(
      darkPieces,
      cells.length + borderCells.length + 8,
      "dark",
      pieceShadow,
      1,
      // A shape of its own each: the cards' poses are attributes on it
      domeShape(facets),
    );
    const sparePieces = new Cards(
      darkPieces,
      darkSpots.length + 8,
      "under",
      pieceShadow,
      1,
      // A shape of its own each: the cards' poses are attributes on it
      domeShape(facets),
    );
    const paleCards = new Cards(
      palePieces,
      paleSpots.length + 8,
      "under",
      pieceShadow,
      1,
      // A shape of its own each: the cards' poses are attributes on it
      domeShape(facets),
    );
    /** What each card is tinted from, to recolour by palette */
    const tints = new Map<
      Cards,
      { colour: number; from: "darks" | "sugars"; shade: number }[]
    >([
      [modulePieces, []],
      [sparePieces, []],
      [paleCards, []],
    ]);
    const flat = new THREE.Vector3();
    /** A piece lying flat in a module, filling it */
    const layFlat = (cell: { x: number; y: number }, spot: Spot) => {
      const quarter = Math.floor(rand() * 4);
      const a = (quarter * Math.PI) / 2;
      flat.set(
        cell.x - half + 0.5 + Math.sin(a) * 0.45,
        0.04,
        cell.y - half + 0.5 + Math.cos(a) * 0.45,
      );
      const before = modulePieces.count;
      modulePieces.add(
        cell.x - half,
        cell.y - half,
        flat,
        new THREE.Euler(-Math.PI / 2, a, 0, "YXZ"),
        0.9,
        0x3b_24_18,
        spot.shade,
        Number.POSITIVE_INFINITY,
        { scale: 1, matrix: spot.matrix, variant: spot.picture },
      );
      if (modulePieces.count > before) {
        tints
          .get(modulePieces)
          ?.push({ from: "darks", colour: spot.colour, shade: spot.shade });
      }
    };
    /** A piece that shrinks to nothing under a dark module's square */
    const tuckAway = (cards: Cards, spot: Spot, from: "darks" | "sugars") => {
      const cell = pick(cells);
      if (!cell) return;
      const before = cards.count;
      cards.add(
        cell.x - half,
        cell.y - half,
        new THREE.Vector3(cell.x - half + 0.5, 0.008, cell.y - half + 0.5),
        new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ"),
        0.001,
        0x3b_24_18,
        spot.shade,
        0.019,
        { scale: 1, matrix: spot.matrix, variant: spot.picture },
      );
      if (cards.count > before) {
        tints
          .get(cards)
          ?.push({ from, colour: spot.colour, shade: spot.shade });
      }
    };
    for (const [i, cell] of cells.entries()) {
      const spot = darkSpots[i];
      if (spot) layFlat(cell, spot);
    }
    for (let i = cells.length; i < darkSpots.length; i++) {
      tuckAway(sparePieces, darkSpots[i] as Spot, "darks");
    }
    for (const spot of paleSpots) {
      tuckAway(
        paleCards,
        { ...spot, shade: 0.92 + 0.08 * spot.shade },
        "sugars",
      );
    }

    // ---- The finder eyes: a square of piped chocolate rosettes round a
    // glazed petit four
    for (const cell of borderCells) {
      layFlat(cell, {
        matrix: facing(
          new THREE.Vector3(cell.x - half + 0.5, 0.1, cell.y - half + 0.5),
          new THREE.Vector3(
            (rand() - 0.5) * 0.2,
            1,
            (rand() - 0.5) * 0.2,
          ).normalize(),
          rand() * 6,
          1.28,
        ),
        picture: (cell.x + cell.y) % 2 === 0 ? ROSETTE : STAR,
        colour: (cell.x + cell.y) % 2 === 0 ? 0 : 4,
        shade: 0.85 + 0.15 * rand(),
      });
    }
    for (const eye of eyes) {
      const sweet = new THREE.Group();
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(2.96, 1.5, 2.96),
        fancy,
      );
      block.position.y = 0.75;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 16, 10),
        fancyTop,
      );
      dome.position.y = 1.6;
      dome.scale.y = 0.8;
      sweet.add(block, dome);
      for (const [sx, sz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.26, 10, 8),
          fancyTop,
        );
        dot.position.set(sx * 1.05, 1.55, sz * 1.05);
        sweet.add(dot);
      }
      sweet.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      group.add(cast(sweet));
    }
    const cardSets = [modulePieces, sparePieces, paleCards];
    for (const cards of cardSets) {
      cards.finish();
      group.add(cards.mesh);
    }
    group.userData.droppedCards = cardSets.reduce(
      (total, cards) => total + cards.dropped,
      0,
    );

    // ---- Glossy dragées on the cake; as it faces you some settle on single
    // modules of their own tone, the rest shrink away
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`cake-accents:${size}`)),
      (x, y) => !inEye(x, y),
    );
    group.userData.accentCount = accents.length;
    // ---- The candles' flames: alight on the cake; as it faces you each
    // comes down to a small warm dot in a corner of a dark module, in a ring
    // round the middle of the code (never on a fixed pattern or under a
    // dragée). The top-view test checks each is inside a dark module.
    const flames = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      flame,
      candleSpots.length / 3,
    );
    flames.frustumCulled = false;
    flames.userData.keep = true;
    flames.userData.decor = true;
    flames.userData.cardRole = "dark";
    group.add(flames);
    const fixed = functionMask(dark);
    const taken = new Set(accents.map((a) => `${a.x},${a.y}`));
    const flameCells = cells.filter(
      (c) => !(fixed[c.y]?.[c.x] || taken.has(`${c.x},${c.y}`)),
    );
    const flameSpots: THREE.Vector3[] = [];
    const flameHomes: (THREE.Vector3 | undefined)[] = [];
    for (let i = 0; i < flames.count; i++) {
      flameSpots.push(new THREE.Vector3().fromArray(candleSpots, i * 3));
      const a = (i / flames.count) * Math.PI * 2 + 0.3;
      const tx = half - 0.5 + Math.cos(a) * size * 0.17;
      const ty = half - 0.5 + Math.sin(a) * size * 0.17;
      let best: { x: number; y: number } | undefined;
      let near = Number.POSITIVE_INFINITY;
      for (const c of flameCells) {
        const d = Math.hypot(c.x - tx, c.y - ty);
        if (d < near && !taken.has(`${c.x},${c.y}`)) {
          near = d;
          best = c;
        }
      }
      if (best) {
        taken.add(`${best.x},${best.y}`);
        flameHomes.push(
          new THREE.Vector3(
            best.x - half + 0.5 + (i % 2 === 0 ? -0.3 : 0.3),
            0.2,
            best.y - half + 0.5 + (i % 4 < 2 ? -0.3 : 0.3),
          ),
        );
      } else {
        flameHomes.push(undefined);
      }
    }
    const flameAt = new THREE.Vector3();
    const flameMatrix = new THREE.Matrix4();
    const flameSize = new THREE.Vector3();
    const upright = new THREE.Quaternion();
    /** The flames on their candles (0) or down on their modules (1) */
    const placeFlames = (e: number) => {
      for (const [i, spot] of flameSpots.entries()) {
        const home = flameHomes[i];
        if (home) {
          flameAt.lerpVectors(spot, home, e);
          flameAt.y += Math.sin(Math.PI * e) * 2.2 * u;
          const wide = 0.2 * u + (FLAME_FACED - 0.2 * u) * e;
          flameSize.set(wide, 0.36 * u + (FLAME_FACED - 0.36 * u) * e, wide);
        } else {
          flameAt.copy(spot);
          flameSize.setScalar(Math.max(0.000_01, 0.2 * u * (1 - e)));
        }
        flames.setMatrixAt(i, flameMatrix.compose(flameAt, upright, flameSize));
      }
      flames.instanceMatrix.needsUpdate = true;
    };
    const hung = Math.max(accents.length, 22);
    const beadShape = new THREE.SphereGeometry(1, 14, 9);
    interface Bead {
      at: THREE.Vector3;
      home?: THREE.Vector3;
      object: THREE.Mesh;
      radius: number;
    }
    const beads: Bead[] = [];
    for (let i = 0; i < hung; i++) {
      const accent = accents[i];
      const isDark = accent ? accent.dark : rand() < 0.5;
      const radius = (hung > 40 ? 0.34 : 0.42) * u * (0.85 + rand() * 0.3);
      const object = new THREE.Mesh(
        beadShape,
        (isDark ? beadsDark : beadsLight)[i % SLOTS],
      );
      object.castShadow = true;
      object.userData.keep = true;
      if (accent) object.userData.accent = true;
      group.add(object);
      // On the ledges and the top, a little in from each rim
      const tier = tiers[i % tiers.length] as (typeof tiers)[number];
      const azimuth = i * 2.399_96 + 0.4;
      beads.push({
        at: new THREE.Vector3(
          Math.cos(azimuth) * (tier.r - 2.2 * u),
          tier.top + 0.14 * u + radius,
          Math.sin(azimuth) * (tier.r - 2.2 * u),
        ),
        object,
        radius,
        home: accent
          ? new THREE.Vector3(accent.x - half + 0.5, 0.5, accent.y - half + 0.5)
          : undefined,
      });
    }

    // ---- Beside the cake: a teapot and cup, a cut slice, a tower of macarons
    const foot = new THREE.Group();
    foot.userData.keep = true;
    const props: THREE.Group[] = [];
    const prop = (angle: number, distance: number, turn: number) => {
      const one = new THREE.Group();
      one.position.set(
        Math.cos(front + angle) * distance * u,
        0.03,
        Math.sin(front + angle) * distance * u,
      );
      // Side on to the view, then its own turn
      one.rotation.y = -(front + angle + Math.PI / 2) + turn;
      one.scale.setScalar(u * PROP);
      props.push(one);
      foot.add(one);
      return one;
    };
    const part = (
      to: THREE.Group,
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      to.add(mesh);
      return mesh;
    };
    {
      // The teapot and a cup of tea, front left
      const set = prop(-0.52, 14.2, 0.25);
      const pot = part(
        set,
        new THREE.SphereGeometry(1.5, 24, 16),
        sides[1] as THREE.Material,
        -0.6,
        1.35,
        0,
      );
      pot.scale.y = 0.86;
      part(
        set,
        new THREE.CylinderGeometry(1.52, 1.52, 0.3, 28, 1, true),
        ribbon,
        -0.6,
        1.35,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.7, 0.9, 0.2, 20),
        china,
        -0.6,
        2.62,
        0,
      );
      part(set, new THREE.SphereGeometry(0.22, 10, 8), gold, -0.6, 2.86, 0);
      const spout = part(
        set,
        new THREE.CylinderGeometry(0.16, 0.34, 1.7, 10),
        china,
        -2.3,
        1.75,
        0,
      );
      spout.rotation.z = 0.85;
      const handle = part(
        set,
        new THREE.TorusGeometry(0.72, 0.13, 8, 18, Math.PI),
        china,
        0.9,
        1.4,
        0,
      );
      handle.rotation.z = -Math.PI / 2;
      part(
        set,
        new THREE.CylinderGeometry(1.25, 1.0, 0.12, 24),
        china,
        2.6,
        0.06,
        0.9,
      );
      const cup = part(
        set,
        new THREE.CylinderGeometry(0.78, 0.5, 0.85, 20, 1, true),
        china,
        2.6,
        0.55,
        0.9,
      );
      (cup.material as THREE.Material).side = THREE.DoubleSide;
      part(
        set,
        new THREE.CylinderGeometry(0.7, 0.7, 0.03, 20),
        tea,
        2.6,
        0.82,
        0.9,
      );
      part(
        set,
        new THREE.TorusGeometry(0.3, 0.07, 6, 12),
        china,
        3.42,
        0.55,
        0.9,
      );
    }
    {
      // A cut slice on a plate, in front
      const plate = prop(0.02, 15.0, 0.5);
      part(
        plate,
        new THREE.CylinderGeometry(2.4, 1.9, 0.16, 32),
        china,
        0,
        0.08,
        0,
      );
      part(
        plate,
        new THREE.TorusGeometry(2.4, 0.05, 6, 40),
        gold,
        0,
        0.16,
        0,
      ).rotation.x = Math.PI / 2;
      const wedge = (h: number, y: number, material: THREE.Material) => {
        const slice = part(
          plate,
          new THREE.CylinderGeometry(3.1, 3.1, h, 10, 1, false, 0, 0.62),
          material,
          -0.3,
          y,
          -1.5,
        );
        return slice;
      };
      wedge(0.7, 0.55, sponge);
      wedge(0.16, 0.98, pearl);
      wedge(0.7, 1.41, sponge);
      wedge(0.16, 1.84, glaze);
      part(
        plate,
        new THREE.SphereGeometry(0.3, 10, 8),
        fancyTop,
        0.5,
        2.1,
        0.9,
      );
      // A fork beside it
      const fork = part(
        plate,
        new THREE.BoxGeometry(0.12, 0.04, 2.6),
        gold,
        1.5,
        0.2,
        0.2,
      );
      fork.rotation.y = 0.35;
    }
    {
      // A tower of macarons, front right
      const tower = prop(0.56, 14.2, 0);
      const shell = new THREE.SphereGeometry(1, 20, 10);
      for (let i = 0; i < 6; i++) {
        const y = 0.38 + i * 0.74;
        const x = (i % 2) * 0.24 - 0.12;
        const tint = sides[i % sides.length] as THREE.Material;
        for (const side of [-1, 1]) {
          const half2 = part(tower, shell, tint, x, y + side * 0.15, 0);
          half2.scale.set(1.05, 0.26, 1.05);
        }
        part(
          tower,
          new THREE.CylinderGeometry(0.98, 0.98, 0.16, 20),
          pearl,
          x,
          y,
          0,
        );
      }
      const loose = part(
        tower,
        shell,
        sides[1] as THREE.Material,
        2.3,
        0.3,
        0.6,
      );
      loose.scale.set(1.05, 0.26, 1.05);
      const loose2 = part(
        tower,
        shell,
        sides[1] as THREE.Material,
        2.3,
        0.6,
        0.6,
      );
      loose2.scale.set(1.05, 0.26, 1.05);
    }
    group.add(foot);

    // ---- The tile and its frame
    const linen = linenTexture();
    linen.repeat.set(tile, tile);
    const side = standard(0xff_ff_ff, { map: linen, roughness: 0.95 });
    group.add(createTile({ floor: cloth, half: tile, side, trim: ribbon }));
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "macarons";
    const frameContext = {
      flame,
      frame,
      gold,
      pastels: sides,
      pearl,
      rand,
      ribbon,
      size,
      wax,
    };
    if (frameId === "ribbon") {
      frameRibbon(frameContext);
    } else if (frameId === "flowers") {
      frameFlowers(frameContext);
    } else {
      frameMacarons(frameContext);
    }
    group.add(frame);

    const framePoints: THREE.Vector3[] = [
      new THREE.Vector3(0, crown + 5.2 * u, 0),
    ];
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      framePoints.push(
        new THREE.Vector3(sx * tile, 0.6, sz * tile),
        new THREE.Vector3(sx * tile, -SLAB, sz * tile),
      );
    }
    group.userData.framePoints = framePoints;
    group.userData.radius = tile * Math.SQRT2;
    group.userData.faceRadius = tile;

    // ---- Light, colour and the turn
    let light: LightId = (choice?.light as LightId) ?? "day";
    let settle = 0;
    const apply = (time: number) => {
      const flicker = motion
        ? 0.88 + 0.08 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 13.1)
        : 1;
      const left = 1 - smooth(0, 0.5, settle);
      // Down on their modules the flames keep a steady glow, under the bloom
      flame.emissiveIntensity =
        (GLOW[light] ?? GLOW.day) * flicker * (1 - settle) + 1.5 * settle;
      halo.opacity = (light === "day" ? 0.45 : 0.34) * flicker * left;
      warm.intensity = (WARMTH[light] ?? 0) * (1 - smooth(0.1, 0.7, settle));
    };
    const place = () => {
      const e = settle;
      for (const bead of beads) {
        const { object, at, home, radius } = bead;
        if (home) {
          object.position.lerpVectors(at, home, e);
          object.position.y += Math.sin(Math.PI * e) * 2.5 * u;
          object.scale.setScalar(radius + (0.42 - radius) * e);
          if (e > 0.999) object.position.y = 0.05 + 0.42;
        } else {
          object.position.copy(at);
          object.scale.setScalar(Math.max(0.0001, radius * (1 - e)));
          object.visible = e < 0.99;
        }
      }
      for (const one of props) {
        one.scale.setScalar(Math.max(0.0001, u * PROP * (1 - e)));
      }
      foot.visible = e < 0.99;
      placeFlames(e);
      // The cake sinks into the cloth as its pieces leave it
      const left = 1 - smooth(0.05, 0.62, e);
      body.scale.set(1, Math.max(0.0001, left), 1);
      body.visible = left > 0.01;
    };
    const colour = new THREE.Color();
    const recolour = (p: CakePalette) => {
      for (const [cards, list] of tints) {
        for (const [i, tint] of list.entries()) {
          const from = p[tint.from];
          colour
            .setHex(from[tint.colour % from.length] as number)
            .multiplyScalar(tint.shade);
          cards.mesh.setColorAt(i, colour);
        }
        if (cards.mesh.instanceColor) {
          cards.mesh.instanceColor.needsUpdate = true;
        }
      }
      const first = p.darks[0] as number;
      bed.color.setHex(first);
      eyeBed.color.setHex(first);
      fancy.color.setHex(first);
      fancyTop.color.setHex(p.darks[1 % p.darks.length] as number);
      // The poured glaze: the first dark, lifted (it's never part of the code)
      glaze.color.setHex(first).multiplyScalar(1.7);
      drips.color.copy(glaze.color);
      sides.forEach((m, i) => {
        m.color.setHex(p.sides[i % p.sides.length] as number);
      });
      icing.color.setHex(p.icing);
      ribbon.color.setHex(p.ribbon);
      for (let i = 0; i < SLOTS; i++) {
        beadsDark[i]?.color.setHex(p.darks[(i + 1) % p.darks.length] as number);
        beadsLight[i]?.color.setHex(p.sugars[i % p.sugars.length] as number);
      }
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      recolour(PALETTES[options.colour] ?? (PALETTES.mixed as CakePalette));
      light = options.light;
      apply(0);
    };
    group.userData.onTurn = (t: number) => {
      flatness.value = smooth(0.5, 0.92, t);
      // The pieces leave the cake for their modules over the middle of the turn
      tidy.value = smooth(0.1, 0.9, t);
      settle = smooth(0.12, 0.9, t);
      bed.opacity = smooth(0.5, 0.86, t);
      // Facing you, the dragées go matte: with the light and the eye both
      // straight above, a gloss would put a white spot on a dark module
      for (const material of glossies) {
        material.clearcoat = (GLOSS[light] ?? 1) * (1 - flatness.value);
        material.roughness = 0.22 + 0.78 * flatness.value;
        material.envMapIntensity = 1.5 * (1 - flatness.value);
      }
      // The pieces lose their sheen too: a dark module stays dark under the top light
      darkPieces.roughness = 0.45 + 0.5 * flatness.value;
      darkPieces.envMapIntensity = 1 - flatness.value;
      place();
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    group.userData.applyOptions({
      colour: choice?.colour ?? "mixed",
      light: (choice?.light as LightId) ?? "day",
    });
    group.userData.onTurn(0);
    return group;
  },
};

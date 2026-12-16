import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells, finderOrigins, functionMask } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import {
  BOUGH_PICTURES,
  boughShape,
  Cards,
  cardDepth,
  cardTexture,
  lushCards,
} from "./cards";
import { paintTexture } from "./parts";
import { createTile, quietHalf, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Winter tree: a fir of eight drooping tiers, a few thousand painted bough
 * cards, with glossy baubles at the tier edges, three strands of warm
 * lights and a glowing snowflake on top, on a round knitted rug on a tile
 * framed with a knitted band, a lantern in a square wreath at each finder
 * eye and a potted fir at each corner of the frame.
 *
 * At an angle the tree is free of the code: its boughs hang where a fir's
 * would. Every bough card has a second pose, lying flat inside one dark
 * module of the code, and takes it as the scene turns to face you: the tree
 * comes apart into the code, bough tops on the dark modules, the pale rug
 * and floor on the light ones, the baubles settling on single modules as
 * colour. A dark bed exactly on each dark module fades in under the cards,
 * so the code is whole whatever the cards' cut-outs leave open.
 */

interface TreePalette {
  /** Glossy baubles: on dark modules (lightness at most 0.4) and on light ones (at least 0.55) */
  baubles: { dark: number[]; light: number[] };
  /** The frame's motifs and rails, and the pots' bands */
  frame: number;
  /** How much brighter the boughs are at an angle than facing you */
  lift: number;
  /** Bough greens from deep shade to lit tips (lightness at most 0.32: they're the code's dark) */
  needles: [number, number, number, number];
  /** The rug's and the frame band's yarn (light) */
  skirt: number;
}

const PALETTES: Record<string, TreePalette> = {
  mixed: {
    needles: [0x12_3a_24, 0x18_4a_2c, 0x1f_5c_34, 0x2c_6a_30],
    lift: 2.9,
    baubles: {
      dark: [0xc8_1e_2a, 0x24_56_c8, 0x7a_2a_a0, 0x0c_7f_86, 0xc2_18_6a],
      light: [0xe8_b0_30, 0xf0_96_2a, 0xe4_e6_ec],
    },
    skirt: 0xf8_f2_e6,
    frame: 0xc0_39_2f,
  },
  alpine: {
    needles: [0x14_38_26, 0x1a_46_30, 0x20_54_3a, 0x28_62_42],
    lift: 2.5,
    baubles: {
      dark: [0x8a_3a_22, 0x6a_4a_1c, 0x1f_5a_3a],
      light: [0xf4_f0_e6, 0xe6_cf_a0],
    },
    skirt: 0xf6_f2_ea,
    frame: 0x7a_5a_3c,
  },
  frost: {
    needles: [0x12_34_3c, 0x18_42_4a, 0x1e_50_58, 0x24_5e_66],
    lift: 3.0,
    baubles: {
      dark: [0x1e_4f_b0, 0x5a_3a_b8, 0x0c_7f_86],
      light: [0xd8_ec_fa, 0xf0_f4_fa, 0xbf_d8_f0],
    },
    skirt: 0xf2_f6_fa,
    frame: 0x4a_78_a8,
  },
  holly: {
    needles: [0x12_3a_22, 0x18_48_2a, 0x1e_56_32, 0x24_64_3a],
    lift: 2.55,
    baubles: {
      dark: [0xc8_1e_2a, 0xa0_14_20, 0xd0_30_3a],
      light: [0xf6_f2_ea, 0xfa_d6_d0],
    },
    skirt: 0xf8_f0_e4,
    frame: 0xb8_24_2c,
  },
  gilded: {
    needles: [0x16_36_1f, 0x1c_44_26, 0x22_52_2e, 0x2a_60_36],
    lift: 2.55,
    baubles: {
      dark: [0x7a_4a_10, 0x5a_3a_0e],
      light: [0xe8_b0_30, 0xf2_d2_7a, 0xf6_e6_b8],
    },
    skirt: 0xfa_f2_e2,
    frame: 0xb8_86_2e,
  },
  midnight: {
    needles: [0x10_1c_30, 0x15_26_3c, 0x1a_30_48, 0x20_3a_54],
    lift: 3.0,
    baubles: {
      dark: [0x3a_2a_8a, 0x1e_3a_8a, 0x6a_2a_7a],
      light: [0xe6_e8_f0, 0xc8_d0_f0],
    },
    skirt: 0xf0_f0_f6,
    frame: 0x2a_34_58,
  },
};

/** The lights', the lanterns' and the snowflake's glow, by light. */
const GLOW: Record<LightId, number> = { day: 2.2, golden: 3, night: 3.6 };
/** How glossy the baubles are, by light (a moon's glint on one blooms into a white blot). */
const GLOSS: Record<LightId, number> = { day: 1, golden: 1, night: 0.12 };
/** How strong the soft halos round them are, by light. */
const HALO: Record<LightId, number> = { day: 0.5, golden: 0.45, night: 0.3 };

/** How much brighter the bough tops are facing you than their own (scan-safe) tones. */
const FACED_LIFT = 2.6;
/** …held between these (linear): the shaded boughs come up, the lit ones stay dark enough. */
const FACED_RANGE: [number, number] = [0.12, 0.18];
/** A lamp's radius, in modules, once it's down on its dark module. */
const LAMP_FACED = 0.125;
/** The snowflake's width across the code facing you, in modules. */
const FLAKE_FACED = 3.3;
/** The warm fill beside the sun at an angle, by light. */
const WARMTH: Record<LightId, number> = { day: 0.7, golden: 0.35, night: 0 };

/** The props round the foot, as a multiple of their modelled size. */
const PROP = 1.2;

const TIERS = 8;
/** The fir's outline: under 1 is convex (full), 1 a cone. */
const PROFILE = 0.78;
/** The angled view (also read below, to turn the snowflake to it). */
const ANGLED = { yaw: 45, pitch: 27, fov: 24, zoom: 1, targetY: 0 };

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

const smooth = (from: number, to: number, t: number) => {
  const f = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return f * f * (3 - 2 * f);
};

/** The rug: cream knit in rings round the trunk, with pale motif rounds (light values only). */
function rugTexture(): THREE.CanvasTexture {
  const S = 512;
  const texture = paintTexture(S, S, (context) => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, S, S);
    context.translate(S / 2, S / 2);
    // Rounds of small V stitches
    context.strokeStyle = "rgba(150,120,90,0.13)";
    context.lineWidth = 1.6;
    for (let r = 10; r < S / 2; r += 9) {
      const count = Math.max(8, Math.round((r * Math.PI * 2) / 9));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        context.save();
        context.rotate(a);
        context.beginPath();
        context.moveTo(-3.6, r);
        context.lineTo(0, r + 6.5);
        context.lineTo(3.6, r);
        context.stroke();
        context.restore();
      }
    }
    // Pale motif rounds: diamonds, then dots, then a scalloped edge
    const round = (
      radius: number,
      count: number,
      colour: string,
      draw: () => void,
    ) => {
      context.fillStyle = colour;
      for (let i = 0; i < count; i++) {
        context.save();
        context.rotate((i / count) * Math.PI * 2);
        context.translate(0, radius);
        draw();
        context.restore();
      }
    };
    const diamond = (w: number, h: number) => () => {
      context.beginPath();
      context.moveTo(0, -h);
      context.lineTo(w, 0);
      context.lineTo(0, h);
      context.lineTo(-w, 0);
      context.fill();
    };
    const dot = (r: number) => () => {
      context.beginPath();
      context.arc(0, 0, r, 0, Math.PI * 2);
      context.fill();
    };
    const rose = "rgba(196,84,70,0.3)";
    const sage = "rgba(70,130,96,0.3)";
    round(96, 20, rose, diamond(7, 11));
    round(118, 40, sage, dot(3));
    round(160, 30, sage, diamond(8, 12));
    round(160, 30, "rgba(255,255,255,0.9)", dot(2.6));
    round(184, 60, rose, dot(3));
    round(226, 44, rose, diamond(8, 12));
    round(246, 88, sage, dot(3.4));
    context.strokeStyle = rose;
    context.lineWidth = 3;
    for (const r of [140, 204, 252]) {
      context.beginPath();
      context.arc(0, 0, r, 0, Math.PI * 2);
      context.stroke();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** The floor: pale tiles with a faint diamond in each (light values only). */
function floorTexture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 128, 128);
    context.strokeStyle = "rgba(170,130,110,0.1)";
    context.lineWidth = 2;
    context.strokeRect(0, 0, 128, 128);
    context.fillStyle = "rgba(200,120,100,0.07)";
    context.beginPath();
    context.moveTo(64, 34);
    context.lineTo(94, 64);
    context.lineTo(64, 94);
    context.lineTo(34, 64);
    context.fill();
  });
}

/**
 * The frame band's knitted motif, white on clear (the material's colour is
 * the yarn): a snow star of square stitches between two rows of chevrons.
 */
function motifTexture(): THREE.CanvasTexture {
  const cells = 16;
  const px = 8;
  const texture = paintTexture(cells * px, cells * px, (context) => {
    context.clearRect(0, 0, cells * px, cells * px);
    context.fillStyle = "#ffffff";
    const stitch = (i: number, j: number) => {
      context.beginPath();
      context.roundRect(i * px + 0.6, j * px + 0.6, px - 1.2, px - 1.2, 2);
      context.fill();
    };
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const x = i - 8;
        const y = j - 8;
        const ax = Math.abs(x);
        const ay = Math.abs(y);
        const star =
          (ax === ay && ax <= 4) ||
          ((x === 0 || y === 0) && Math.max(ax, ay) <= 5) ||
          (ax + ay === 6 && Math.min(ax, ay) >= 2 && Math.max(ax, ay) <= 4);
        // A chevron row along each edge
        const edge = (j === 0 || j === 15) && i % 2 === 0;
        const edge2 = (j === 1 || j === 14) && i % 4 === 1;
        if (star || edge || edge2) {
          stitch(i, j);
        }
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** A round glow with four thin rays, for the topper. */
function glintTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (context) => {
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, "rgba(255,255,255,0.95)");
    glow.addColorStop(0.2, "rgba(255,255,255,0.5)");
    glow.addColorStop(0.55, "rgba(255,255,255,0.12)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 128, 128);
    for (const turn of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const long = turn === 0 || turn === Math.PI / 2 ? 62 : 36;
      context.save();
      context.translate(64, 64);
      context.rotate(turn);
      const ray = context.createLinearGradient(-long, 0, long, 0);
      ray.addColorStop(0, "rgba(255,255,255,0)");
      ray.addColorStop(0.5, "rgba(255,255,255,0.85)");
      ray.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = ray;
      context.beginPath();
      context.ellipse(0, 0, long, 2.2, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** A soft round glow, for the halos. */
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

/** Birch bark: chalk white with dark dashes and a few knots, wrapped round a log. */
function birchTexture(): THREE.CanvasTexture {
  const texture = paintTexture(256, 128, (context) => {
    context.fillStyle = "#f1ece2";
    context.fillRect(0, 0, 256, 128);
    let seed = 7;
    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    // Faint bands of peeling bark, then the dark dashes across the grain
    for (let i = 0; i < 26; i++) {
      context.fillStyle = `rgba(190,170,150,${0.1 + random() * 0.14})`;
      context.fillRect(random() * 256, 0, 3 + random() * 10, 128);
    }
    for (let i = 0; i < 70; i++) {
      const x = random() * 256;
      const y = random() * 128;
      const long = 5 + random() * 22;
      context.fillStyle = `rgba(42,36,32,${0.55 + random() * 0.4})`;
      context.beginPath();
      context.ellipse(x, y, 1.6 + random() * 1.6, long / 2, 0, 0, Math.PI * 2);
      context.fill();
    }
    for (let i = 0; i < 5; i++) {
      const x = 20 + random() * 216;
      const y = 20 + random() * 88;
      context.fillStyle = "rgba(48,40,34,0.9)";
      context.beginPath();
      context.ellipse(x, y, 7, 11, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgba(120,96,76,0.9)";
      context.beginPath();
      context.ellipse(x, y, 3, 5, 0, 0, Math.PI * 2);
      context.fill();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A sawn end: pale wood with growth rings. */
function ringsTexture(): THREE.CanvasTexture {
  return paintTexture(64, 64, (context) => {
    context.fillStyle = "#ecd9b8";
    context.fillRect(0, 0, 64, 64);
    context.strokeStyle = "rgba(150,110,70,0.55)";
    context.lineWidth = 1.4;
    for (let r = 4; r < 34; r += 5) {
      context.beginPath();
      context.arc(31, 33, r, 0, Math.PI * 2);
      context.stroke();
    }
    context.strokeStyle = "rgba(60,50,44,0.9)";
    context.lineWidth = 5;
    context.beginPath();
    context.arc(32, 32, 31, 0, Math.PI * 2);
    context.stroke();
  });
}

/** Rough bark for the trunk: brown with darker furrows up it. */
function barkTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (context) => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 128, 128);
    let seed = 5;
    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    for (let i = 0; i < 46; i++) {
      context.strokeStyle = `rgba(40,22,10,${0.25 + random() * 0.4})`;
      context.lineWidth = 1.5 + random() * 3.5;
      const x = random() * 128;
      const y = random() * 128;
      context.beginPath();
      context.moveTo(x, y);
      context.bezierCurveTo(
        x + 4,
        y + 14,
        x - 4,
        y + 28,
        x + (random() - 0.5) * 8,
        y + 30 + random() * 30,
      );
      context.stroke();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Wound yarn: fine slanting strands in two directions. */
function yarnTexture(): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 64, 64);
    context.lineWidth = 2;
    for (let i = -64; i < 128; i += 6) {
      context.strokeStyle = "rgba(0,0,0,0.2)";
      context.beginPath();
      context.moveTo(i, 0);
      context.lineTo(i + 40, 64);
      context.stroke();
      context.strokeStyle = "rgba(0,0,0,0.1)";
      context.beginPath();
      context.moveTo(i + 44, 0);
      context.lineTo(i, 64);
      context.stroke();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Wicker: a basket weave. */
function wickerTexture(): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    context.fillStyle = "#c9a36a";
    context.fillRect(0, 0, 64, 64);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const over = (i + j) % 2 === 0;
        context.fillStyle = over ? "#e0bd84" : "#a8804a";
        context.beginPath();
        context.roundRect(i * 16 + 1, j * 16 + 3, 14, 10, 4);
        context.fill();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** A soft dark round, for the shade at the tree's foot. */
function shadeTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (context) => {
    context.clearRect(0, 0, 128, 128);
    const shade = context.createRadialGradient(64, 64, 4, 64, 64, 64);
    shade.addColorStop(0, "rgba(40,48,40,0.62)");
    shade.addColorStop(0.45, "rgba(40,48,40,0.4)");
    shade.addColorStop(0.8, "rgba(40,48,40,0.12)");
    shade.addColorStop(1, "rgba(40,48,40,0)");
    context.fillStyle = shade;
    context.fillRect(0, 0, 128, 128);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export const tree: SceneDefinition = {
  id: "tree",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_f0_e0, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.6 },
  ground: 0xf7_f4_ee,
  snow: 0,
  hero: {
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.6, skyFaced: 0.36 },
    bloom: { strength: 0.6, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const tile = tileHalf(size);
    // Everything about the tree scales with the tile (1 for a 25-module code)
    const u = (tile * 2) / 35;
    const group = new THREE.Group();
    const flatness = { value: 0 };
    const tidy = { value: 0 };
    const lift = { value: 1.75 };
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(rand() * list.length)] as T;

    // ---- Materials
    const boughMap = cardTexture("bough");
    const boughs = new THREE.MeshStandardMaterial({
      map: boughMap,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.82,
    });
    const bed = standard(0x12_30_20, {
      roughness: 0.95,
      transparent: true,
      opacity: 0,
    });
    const eyeBed = standard(0x12_30_20, { roughness: 0.95 });
    const iron = standard(0x18_22_1e, { roughness: 0.55, metalness: 0.15 });
    const roofTone = standard(0x6a_18_1c, { roughness: 0.6 });
    const berry = standard(0x9a_16_22, { roughness: 0.7 });
    const floorMap = floorTexture();
    floorMap.repeat.set(tile, tile);
    const floor = standard(0xfa_f6_f0, { roughness: 0.92, map: floorMap });
    const stone = standard(0xe9_e2_d8, { roughness: 0.85 });
    const gold = standard(0xd6_b0_5a, { metalness: 0.7, roughness: 0.3 });
    const rug = standard(0xf8_f2_e6, { map: rugTexture(), roughness: 0.96 });
    const yarn = standard(0xf8_f2_e6, { roughness: 0.95 });
    const frameColour = standard(0xc0_39_2f, { roughness: 0.75 });
    const motif = standard(0xc0_39_2f, {
      map: motifTexture(),
      alphaTest: 0.5,
      roughness: 0.9,
    });
    const barkMap = barkTexture();
    barkMap.repeat.set(3, 1.4);
    const bark = standard(0x9a_6a_46, { roughness: 0.9, map: barkMap });
    const core = standard(0x0c_24_16, { roughness: 1 });
    const wire = standard(0xd0_a8_48, {
      roughness: 0.4,
      metalness: 0.6,
      transparent: true,
    });
    const capGold = standard(0xe2_c0_6a, { metalness: 0.8, roughness: 0.25 });
    const glossy = (color: number, flat = false) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.2,
        metalness: 0.25,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.7,
        flatShading: flat,
      });
    // Five slots of each tone, round and faceted, coloured from the palette
    const SLOTS = 5;
    const ballsDark = Array.from({ length: SLOTS }, () => glossy(0x80_10_20));
    const ballsLight = Array.from({ length: SLOTS }, () => glossy(0xf0_d0_80));
    const facetsDark = Array.from({ length: SLOTS }, () =>
      glossy(0x80_10_20, true),
    );
    const facetsLight = Array.from({ length: SLOTS }, () =>
      glossy(0xf0_d0_80, true),
    );
    const glossies = [
      ...ballsDark,
      ...ballsLight,
      ...facetsDark,
      ...facetsLight,
    ];
    const bulb = new THREE.MeshStandardMaterial({
      color: 0xff_f2_c8,
      emissive: 0xff_c0_60,
      emissiveIntensity: 3,
      transparent: true,
    });
    const pane = new THREE.MeshStandardMaterial({
      color: 0xff_e8_c0,
      emissive: 0xff_b0_50,
      emissiveIntensity: 2,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const flake = new THREE.MeshStandardMaterial({
      color: 0xff_e0_8a,
      emissive: 0xff_b4_30,
      emissiveIntensity: 1,
      roughness: 0.3,
    });
    // Its heart: white hot, so the bloom takes it
    const ember = new THREE.MeshStandardMaterial({
      color: 0xff_f6_d8,
      emissive: 0xff_d8_80,
      emissiveIntensity: 4,
    });
    const haloMap = haloTexture();
    // Point sizes are in pixels at a 45° half view; ours is narrower
    const pointScale = 1 / Math.tan((ANGLED.fov / 2) * (Math.PI / 180));
    const halo = (size: number, colour: number) =>
      new THREE.PointsMaterial({
        map: haloMap,
        size: size * pointScale,
        color: colour,
        transparent: true,
        depthWrite: false,
        sizeAttenuation: true,
      });
    const bulbHalo = halo(1.5 * u, 0xff_d8_78);
    const lanternHalo = halo(6 * u, 0xff_c8_70);
    const flakeHalo = halo(11 * u, 0xff_d8_70);
    flakeHalo.map = glintTexture();
    const flakeAura = halo(20 * u, 0xff_c8_60);
    flattenAsItFaces(
      [
        boughs,
        bed,
        eyeBed,
        iron,
        roofTone,
        berry,
        floor,
        rug,
        yarn,
        motif,
        ...glossies,
      ],
      flatness,
    );
    lushCards(boughs, tidy, {
      atlas: BOUGH_PICTURES,
      lift,
      faced: FACED_LIFT,
      facedRange: FACED_RANGE,
      calm: 0.4,
      puff: 0.55,
      tips: 0.5,
      up: 0.7,
    });
    const boughShadow = cardDepth(boughMap, tidy, BOUGH_PICTURES);
    // A dusting of snow on the boughs' tips (it melts away as the tree comes apart)
    const snowMap = cardTexture("snow", true);
    const snow = new THREE.MeshStandardMaterial({
      map: snowMap,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.95,
      color: 0xe9_f0_f7,
    });
    lushCards(snow, tidy, { lift: { value: 1 }, puff: 0.5, up: 1 });

    // ---- The tree's form: tiers of boughs, wider towards the foot
    const baseY = 5.5 * u;
    const top = 26.8 * u;
    const reach = 12.3 * u;
    const step = (top - baseY - 2.4 * u) / TIERS;
    const phases = Array.from({ length: TIERS }, () => [
      rand() * Math.PI * 2,
      rand() * Math.PI * 2,
      rand() * Math.PI * 2,
    ]);
    /** Where tier `k`'s tips hang */
    const tierY = (k: number) => baseY + step * k;
    /** How far tier `k` (whole or between two) reaches towards `angle`: an uneven edge */
    const tierReach = (k: number, angle: number) => {
      const p = phases[Math.min(TIERS - 1, Math.max(0, Math.round(k)))] as [
        number,
        number,
        number,
      ];
      const wobble =
        1 +
        0.06 * Math.sin(3 * angle + p[0]) +
        0.045 * Math.sin(5 * angle + p[1]) +
        0.03 * Math.sin(9 * angle + p[2]);
      return reach * (1 - k / (TIERS + 0.4)) ** PROFILE * wobble;
    };

    const along = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const across = new THREE.Vector3();
    /** A card whose foot is at `foot`, reaching `length` towards `azimuth`, `droop` below level */
    const boughPose = (
      foot: THREE.Vector3,
      azimuth: number,
      droop: number,
      roll: number,
      length: number,
      width: number,
    ) => {
      const c = Math.cos(droop);
      const s = Math.sin(droop);
      along.set(Math.cos(azimuth) * c, -s, Math.sin(azimuth) * c);
      normal.set(Math.cos(azimuth) * s, c, Math.sin(azimuth) * s);
      across.crossVectors(along, normal).applyAxisAngle(along, roll);
      normal.applyAxisAngle(along, roll);
      return new THREE.Matrix4()
        .makeBasis(
          across.clone().multiplyScalar(width),
          along.clone().multiplyScalar(length),
          normal.clone().multiplyScalar(length),
        )
        .setPosition(foot);
    };

    interface Pose {
      matrix: THREE.Matrix4;
      shade: number;
      tone: number;
    }
    /** Where snow lies: on boughs in the open, near their tips */
    const snowPoses: THREE.Matrix4[] = [];
    const ASPECT = 0.86;
    /** The poses of `count` bough cards on the tree */
    const treePoses = (count: number): Pose[] => {
      const weights = Array.from(
        { length: TIERS },
        (_, k) => tierReach(k, 0) ** 1.35 + 7 * u,
      );
      const total = weights.reduce((a, b) => a + b, 0);
      const poses: Pose[] = [];
      const tuft = Math.round(count * 0.012) + 8;
      for (let k = 0; k < TIERS; k++) {
        const share = Math.round(
          ((count - tuft) * (weights[k] as number)) / total,
        );
        // The tier's boughs: each reaches a little further or less far and
        // hangs a little higher or lower, so the tier's edge is uneven
        const boughCount = Math.max(
          6,
          Math.round((tierReach(k, 0) * Math.PI * 2) / (2.6 * u)),
        );
        const limbs = Array.from({ length: boughCount }, (_, b) => ({
          angle: ((b + rand() * 0.7) / boughCount) * Math.PI * 2,
          far: 0.88 + rand() * 0.24,
          hang: (rand() - 0.5) * 0.5 * step,
        }));
        const spread = (Math.PI * 2) / boughCount;
        for (let i = 0; i < share; i++) {
          const limb = limbs[i % boughCount] as (typeof limbs)[number];
          const angle =
            limb.angle + (rand() + rand() + rand() - 1.5) * spread * 0.62;
          // Most cards near the tier's edge, fewer towards the trunk
          const s = 1 - 0.7 * rand() ** 1.5;
          const edge = tierReach(k, angle) * limb.far;
          const length =
            (1.9 + rand() * 1.2) * u * (1 - 0.3 * (k / (TIERS - 1)));
          // The tier is a rounded skirt: nearly level by the trunk, falling
          // away faster towards its edge, its tips hanging
          const fall = (step * 1.3 * 2.4 * s ** 1.4) / edge;
          const droop =
            Math.atan(fall) * 0.8 + 0.2 * s ** 6 + (rand() - 0.5) * 0.36;
          const azimuth = angle + (rand() - 0.5) * 1.5;
          // The card's middle sits on the tier's surface
          const r = edge * s;
          const y =
            tierY(k) +
            limb.hang * s +
            step * 1.3 * (1 - s ** 2.4) +
            rand() * 0.25 * u;
          const c = Math.cos(droop);
          const foot = new THREE.Vector3(
            Math.cos(angle) * r - Math.cos(azimuth) * c * length * 0.5,
            y + Math.sin(droop) * length * 0.5,
            Math.sin(angle) * r - Math.sin(azimuth) * c * length * 0.5,
          );
          // In the open past the tier above's edge a bough is lit, brightest
          // at its tip; under that tier it's in deep shade
          const above = k + 1 < TIERS ? tierReach(k + 1, angle) : 0;
          const open = smooth(above * 0.9, edge, r);
          if (
            open > 0.5 &&
            droop < 1.1 &&
            rand() < 0.13 * (1 - 0.5 * (k / (TIERS - 1)))
          ) {
            const size =
              (0.3 + rand() * 0.26) * u * (1 - 0.35 * (k / (TIERS - 1)));
            // Lying on the bough, a little above it, part of the way along
            const lie = boughPose(
              foot,
              azimuth,
              droop * 0.8,
              0,
              size,
              size * 1.25,
            );
            lie.setPosition(
              foot.x + Math.cos(azimuth) * c * length * (0.35 + rand() * 0.55),
              foot.y - Math.sin(droop) * length * 0.5 + 0.14 * u,
              foot.z + Math.sin(azimuth) * c * length * (0.35 + rand() * 0.55),
            );
            snowPoses.push(lie);
          }
          poses.push({
            matrix: boughPose(
              foot,
              azimuth,
              droop,
              (rand() - 0.5) * 0.5,
              length,
              length * ASPECT,
            ),
            shade: (0.4 + 0.6 * open) * (0.7 + 0.3 * rand()),
            tone: Math.min(3, Math.floor(0.5 + open * 2.2 + rand() * 1.5)),
          });
        }
      }
      // The tip: a tuft of short boughs reaching up round the leader
      for (let i = 0; i < tuft; i++) {
        const angle = (i / tuft) * Math.PI * 2 + rand();
        const f = rand();
        const length = (1.5 + rand() * 0.9) * u;
        poses.push({
          matrix: boughPose(
            new THREE.Vector3(0, top - (3.6 - f * 2.2) * u, 0),
            angle,
            -(0.35 + f * 0.95),
            0,
            length,
            length * ASPECT,
          ),
          shade: 0.8 + 0.2 * rand(),
          tone: 2 + Math.floor(rand() * 2),
        });
      }
      return poses;
    };

    // ---- The code's modules
    const eyes = finderOrigins(size);
    const inEye = (x: number, y: number) =>
      eyes.some((e) => x >= e.x && x < e.x + 7 && y >= e.y && y < e.y + 7);
    const inEyeMiddle = (x: number, y: number) =>
      eyes.some(
        (e) => x >= e.x + 2 && x <= e.x + 4 && y >= e.y + 2 && y <= e.y + 4,
      );
    const cells: { x: number; y: number }[] = [];
    const wreathCells: { x: number; y: number }[] = [];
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
        else if (!inEyeMiddle(x, y)) wreathCells.push({ x, y });
      }
    }

    // ---- The bough cards: on the tree at an angle, on their modules facing you
    const perModule = cells.length > 700 ? 3 : 4;
    const onModules = cells.length * perModule;
    const loose = Math.max(600, 9600 - onModules);
    const poses = treePoses(onModules + loose);
    // Shuffled, so the cards of one module come from all over the tree
    for (let i = poses.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [poses[i], poses[j]] = [poses[j] as Pose, poses[i] as Pose];
    }
    const moduleCards = new Cards(
      boughs,
      onModules + 8,
      "dark",
      boughShadow,
      ASPECT,
      boughShape(),
    );
    const looseCards = new Cards(
      boughs,
      loose + 8,
      "under",
      boughShadow,
      ASPECT,
      boughShape(),
    );
    const wreathCards = new Cards(
      boughs,
      wreathCells.length * 4 + 8,
      "dark",
      boughShadow,
      ASPECT,
      boughShape(),
    );
    /** Each set's cards' tone and shade, to recolour by palette */
    const tones = new Map<Cards, { shade: number; tone: number }[]>([
      [moduleCards, []],
      [looseCards, []],
      [wreathCards, []],
    ]);
    const flat = new THREE.Vector3();
    /** A card lying flat in the module, reaching from one side to the other */
    const layFlat = (
      cards: Cards,
      x: number,
      y: number,
      quarter: number,
      layer: number,
      pose: Pose,
    ) => {
      const a = (quarter * Math.PI) / 2;
      flat.set(
        x - half + 0.5 + Math.sin(a) * 0.49,
        0.035 + layer * 0.012,
        y - half + 0.5 + Math.cos(a) * 0.49,
      );
      const before = cards.count;
      cards.add(
        x - half,
        y - half,
        flat,
        new THREE.Euler(-Math.PI / 2, a, 0, "YXZ"),
        0.98,
        0x18_4a_2c,
        pose.shade,
        Number.POSITIVE_INFINITY,
        {
          scale: 1,
          matrix: pose.matrix,
          variant: Math.floor(rand() * BOUGH_PICTURES),
        },
      );
      if (cards.count > before) {
        tones.get(cards)?.push({ shade: pose.shade, tone: pose.tone });
      }
    };
    let next = 0;
    for (const cell of cells) {
      const turn = Math.floor(rand() * 4);
      for (let k = 0; k < perModule; k++) {
        layFlat(moduleCards, cell.x, cell.y, turn + k, k, poses[next] as Pose);
        next += 1;
      }
    }
    // The rest of the tree's cards shrink to nothing under a dark module's bed
    for (; next < poses.length && cells.length > 0; next++) {
      const cell = pick(cells);
      const pose = poses[next] as Pose;
      const before = looseCards.count;
      looseCards.add(
        cell.x - half,
        cell.y - half,
        new THREE.Vector3(cell.x - half + 0.5, 0.008, cell.y - half + 0.5),
        new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ"),
        0.001,
        0x18_4a_2c,
        pose.shade,
        0.019,
        {
          scale: 1,
          matrix: pose.matrix,
          variant: Math.floor(rand() * BOUGH_PICTURES),
        },
      );
      if (looseCards.count > before) {
        tones.get(looseCards)?.push({ shade: pose.shade, tone: pose.tone });
      }
    }

    const snowCards = new Cards(
      snow,
      snowPoses.length + 8,
      "under",
      cardDepth(snowMap, tidy),
      1,
    );
    for (const matrix of snowPoses) {
      if (cells.length === 0) break;
      const cell = pick(cells);
      snowCards.add(
        cell.x - half,
        cell.y - half,
        new THREE.Vector3(cell.x - half + 0.5, 0.008, cell.y - half + 0.5),
        new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ"),
        0.001,
        0xff_ff_ff,
        0.94 + rand() * 0.06,
        0.019,
        { scale: 1, matrix },
      );
    }

    // ---- The finder eyes: a square wreath round a lantern
    for (const cell of wreathCells) {
      const mx = cell.x - half + 0.5;
      const mz = cell.y - half + 0.5;
      const turn = Math.floor(rand() * 4);
      for (let k = 0; k < 4; k++) {
        const length = (2.2 + rand() * 0.8) * Math.min(u, 1.15);
        const azimuth = rand() * Math.PI * 2;
        const droop = 0.05 + rand() * 0.32;
        layFlat(wreathCards, cell.x, cell.y, turn + k, k, {
          matrix: boughPose(
            new THREE.Vector3(
              mx - Math.cos(azimuth) * length * 0.45,
              0.45 + rand() * 0.6,
              mz - Math.sin(azimuth) * length * 0.45,
            ),
            azimuth,
            droop,
            (rand() - 0.5) * 0.6,
            length,
            length * ASPECT,
          ),
          shade: 0.62 + 0.38 * rand(),
          tone: Math.floor(rand() * 4),
        });
      }
      // Now and then a few red berries (dark enough for a dark module)
      if (rand() < 0.3) {
        for (let b = 0; b < 3; b++) {
          const one = new THREE.Mesh(
            new THREE.SphereGeometry(0.13, 10, 8),
            berry,
          );
          one.position.set(
            mx + (rand() - 0.5) * 0.5,
            0.16,
            mz + (rand() - 0.5) * 0.5,
          );
          one.castShadow = true;
          group.add(one);
        }
      }
    }
    const cardSets = [moduleCards, looseCards, wreathCards, snowCards];
    for (const cards of cardSets) {
      cards.finish();
      group.add(cards.mesh);
    }
    group.userData.droppedCards = cardSets.reduce(
      (sum, cards) => sum + cards.dropped,
      0,
    );

    // The lanterns: dark iron, a warm glow on their sides (edge-on from
    // above), the roof exactly the eye's dark middle
    const glowing: THREE.Object3D[] = [];
    const lanternSpots: number[] = [];
    for (const eye of eyes) {
      const lantern = new THREE.Group();
      const foot = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 2.5), iron);
      foot.position.y = 0.15;
      const roofBase = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 0.22, 2.9),
        roofTone,
      );
      roofBase.position.y = 2.75;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.95, 1.2, 4),
        roofTone,
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.45;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), iron);
      knob.position.y = 4.15;
      lantern.add(foot, roofBase, roof, knob);
      // The roof's four ridges, apex to corner: an iron cross from above
      for (const [sx, sz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const corner = new THREE.Vector3(sx * 1.36, 2.88, sz * 1.36);
        const apex = new THREE.Vector3(0, 4.07, 0);
        const ridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, corner.distanceTo(apex), 0.13),
          iron,
        );
        ridge.position.copy(corner).add(apex).multiplyScalar(0.5);
        ridge.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          apex.clone().sub(corner).normalize(),
        );
        lantern.add(ridge);
      }
      for (const [sx, sz] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 2.4, 0.22),
          iron,
        );
        post.position.set(sx * 1.05, 1.5, sz * 1.05);
        lantern.add(post);
      }
      // Its panes: upright, so edge-on from above
      for (let s = 0; s < 4; s++) {
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.3), pane);
        glass.rotation.y = (s * Math.PI) / 2;
        glass.position.set(
          Math.sin((s * Math.PI) / 2) * 1.02,
          1.5,
          Math.cos((s * Math.PI) / 2) * 1.02,
        );
        glass.userData.upright = true;
        glass.userData.keep = true;
        lantern.add(glass);
        glowing.push(glass);
      }
      const x = eye.x + 3.5 - half;
      const z = eye.y + 3.5 - half;
      lantern.position.set(x, 0.02, z);
      lantern.traverse((o) => {
        o.castShadow = true;
      });
      group.add(lantern);
      lanternSpots.push(x, 1.6, z);
    }
    const lanternGlow = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(lanternSpots, 3),
      ),
      lanternHalo,
    );
    lanternGlow.frustumCulled = false;
    group.add(lanternGlow);

    // ---- The rug round the trunk: light, over the code's ground
    const rugDisc = new THREE.Mesh(
      new THREE.CircleGeometry(quietHalf(size) - 0.15, 96),
      rug,
    );
    rugDisc.rotation.x = -Math.PI / 2;
    rugDisc.position.y = 0.012;
    rugDisc.receiveShadow = true;
    group.add(rugDisc);

    // ---- The trunk and the tree's dark heart (gone as it faces you)
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72 * u, 1.12 * u, baseY + step * 1.4, 18),
      bark,
    );
    trunk.geometry.translate(0, (baseY + step * 1.4) / 2, 0);
    trunk.castShadow = true;
    trunk.userData.keep = true;
    group.add(trunk);
    const heartHeight = top - 3 * u - (baseY + step * 0.5);
    const heart = new THREE.Mesh(
      new THREE.ConeGeometry(reach * 0.6, heartHeight, 20, 1, true),
      core,
    );
    heart.geometry.translate(0, heartHeight / 2, 0);
    heart.position.y = baseY + step * 0.5;
    heart.userData.keep = true;
    group.add(heart);
    // A soft shade on the rug under the lowest tier (not a dark gap)
    const shadeTone = new THREE.MeshBasicMaterial({
      map: shadeTexture(),
      transparent: true,
      depthWrite: false,
    });
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(reach * 2.5, reach * 2.5),
      shadeTone,
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.016;
    shade.userData.keep = true;
    shade.userData.decor = true;
    group.add(shade);
    // A warm fill beside the sun, by day (gone as the tree faces you)
    const warm = new THREE.DirectionalLight(0xff_c0_82, 0);
    warm.position.set(-60, 52, 78);
    group.add(warm);

    // ---- Round the foot: a basket of yarn, a sled, sawn birch, candles in
    // jars, mugs on a tray and fir cones (all shrink away as it faces you)
    const foot = new THREE.Group();
    foot.userData.keep = true;
    const props: THREE.Group[] = [];
    const front = Math.PI / 2 - (ANGLED.yaw * Math.PI) / 180;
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
      material: THREE.Material | THREE.Material[],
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
    const wound = yarnTexture();
    wound.repeat.set(5, 3);
    const yarns = Array.from({ length: 5 }, () =>
      standard(0xc0_30_30, { roughness: 1, map: wound }),
    );
    const wickerMap = wickerTexture();
    wickerMap.repeat.set(9, 2);
    const wicker = standard(0xff_ff_ff, { roughness: 0.9, map: wickerMap });
    const wood = standard(0xb8_86_52, { roughness: 0.7 });
    const paint = standard(0xc0_39_2f, { roughness: 0.55 });
    const birchMap = birchTexture();
    const birchBark = standard(0xff_ff_ff, { roughness: 0.85, map: birchMap });
    const sawn = standard(0xff_ff_ff, { roughness: 0.8, map: ringsTexture() });
    const jar = new THREE.MeshPhysicalMaterial({
      color: 0xff_ff_ff,
      roughness: 0.08,
      transmission: 0,
      transparent: true,
      opacity: 0.28,
      clearcoat: 1,
    });
    const flame = new THREE.MeshStandardMaterial({
      color: 0xff_e6_a0,
      emissive: 0xff_a0_30,
      emissiveIntensity: 3,
    });
    const cone = standard(0x7a_52_30, { roughness: 0.9, flatShading: true });
    const china = standard(0xfa_f6_ee, { roughness: 0.35 });
    const cocoa = standard(0x5a_34_20, { roughness: 0.6 });
    const candleSpots: number[] = [];
    {
      // The basket of yarn, in front
      const basket = prop(-0.12, 14.6, 0);
      const body = part(
        basket,
        new THREE.CylinderGeometry(2.0, 1.55, 1.7, 28, 1, true),
        wicker,
        0,
        0.85,
        0,
      );
      (body.material as THREE.Material).side = THREE.DoubleSide;
      part(
        basket,
        new THREE.TorusGeometry(2.0, 0.16, 8, 32),
        wicker,
        0,
        1.7,
        0,
      ).rotation.x = Math.PI / 2;
      part(
        basket,
        new THREE.CylinderGeometry(1.55, 1.55, 0.1, 24),
        wood,
        0,
        0.3,
        0,
      );
      const ball = new THREE.SphereGeometry(1, 22, 16);
      for (const [i, [x, y, z, r]] of (
        [
          [-0.75, 1.75, -0.4, 0.92],
          [0.8, 1.7, -0.5, 0.86],
          [0.05, 1.85, 0.75, 0.9],
          [-0.1, 2.55, -0.1, 0.8],
          [3.1, 0.72, 1.4, 0.74],
        ] as const
      ).entries()) {
        const one = part(
          basket,
          ball,
          yarns[i % yarns.length] as THREE.Material,
          x,
          y,
          z,
        );
        one.scale.setScalar(r);
        one.rotation.set(i * 1.3, i * 2.1, i * 0.7);
      }
      // Two knitting needles through the top ball
      for (const tilt of [-0.5, 0.45]) {
        const needle = part(
          basket,
          new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6),
          wood,
          0.1,
          3.0,
          -0.1,
        );
        needle.rotation.set(0.5, 0, tilt);
      }
    }
    {
      // The sled, to the right
      const sled = prop(-0.74, 14.6, 0.25);
      for (const side of [-1, 1]) {
        part(
          sled,
          new THREE.BoxGeometry(5.2, 0.16, 0.18),
          wood,
          0,
          0.1,
          side * 0.95,
        );
        const curl = part(
          sled,
          new THREE.TorusGeometry(0.55, 0.09, 6, 14, Math.PI),
          wood,
          2.6,
          0.65,
          side * 0.95,
        );
        curl.rotation.z = -Math.PI / 2;
        for (const x of [-1.6, 0.9]) {
          part(
            sled,
            new THREE.BoxGeometry(0.16, 0.6, 0.16),
            wood,
            x,
            0.42,
            side * 0.95,
          );
        }
      }
      for (let i = 0; i < 4; i++) {
        part(
          sled,
          new THREE.BoxGeometry(4.3, 0.12, 0.46),
          paint,
          -0.25,
          0.78,
          -0.84 + i * 0.56,
        );
      }
      // A fir cone and a folded blanket on it
      const blanket = part(
        sled,
        new THREE.BoxGeometry(1.9, 0.5, 1.7),
        yarn,
        -0.9,
        1.1,
        0,
      );
      blanket.rotation.y = 0.12;
      part(
        sled,
        new THREE.BoxGeometry(1.94, 0.12, 0.5),
        paint,
        -0.9,
        1.32,
        0,
      ).rotation.y = 0.12;
    }
    {
      // Sawn birch, stacked, to the left
      const stack = prop(0.76, 14.6, -0.3);
      const log = new THREE.CylinderGeometry(0.62, 0.62, 3.6, 16);
      log.rotateZ(Math.PI / 2);
      for (const [x, y, z] of [
        [0, 0.62, -0.66],
        [0.15, 0.62, 0.66],
        [-0.1, 1.72, 0],
        [0.5, 0.62, 2.0],
      ] as const) {
        part(stack, log, [birchBark, sawn, sawn], x, y, z).rotation.x = x * 9;
      }
    }
    {
      // Candles in glass jars, between the basket and the sled
      const candles = prop(0.34, 14.2, 0);
      for (const [x, z, tall] of [
        [0, 0, 1.5],
        [1.25, 0.5, 1.05],
        [0.45, 1.25, 0.8],
      ] as const) {
        part(
          candles,
          new THREE.CylinderGeometry(0.42, 0.42, tall, 14),
          paint,
          x,
          tall / 2,
          z,
        );
        const light = part(
          candles,
          new THREE.SphereGeometry(0.16, 8, 8),
          flame,
          x,
          tall + 0.24,
          z,
        );
        light.scale.y = 1.7;
        light.castShadow = false;
        const glass = part(
          candles,
          new THREE.CylinderGeometry(0.6, 0.6, tall + 0.7, 16, 1, true),
          jar,
          x,
          (tall + 0.7) / 2,
          z,
        );
        glass.castShadow = false;
        candleSpots.push(x, tall + 0.3, z);
      }
      const glow = new THREE.Points(
        new THREE.BufferGeometry().setAttribute(
          "position",
          new THREE.Float32BufferAttribute(candleSpots, 3),
        ),
        lanternHalo,
      );
      glow.frustumCulled = false;
      candles.add(glow);
    }
    {
      // Two mugs on a tray, front left
      const tray = prop(-0.42, 16.4, 0);
      part(
        tray,
        new THREE.CylinderGeometry(1.7, 1.6, 0.16, 24),
        wood,
        0,
        0.08,
        0,
      );
      for (const [x, z, material] of [
        [-0.6, 0.1, paint],
        [0.65, -0.25, china],
      ] as const) {
        part(
          tray,
          new THREE.CylinderGeometry(0.5, 0.44, 0.95, 16),
          material,
          x,
          0.63,
          z,
        );
        part(
          tray,
          new THREE.CylinderGeometry(0.43, 0.43, 0.04, 16),
          cocoa,
          x,
          1.1,
          z,
        );
        const handle = part(
          tray,
          new THREE.TorusGeometry(0.27, 0.07, 6, 12),
          material,
          x + 0.52,
          0.63,
          z,
        );
        handle.rotation.y = 0;
      }
    }
    // Fir cones, scattered
    const coneShape = new THREE.IcosahedronGeometry(0.42, 1);
    coneShape.scale(1, 1.45, 1);
    for (const [angle, distance] of [
      [0.1, 16.6],
      [-0.24, 17.6],
      [1.0, 14.2],
      [-1.02, 14.0],
      [0.52, 16.4],
      [0.16, 18.6],
    ] as const) {
      const one = prop(angle, distance, angle * 7);
      const body = part(one, coneShape, cone, 0, 0.38, 0);
      body.rotation.z = 1.2;
    }
    group.add(foot);

    // ---- Baubles: glossy, hung at the tier edges; as the tree faces you
    // some settle on single modules of their own tone, the rest shrink away
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`tree-accents:${size}`)),
      (x, y) => !inEye(x, y),
    );
    group.userData.accentCount = accents.length;
    const hung = Math.max(accents.length, 44);
    const ballRadius = (hung > 50 ? 0.56 : 0.7) * u;
    const sphere = new THREE.SphereGeometry(1, 28, 20);
    const facet = new THREE.IcosahedronGeometry(1, 1);
    const capShape = new THREE.CylinderGeometry(0.2, 0.24, 0.26, 10);
    capShape.translate(0, 1.06, 0);
    const loopShape = new THREE.TorusGeometry(0.12, 0.035, 6, 12);
    loopShape.translate(0, 1.26, 0);
    // The cap and its loop, one shape (one draw for each bauble's top)
    const topShape = mergeGeometries([capShape, loopShape]) ?? capShape;
    interface Bauble {
      at: THREE.Vector3;
      cap: THREE.Object3D;
      home?: THREE.Vector3;
      object: THREE.Group;
      radius: number;
    }
    const baubles: Bauble[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < hung; i++) {
      const accent = accents[i];
      // Spread over the lower seven tiers, more on the wider ones
      const k = Math.min(
        TIERS - 2,
        Math.floor((i / hung) ** 1.35 * (TIERS - 1)),
      );
      // Most of them on the side the angled view sees
      const front = Math.PI / 2 - (ANGLED.yaw * Math.PI) / 180;
      const radius = ballRadius * (0.85 + rand() * 0.3) * (1 - 0.03 * k);
      const at = new THREE.Vector3();
      // Kept apart: a few tries each for a place clear of the others
      for (let attempt = 0; attempt < 14; attempt++) {
        const angle =
          rand() < 0.72
            ? front + (rand() + rand() - 1) * 1.75
            : i * golden * 3 + rand() * 6.3;
        const r = tierReach(k, angle) * 1.0 + 1.1 * u;
        at.set(
          Math.cos(angle) * r,
          tierY(k) - radius * 1.1 - rand() * 0.4 * u,
          Math.sin(angle) * r,
        );
        if (baubles.every((other) => other.at.distanceTo(at) > 2.5 * u)) break;
      }
      const isDark = accent ? accent.dark : rand() < 0.62;
      const slot = Math.floor(rand() * SLOTS);
      const kind = rand();
      const object = new THREE.Group();
      const faceted = kind > 0.78;
      const material = faceted
        ? (isDark ? facetsDark : facetsLight)[slot]
        : (isDark ? ballsDark : ballsLight)[slot];
      const ball = new THREE.Mesh(faceted ? facet : sphere, material);
      if (!faceted && kind > 0.58) {
        // A drop: taller than it is wide
        ball.scale.set(0.82, 1.2, 0.82);
      }
      ball.castShadow = true;
      const cap = new THREE.Mesh(topShape, capGold);
      if (ball.scale.y > 1) cap.position.y = 0.2;
      object.add(ball, cap);
      object.userData.keep = true;
      if (accent) {
        object.userData.accent = true;
      }
      group.add(object);
      baubles.push({
        at,
        cap,
        object,
        radius,
        home: accent
          ? new THREE.Vector3(accent.x - half + 0.5, 0.5, accent.y - half + 0.5)
          : undefined,
      });
    }

    // ---- Three strands of warm lights, swagged from tier to tier
    const strands = new THREE.Group();
    const spots: THREE.Vector3[] = [];
    const strandTop = tierY(TIERS - 2) + step * 0.45;
    const strandFoot = tierY(0) + step * 0.3;
    for (let strand = 0; strand < 3; strand++) {
      const points: THREE.Vector3[] = [];
      const turns = 1.3;
      const swags = 3.5 + rand();
      const start = (strand / 3) * Math.PI * 2 + rand();
      const samples = 150;
      for (let i = 0; i <= samples; i++) {
        const f = i / samples;
        const angle = start + f * turns * Math.PI * 2;
        const swag = 0.5 - 0.5 * Math.cos(angle * swags);
        const y = strandTop - (strandTop - strandFoot) * f - swag * step * 0.6;
        const k = (y - baseY) / step;
        const r =
          reach * (1 - Math.max(0, k) / (TIERS + 0.4)) ** PROFILE * 1.01 +
          (0.25 - swag * 0.2) * u;
        points.push(
          new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
        );
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const cord = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 420, 0.028 * u, 4),
        wire,
      );
      strands.add(cord);
      const lamps = Math.round(curve.getLength() / (1.15 * u));
      for (let i = 0; i <= lamps; i++) {
        spots.push(curve.getPointAt(i / lamps));
      }
    }
    const lamp = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      bulb,
      spots.length,
    );
    const flatSpots: number[] = [];
    for (const spot of spots) {
      flatSpots.push(spot.x, spot.y, spot.z);
    }
    lamp.frustumCulled = false;
    // Some of the lamps come down with the boughs: a small warm dot in a
    // corner of a dark module each (a twentieth of its square, clear of
    // its middle, where a scanner samples), never on a fixed pattern or
    // under a bauble. The top-view
    // test checks each one is inside a dark module, as it does the cards.
    lamp.userData.keep = true;
    lamp.userData.decor = true;
    lamp.userData.cardRole = "dark";
    const fixed = functionMask(dark);
    const taken = new Set(accents.map((a) => `${a.x},${a.y}`));
    const lampCells = cells.filter(
      (c) => !(fixed[c.y]?.[c.x] || taken.has(`${c.x},${c.y}`)),
    );
    const lampRand = createRandom(seedFrom(`tree-lamps:${size}`));
    const lampHomes: THREE.Vector3[] = [];
    const wanted = Math.min(
      Math.round(spots.length * 0.4),
      Math.round(lampCells.length / 5),
    );
    for (let tries = 0; tries < 4000 && lampHomes.length < wanted; tries++) {
      const c = lampCells[
        Math.floor(lampRand() * lampCells.length)
      ] as (typeof lampCells)[number];
      const at = new THREE.Vector3(
        c.x - half + 0.5 + (lampRand() < 0.5 ? -0.3 : 0.3),
        0.2,
        c.y - half + 0.5 + (lampRand() < 0.5 ? -0.3 : 0.3),
      );
      if (lampHomes.every((other) => other.distanceTo(at) > 1.6)) {
        lampHomes.push(at);
      }
    }
    group.userData.lampCount = lampHomes.length;
    strands.add(lamp);
    const lampGlow = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(flatSpots, 3),
      ),
      bulbHalo,
    );
    lampGlow.frustumCulled = false;
    strands.add(lampGlow);
    strands.userData.keep = true;
    group.add(strands);
    const cords = strands.children.filter((child) => child !== lamp);
    const lampAt = new THREE.Vector3();
    const lampMatrix = new THREE.Matrix4();
    const lampSize = new THREE.Vector3();
    const upright = new THREE.Quaternion();
    /** The lamps on their strands (0) or down on their modules (1) */
    const placeLamps = (e: number) => {
      for (const [i, spot] of spots.entries()) {
        // Every third lamp has a module to go to, while there are any left
        const own = i % 3 === 0 ? lampHomes[i / 3] : undefined;
        const home = own ?? lampHomes[i % Math.max(1, lampHomes.length)];
        if (home) {
          lampAt.lerpVectors(spot, home, e);
          lampAt.y += Math.sin(Math.PI * e) * 2.2 * u;
        } else {
          lampAt.copy(spot);
        }
        const big = 0.13 * u;
        const scale = own
          ? big + (LAMP_FACED - big) * e
          : Math.max(0.000_01, big * (1 - smooth(0, 0.8, e)));
        lamp.setMatrixAt(
          i,
          lampMatrix.compose(lampAt, upright, lampSize.setScalar(scale)),
        );
      }
      lamp.instanceMatrix.needsUpdate = true;
    };

    // ---- The topper: a glowing snowflake in a halo
    const topper = new THREE.Group();
    const snowflake = new THREE.Group();
    const arm = new THREE.CapsuleGeometry(0.17 * u, 2.0 * u, 4, 8);
    const barb = new THREE.CapsuleGeometry(0.13 * u, 0.6 * u, 4, 8);
    for (let a = 0; a < 6; a++) {
      const spoke = new THREE.Group();
      const bar = new THREE.Mesh(arm, flake);
      bar.position.y = 1.0 * u;
      spoke.add(bar);
      for (const at of [0.95, 1.5]) {
        for (const side of [-1, 1]) {
          const twig = new THREE.Mesh(barb, flake);
          twig.position.set(side * 0.3 * u, (at + 0.25) * u, 0);
          twig.rotation.z = -side * 0.95;
          spoke.add(twig);
        }
      }
      spoke.rotation.z = (a * Math.PI) / 3;
      snowflake.add(spoke);
    }
    const hub = new THREE.Mesh(
      new THREE.SphereGeometry(0.42 * u, 12, 10),
      flake,
    );
    snowflake.add(hub);
    // A lit core along every arm and in the hub
    const coreArm = new THREE.CapsuleGeometry(0.07 * u, 1.7 * u, 3, 6);
    for (let a = 0; a < 6; a++) {
      const lit = new THREE.Mesh(coreArm, ember);
      lit.position.set(
        -Math.sin((a * Math.PI) / 3) * 1.0 * u,
        Math.cos((a * Math.PI) / 3) * 1.0 * u,
        0.13 * u,
      );
      lit.rotation.z = (a * Math.PI) / 3;
      snowflake.add(lit);
    }
    const heartLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.3 * u, 10, 8),
      ember,
    );
    heartLight.position.z = 0.26 * u;
    snowflake.add(heartLight);
    // The top-view test leaves the snowflake out (decor): facing you it
    // lies thin over a few modules, and the scan score is its check
    snowflake.traverse((o) => {
      o.userData.decor = true;
    });
    snowflake.rotation.order = "YXZ";
    snowflake.rotation.y = (ANGLED.yaw * Math.PI) / 180;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09 * u, 0.12 * u, 1.6 * u, 8),
      capGold,
    );
    stem.position.y = -2.0 * u;
    const topperGlow = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute([0, 0, 0], 3),
      ),
      flakeHalo,
    );
    topperGlow.frustumCulled = false;
    const topperAura = new THREE.Points(topperGlow.geometry, flakeAura);
    topperAura.frustumCulled = false;
    topper.add(snowflake, stem, topperGlow, topperAura);
    const topperAt = new THREE.Vector3(0, top + 2.2 * u, 0);
    // Where it lies facing you: the 3 × 3 modules nearest the middle that
    // hold no fixed pattern and no bauble, the darker the better
    const topperHome = new THREE.Vector3(0, 0.42, 0);
    {
      let best = Number.POSITIVE_INFINITY;
      const mid = (size - 1) / 2;
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          let free = true;
          let darks = 0;
          for (let dy = -1; dy <= 1 && free; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (fixed[y + dy]?.[x + dx] || taken.has(`${x + dx},${y + dy}`)) {
                free = false;
                break;
              }
              darks += dark[y + dy]?.[x + dx] ? 1 : 0;
            }
          }
          if (!free) continue;
          const cost = Math.hypot(x - mid, y - mid) + (9 - darks) * 0.35;
          if (cost < best) {
            best = cost;
            topperHome.set(x - half + 0.5, 0.42, y - half + 0.5);
          }
        }
      }
    }
    topper.position.copy(topperAt);
    topper.userData.keep = true;
    group.add(topper);

    // ---- The tile and its knitted frame
    group.add(createTile({ floor, half: tile, side: stone, trim: gold }));
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "knit";
    const inner = quietHalf(size) + 0.3;
    const outer = tile - 0.22;
    const middle = (inner + outer) / 2;
    const rail = (at: number, width: number, height: number) => {
      for (let s = 0; s < 4; s++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(at * 2 + width, height, width),
          frameColour,
        );
        bar.rotation.y = (s * Math.PI) / 2;
        bar.position.set(
          Math.sin((s * Math.PI) / 2) * at,
          height / 2,
          Math.cos((s * Math.PI) / 2) * at,
        );
        frame.add(bar);
      }
    };
    const pots: [number, number][] = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
    if (frameId === "birch") {
      // Birch logs laid end to end round the band, two abreast, a third
      // on top here and there, with sawn ends, snow and a sprig of berries
      const snowCap = standard(0xf4_f7_fb, { roughness: 0.95 });
      const girth = (outer - inner) / 4 - 0.02;
      const lanes = [inner + girth + 0.02, outer - girth - 0.02];
      const cap = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, 1.1);
      const berryShape = new THREE.SphereGeometry(0.15, 8, 6);
      const lay = (
        s: number,
        lane: number,
        from: number,
        long: number,
        y: number,
        r: number,
      ) => {
        const shape = new THREE.CylinderGeometry(r, r, long, 14);
        shape.rotateZ(Math.PI / 2);
        // Rolled about its own length, so no two show the same marks
        shape.rotateX(rand() * 6);
        const uv = shape.attributes.uv as THREE.BufferAttribute;
        const shift = rand();
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, uv.getX(i) + shift, uv.getY(i) * (long / 3.2) + shift);
        }
        const log = new THREE.Mesh(shape, [birchBark, sawn, sawn]);
        const along = from + long / 2;
        const turn = (s * Math.PI) / 2;
        log.rotation.y = turn;
        log.position.set(
          Math.cos(turn) * along + Math.sin(turn) * lane,
          y,
          -Math.sin(turn) * along + Math.cos(turn) * lane,
        );
        frame.add(log);
        return log;
      };
      for (let s = 0; s < 4; s++) {
        for (const [index, lane] of lanes.entries()) {
          // Each side runs corner to corner, clear of the pots
          const end = middle - 1.55;
          let at = -end;
          while (at < end - 0.9) {
            const long = Math.min(end - at, 2.3 + rand() * 1.9);
            const r = girth * (0.9 + rand() * 0.1);
            const log = lay(s, lane, at, long - 0.07, r, r);
            if (rand() < 0.4) {
              const snow = new THREE.Mesh(cap, snowCap);
              snow.scale.set(long * (0.2 + rand() * 0.14), r * 0.55, r * 0.9);
              snow.position
                .copy(log.position)
                .add(new THREE.Vector3(0, r * 0.72, 0));
              snow.rotation.y = log.rotation.y;
              frame.add(snow);
            } else if (rand() < 0.3) {
              for (let b = 0; b < 3; b++) {
                const one = new THREE.Mesh(berryShape, berry);
                one.position
                  .copy(log.position)
                  .add(
                    new THREE.Vector3(
                      (rand() - 0.5) * 0.4,
                      r + 0.08,
                      (rand() - 0.5) * 0.4,
                    ),
                  );
                frame.add(one);
              }
            }
            // Now and then a shorter log rides on the two below
            if (index === 0 && long > 2.6 && rand() < 0.42) {
              lay(
                s,
                (lanes[0] as number) + girth + 0.02,
                at + 0.3,
                long - 0.9,
                girth * 2.62,
                girth * 0.86,
              );
            }
            at += long;
          }
        }
      }
    } else if (frameId === "lanterns") {
      // A low ledge round the band, a small lantern on it every few steps
      rail(middle, 1.5, 0.32);
      const count = Math.round((middle * 8) / 2.6);
      for (let i = 0; i < count; i++) {
        const t = ((i + 0.5) / count) * 8;
        const f = (t % 2) - 1;
        const [x, z] = [
          [f * middle, -middle],
          [middle, f * middle],
          [-f * middle, middle],
          [-middle, -f * middle],
        ][Math.floor(t / 2)] as [number, number];
        if (Math.abs(x) > middle - 1.8 && Math.abs(z) > middle - 1.8) continue;
        const small = new THREE.Group();
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.7, 0.56),
          iron,
        );
        box.position.y = 0.67;
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.5, 0.46),
          pane,
        );
        glass.position.y = 0.67;
        glass.userData.keep = true;
        glowing.push(glass);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.34, 4), iron);
        cap.rotation.y = Math.PI / 4;
        cap.position.y = 1.19;
        small.add(box, glass, cap);
        small.position.set(x, 0, z);
        frame.add(small);
      }
    } else {
      // The knitted band: two rails and, between them, snow stars in yarn
      rail(inner, 0.2, 0.16);
      rail(outer, 0.26, 0.2);
      const width = outer - inner - 0.3;
      const run = (middle - 1.7) * 2;
      const repeats = Math.max(1, Math.round(run / width));
      for (let s = 0; s < 4; s++) {
        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(middle * 2 + width, width),
          yarn,
        );
        ground.rotation.order = "YXZ";
        ground.rotation.set(-Math.PI / 2, (s * Math.PI) / 2, 0);
        ground.position.set(
          Math.sin((s * Math.PI) / 2) * middle,
          0.006 + s * 0.0005,
          Math.cos((s * Math.PI) / 2) * middle,
        );
        frame.add(ground);
        const stars = new THREE.PlaneGeometry(run, width);
        const uv = stars.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) {
          uv.setX(i, uv.getX(i) * repeats);
        }
        const row = new THREE.Mesh(stars, motif);
        row.rotation.order = "YXZ";
        row.rotation.set(-Math.PI / 2, (s * Math.PI) / 2, 0);
        row.position.set(
          Math.sin((s * Math.PI) / 2) * middle,
          0.014,
          Math.cos((s * Math.PI) / 2) * middle,
        );
        frame.add(row);
      }
    }
    frame.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    group.add(frame);

    // A potted fir at each corner of the frame (off the code and its quiet zone)
    const potCards = new Cards(
      boughs,
      4 * 70,
      "under",
      boughShadow,
      ASPECT,
      boughShape(),
    );
    potCards.mesh.userData.decor = false;
    potCards.mesh.userData.offCode = true;
    /** Facing you, each potted fir is a neat rosette inside its corner of the band */
    const potTidy: THREE.Matrix4[] = [];
    const rosette = (outer - inner) / 2 - 0.2;
    for (const [sx, sz] of pots) {
      const x = sx * middle;
      const z = sz * middle;
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 0.8, 1.3, 20),
        yarn,
      );
      pot.position.set(x, 0.65, z);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.0, 0.32, 20),
        frameColour,
      );
      band.position.set(x, 1.06, z);
      for (const part of [pot, band]) {
        part.castShadow = true;
        part.receiveShadow = true;
        part.userData.offCode = true;
        group.add(part);
      }
      for (let k = 0; k < 5; k++) {
        const count = 15 - k * 2;
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 + rand();
          const length = 1.9 - k * 0.3 + rand() * 0.3;
          const droop = k === 4 ? -(0.5 + rand() * 0.7) : 0.35 + rand() * 0.5;
          const matrix = boughPose(
            new THREE.Vector3(x, 1.7 + k * 0.95 + rand() * 0.15, z),
            angle,
            droop,
            (rand() - 0.5) * 0.4,
            length,
            length * ASPECT,
          );
          const short =
            rosette * (0.5 + 0.5 * (1 - k / 4)) * (0.9 + rand() * 0.1);
          const tidyPose = boughPose(
            new THREE.Vector3(x, 1.45 + k * 0.05, z),
            angle,
            0.04,
            0,
            short,
            short * 0.8,
          );
          // It stands off the code (NaN: no module to stay inside)
          const before = potCards.count;
          potCards.add(
            Number.NaN,
            Number.NaN,
            new THREE.Vector3(x, 1.2, z),
            new THREE.Euler(0, 0, 0),
            1,
            0x18_4a_2c,
            0.6 + rand() * 0.4,
            Number.POSITIVE_INFINITY,
            { scale: 1, matrix, variant: i % BOUGH_PICTURES },
          );
          if (potCards.count > before) potTidy.push(tidyPose);
        }
      }
    }
    for (const [i, matrix] of potTidy.entries()) {
      potCards.mesh.setMatrixAt(i, matrix);
    }
    potCards.finish();
    group.add(potCards.mesh);

    const framePoints: THREE.Vector3[] = [
      new THREE.Vector3(0, top + 4.2 * u, 0),
    ];
    for (const [sx, sz] of pots) {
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
    let away = 0;
    let settle = 0;
    const apply = (time: number) => {
      const glow = GLOW[light] ?? GLOW.day;
      const soft = (HALO[light] ?? HALO.day) * (1 - away);
      const breath = 0.88 + 0.12 * Math.sin(time * 2.1);
      // Down on their modules the lamps keep a steady glow, under the bloom
      bulb.emissiveIntensity = glow * breath * (1 - settle) + 1.5 * settle;
      wire.opacity = 1 - away;
      pane.emissiveIntensity = glow * 0.55 * breath;
      pane.opacity = 1 - away;
      flake.emissiveIntensity =
        (0.9 + glow * 0.3) * breath * (1 - settle) + 0.5 * settle;
      ember.emissiveIntensity = (2.6 + glow * 0.8) * breath * (1 - settle);
      bulbHalo.opacity = soft * 1.2 * breath;
      lanternHalo.opacity = soft * 0.5;
      flakeHalo.opacity = Math.min(1, soft * 1.7) * breath;
      flakeAura.opacity = Math.min(1, soft * 0.7) * breath;
      warm.intensity = (WARMTH[light] ?? 0) * (1 - smooth(0.1, 0.7, settle));
      const shown = away < 0.99;
      for (const cord of cords) cord.visible = shown;
      lampGlow.visible = shown;
      topperGlow.visible = shown;
      topperAura.visible = shown;
      stem.visible = shown;
      lanternGlow.visible = shown;
      for (const object of glowing) object.visible = shown;
      if (motion && settle < 0.001) {
        snowflake.rotation.y =
          (ANGLED.yaw * Math.PI) / 180 + Math.sin(time * 0.6) * 0.5;
      }
    };
    const place = () => {
      const e = settle;
      for (const bauble of baubles) {
        const { object, at, home, radius, cap } = bauble;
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
        cap.visible = e < 0.6;
      }
      placeLamps(e);
      // The snowflake comes down to lie flat near the middle of the code
      topper.position.lerpVectors(topperAt, topperHome, e);
      topper.position.y += Math.sin(Math.PI * e) * 1.5 * u;
      snowflake.rotation.x = (-Math.PI / 2) * e;
      snowflake.rotation.y = ((ANGLED.yaw * Math.PI) / 180) * (1 - e);
      snowflake.scale.setScalar(1 + (FLAKE_FACED / (4.7 * u) - 1) * e);
      const stay = 1 - e;
      for (const one of props) {
        one.scale.setScalar(Math.max(0.0001, u * PROP * stay));
      }
      foot.visible = e < 0.99;
      shadeTone.opacity = 1 - smooth(0, 0.5, e);
      shade.visible = e < 0.5;
      const left = 1 - smooth(0, 0.6, e);
      trunk.scale.set(1, Math.max(0.0001, left), 1);
      trunk.visible = left > 0.01;
      heart.scale.setScalar(Math.max(0.0001, left));
      heart.visible = left > 0.01;
    };
    const colour = new THREE.Color();
    const recolour = (p: TreePalette) => {
      for (const [cards, list] of tones) {
        for (const [i, tone] of list.entries()) {
          colour
            .setHex(p.needles[tone.tone] as number)
            .multiplyScalar(tone.shade);
          cards.mesh.setColorAt(i, colour);
        }
        if (cards.mesh.instanceColor) {
          cards.mesh.instanceColor.needsUpdate = true;
        }
      }
      for (let i = 0; i < potCards.count; i++) {
        colour
          .setHex(p.needles[1 + (i % 3)] as number)
          .multiplyScalar(0.6 + 0.4 * ((i * 7) % 10) * 0.1);
        potCards.mesh.setColorAt(i, colour);
      }
      if (potCards.mesh.instanceColor) {
        potCards.mesh.instanceColor.needsUpdate = true;
      }
      lift.value = p.lift;
      bed.color.setHex(p.needles[1]);
      eyeBed.color.setHex(p.needles[1]);
      core.color.setHex(p.needles[1]);
      rug.color.setHex(p.skirt);
      yarn.color.setHex(p.skirt);
      frameColour.color.setHex(p.frame);
      motif.color.setHex(p.frame);
      // The lanterns' roofs: the frame's colour, deepened until it's a dark module's tone
      paint.color.setHex(p.frame);
      const wool = [...p.baubles.dark, ...p.baubles.light];
      for (const [i, material] of yarns.entries()) {
        material.color.setHex(wool[(i * 2) % wool.length] as number);
      }
      roofTone.color.setHex(p.frame);
      for (let i = 0; i < 40; i++) {
        colour.copy(roofTone.color).convertLinearToSRGB();
        if (0.299 * colour.r + 0.587 * colour.g + 0.114 * colour.b <= 0.24)
          break;
        roofTone.color.multiplyScalar(0.93);
      }
      for (let i = 0; i < SLOTS; i++) {
        const deep = p.baubles.dark[i % p.baubles.dark.length] as number;
        const pale = p.baubles.light[i % p.baubles.light.length] as number;
        ballsDark[i]?.color.setHex(deep);
        facetsDark[i]?.color.setHex(deep);
        ballsLight[i]?.color.setHex(pale);
        facetsLight[i]?.color.setHex(pale);
      }
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      recolour(PALETTES[options.colour] ?? (PALETTES.mixed as TreePalette));
      light = options.light;
      apply(0);
    };
    group.userData.onTurn = (t: number) => {
      flatness.value = smooth(0.5, 0.92, t);
      // The boughs leave the tree for their modules over the middle of the turn
      tidy.value = smooth(0.1, 0.9, t);
      settle = smooth(0.12, 0.9, t);
      bed.opacity = smooth(0.5, 0.86, t);
      // Facing you, the baubles go matte: with the light and the eye both
      // straight above, a gloss would put a white spot on a dark module
      for (const material of glossies) {
        material.clearcoat = (GLOSS[light] ?? 1) * (1 - flatness.value);
        material.roughness =
          0.2 +
          0.35 * (1 - (GLOSS[light] ?? 1)) +
          (0.8 - 0.35 * (1 - (GLOSS[light] ?? 1))) * flatness.value;
        material.metalness = 0.25 * (1 - flatness.value);
        material.envMapIntensity = 1.7 * (1 - flatness.value);
      }
      // The lights, the lanterns' glow and the snowflake go out early: the
      // tree they hang on is about to come apart
      away = smooth(0.04, 0.42, t);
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

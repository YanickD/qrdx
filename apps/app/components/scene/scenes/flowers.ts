import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells, finderOrigins } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { Cards, cardDepth, lushCards } from "./cards";
import { frameHedge, framePetals, frameTrellis } from "./flowers-frames";
import { paintTexture } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Flower dome: a full round dome of big blossoms in colour groups (roses,
 * daisies, five-petal blossoms, heads of small florets), leaves between
 * them, heaped in a wide stone urn with ivy over its rim, butterflies over
 * it, a watering can, a straw skep and a stack of clay pots beside it, on a
 * light patterned floor in a bold frame, a clipped box square round a
 * topiary ball in a planter at each finder eye.
 *
 * At an angle the dome is free of the code. Every deep-coloured blossom and
 * dark leaf has a second pose, lying flat inside one dark module, and flies
 * there as the scene turns to face you; the pale blossoms and the spare
 * leaves shrink away under the dark modules' beds, the urn sinks, and a
 * dark leaf bed exactly on each dark module fades in under the cards. The
 * light modules are the pale floor.
 */

interface FlowerPalette {
  /** Deep blossoms on dark modules (lightness at most 0.3) */
  deep: number[];
  /** Leaves (dark) */
  leaves: number[];
  /** Pale petals on the floor and the frame's pale blooms (light) */
  pale: number[];
  /** The frame's stone and its gilt */
  stone: number;
}

const PALETTES: Record<string, FlowerPalette> = {
  mixed: {
    deep: [0x8a_14_30, 0x5a_1a_6a, 0x24_3a_7a, 0x9a_1e_3a, 0x6a_10_24],
    leaves: [0x1e_4a_2a, 0x24_52_30, 0x18_3e_24, 0x2a_5a_34],
    pale: [0xfb_e6_ec, 0xf6_f0_ff, 0xff_f4_dc, 0xe8_f6_ee],
    stone: 0xe4_dd_d2,
  },
  rose: {
    deep: [0x9a_12_30, 0x7a_0e_24, 0xa8_1c_3e, 0x6a_10_22],
    leaves: [0x22_4a_2c, 0x1c_42_26, 0x2a_52_32],
    pale: [0xfc_e2_ea, 0xfb_ee_f2, 0xf8_dc_e4],
    stone: 0xee_dc_d8,
  },
  lilac: {
    deep: [0x5a_1e_72, 0x46_1a_66, 0x6a_26_7e, 0x34_22_6a],
    leaves: [0x24_44_32, 0x1e_3c_2c, 0x2c_4c_38],
    pale: [0xee_e6_fb, 0xf6_f0_ff, 0xe8_e4_f8],
    stone: 0xe2_de_ea,
  },
  sunset: {
    deep: [0x8a_2a_10, 0x7a_1c_10, 0x6a_2a_0e, 0x8a_32_0e],
    leaves: [0x2a_44_22, 0x24_3c_1e, 0x32_4c_26],
    pale: [0xff_ee_d8, 0xff_f4_dc, 0xfd_e6_d0],
    stone: 0xee_e0_cc,
  },
  meadow: {
    deep: [0x1e_3a_7a, 0x26_2e_6a, 0x16_44_5a, 0x30_2a_70],
    leaves: [0x1e_50_2a, 0x24_5a_30, 0x18_44_24],
    pale: [0xff_fa_dc, 0xf0_fa_ec, 0xee_f6_fb],
    stone: 0xdc_e2_d6,
  },
  ink: {
    deep: [0x2a_22_30, 0x22_20_2e, 0x30_24_2a, 0x1e_26_30],
    leaves: [0x1e_2e_26, 0x24_32_2a, 0x1a_28_22],
    pale: [0xf6_f4_f0, 0xff_ff_ff, 0xee_ec_e6],
    stone: 0xe0_de_da,
  },
};

/** How much brighter the deep blossoms and the leaves are at an angle than facing you. */
const LIFT = 2.5;
/** Facing you, the cards' own tones are lifted and held between these (linear). */
const FACED_LIFT = 2.2;
const FACED_RANGE: [number, number] = [0.065, 0.15];
/** The warm fill beside the sun at an angle, by light. */
const WARMTH: Record<LightId, number> = { day: 0.6, golden: 0.3, night: 0 };
/** How much the pale berries glow at an angle, by light (lamps among the flowers at night). */
const GLOW: Record<LightId, number> = { day: 0, golden: 0.5, night: 2.2 };
/** How glossy the berries are, by light. */
const GLOSS: Record<LightId, number> = { day: 1, golden: 1, night: 0.15 };
/** Blossom pictures in the blossom texture, side by side. */
const BLOSSOMS = 4;
/** Leaf pictures in the leaf texture. */
const LEAVES = 2;
/** The props beside the urn, as a multiple of their modelled size. */
const PROP = 1.25;
const ANGLED = { yaw: 45, pitch: 30, fov: 22, zoom: 1, targetY: 0 };

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });

const smooth = (from: number, to: number, t: number) => {
  const f = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return f * f * (3 - 2 * f);
};

const seeded = (start: number) => {
  let seed = start;
  return () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
};

/**
 * Four blossoms, painted, seen from their faces: a five-petal blossom with
 * stamens, a rose of overlapping petals, a daisy of thin rays, and a round
 * head of small four-petal florets. Greys (the card's colour tints them),
 * every petal lighter at its edge over a dark crease; outline in the alpha.
 */
function blossomTexture(): THREE.CanvasTexture {
  const S = 256;
  const texture = paintTexture(S * BLOSSOMS, S, (context) => {
    context.clearRect(0, 0, S * BLOSSOMS, S);
    const grey = (tone: number, alpha = 1) => {
      const v = Math.round(Math.min(255, Math.max(0, tone)));
      return `rgba(${v},${v},${v},${alpha})`;
    };
    const at = (picture: number, draw: (random: () => number) => void) => {
      context.save();
      context.translate(picture * S + S / 2, S / 2);
      draw(seeded(7 + picture * 31));
      context.restore();
    };
    /** A petal from the middle out to `long`, `wide` across, lighter to its tip */
    const petal = (
      angle: number,
      from: number,
      long: number,
      wide: number,
      tone: number,
      notch = 0,
    ) => {
      context.save();
      context.rotate(angle);
      // The soft shade it lies over (no hard outline)
      context.fillStyle = grey(176);
      context.beginPath();
      context.moveTo(0, -from + 4);
      context.bezierCurveTo(
        wide + 4,
        -long * 0.45,
        wide + 3,
        -long - 1,
        0,
        -long - 3,
      );
      context.bezierCurveTo(
        -wide - 3,
        -long - 1,
        -wide - 4,
        -long * 0.45,
        0,
        -from + 4,
      );
      context.fill();
      const shade = context.createLinearGradient(0, -from, 0, -long);
      shade.addColorStop(0, grey(tone - 80));
      shade.addColorStop(0.45, grey(tone - 22));
      shade.addColorStop(1, grey(tone));
      context.fillStyle = shade;
      context.beginPath();
      context.moveTo(0, -from);
      context.bezierCurveTo(
        wide,
        -long * 0.4,
        wide,
        -long,
        notch ? 6 : 0,
        -long,
      );
      if (notch) context.lineTo(0, -long + notch);
      context.bezierCurveTo(-wide, -long, -wide, -long * 0.4, 0, -from);
      context.fill();
      // A vein up its middle and a light rim on one side
      context.strokeStyle = grey(tone - 60, 0.2);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, -from - 4);
      context.lineTo(0, -long * 0.72);
      context.stroke();
      context.strokeStyle = grey(255, 0.75);
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(wide * 0.7, -long * 0.62);
      context.quadraticCurveTo(wide * 0.62, -long * 0.94, 4, -long + 2);
      context.stroke();
      context.restore();
    };
    // A five-petal blossom with a ring of stamens
    at(0, (random) => {
      for (let k = 0; k < 5; k++) {
        petal((k / 5) * Math.PI * 2 + 0.2, 8, 120, 62, 232 + random() * 20, 12);
      }
      context.fillStyle = grey(96);
      context.beginPath();
      context.arc(0, 0, 20, 0, Math.PI * 2);
      context.fill();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + random() * 0.2;
        const r = 30 + random() * 18;
        context.strokeStyle = grey(120);
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        context.stroke();
        context.fillStyle = grey(255);
        context.beginPath();
        context.arc(Math.cos(a) * r, Math.sin(a) * r, 4.2, 0, Math.PI * 2);
        context.fill();
      }
    });
    // A rose: rings of overlapping petals, tighter and darker to its heart
    at(1, (random) => {
      const rings = [
        { r: 122, count: 7, wide: 66 },
        { r: 96, count: 6, wide: 56 },
        { r: 70, count: 5, wide: 46 },
        { r: 46, count: 4, wide: 34 },
        { r: 26, count: 3, wide: 22 },
      ];
      for (const [i, ring] of rings.entries()) {
        const turn = random() * Math.PI;
        for (let k = 0; k < ring.count; k++) {
          petal(
            turn + (k / ring.count) * Math.PI * 2,
            ring.r * 0.2,
            ring.r,
            ring.wide,
            246 - i * 9 + random() * 10,
          );
        }
      }
      context.fillStyle = grey(84);
      context.beginPath();
      context.arc(0, 0, 7, 0, Math.PI * 2);
      context.fill();
    });
    // A daisy: two rings of thin rays round a seeded eye
    at(2, (random) => {
      for (const [long, count, tone] of [
        [122, 17, 226],
        [96, 13, 250],
      ] as const) {
        const turn = random();
        for (let k = 0; k < count; k++) {
          petal(
            turn + (k / count) * Math.PI * 2,
            18,
            long * (0.92 + random() * 0.08),
            19,
            tone + random() * 12 - 6,
          );
        }
      }
      context.fillStyle = grey(156);
      context.beginPath();
      context.arc(0, 0, 30, 0, Math.PI * 2);
      context.fill();
      for (let k = 0; k < 46; k++) {
        const a = k * 2.4;
        const r = Math.sqrt(k / 46) * 26;
        context.fillStyle = grey(k % 3 === 0 ? 190 : 140);
        context.beginPath();
        context.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6, 0, Math.PI * 2);
        context.fill();
      }
    });
    // A round head of four-petal florets, the middle ones on top
    at(3, (random) => {
      const florets = Array.from({ length: 30 }, (_, k) => {
        const a = k * 2.4 + random() * 0.5;
        const d = Math.sqrt((k + 0.5) / 30) * 92;
        return {
          x: Math.cos(a) * d,
          y: Math.sin(a) * d,
          d,
          turn: random() * 1.5,
        };
      }).sort((p, q) => q.d - p.d);
      for (const floret of florets) {
        context.save();
        context.translate(floret.x, floret.y);
        context.rotate(floret.turn);
        const tone = 252 - floret.d * 0.55;
        context.fillStyle = grey(168);
        context.beginPath();
        context.arc(0, 0, 30, 0, Math.PI * 2);
        context.fill();
        for (let p = 0; p < 4; p++) {
          context.save();
          context.rotate((p / 4) * Math.PI * 2);
          const shade = context.createLinearGradient(0, 0, 0, -30);
          shade.addColorStop(0, grey(tone - 80));
          shade.addColorStop(1, grey(tone));
          context.fillStyle = shade;
          context.beginPath();
          context.ellipse(0, -15, 13, 16, 0, 0, Math.PI * 2);
          context.fill();
          context.restore();
        }
        context.fillStyle = grey(90);
        context.beginPath();
        context.arc(0, 0, 4, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    });
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Two leaves, painted: a broad veined leaf, lit on one half, and a sprig of three. */
function leafTexture(): THREE.CanvasTexture {
  const S = 128;
  const texture = paintTexture(S * LEAVES, S, (context) => {
    context.clearRect(0, 0, S * LEAVES, S);
    const leaf = (long: number, wide: number) => {
      for (const [side, tone] of [
        [-1, "#8e8e8e"],
        [1, "#e2e2e2"],
      ] as const) {
        context.fillStyle = tone;
        context.beginPath();
        context.moveTo(0, 0);
        context.bezierCurveTo(
          side * wide,
          -long * 0.25,
          side * wide * 0.8,
          -long * 0.8,
          0,
          -long,
        );
        context.closePath();
        context.fill();
      }
      context.strokeStyle = "rgba(70,70,70,0.5)";
      context.lineWidth = 2.2;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -long);
      context.stroke();
      context.lineWidth = 1.4;
      context.strokeStyle = "rgba(70,70,70,0.25)";
      for (let k = 1; k < 6; k++) {
        const y = (-long * k) / 6.4;
        const reach = wide * 0.72 * Math.sin((k / 6.4) * Math.PI) ** 0.6;
        for (const side of [-1, 1]) {
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(side * reach, y - long * 0.12);
          context.stroke();
        }
      }
    };
    context.save();
    context.translate(S / 2, S - 2);
    leaf(S - 6, 52);
    context.restore();
    context.save();
    context.translate(S + S / 2, S - 2);
    context.strokeStyle = "#6a6a6a";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -60);
    context.stroke();
    for (const turn of [-0.85, 0.85, 0]) {
      context.save();
      context.translate(0, turn === 0 ? -52 : -34);
      context.rotate(turn);
      leaf(turn === 0 ? 70 : 62, 30);
      context.restore();
    }
    context.restore();
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A butterfly's two wings, open, white with dark tips and veins (tinted by the material). */
function wingTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 96, (context) => {
    context.clearRect(0, 0, 128, 96);
    for (const side of [-1, 1]) {
      context.save();
      context.translate(64, 50);
      context.scale(side, 1);
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.moveTo(2, -6);
      context.bezierCurveTo(20, -52, 62, -50, 58, -14);
      context.bezierCurveTo(56, -2, 30, 2, 2, 2);
      context.bezierCurveTo(30, 6, 46, 22, 36, 36);
      context.bezierCurveTo(24, 46, 6, 30, 2, 6);
      context.fill();
      context.fillStyle = "rgba(30,30,30,0.85)";
      context.beginPath();
      context.moveTo(40, -44);
      context.bezierCurveTo(62, -46, 62, -22, 57, -10);
      context.bezierCurveTo(54, -26, 50, -36, 40, -44);
      context.fill();
      context.fillStyle = "rgba(30,30,30,0.6)";
      context.beginPath();
      context.arc(26, 26, 5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.fillStyle = "#2a2a2a";
    context.beginPath();
    context.ellipse(64, 50, 3, 20, 0, 0, Math.PI * 2);
    context.fill();
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** The floor: cream with a faint lattice of small diamonds (light values only). */
function floorTexture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = "#f7f4ee";
    context.fillRect(0, 0, 128, 128);
    context.strokeStyle = "rgba(210,170,160,0.35)";
    context.lineWidth = 1.2;
    for (const [x, y] of [
      [32, 32],
      [96, 96],
    ]) {
      context.beginPath();
      context.moveTo(x, y - 10);
      context.lineTo(x + 10, y);
      context.lineTo(x, y + 10);
      context.lineTo(x - 10, y);
      context.closePath();
      context.stroke();
    }
    context.strokeStyle = "rgba(170,190,170,0.22)";
    context.beginPath();
    context.moveTo(0, 64);
    context.lineTo(64, 0);
    context.moveTo(64, 128);
    context.lineTo(128, 64);
    context.stroke();
  });
}

/** Carved stone for the urn: pale, with flutes down it. */
function flutedTexture(): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    const flute = context.createLinearGradient(0, 0, 64, 0);
    flute.addColorStop(0, "#d2cabd");
    flute.addColorStop(0.5, "#ffffff");
    flute.addColorStop(1, "#d2cabd");
    context.fillStyle = flute;
    context.fillRect(0, 0, 64, 64);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Coiled straw, for the skep. */
function strawTexture(): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    context.fillStyle = "#d9b05c";
    context.fillRect(0, 0, 64, 64);
    for (let i = -64; i < 128; i += 5) {
      context.strokeStyle =
        i % 10 === 0 ? "rgba(120,80,20,0.45)" : "rgba(255,236,170,0.5)";
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(i, 0);
      context.lineTo(i + 22, 64);
      context.stroke();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** A soft dark round, for the shade under the dome. */
function shadeTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (context) => {
    context.clearRect(0, 0, 128, 128);
    const shade = context.createRadialGradient(64, 64, 4, 64, 64, 64);
    shade.addColorStop(0, "rgba(46,44,40,0.55)");
    shade.addColorStop(0.5, "rgba(46,44,40,0.3)");
    shade.addColorStop(0.85, "rgba(46,44,40,0.08)");
    shade.addColorStop(1, "rgba(46,44,40,0)");
    context.fillStyle = shade;
    context.fillRect(0, 0, 128, 128);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export const flowers: SceneDefinition = {
  id: "flowers",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 42, color: 0xff_f4_e6, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.6 },
  ground: 0xf7_f4_ee,
  snow: 0,
  hero: {
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.6, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const tile = tileHalf(size);
    // Everything about the dome scales with the tile (1 for a 25-module code)
    const u = (tile * 2) / 35;
    const group = new THREE.Group();
    const flatness = { value: 0 };
    const tidy = { value: 0 };
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(rand() * list.length)] as T;

    // ---- Materials
    const blossomMap = blossomTexture();
    const leafMap = leafTexture();
    const card = (map: THREE.Texture, roughness: number) =>
      new THREE.MeshStandardMaterial({
        map,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness,
      });
    // Deep blossoms (they become the code's dark), pale ones (they shrink
    // away) and leaves
    const deepBlooms = card(blossomMap, 0.6);
    const paleBlooms = card(blossomMap, 0.55);
    const leaves = card(leafMap, 0.7);
    const bed = standard(0x1e_3a_26, {
      roughness: 0.95,
      transparent: true,
      opacity: 0,
    });
    const eyeBed = standard(0x1e_3a_26, { roughness: 0.95 });
    const hedge = standard(0x1e_3a_26, { roughness: 0.9, flatShading: true });
    const planter = standard(0x5a_1a_24, { roughness: 0.9 });
    const rose = standard(0x8a_14_30, { roughness: 0.6 });
    const core = standard(0x14_2a_1a, { roughness: 1 });
    const floorMap = floorTexture();
    floorMap.repeat.set(tile / 2, tile / 2);
    const floor = standard(0xff_ff_ff, { map: floorMap, roughness: 0.92 });
    const stone = standard(0xe4_dd_d2, { roughness: 0.85 });
    const fluted = flutedTexture();
    fluted.repeat.set(26, 1);
    const urnStone = standard(0xf2_ec_e2, {
      roughness: 0.8,
      map: fluted,
      side: THREE.DoubleSide,
    });
    const gold = standard(0xd6_b0_5a, { metalness: 0.7, roughness: 0.3 });
    const glossy = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.5,
      });
    const SLOTS = 4;
    const berriesDark = Array.from({ length: SLOTS }, () => glossy(0xa0_10_24));
    const berriesLight = Array.from({ length: SLOTS }, () =>
      glossy(0xf6_d2_5a),
    );
    const glossies = [...berriesDark, ...berriesLight];
    flattenAsItFaces(
      [
        deepBlooms,
        leaves,
        bed,
        eyeBed,
        hedge,
        planter,
        rose,
        floor,
        ...glossies,
      ],
      flatness,
    );
    const lift = { value: LIFT };
    lushCards(deepBlooms, tidy, {
      atlas: BLOSSOMS,
      lift,
      faced: FACED_LIFT,
      facedRange: FACED_RANGE,
      calm: 0.3,
      puff: 0.5,
      tips: 0.25,
      up: 0.9,
    });
    lushCards(paleBlooms, tidy, {
      atlas: BLOSSOMS,
      lift: { value: 1.3 },
      puff: 0.5,
      up: 0.9,
    });
    lushCards(leaves, tidy, {
      atlas: LEAVES,
      lift,
      faced: FACED_LIFT,
      facedRange: FACED_RANGE,
      calm: 0.3,
      puff: 0.6,
      up: 0.9,
    });
    const bloomShadow = cardDepth(blossomMap, tidy, BLOSSOMS);
    const leafShadow = cardDepth(leafMap, tidy, LEAVES);

    // ---- The dome's form: a full round heap over the urn's rim, a little
    // lumpy, spilling below the rim all round
    // High enough on its urn that the urn shows under the blossoms
    const rimY = 9.3 * u;
    const reach = 10.4 * u;
    const rise = 10.6 * u;
    const lumps = Array.from({ length: 5 }, () => [
      rand() * Math.PI * 2,
      rand() * Math.PI * 2,
    ]);
    /** The point on the dome at `azimuth`, `a` up from the rim (radians; under 0 hangs below it) */
    const domePoint = (azimuth: number, a: number, out = 0) => {
      let lump = 1;
      for (const [k, p] of lumps.entries()) {
        lump +=
          0.05 *
          Math.sin((k + 2) * azimuth + (p[0] as number)) *
          Math.cos((k + 1) * a * 2 + (p[1] as number));
      }
      const r = (reach * Math.cos(a) ** 0.82 + out) * lump;
      const y =
        rimY +
        (a >= 0 ? rise * Math.sin(a) : reach * 0.95 * Math.sin(a)) * lump;
      return new THREE.Vector3(Math.cos(azimuth) * r, y, Math.sin(azimuth) * r);
    };
    const domeNormal = (azimuth: number, a: number) => {
      const up = Math.sin(Math.max(a, -0.2)) * (reach / rise) + 0.12;
      const flat = Math.cos(a);
      return new THREE.Vector3(
        Math.cos(azimuth) * flat,
        up,
        Math.sin(azimuth) * flat,
      ).normalize();
    };
    const across = new THREE.Vector3();
    const upward = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    /** A card `size` across, its middle at `middle`, facing along `normal`, turned `spin` in its plane */
    const facing = (
      middle: THREE.Vector3,
      normal: THREE.Vector3,
      spin: number,
      size: number,
      aspect = 1,
    ) => {
      across.crossVectors(worldUp, normal);
      if (across.lengthSq() < 0.0001) across.set(1, 0, 0);
      across.normalize();
      upward.crossVectors(normal, across).normalize();
      across.applyAxisAngle(normal, spin);
      upward.applyAxisAngle(normal, spin);
      return new THREE.Matrix4()
        .makeBasis(
          across.clone().multiplyScalar(size * aspect),
          upward.clone().multiplyScalar(size),
          normal.clone().multiplyScalar(size),
        )
        .setPosition(middle.clone().addScaledVector(upward, -size / 2));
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
    const hedgeCells: { x: number; y: number }[] = [];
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
        else if (!inEyeMiddle(x, y)) hedgeCells.push({ x, y });
      }
    }

    // ---- The blossoms: in colour groups, one kind of flower to a group
    interface Spot {
      /** Index into the palette's deep or pale colours */
      colour: number;
      deep: boolean;
      matrix: THREE.Matrix4;
      picture: number;
      shade: number;
    }
    const bloomCount = Math.max(1500, Math.round(cells.length / 0.4));
    // Smaller blossoms when a long link needs more of them
    const bloomSize = 2.3 * u * Math.sqrt(1500 / bloomCount) ** 0.8;
    const groups = Array.from({ length: 22 }, (_, i) => {
      const sinA = -0.1 + (1.1 * (i + 0.5)) / 22;
      return {
        at: domePoint(i * 2.399_96 + 0.7, Math.asin(Math.min(1, sinA))),
        // Two deep groups to each pale one
        deep: i % 2 === 0,
        colour: Math.floor(i / 2) * 2 + (i % 2) * 3,
        picture: (i * 3 + Math.floor(i / 4)) % BLOSSOMS,
      };
    });
    const spots: Spot[] = [];
    const low = Math.sin(-0.1);
    for (let i = 0; i < bloomCount; i++) {
      const sinA = low + ((1 - low) * (i + 0.5)) / bloomCount;
      const a = Math.asin(sinA) + (rand() - 0.5) * 0.06;
      const azimuth = i * 2.399_96 + (rand() - 0.5) * 0.2;
      // One in ten stands proud of the heap
      const middle = domePoint(
        azimuth,
        a,
        rand() < 0.1 ? (0.7 + rand() * 0.9) * u : (rand() - 0.3) * 0.7 * u,
      );
      let nearest = groups[0] as (typeof groups)[number];
      let best = Number.POSITIVE_INFINITY;
      for (const one of groups) {
        const d = one.at.distanceTo(middle) * (0.86 + rand() * 0.28);
        if (d < best) {
          best = d;
          nearest = one;
        }
      }
      const normal = domeNormal(azimuth, a);
      normal
        .add(
          new THREE.Vector3(
            rand() - 0.5,
            rand() - 0.5,
            rand() - 0.5,
          ).multiplyScalar(0.5),
        )
        .normalize();
      // Lit on top, shaded towards the rim and under it
      const height = smooth(-0.3, 0.9, sinA);
      spots.push({
        matrix: facing(
          middle,
          normal,
          rand() * Math.PI * 2,
          // Many small ones, a few big
          bloomSize * (0.6 + rand() ** 1.7 * 1.05),
        ),
        deep: nearest.deep,
        colour: nearest.colour + (rand() < 0.12 ? 1 : 0),
        picture: nearest.picture,
        shade: (0.62 + 0.38 * height) * (0.84 + 0.16 * rand()),
      });
    }
    const deepSpots = spots.filter((s) => s.deep);
    const paleSpots = spots.filter((s) => !s.deep);
    // Shuffled, so the blossoms of neighbouring modules come from all over the dome
    for (let i = deepSpots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [deepSpots[i], deepSpots[j]] = [
        deepSpots[j] as Spot,
        deepSpots[i] as Spot,
      ];
    }

    // Leaves between and just under the blossoms
    const leafCount = Math.max(1100, cells.length * 2 + 200);
    const leafSize = 3.1 * u * Math.sqrt(1100 / leafCount) ** 0.6;
    interface LeafSpot {
      matrix: THREE.Matrix4;
      shade: number;
      tone: number;
    }
    const leafSpots: LeafSpot[] = [];
    for (let i = 0; i < leafCount; i++) {
      const sinA = low + ((1 - low) * (i + 0.5)) / leafCount;
      const a = Math.asin(sinA);
      const azimuth = i * 2.399_96 * 1.7 + rand();
      const normal = domeNormal(azimuth, a);
      // Lying back along the dome, their tips out between the blossoms
      const lean = new THREE.Vector3(
        rand() - 0.5,
        rand() - 0.2,
        rand() - 0.5,
      ).multiplyScalar(1.1);
      normal.add(lean).normalize();
      leafSpots.push({
        matrix: facing(
          domePoint(azimuth, a, -0.35 * u + rand() * 0.5 * u),
          normal,
          rand() * Math.PI * 2,
          leafSize * (0.8 + rand() * 0.4),
          0.66,
        ),
        shade: (0.5 + 0.5 * smooth(-0.3, 0.9, sinA)) * (0.75 + 0.25 * rand()),
        tone: Math.floor(rand() * 8),
      });
    }

    /** A leaf from `foot` out along `along`, twisted about its own length */
    const sprig = (
      foot: THREE.Vector3,
      along: THREE.Vector3,
      size: number,
      shade: number,
    ) => {
      const y = along.clone().normalize();
      const x = new THREE.Vector3().crossVectors(y, worldUp);
      if (x.lengthSq() < 0.0001) x.set(1, 0, 0);
      x.normalize().applyAxisAngle(y, (rand() - 0.5) * 2.4);
      const z = new THREE.Vector3().crossVectors(x, y).normalize();
      leafSpots.push({
        matrix: new THREE.Matrix4()
          .makeBasis(
            x.multiplyScalar(size * 0.66),
            y.multiplyScalar(size),
            z.multiplyScalar(size),
          )
          .setPosition(foot),
        shade,
        tone: Math.floor(rand() * 8),
      });
    };
    // Leaves that reach out past the blossoms, all over the heap
    for (let i = 0; i < 90; i++) {
      const azimuth = rand() * Math.PI * 2;
      const a = Math.asin(-0.08 + rand() * 0.98);
      const along = domeNormal(azimuth, a).add(
        new THREE.Vector3(
          rand() - 0.5,
          rand() - 0.65,
          rand() - 0.5,
        ).multiplyScalar(0.7),
      );
      sprig(
        domePoint(azimuth, a, -0.5 * u),
        along,
        leafSize * (0.78 + rand() * 0.5),
        0.75 + 0.25 * rand(),
      );
    }
    // Stems of ivy trailing down from under the heap, over the urn
    for (let trail = 0; trail < 13; trail++) {
      const azimuth = trail * 2.399_96 + rand();
      const at = domePoint(azimuth, -0.14, 0.1 * u);
      const out = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
      const sideways = new THREE.Vector3(-out.z, 0, out.x);
      const leaves = 5 + Math.floor(rand() * 6);
      let sway = (rand() - 0.5) * 0.6;
      for (let k = 0; k < leaves; k++) {
        const along = sideways
          .clone()
          .multiplyScalar(k % 2 === 0 ? 0.9 : -0.9)
          .addScaledVector(out, 0.45)
          .add(new THREE.Vector3(0, -0.55, 0));
        sprig(at, along, leafSize * (0.62 - k * 0.03), 0.62 + 0.2 * rand());
        sway += (rand() - 0.5) * 0.5;
        at.addScaledVector(sideways, sway * 0.4 * u)
          .addScaledVector(out, (0.12 - k * 0.05) * u)
          .add(new THREE.Vector3(0, -0.72 * u, 0));
      }
    }

    const flying = Math.min(cells.length, deepSpots.length);
    const moduleBlooms = new Cards(
      deepBlooms,
      cells.length + 8,
      "dark",
      bloomShadow,
      1,
    );
    const spareBlooms = new Cards(
      deepBlooms,
      deepSpots.length + 8,
      "under",
      bloomShadow,
      1,
    );
    const paleCards = new Cards(
      paleBlooms,
      paleSpots.length + 400,
      "under",
      bloomShadow,
      1,
    );
    const moduleLeaves = new Cards(
      leaves,
      cells.length * 2 + hedgeCells.length * 4 + 8,
      "dark",
      leafShadow,
      0.66,
    );
    const spareLeaves = new Cards(
      leaves,
      leafCount + 400,
      "under",
      leafShadow,
      0.66,
    );
    /** What each card is tinted from, to recolour by palette */
    const tints = new Map<
      Cards,
      { colour: number; from: "deep" | "leaves" | "pale"; shade: number }[]
    >([
      [moduleBlooms, []],
      [spareBlooms, []],
      [paleCards, []],
      [moduleLeaves, []],
      [spareLeaves, []],
    ]);
    const flat = new THREE.Vector3();
    /** A card lying flat in a module, reaching from one side to the other */
    const layFlat = (
      cards: Cards,
      cell: { x: number; y: number },
      quarter: number,
      layer: number,
      matrix: THREE.Matrix4,
      variant: number,
      tint: { colour: number; from: "deep" | "leaves" | "pale"; shade: number },
      across = 0.98,
    ) => {
      const a = (quarter * Math.PI) / 2;
      flat.set(
        cell.x - half + 0.5 + Math.sin(a) * across * 0.5,
        0.035 + layer * 0.012,
        cell.y - half + 0.5 + Math.cos(a) * across * 0.5,
      );
      const before = cards.count;
      cards.add(
        cell.x - half,
        cell.y - half,
        flat,
        new THREE.Euler(-Math.PI / 2, a, 0, "YXZ"),
        across,
        0x80_20_30,
        tint.shade,
        Number.POSITIVE_INFINITY,
        { scale: 1, matrix, variant },
      );
      if (cards.count > before) tints.get(cards)?.push(tint);
    };
    /** A card that shrinks to nothing under a dark module's bed */
    const tuckAway = (
      cards: Cards,
      matrix: THREE.Matrix4,
      variant: number,
      tint: { colour: number; from: "deep" | "leaves" | "pale"; shade: number },
    ) => {
      const cell = pick(cells);
      if (!cell) return;
      const before = cards.count;
      cards.add(
        cell.x - half,
        cell.y - half,
        new THREE.Vector3(cell.x - half + 0.5, 0.008, cell.y - half + 0.5),
        new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ"),
        0.001,
        0x80_20_30,
        tint.shade,
        0.019,
        { scale: 1, matrix, variant },
      );
      if (cards.count > before) tints.get(cards)?.push(tint);
    };
    let nextLeaf = 0;
    for (const [i, cell] of cells.entries()) {
      const turn = Math.floor(rand() * 4);
      // Two leaves under each blossom, at right angles
      for (let k = 0; k < 2; k++) {
        const leaf = leafSpots[nextLeaf] as LeafSpot;
        nextLeaf += 1;
        layFlat(moduleLeaves, cell, turn + k * 2 + 1, k, leaf.matrix, k, {
          from: "leaves",
          colour: leaf.tone,
          shade: leaf.shade,
        });
      }
      const spot = deepSpots[i];
      if (spot && i < flying) {
        layFlat(moduleBlooms, cell, turn, 3, spot.matrix, spot.picture, {
          from: "deep",
          colour: spot.colour,
          shade: spot.shade,
        });
      }
    }
    for (let i = flying; i < deepSpots.length; i++) {
      const spot = deepSpots[i] as Spot;
      tuckAway(spareBlooms, spot.matrix, spot.picture, {
        from: "deep",
        colour: spot.colour,
        shade: spot.shade,
      });
    }
    for (const spot of paleSpots) {
      tuckAway(paleCards, spot.matrix, spot.picture, {
        from: "pale",
        colour: spot.colour,
        shade: 0.9 + 0.1 * spot.shade,
      });
    }
    for (; nextLeaf < leafSpots.length; nextLeaf++) {
      const leaf = leafSpots[nextLeaf] as LeafSpot;
      tuckAway(spareLeaves, leaf.matrix, nextLeaf % LEAVES, {
        from: "leaves",
        colour: leaf.tone,
        shade: leaf.shade,
      });
    }

    // Ivy over the urn's rim, and petals fallen on the floor round it
    for (let strand = 0; strand < 11; strand++) {
      const azimuth = (strand / 11) * Math.PI * 2 + rand() * 0.4;
      const long = 6 + Math.floor(rand() * 6);
      for (let k = 0; k < long; k++) {
        const out = new THREE.Vector3(
          Math.cos(azimuth + (rand() - 0.5) * 0.5),
          -0.5 - rand() * 0.6,
          Math.sin(azimuth + (rand() - 0.5) * 0.5),
        ).normalize();
        tuckAway(
          spareLeaves,
          facing(
            new THREE.Vector3(
              Math.cos(azimuth) * (8.9 * u - k * 0.22 * u),
              rimY - 0.2 * u - k * 0.62 * u,
              Math.sin(azimuth) * (8.9 * u - k * 0.22 * u),
            ),
            out,
            rand() * 6,
            (1.8 - k * 0.08) * u,
            0.66,
          ),
          1,
          { from: "leaves", colour: strand + k, shade: 0.7 + rand() * 0.3 },
        );
      }
    }
    for (let i = 0; i < 90; i++) {
      const azimuth = rand() * Math.PI * 2;
      const r = (6 + rand() * 9.5) * u;
      tuckAway(
        paleCards,
        facing(
          new THREE.Vector3(
            Math.cos(azimuth) * r,
            0.05 + rand() * 0.03,
            Math.sin(azimuth) * r,
          ),
          new THREE.Vector3(
            (rand() - 0.5) * 0.3,
            1,
            (rand() - 0.5) * 0.3,
          ).normalize(),
          rand() * 6,
          (0.5 + rand() * 0.5) * u,
        ),
        i % BLOSSOMS,
        { from: i % 3 === 0 ? "deep" : "pale", colour: i, shade: 0.95 },
      );
    }

    // ---- The finder eyes: a clipped box square round a topiary ball in a planter
    for (const cell of hedgeCells) {
      const mx = cell.x - half + 0.5;
      const mz = cell.y - half + 0.5;
      const turn = Math.floor(rand() * 4);
      for (let k = 0; k < 4; k++) {
        const normal = new THREE.Vector3(
          (rand() - 0.5) * 1.6,
          0.5 + rand(),
          (rand() - 0.5) * 1.6,
        ).normalize();
        layFlat(
          moduleLeaves,
          cell,
          turn + k,
          k,
          facing(
            new THREE.Vector3(
              mx + (rand() - 0.5) * 0.7,
              0.35 + rand() * 0.75,
              mz + (rand() - 0.5) * 0.7,
            ),
            normal,
            rand() * 6,
            1.25 + rand() * 0.5,
            0.66,
          ),
          k % LEAVES,
          {
            from: "leaves",
            colour: Math.floor(rand() * 8),
            shade: 0.6 + 0.4 * rand(),
          },
        );
      }
    }
    for (const eye of eyes) {
      const pot = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2.96, 1.1, 2.96),
        planter,
      );
      box.position.y = 0.55;
      const lip = new THREE.Mesh(new THREE.BoxGeometry(3, 0.22, 3), planter);
      lip.position.y = 1.16;
      const ball = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.32, 2),
        hedge,
      );
      ball.position.y = 2.35;
      pot.add(box, lip, ball);
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        const up = 0.15 + ((k * 0.37) % 0.8);
        const bud = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), rose);
        bud.position.set(
          Math.cos(a) * 1.28 * Math.cos(up),
          2.35 + 1.28 * Math.sin(up),
          Math.sin(a) * 1.28 * Math.cos(up),
        );
        pot.add(bud);
      }
      pot.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      pot.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      group.add(pot);
    }

    const cardSets = [
      moduleLeaves,
      spareLeaves,
      moduleBlooms,
      spareBlooms,
      paleCards,
    ];
    for (const cards of cardSets) {
      cards.finish();
      group.add(cards.mesh);
    }
    group.userData.droppedCards = cardSets.reduce(
      (total, cards) => total + cards.dropped,
      0,
    );

    // ---- The urn, the dome's dark heart and its shade (gone as it faces you)
    const urn = new THREE.Mesh(
      new THREE.LatheGeometry(
        (
          [
            [0, 0.3],
            [4.5, 0.3],
            [4.6, 0.42],
            [4.5, 0.54],
            [3.9, 0.6],
            [3.7, 0.74],
            [2.9, 0.9],
            [2.0, 1.25],
            [1.8, 1.75],
            [2.6, 2.3],
            [5.0, 3.0],
            [7.2, 3.8],
            [8.2, 4.5],
            [8.5, 4.95],
            [8.0, 5.0],
            [7.4, 4.6],
          ] as const
        ).map(([r, y]) => new THREE.Vector2(r * 1.02 * u, y * 1.9 * u)),
        56,
      ),
      urnStone,
    );
    urn.castShadow = true;
    urn.receiveShadow = true;
    urn.userData.keep = true;
    // It stands on a square plinth with a chamfered step
    for (const [wide, tall, y] of [
      [10.4, 0.36, 0.18],
      [9.4, 0.26, 0.47],
    ] as const) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(wide * u, tall * u, wide * u),
        urnStone,
      );
      slab.position.y = y * u;
      slab.rotation.y = Math.PI / 4 - (ANGLED.yaw * Math.PI) / 180;
      slab.castShadow = true;
      slab.receiveShadow = true;
      urn.add(slab);
    }
    group.add(urn);
    // Its upper half only: the urn shows under the blossoms
    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      core,
    );
    heart.scale.set(reach * 0.88, rise * 0.9, reach * 0.88);
    heart.position.y = rimY;
    heart.userData.keep = true;
    group.add(heart);
    const shadeTone = new THREE.MeshBasicMaterial({
      map: shadeTexture(),
      transparent: true,
      depthWrite: false,
    });
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(reach * 2.7, reach * 2.7),
      shadeTone,
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.016;
    shade.userData.keep = true;
    shade.userData.decor = true;
    // A closer, darker shadow where the plinth stands
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadeTone);
    contact.scale.setScalar(reach * 1.5);
    contact.position.z = 0.002;
    contact.userData.decor = true;
    shade.add(contact);
    group.add(shade);
    const warm = new THREE.DirectionalLight(0xff_c8_90, 0);
    warm.position.set(-60, 52, 78);
    group.add(warm);

    // ---- Glossy berries on the dome; as it faces you some settle on single
    // modules of their own tone, the rest shrink away
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`flower-accents:${size}`)),
      (x, y) => !inEye(x, y),
    );
    group.userData.accentCount = accents.length;
    const hung = Math.max(accents.length, 26);
    const berryShape = new THREE.SphereGeometry(1, 22, 16);
    interface Berry {
      at: THREE.Vector3;
      home?: THREE.Vector3;
      object: THREE.Mesh;
      radius: number;
    }
    const berries: Berry[] = [];
    for (let i = 0; i < hung; i++) {
      const accent = accents[i];
      const isDark = accent ? accent.dark : rand() < 0.5;
      const radius = (hung > 40 ? 0.42 : 0.52) * u * (0.85 + rand() * 0.3);
      const object = new THREE.Mesh(
        berryShape,
        (isDark ? berriesDark : berriesLight)[i % SLOTS],
      );
      object.castShadow = true;
      object.userData.keep = true;
      if (accent) object.userData.accent = true;
      group.add(object);
      berries.push({
        at: domePoint(
          i * 2.399_96 * 2.3 + 1,
          Math.asin(low + ((1 - low) * (i + 0.5)) / hung),
          0.75 * u,
        ),
        object,
        radius,
        home: accent
          ? new THREE.Vector3(accent.x - half + 0.5, 0.5, accent.y - half + 0.5)
          : undefined,
      });
    }

    // ---- Butterflies over the dome (they leave as it faces you)
    const wingMap = wingTexture();
    const butterflies: { body: THREE.Group; wings: THREE.Mesh[] }[] = [];
    const wingTones = [0xff_c2_30, 0xff_8a_a8, 0x7a_b8_ff, 0xff_ff_ff];
    const flock = new THREE.Group();
    flock.userData.keep = true;
    for (let i = 0; i < 5; i++) {
      const body = new THREE.Group();
      const tone = new THREE.MeshStandardMaterial({
        map: wingMap,
        color: wingTones[i % wingTones.length],
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.6,
      });
      const wings: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const shape = new THREE.PlaneGeometry(0.5, 0.75);
        // Half the picture each, hinged at the body
        shape.translate(side * 0.25, 0, 0);
        const uv = shape.attributes.uv as THREE.BufferAttribute;
        for (let k = 0; k < uv.count; k++) {
          uv.setX(k, side < 0 ? uv.getX(k) * 0.5 : 0.5 + uv.getX(k) * 0.5);
        }
        const wing = new THREE.Mesh(shape, tone);
        wing.rotation.y = side * 0.6;
        wing.castShadow = true;
        wings.push(wing);
        body.add(wing);
      }
      const azimuth = Math.PI / 4 + (i - 2) * 0.62 + (rand() - 0.5) * 0.3;
      const a = 0.25 + rand() * 0.9;
      body.position.copy(domePoint(azimuth, a, (1.6 + rand() * 2.2) * u));
      body.rotation.set(-0.9 + rand() * 0.5, rand() * 6, 0, "YXZ");
      body.scale.setScalar((3 + rand() * 1) * u);
      flock.add(body);
      butterflies.push({ body, wings });
    }
    group.add(flock);

    // ---- Beside the urn: a watering can, a straw skep, clay pots and a trowel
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
    const enamel = standard(0x7f_a8_96, { roughness: 0.35, metalness: 0.2 });
    const clay = standard(0xc8_6e_48, { roughness: 0.85 });
    const soil = standard(0x3a_2a_20, { roughness: 1 });
    const strawMap = strawTexture();
    strawMap.repeat.set(10, 1);
    const straw = standard(0xff_ff_ff, { roughness: 0.9, map: strawMap });
    const steel = standard(0xc8_cc_d0, { roughness: 0.3, metalness: 0.8 });
    const handleWood = standard(0xa8_74_44, { roughness: 0.7 });
    {
      // The watering can, front left
      const can = prop(-0.5, 12.6, 0.3);
      part(
        can,
        new THREE.CylinderGeometry(1.25, 1.4, 2.5, 24),
        enamel,
        0,
        1.25,
        0,
      );
      part(
        can,
        new THREE.TorusGeometry(1.25, 0.09, 8, 28),
        enamel,
        0,
        2.5,
        0,
      ).rotation.x = Math.PI / 2;
      const spout = part(
        can,
        new THREE.CylinderGeometry(0.16, 0.3, 2.9, 12),
        enamel,
        2.1,
        1.9,
        0,
      );
      spout.rotation.z = -0.95;
      const rose2 = part(
        can,
        new THREE.CylinderGeometry(0.5, 0.2, 0.4, 14),
        enamel,
        3.35,
        2.78,
        0,
      );
      rose2.rotation.z = -0.95;
      const handle = part(
        can,
        new THREE.TorusGeometry(1.0, 0.11, 8, 20, Math.PI),
        enamel,
        -1.25,
        1.5,
        0,
      );
      handle.rotation.z = Math.PI / 2;
      const arch = part(
        can,
        new THREE.TorusGeometry(1.0, 0.1, 8, 20, Math.PI),
        enamel,
        0,
        2.5,
        0,
      );
      arch.rotation.y = Math.PI / 2;
    }
    {
      // The skep: coils of straw, smaller towards its crown, on a board
      const skep = prop(0.55, 12.8, 0);
      part(
        skep,
        new THREE.CylinderGeometry(2.3, 2.3, 0.2, 24),
        handleWood,
        0,
        0.1,
        0,
      );
      for (let k = 0; k < 8; k++) {
        const f = k / 7;
        const r = 1.85 * Math.cos(f * 1.32) ** 0.7;
        const coil = part(
          skep,
          new THREE.TorusGeometry(r, 0.27, 10, 30),
          straw,
          0,
          0.46 + k * 0.42,
          0,
        );
        coil.rotation.x = Math.PI / 2;
      }
      part(skep, new THREE.SphereGeometry(0.42, 12, 10), straw, 0, 3.75, 0);
      // Its doorway
      const door = part(
        skep,
        new THREE.SphereGeometry(0.34, 10, 8),
        soil,
        0,
        0.55,
        1.95,
      );
      door.scale.set(1.2, 1, 0.4);
    }
    {
      // Clay pots, one inside another, one on its side, and a trowel
      const pots = prop(0.02, 13.6, 0.2);
      const potShape = new THREE.CylinderGeometry(0.95, 0.62, 1.4, 20, 1, true);
      const rimShape = new THREE.CylinderGeometry(1.05, 1.0, 0.3, 20, 1, true);
      const stand = (x: number, y: number, z: number, scale: number) => {
        const pot = new THREE.Group();
        const wall = part(pot, potShape, clay, 0, 0.7, 0);
        (wall.material as THREE.Material).side = THREE.DoubleSide;
        part(pot, rimShape, clay, 0, 1.4, 0);
        part(
          pot,
          new THREE.CircleGeometry(0.9, 20),
          soil,
          0,
          1.3,
          0,
        ).rotation.x = -Math.PI / 2;
        pot.position.set(x, y, z);
        pot.scale.setScalar(scale);
        pots.add(pot);
        return pot;
      };
      stand(-0.9, 0, 0, 1);
      stand(-0.9, 0.55, 0, 0.92);
      const fallen = stand(1.5, 0.82, 0.4, 0.8);
      fallen.rotation.z = -1.45;
      const blade = part(
        pots,
        new THREE.BoxGeometry(0.5, 0.06, 1.3),
        steel,
        0.6,
        0.05,
        2.0,
      );
      blade.rotation.y = 0.5;
      const grip = part(
        pots,
        new THREE.CylinderGeometry(0.12, 0.14, 1.2, 8),
        handleWood,
        0.02,
        0.14,
        1.0,
      );
      grip.rotation.set(Math.PI / 2, 0, -0.5, "YXZ");
      grip.rotation.y = 0.5;
    }
    group.add(foot);

    // ---- The tile and its frame
    group.add(createTile({ floor, half: tile, side: stone, trim: gold }));
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "petals";
    const first =
      PALETTES[choice?.colour ?? "mixed"] ?? (PALETTES.mixed as FlowerPalette);
    const deepFrame = first.deep.map((c) => standard(c, { roughness: 0.6 }));
    const paleFrame = first.pale.map((c) => standard(c, { roughness: 0.6 }));
    const frameContext = {
      deep: deepFrame,
      frame,
      gold,
      leafGreen: standard(first.leaves[0] as number, {
        roughness: 0.7,
        flatShading: true,
      }),
      pale: paleFrame,
      rand,
      size,
      stone,
    };
    if (frameId === "trellis") {
      frameTrellis(frameContext);
    } else if (frameId === "hedge") {
      frameHedge(frameContext);
    } else {
      framePetals(frameContext);
    }
    group.add(frame);

    const framePoints: THREE.Vector3[] = [
      new THREE.Vector3(0, rimY + rise + 2.6 * u, 0),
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
      warm.intensity = (WARMTH[light] ?? 0) * (1 - smooth(0.1, 0.7, settle));
      if (motion && settle < 0.001) {
        for (const [i, butterfly] of butterflies.entries()) {
          const beat = 0.75 + 0.6 * Math.sin(time * 9 + i * 1.7);
          (butterfly.wings[0] as THREE.Mesh).rotation.y = -beat;
          (butterfly.wings[1] as THREE.Mesh).rotation.y = beat;
        }
      }
    };
    const place = () => {
      const e = settle;
      for (const berry of berries) {
        const { object, at, home, radius } = berry;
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
      const stay = 1 - e;
      for (const one of props) {
        one.scale.setScalar(Math.max(0.0001, u * PROP * stay));
      }
      foot.visible = e < 0.99;
      flock.scale.setScalar(Math.max(0.0001, 1 - smooth(0, 0.5, e)));
      flock.visible = e < 0.5;
      shadeTone.opacity = 1 - smooth(0, 0.5, e);
      shade.visible = e < 0.5;
      const left = 1 - smooth(0, 0.6, e);
      urn.scale.set(1, Math.max(0.0001, left), 1);
      urn.visible = left > 0.01;
      heart.scale
        .set(reach * 0.88, rise * 0.9, reach * 0.88)
        .multiplyScalar(Math.max(0.0001, left));
      heart.visible = left > 0.01;
    };
    const colour = new THREE.Color();
    const recolour = (p: FlowerPalette) => {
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
      bed.color.setHex(p.leaves[0] as number);
      eyeBed.color.setHex(p.leaves[0] as number);
      hedge.color.setHex(p.leaves[1 % p.leaves.length] as number);
      core.color.setHex(p.leaves[0] as number).multiplyScalar(0.8);
      rose.color.setHex(p.deep[0] as number);
      stone.color.setHex(p.stone);
      // The planters: the first deep colour, deepened until it's a dark module's tone
      planter.color.setHex(p.deep[0] as number);
      for (let i = 0; i < 40; i++) {
        colour.copy(planter.color).convertLinearToSRGB();
        if (0.299 * colour.r + 0.587 * colour.g + 0.114 * colour.b <= 0.17)
          break;
        planter.color.multiplyScalar(0.93);
      }
      deepFrame.forEach((m, i) => {
        m.color.setHex(p.deep[i % p.deep.length] as number);
      });
      paleFrame.forEach((m, i) => {
        m.color.setHex(p.pale[i % p.pale.length] as number);
      });
      for (let i = 0; i < SLOTS; i++) {
        // Berries: a deep colour as it is, and a pale one warmed to a pearl
        berriesDark[i]?.color.setHex(p.deep[i % p.deep.length] as number);
        berriesLight[i]?.color.setHex(p.pale[i % p.pale.length] as number);
      }
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      recolour(PALETTES[options.colour] ?? (PALETTES.mixed as FlowerPalette));
      light = options.light;
      apply(0);
    };
    group.userData.onTurn = (t: number) => {
      flatness.value = smooth(0.5, 0.92, t);
      // The blossoms leave the dome for their modules over the middle of the turn
      tidy.value = smooth(0.1, 0.9, t);
      settle = smooth(0.12, 0.9, t);
      bed.opacity = smooth(0.5, 0.86, t);
      // Facing you, the berries go matte: with the light and the eye both
      // straight above, a gloss would put a white spot on a dark module
      for (const material of glossies) {
        material.clearcoat = (GLOSS[light] ?? 1) * (1 - flatness.value);
        material.roughness = 0.22 + 0.78 * flatness.value;
        material.envMapIntensity = 1.5 * (1 - flatness.value);
      }
      for (const material of berriesLight) {
        material.emissive.setHex(0xff_c8_70);
        material.emissiveIntensity = (GLOW[light] ?? 0) * (1 - flatness.value);
      }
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

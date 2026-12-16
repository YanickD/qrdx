import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells, finderOrigins, functionMask } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { Cards, cardDepth, lushCards } from "./cards";
import { frameJetty, frameSandbar, frameSea } from "./lighthouse-frames";
import { gableRoof, paintTexture } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";
import { createVillageKit } from "./village-kit";

/**
 * Lighthouse island: a striped lighthouse on a rocky islet in pale
 * shallows, its lamp lit and its beam sweeping, the keeper's cottage beside
 * it, boulders and cushions of sea thrift all over the rock, gulls round the
 * lantern, a rowing boat, a creel and a heap of buoys on the sand, a ring of
 * boulders round a dark skerry at each finder eye.
 *
 * At an angle the island is free of the code. Every dark boulder and tuft
 * has a second pose, lying flat inside one dark module, and flies there as
 * the scene turns to face you; the shells and pale pebbles shrink away
 * under the dark modules' beds, the tower, the cottage and the islet sink
 * into the water, and a square of dark rock exactly on each dark module
 * fades in under the pieces. The light modules are the pale shallows.
 */

interface IslandPalette {
  /** Cottage roofs (dark) */
  roofs: number[];
  /** The rocks (dark) */
  rocks: number[];
  /** Sand on the island (light) */
  sand: number;
  /** The lighthouse's two stripes, and its cap (dark) */
  stripes: [number, number];
  /** The thrift's greens facing you, as a share of their own tone (1 by default) */
  tufts?: number;
  cap: number;
  /** Cottage walls (seen at an angle) */
  walls: number[];
}

const PALETTES: Record<string, IslandPalette> = {
  mixed: {
    stripes: [0xf6_f4_ee, 0xc0_28_30],
    cap: 0x2a_22_24,
    roofs: [0x8a_22_20, 0x1e_3a_6a, 0x2a_4a_30, 0x3a_2c_40],
    rocks: [0x2a_38_48, 0x1c_3c_3a, 0x32_30_2e, 0x20_2c_46, 0x24_40_34],
    sand: 0xf6_ee_dc,
    walls: [0xf6_f4_ee, 0xe8_f0_f4, 0xf6_e8_d0, 0xd8_e8_e0],
  },
  classic: {
    stripes: [0xf6_f4_ee, 0xb8_20_28],
    cap: 0x3a_1a_1a,
    roofs: [0x8a_22_20, 0x7a_1c_1c, 0x6a_20_20],
    rocks: [0x2e_2c_2a, 0x36_30_2c, 0x26_2e_36],
    sand: 0xf6_ee_dc,
    walls: [0xf6_f4_ee, 0xf2_ee_e6],
  },
  navy: {
    stripes: [0xf6_f4_ee, 0x1e_34_6a],
    cap: 0x1a_22_3a,
    roofs: [0x1e_3a_6a, 0x22_30_58, 0x2a_3a_5a],
    rocks: [0x24_2c_3c, 0x2e_32_3a, 0x1e_34_44],
    sand: 0xf3_f0_e6,
    walls: [0xf6_f4_ee, 0xe6_ee_f6],
  },
  sage: {
    stripes: [0xf4_f2_ea, 0x3a_5a_40],
    cap: 0x22_30_26,
    roofs: [0x2a_4a_30, 0x34_50_3a, 0x22_3a_2a],
    rocks: [0x26_30_2a, 0x34_36_30, 0x1e_3a_30],
    sand: 0xf4_f0_e0,
    walls: [0xf4_f2_ea, 0xe6_ee_dc],
  },
  sunset: {
    stripes: [0xfb_f0_e0, 0xd0_5a_20],
    cap: 0x3a_22_18,
    roofs: [0x8a_3a_1a, 0x7a_2a_1a, 0x6a_30_1e],
    rocks: [0x34_2c_26, 0x3a_30_2a, 0x40_28_22],
    sand: 0xfa_ee_d8,
    walls: [0xfb_f0_e0, 0xf6_e2_cc],
  },
  noir: {
    stripes: [0xf2_f0_ec, 0x22_22_24],
    cap: 0x1a_1a_1c,
    roofs: [0x22_22_26, 0x2a_2a_2e, 0x1e_20_24],
    rocks: [0x24_24_26, 0x1c_1c_1e, 0x20_20_24],
    // Deeper tufts: bright green ones on this palette's black squares cost the small-size read
    tufts: 0.45,
    sand: 0xf2_f0_ea,
    walls: [0xf2_f0_ec, 0xe6_e6_e4],
  },
};

/** The lamp's and the windows' glow, by light. */
const GLOW: Record<LightId, { lamp: number; windows: number }> = {
  day: { lamp: 3, windows: 0.6 },
  golden: { lamp: 8, windows: 2.6 },
  night: { lamp: 16, windows: 6 },
};

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

/** Sand with fine grain and a few pale pebbles (light values only). */
function sandTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#f4f0e6";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const v = rand();
      context.fillStyle =
        v < 0.5 ? "rgba(255,255,255,0.5)" : "rgba(200,180,150,0.16)";
      context.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand());
    }
    // Ripples left by the wind
    context.strokeStyle = "rgba(210,190,160,0.18)";
    context.lineWidth = 2;
    for (let y = 8; y < 256; y += 22) {
      context.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        context.lineTo(x, y + Math.sin(x / 20 + y) * 3);
      }
      context.stroke();
    }
  });
}

/**
 * Pale shallows (the tile; light values only): rows of scalloped waves in a
 * faint sea-green, each with a brighter crest, and flecks of foam.
 */
function shallowsTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#e4f2f0";
    context.fillRect(0, 0, 256, 256);
    const wide = 64;
    const tall = 32;
    for (let row = -1; row * tall < 256 + tall; row++) {
      for (let col = -1; col * wide < 256 + wide; col++) {
        const x = col * wide + (row % 2 === 0 ? 0 : wide / 2);
        const y = row * tall;
        for (const [r, style, width] of [
          [wide * 0.5, "rgba(96,176,186,0.4)", 2.4],
          [wide * 0.34, "rgba(120,190,196,0.26)", 1.6],
          [wide * 0.18, "rgba(120,190,196,0.2)", 1.4],
        ] as const) {
          context.strokeStyle = style;
          context.lineWidth = width;
          context.beginPath();
          context.arc(x, y + tall, r, Math.PI * 1.08, Math.PI * 1.92);
          context.stroke();
        }
        context.strokeStyle = "rgba(255,255,255,0.9)";
        context.lineWidth = 1.6;
        context.beginPath();
        context.arc(
          x,
          y + tall + 3,
          wide * 0.5,
          Math.PI * 1.15,
          Math.PI * 1.85,
        );
        context.stroke();
      }
    }
    for (let i = 0; i < 70; i++) {
      context.fillStyle = "rgba(255,255,255,0.7)";
      context.beginPath();
      context.arc(
        rand() * 256,
        rand() * 256,
        0.8 + rand() * 1.6,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  });
}

/** How much brighter the rocks and tufts are at an angle than facing you. */
const LIFT = 7;
/** Facing you, the pieces' own tones are lifted and held between these (linear). */
const FACED_LIFT = 4.6;
const FACED_RANGE: [number, number] = [0.04, 0.135];
/** The lamp's ring across the code facing you, in modules (half of it). */
const LAMP_FACED = 0.92;
/** The warm fill beside the sun at an angle, by light. */
const WARMTH: Record<LightId, number> = { day: 0.5, golden: 0.3, night: 0 };
/** How glossy the buoys are, by light. */
const GLOSS: Record<LightId, number> = { day: 1, golden: 1, night: 0.15 };
/** Piece pictures in the piece texture, side by side. */
const PIECES = 4;
const BOULDER = 0;
const SLAB_ROCK = 1;
const THRIFT = 2;
const SHELL = 3;
/** Sea thrift's cushions (dark; the palettes have no greens of their own). */
const TUFTS = [0x1e_3a_24, 0x26_44_2a, 0x1a_34_2e];
/** The things on the sand, as a multiple of their modelled size. */
const PROP = 1.25;
const ANGLED = { yaw: 45, pitch: 28, fov: 22, zoom: 1, targetY: 0 };

const smooth = (from: number, to: number, t: number) => {
  const f = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return f * f * (3 - 2 * f);
};

/**
 * Four pieces, painted, seen from above: a boulder of lit and shaded
 * facets, a flat slab with cracks, a cushion of sea thrift in flower, and a
 * scallop shell. Greys (the card's colour tints them), lit from the upper
 * left; outline in the alpha.
 */
function pieceTexture(): THREE.CanvasTexture {
  const S = 128;
  const texture = paintTexture(S * PIECES, S, (context) => {
    context.clearRect(0, 0, S * PIECES, S);
    const grey = (tone: number, alpha = 1) => {
      const v = Math.round(Math.min(255, Math.max(0, tone)));
      return `rgba(${v},${v},${v},${alpha})`;
    };
    let seed = 17;
    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    const at = (picture: number, draw: () => void) => {
      context.save();
      context.translate(picture * S + S / 2, S / 2);
      draw();
      context.restore();
    };
    /** A rock: an uneven outline, cut into facets round a point off its middle */
    const rock = (
      corners: number,
      peakX: number,
      peakY: number,
      flat: number,
    ) => {
      const rim = Array.from({ length: corners }, (_, k) => {
        const a = (k / corners) * Math.PI * 2 + random() * 0.3;
        const r = 36 + random() * 23;
        return [Math.cos(a) * r, Math.sin(a) * r * flat] as const;
      });
      for (const [k, from] of rim.entries()) {
        const to = rim[(k + 1) % corners] as readonly [number, number];
        // Lit towards the upper left, shaded away from it
        const mx = (from[0] + to[0]) / 2;
        const my = (from[1] + to[1]) / 2;
        const lit = (-mx - my) / 80;
        context.fillStyle = grey(186 + lit * 58 + random() * 16);
        context.beginPath();
        context.moveTo(peakX, peakY);
        context.lineTo(from[0], from[1]);
        context.lineTo(to[0], to[1]);
        context.closePath();
        context.fill();
        context.strokeStyle = grey(110, 0.4);
        context.lineWidth = 1.4;
        context.stroke();
      }
    };
    at(BOULDER, () => rock(7, -10, -12, 1));
    at(SLAB_ROCK, () => {
      rock(5, 6, 4, 0.86);
      context.strokeStyle = grey(70, 0.8);
      context.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) {
        context.beginPath();
        context.moveTo(-34 + k * 24, -30 + random() * 12);
        context.lineTo(-22 + k * 22 + random() * 12, 0);
        context.lineTo(-30 + k * 26, 30 + random() * 10);
        context.stroke();
      }
    });
    // Sea thrift: a round cushion of fine leaves, small flower heads over it
    at(THRIFT, () => {
      context.fillStyle = grey(110);
      context.beginPath();
      context.arc(0, 0, 54, 0, Math.PI * 2);
      context.fill();
      for (let k = 0; k < 150; k++) {
        const a = random() * Math.PI * 2;
        const r = Math.sqrt(random()) * 56;
        context.strokeStyle = grey(140 + random() * 70);
        context.lineWidth = 2.2;
        context.beginPath();
        context.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        context.stroke();
      }
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4;
        const r = Math.sqrt((k + 0.5) / 13) * 42;
        context.fillStyle = grey(255);
        context.beginPath();
        context.arc(Math.cos(a) * r, Math.sin(a) * r, 6.5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = grey(196);
        context.beginPath();
        context.arc(
          Math.cos(a) * r + 1.5,
          Math.sin(a) * r + 1.5,
          3,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    });
    // A scallop shell: a fan of ribs from its hinge
    at(SHELL, () => {
      context.fillStyle = grey(236);
      context.beginPath();
      context.moveTo(0, 50);
      for (let k = 0; k <= 24; k++) {
        const a = Math.PI * (1.12 + (0.76 * k) / 24);
        const r = 98 + 5 * Math.cos(k * Math.PI);
        context.lineTo(Math.cos(a) * r * 0.62, 50 + Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.strokeStyle = grey(168);
      context.lineWidth = 2.4;
      for (let k = 1; k < 12; k++) {
        const a = Math.PI * (1.12 + (0.76 * k) / 12);
        context.beginPath();
        context.moveTo(0, 50);
        context.lineTo(Math.cos(a) * 60, 50 + Math.sin(a) * 96);
        context.stroke();
      }
    });
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A piece's card: a low dome over its round picture, moved along z only (see Cards). */
function domeShape(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, 4, 4);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) - 0.5;
    position.setZ(i, 0.2 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) * 4)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Smooth value noise in two dimensions (0 to 1), from a seeded lattice. */
function valueNoise(random: () => number) {
  const N = 64;
  const lattice = Float32Array.from({ length: N * N }, () => random());
  const at = (x: number, y: number) =>
    lattice[(((y % N) + N) % N) * N + (((x % N) + N) % N)] as number;
  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}

/**
 * The water round the islet, seen from above: deeper blue-green towards the
 * rock, a band of white surf along its shore and two broken lines of foam
 * further out. `half` is half the picture's width in the world.
 */
function surfTexture(
  shoreAt: (azimuth: number) => number,
  half: number,
  noise: (x: number, y: number) => number,
): THREE.CanvasTexture {
  const S = 768;
  const texture = paintTexture(S, S, (context) => {
    context.clearRect(0, 0, S, S);
    const outline = (k: number, wobble: number) => {
      context.beginPath();
      for (let i = 0; i <= 180; i++) {
        const a = (i / 180) * Math.PI * 2;
        const r =
          Math.min(half * 0.97, shoreAt(a) * k) *
          (1 +
            (noise(Math.cos(a) * 3 + 9 + k * 7, Math.sin(a) * 3 + 9) - 0.5) *
              wobble);
        context.lineTo(
          S / 2 + (Math.cos(a) * r * S) / (half * 2),
          S / 2 + (Math.sin(a) * r * S) / (half * 2),
        );
      }
      context.closePath();
    };
    // Deeper water, layer on layer towards the rock
    for (let k = 1.26; k >= 1; k -= 0.02) {
      outline(k, 0.04);
      context.fillStyle = "rgba(14,104,138,0.11)";
      context.fill();
    }
    // Surf where the sea meets the rock, then foam further out
    context.lineJoin = "round";
    context.lineCap = "round";
    for (const [k, width, alpha, dash] of [
      [1.015, 15, 0.5, 0],
      [1.025, 8, 0.95, 0],
      [1.09, 4, 0.8, 26],
      [1.17, 3, 0.6, 18],
    ] as const) {
      outline(k, 0.07);
      context.setLineDash(
        dash ? [dash, dash * 0.7, dash * 0.4, dash * 0.9] : [],
      );
      context.strokeStyle = `rgba(255,255,255,${alpha})`;
      context.lineWidth = width;
      context.stroke();
    }
    context.setLineDash([]);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A soft beam: bright by the lamp, fading to nothing along its length. */
function beamTexture(): THREE.CanvasTexture {
  const texture = paintTexture(8, 128, (context) => {
    const fade = context.createLinearGradient(0, 0, 0, 128);
    fade.addColorStop(0, "rgb(255,255,255)");
    fade.addColorStop(0.25, "rgb(150,150,150)");
    fade.addColorStop(0.6, "rgb(50,50,50)");
    fade.addColorStop(1, "rgb(0,0,0)");
    context.fillStyle = fade;
    context.fillRect(0, 0, 8, 128);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** A soft round glow, for the lamp's halo. */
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

export const lighthouse: SceneDefinition = {
  id: "lighthouse",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_f4_e6, intensity: 2.2 },
  hemisphere: { sky: 0xd4_e6_f6, bounce: 0xf6_ee_dc, intensity: 0.5 },
  ground: 0xe2_f1_f0,
  snow: 0,
  hero: {
    ao: { intensity: 0.8, radius: 0.7 },
    environment: 0.4,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.75, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const tile = tileHalf(size);
    // Everything about the island scales with the tile (1 for a 25-module code)
    const u = (tile * 2) / 35;
    const kit = createVillageKit(createRandom(11));
    const group = new THREE.Group();
    const flatness = { value: 0 };
    const tidy = { value: 0 };
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(rand() * list.length)] as T;

    // ---- Materials
    const sandMap = sandTexture(rand);
    sandMap.repeat.set(3, 3);
    const sand = standard(0xf6_ee_dc, { map: sandMap, roughness: 0.95 });
    const iron = standard(0x24_24_28, { roughness: 0.5, metalness: 0.4 });
    const stripes = [
      standard(0xf6_f4_ee, { roughness: 0.6 }),
      standard(0xc0_28_30, { roughness: 0.55 }),
    ] as [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
    const cap = standard(0x2a_22_24, { roughness: 0.5 });
    const rocks = [0, 1, 2].map(() =>
      standard(0x2e_2c_2a, { roughness: 0.9, flatShading: true }),
    );
    // The islet's own stone at an angle (never part of the code)
    const crag = standard(0x8a_84_7c, {
      roughness: 0.95,
      flatShading: true,
      vertexColors: true,
    });
    const boulders = [0, 1, 2].map(() =>
      standard(0x8a_84_7c, { roughness: 0.95, flatShading: true }),
    );
    const stepStone = standard(0xe2_dc_ce, { roughness: 0.9 });
    const stepStoneDeep = standard(0xc8_c0_b0, { roughness: 0.9 });
    const thriftPink = standard(0xee_7c_a6, { roughness: 0.8 });
    const woodDeep = standard(0x7a_56_36, { roughness: 0.85 });
    const ember = new THREE.MeshStandardMaterial({
      color: 0xff_d2_7a,
      emissive: 0xff_b0_40,
      emissiveIntensity: 2,
      roughness: 0.5,
    });
    const wall = standard(0xf6_f4_ee, { roughness: 0.8 });
    const roof = standard(0x8a_22_20, { roughness: 0.7 });
    const wood = standard(0xa8_7a_4e, { roughness: 0.8 });
    const paint = standard(0x2a_5a_8a, { roughness: 0.5 });
    const rope = standard(0xd8_c0_8a, { roughness: 1 });
    const lampGlass = new THREE.MeshStandardMaterial({
      color: 0xff_f2_c8,
      emissive: 0xff_c8_60,
      emissiveIntensity: 3,
      transparent: true,
      opacity: 0.92,
    });
    const windowGlow = new THREE.MeshStandardMaterial({
      color: 0xff_e8_b0,
      emissive: 0xff_b8_50,
      emissiveIntensity: 0.6,
    });
    const beam = new THREE.MeshBasicMaterial({
      color: 0xff_f0_c0,
      map: beamTexture(),
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const feather = standard(0xfb_fb_f8, {
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const bed = standard(0x2e_2c_2a, {
      roughness: 0.95,
      transparent: true,
      opacity: 0,
    });
    const eyeBed = standard(0x2e_2c_2a, { roughness: 0.95 });
    const pieceMap = pieceTexture();
    const card = () =>
      new THREE.MeshStandardMaterial({
        map: pieceMap,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.85,
      });
    const darkPieces = card();
    const palePieces = card();
    const glossy = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.25,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.4,
      });
    const SLOTS = 3;
    const buoysDark = Array.from({ length: SLOTS }, () => glossy(0xa0_18_28));
    const buoysLight = Array.from({ length: SLOTS }, () => glossy(0xf6_e2_9a));
    const glossies = [...buoysDark, ...buoysLight];
    flattenAsItFaces(
      [darkPieces, bed, eyeBed, ...rocks, ...glossies],
      flatness,
    );
    const lift = { value: LIFT };
    lushCards(darkPieces, tidy, {
      atlas: PIECES,
      lift,
      faced: FACED_LIFT,
      facedRange: FACED_RANGE,
      calm: 0.25,
      muted: 0.72,
      puff: 0.35,
      tips: 0.2,
      up: 0.8,
    });
    lushCards(palePieces, tidy, {
      atlas: PIECES,
      lift: { value: 1.1 },
      puff: 0.35,
      up: 0.8,
    });
    const pieceShadow = cardDepth(pieceMap, tidy, PIECES);

    // ---- The islet: a terraced crag (ledges and risers, a low wet shelf at
    // the waterline), a path of steps up its front to the door, a shelf for
    // the cottage, grass on its upper ledges, surf round its foot
    const front = Math.PI / 2 - (ANGLED.yaw * Math.PI) / 180;
    const reach = 11.6 * u;
    const STEP = 1.05 * u;
    const LEVELS = 4;
    const noise = valueNoise(createRandom(seedFrom("islet")));
    const lumps = Array.from({ length: 5 }, () => rand() * Math.PI * 2);
    /** How far the rock reaches at `azimuth` */
    const shoreAt = (azimuth: number) => {
      let lump = 1;
      for (const [k, p] of lumps.entries()) {
        lump += 0.06 * Math.sin((k + 2) * azimuth + p);
      }
      return reach * lump;
    };
    const cottageAzimuth = front + 0.95;
    const cottageX = Math.cos(cottageAzimuth) * 6.5 * u;
    const cottageZ = Math.sin(cottageAzimuth) * 6.5 * u;
    /** Which ledge a point is on, as a number of steps up (0 at the sea) */
    const levelAt = (x: number, z: number) => {
      const r = Math.hypot(x, z);
      const rr = r / shoreAt(Math.atan2(z, x));
      if (rr >= 1) return 0;
      const base = 1 - rr ** 2.4;
      const n =
        noise((x * 0.3) / u + 7, (z * 0.3) / u + 3) -
        0.5 +
        (noise((x * 0.8) / u + 31, (z * 0.8) / u + 17) - 0.5) * 0.45;
      let v = Math.min(LEVELS, base * 4.7 + n * 1.5 * (0.25 + 0.75 * rr));
      // A shelf for the cottage, three steps up
      const pad = smooth(
        3.5 * u,
        2.5 * u,
        Math.hypot(x - cottageX, z - cottageZ),
      );
      v += (3 - v) * pad;
      return Math.max(0, v);
    };
    const top = LEVELS * STEP + 0.12 * u;
    const stairFrom = 3.3 * u;
    const stairTo = shoreAt(front) * 0.97;
    /** How far along the path of steps a point is (0 at the door, 1 at the shore), and how far off its line */
    const stairAt = (x: number, z: number) => ({
      along:
        (x * Math.cos(front) + z * Math.sin(front) - stairFrom) /
        (stairTo - stairFrom),
      off: Math.abs(x * Math.sin(front) - z * Math.cos(front)),
    });
    const rampAt = (along: number) =>
      top + (0.3 * u - top) * Math.min(1, Math.max(0, along));
    const heightAt = (x: number, z: number) => {
      const v = levelAt(x, z);
      if (v <= 0) return 0;
      const level = Math.floor(v);
      const frac = v - level;
      let h = 0.12 * u + (level + smooth(0.7, 0.97, frac) + 0.1 * frac) * STEP;
      // The rock is cut to a ramp under the steps
      const stair = stairAt(x, z);
      if (stair.along > -0.05 && stair.along < 1.02) {
        const cut = smooth(1.7 * u, 1.0 * u, stair.off);
        h += (rampAt(stair.along) - 0.2 * u - h) * cut;
      }
      return Math.max(0, h);
    };
    const body = new THREE.Group();
    body.userData.keep = true;
    const add = <T extends THREE.Object3D>(object: T) => {
      object.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      body.add(object);
      return object;
    };
    const mesh = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material | THREE.Material[],
      x: number,
      y: number,
      z: number,
    ) => {
      const one = new THREE.Mesh(geometry, material);
      one.position.set(x, y, z);
      return add(one);
    };
    {
      // The crag itself: flat facets in four rock tones (dark and bluish
      // low down where it's wet, paler and warmer on the ledges), grass on
      // the level tops of its upper ledges
      const GRID = 76;
      const span = reach * 1.12;
      const at = (i: number) => -span + (i / GRID) * span * 2;
      const positions: number[] = [];
      const colours: number[] = [];
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      const c = new THREE.Vector3();
      const ab = new THREE.Vector3();
      const ac = new THREE.Vector3();
      const tones: [number, number, number][] = [
        [0.5, 0.56, 0.64],
        [0.74, 0.76, 0.78],
        [1, 0.98, 0.94],
        [1.22, 1.16, 1.04],
      ];
      const facet = (
        ax: number,
        az: number,
        bx: number,
        bz: number,
        cx: number,
        cz: number,
      ) => {
        a.set(ax, heightAt(ax, az), az);
        b.set(bx, heightAt(bx, bz), bz);
        c.set(cx, heightAt(cx, cz), cz);
        if (a.y + b.y + c.y <= 0) return;
        const up = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize().y;
        const mx = (ax + bx + cx) / 3;
        const mz = (az + bz + cz) / 3;
        const my = (a.y + b.y + c.y) / 3;
        const grain = noise((mx * 1.1) / u + 53, (mz * 1.1) / u + 71);
        const patch = noise((mx * 0.45) / u + 91, (mz * 0.45) / u + 13);
        let tone: [number, number, number];
        if (
          up > 0.9 &&
          my > 1.9 * STEP &&
          patch > 0.3 &&
          stairAt(mx, mz).off > 1.6 * u
        ) {
          // Grass, two greens
          tone = grain > 0.5 ? [0.42, 0.95, 0.3] : [0.34, 0.78, 0.26];
        } else if (my < 0.45 * u) {
          tone = tones[0] as [number, number, number];
        } else if (up < 0.7) {
          tone = tones[grain > 0.55 ? 1 : patch > 0.5 ? 0 : 2] as [
            number,
            number,
            number,
          ];
        } else {
          tone = tones[grain > 0.5 ? 3 : 2] as [number, number, number];
        }
        const shade = 0.9 + 0.2 * grain;
        for (const p of [a, b, c]) {
          positions.push(p.x, p.y, p.z);
          colours.push(tone[0] * shade, tone[1] * shade, tone[2] * shade);
        }
      };
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          const x0 = at(i);
          const x1 = at(i + 1);
          const z0 = at(j);
          const z1 = at(j + 1);
          // The diagonal by turns, so the facets don't all lean one way
          if ((i + j) % 2 === 0) {
            facet(x0, z0, x0, z1, x1, z1);
            facet(x0, z0, x1, z1, x1, z0);
          } else {
            facet(x0, z0, x0, z1, x1, z0);
            facet(x1, z0, x0, z1, x1, z1);
          }
        }
      }
      const rock = new THREE.BufferGeometry();
      rock.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      rock.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
      rock.computeVertexNormals();
      add(new THREE.Mesh(rock, crag));
    }
    // Loose boulders of many sizes: big ones in the surf, smaller ones up on the ledges
    for (let i = 0; i < 34; i++) {
      const azimuth = i * 2.399_96 + rand();
      // Clear of the steps and the sand in front
      if (
        Math.abs(
          Math.atan2(Math.sin(azimuth - front), Math.cos(azimuth - front)),
        ) < 0.5
      )
        continue;
      const low = i % 3 !== 0;
      const r =
        shoreAt(azimuth) * (low ? 0.9 + rand() * 0.2 : 0.45 + rand() * 0.4);
      const big = (low ? 0.7 + rand() ** 2 * 1.5 : 0.4 + rand() * 0.6) * u;
      const x = Math.cos(azimuth) * r;
      const z = Math.sin(azimuth) * r;
      const boulder = mesh(
        new THREE.DodecahedronGeometry(big, 0),
        boulders[i % boulders.length] as THREE.Material,
        x,
        heightAt(x, z) + big * 0.25,
        z,
      );
      boulder.scale.set(
        1 + rand() * 0.5,
        0.55 + rand() * 0.4,
        1 + rand() * 0.4,
      );
      boulder.rotation.set(rand() * 0.5, rand() * 6, rand() * 0.5);
    }
    // The steps: slabs of pale stone from the sand up to the door
    {
      const steps = 15;
      const run = (stairTo - stairFrom) / steps;
      for (let i = 0; i < steps; i++) {
        const along = (i + 0.5) / steps;
        const r = stairFrom + along * (stairTo - stairFrom);
        const tread = mesh(
          new THREE.BoxGeometry(
            run * 1.04,
            0.5 * u,
            (1.7 + (i % 2) * 0.16) * u,
          ),
          i % 4 === 3 ? stepStoneDeep : stepStone,
          Math.cos(front) * r,
          rampAt((i + 0.15) / steps) - 0.25 * u,
          Math.sin(front) * r,
        );
        tread.rotation.y = -front;
      }
    }
    // Sea-thrift in flower on the grass: small pink heads
    {
      const heads: THREE.Vector3[] = [];
      for (let tries = 0; tries < 1400 && heads.length < 150; tries++) {
        const azimuth = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * reach * 0.82;
        const x = Math.cos(azimuth) * r;
        const z = Math.sin(azimuth) * r;
        const v = levelAt(x, z);
        if (v < 2 || v - Math.floor(v) > 0.6 || r < 3.6 * u) continue;
        if (stairAt(x, z).off < 1.6 * u) continue;
        if (noise((x * 0.45) / u + 91, (z * 0.45) / u + 13) < 0.32) continue;
        heads.push(new THREE.Vector3(x, heightAt(x, z) + 0.16 * u, z));
      }
      const flowers = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 6, 5),
        thriftPink,
        heads.length,
      );
      const one = new THREE.Object3D();
      for (const [i, head] of heads.entries()) {
        one.position.copy(head);
        one.scale.setScalar((0.11 + rand() * 0.07) * u);
        one.updateMatrix();
        flowers.setMatrixAt(i, one.matrix);
      }
      flowers.castShadow = true;
      body.add(flowers);
    }
    // The sand in front, where the boat is pulled up
    {
      const beach = mesh(
        new THREE.CylinderGeometry(1, 1.06, 0.3 * u, 40),
        sand,
        Math.cos(front) * 12.4 * u,
        0.15 * u,
        Math.sin(front) * 12.4 * u,
      );
      beach.scale.set(8.4 * u, 1, 3.5 * u);
      beach.rotation.y = Math.PI / 2 - front;
    }
    // A jetty out over the water, on posts, a mooring ring at its end
    {
      const jetty = new THREE.Group();
      const long = 7.4 * u;
      const deck = 0.75 * u;
      for (let i = 0; i < 12; i++) {
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(
            long / 12 - 0.05 * u,
            0.12 * u,
            (1.6 + (i % 3) * 0.08) * u,
          ),
          i % 2 === 0 ? wood : woodDeep,
        );
        plank.position.set((i + 0.5) * (long / 12), deck, 0);
        jetty.add(plank);
      }
      for (const x of [0.12, 0.5, 0.96]) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.13 * u, 0.15 * u, deck + 0.7 * u, 7),
            woodDeep,
          );
          post.position.set(
            x * long,
            (deck + 0.7 * u) / 2 - 0.1 * u,
            side * 0.78 * u,
          );
          jetty.add(post);
        }
      }
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.42 * u, 0.13 * u, 7, 16),
        stripes[1],
      );
      ring.position.set(long * 0.96, deck + 0.42 * u, 0.95 * u);
      ring.rotation.y = Math.PI / 2;
      jetty.add(ring);
      const jettyAzimuth = front - 0.92;
      jetty.position.set(
        Math.cos(jettyAzimuth) * shoreAt(jettyAzimuth) * 0.86,
        0,
        Math.sin(jettyAzimuth) * shoreAt(jettyAzimuth) * 0.86,
      );
      jetty.rotation.y = -jettyAzimuth;
      add(jetty);
    }
    // Deeper water round the rock and the surf where they meet (a picture
    // lying on the shallows at an angle; gone before the code faces you)
    const surf = new THREE.MeshStandardMaterial({
      map: surfTexture(shoreAt, reach * 1.45, noise),
      transparent: true,
      depthWrite: false,
      roughness: 0.3,
    });
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(reach * 2.9, reach * 2.9),
      surf,
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.03;
    water.receiveShadow = true;
    water.userData.keep = true;
    water.userData.decor = true;
    water.renderOrder = 1;
    group.add(water);

    // ---- The lighthouse: five bands, a gallery, the lantern and its cap
    const towerFoot = top - 0.1 * u;
    const towerTall = 15.5 * u;
    const bands = 5;
    const radiusAt = (f: number) => (2.75 - 1.0 * f) * u;
    for (let k = 0; k < bands; k++) {
      mesh(
        new THREE.CylinderGeometry(
          radiusAt((k + 1) / bands),
          radiusAt(k / bands),
          towerTall / bands,
          40,
        ),
        stripes[k % 2] as THREE.Material,
        0,
        towerFoot + ((k + 0.5) * towerTall) / bands,
        0,
      );
    }
    mesh(
      new THREE.CylinderGeometry(3.1 * u, 3.3 * u, 0.7 * u, 40),
      cap,
      0,
      towerFoot + 0.35 * u,
      0,
    );
    // Its door and a window up each side the view sees
    for (const [turn, f, w, h] of [
      [0, 0.07, 0.9, 1.7],
      [0.5, 0.36, 0.6, 0.9],
      [-0.45, 0.62, 0.6, 0.9],
    ] as const) {
      const r = radiusAt(f) + 0.03 * u;
      const pane = mesh(
        new THREE.BoxGeometry(w * u, h * u, 0.14 * u),
        f < 0.1 ? iron : windowGlow,
        Math.cos(front + turn) * r,
        towerFoot + f * towerTall + (f < 0.1 ? 0 : 0.4 * u),
        Math.sin(front + turn) * r,
      );
      pane.rotation.y = -(front + turn) + Math.PI / 2;
    }
    const galleryY = towerFoot + towerTall;
    mesh(
      new THREE.CylinderGeometry(2.7 * u, 2.2 * u, 0.4 * u, 32),
      cap,
      0,
      galleryY + 0.2 * u,
      0,
    );
    const rail = mesh(
      new THREE.TorusGeometry(2.6 * u, 0.07 * u, 6, 40),
      iron,
      0,
      galleryY + 1.2 * u,
      0,
    );
    rail.rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      mesh(
        new THREE.CylinderGeometry(0.05 * u, 0.05 * u, 0.9 * u, 5),
        iron,
        Math.cos(a) * 2.6 * u,
        galleryY + 0.8 * u,
        Math.sin(a) * 2.6 * u,
      );
    }
    const lantern = mesh(
      new THREE.CylinderGeometry(1.45 * u, 1.45 * u, 2.3 * u, 16),
      lampGlass,
      0,
      galleryY + 1.55 * u,
      0,
    );
    lantern.castShadow = false;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      mesh(
        new THREE.BoxGeometry(0.1 * u, 2.3 * u, 0.1 * u),
        iron,
        Math.cos(a) * 1.47 * u,
        galleryY + 1.55 * u,
        Math.sin(a) * 1.47 * u,
      );
    }
    mesh(
      new THREE.ConeGeometry(1.95 * u, 1.7 * u, 16),
      cap,
      0,
      galleryY + 3.55 * u,
      0,
    );
    mesh(
      new THREE.SphereGeometry(0.28 * u, 10, 8),
      cap,
      0,
      galleryY + 4.5 * u,
      0,
    );
    // The beam: soft cones one inside another from the lamp, fading along
    // their length, turning
    const sweep = new THREE.Group();
    for (const side of [-1, 1]) {
      for (const wide of [1, 0.74, 0.5, 0.3, 0.16]) {
        const shaft = new THREE.Mesh(
          new THREE.ConeGeometry(3.6 * u * wide, 27 * u, 20, 1, true),
          beam,
        );
        shaft.rotation.z = (side * Math.PI) / 2;
        shaft.position.x = -side * 13.5 * u;
        sweep.add(shaft);
      }
    }
    sweep.position.y = galleryY + 1.55 * u;
    body.add(sweep);
    const pointScale = 1 / Math.tan((ANGLED.fov / 2) * (Math.PI / 180));
    const halo = new THREE.PointsMaterial({
      map: haloTexture(),
      size: 9 * u * pointScale,
      color: 0xff_d8_80,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const lampGlow = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute([0, galleryY + 1.55 * u, 0], 3),
      ),
      halo,
    );
    lampGlow.frustumCulled = false;
    body.add(lampGlow);

    // ---- The keeper's cottage, on the shoulder of the rock
    {
      const cottage = new THREE.Group();
      const walls = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.4, 3.2), wall);
      walls.position.y = 1.2;
      const top = new THREE.Mesh(gableRoof(5.0, 3.7, 1.7), [roof, wall]);
      top.position.y = 2.4;
      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 1.5, 0.6),
        wall,
      );
      chimney.position.set(1.4, 3.6, 0);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.1), paint);
      door.position.set(-0.2, 0.75, 1.62);
      cottage.add(walls, top, chimney, door);
      for (const x of [-1.5, 1.2]) {
        const pane = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.8, 0.1),
          windowGlow,
        );
        pane.position.set(x, 1.35, 1.62);
        cottage.add(pane);
      }
      cottage.position.set(
        cottageX,
        heightAt(cottageX, cottageZ) - 0.08 * u,
        cottageZ,
      );
      cottage.rotation.y = -cottageAzimuth + Math.PI / 2 + 0.3;
      cottage.scale.setScalar(u);
      add(cottage);
    }
    group.add(body);
    const warm = new THREE.DirectionalLight(0xff_c8_90, 0);
    warm.position.set(-60, 52, 78);
    group.add(warm);

    // ---- Gulls round the lantern (they leave as it faces you)
    const flock = new THREE.Group();
    flock.userData.keep = true;
    const gulls: THREE.Mesh[][] = [];
    for (let i = 0; i < 5; i++) {
      const gull = new THREE.Group();
      const wings: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const shape = new THREE.BufferGeometry();
        shape.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(
            [
              0,
              0,
              -0.16,
              0,
              0,
              0.18,
              side * 1.1,
              0.12,
              -0.3,
              side * 1.1,
              0.12,
              -0.3,
              0,
              0,
              0.18,
              side * 0.5,
              0.1,
              0.1,
            ],
            3,
          ),
        );
        shape.computeVertexNormals();
        const wing = new THREE.Mesh(shape, feather);
        wing.rotation.z = side * 0.25;
        wings.push(wing);
        gull.add(wing);
      }
      const a = front + (i - 2) * 0.8 + rand() * 0.4;
      const r = (5 + rand() * 7) * u;
      gull.position.set(
        Math.cos(a) * r,
        galleryY - (1 + rand() * 9) * u,
        Math.sin(a) * r,
      );
      gull.rotation.y = rand() * 6;
      gull.scale.setScalar((1.1 + rand() * 0.5) * u);
      flock.add(gull);
      gulls.push(wings);
    }
    group.add(flock);

    // ---- The code's modules
    const eyes = finderOrigins(size);
    const inEye = (x: number, y: number) =>
      eyes.some((e) => x >= e.x && x < e.x + 7 && y >= e.y && y < e.y + 7);
    const inEyeMiddle = (x: number, y: number) =>
      eyes.some(
        (e) => x >= e.x + 2 && x <= e.x + 4 && y >= e.y + 2 && y <= e.y + 4,
      );
    const cells: { x: number; y: number }[] = [];
    const ringCells: { x: number; y: number }[] = [];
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
        else if (!inEyeMiddle(x, y)) ringCells.push({ x, y });
      }
    }

    // ---- The boulders, the thrift and the shells on the islet
    const across = new THREE.Vector3();
    const upward = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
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
          normal.clone().multiplyScalar(size * 0.6),
        )
        .setPosition(middle.clone().addScaledVector(upward, -size / 2));
    };
    interface Spot {
      colour: number;
      from: "rocks" | "sand" | "tufts";
      matrix: THREE.Matrix4;
      picture: number;
      shade: number;
    }
    const darkSpots: Spot[] = [];
    const paleSpots: Spot[] = [];
    const count = Math.max(520, Math.round(cells.length / 0.8));
    const pieceSize = 2.2 * u * Math.sqrt(520 / count) ** 0.85;
    for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
      const azimuth = tries * 2.399_96 + (rand() - 0.5) * 0.3;
      const r = Math.sqrt(0.08 + 0.92 * rand()) * shoreAt(azimuth) * 0.99;
      const x = Math.cos(azimuth) * r;
      const z = Math.sin(azimuth) * r;
      // Clear of the tower, the cottage and the steps
      if (
        r < 3.7 * u ||
        Math.hypot(x - cottageX, z - cottageZ) < 3 * u ||
        stairAt(x, z).off < 1.3 * u
      ) {
        continue;
      }
      const y = heightAt(x, z);
      const e = 0.3 * u;
      const normal = new THREE.Vector3(
        heightAt(x - e, z) - heightAt(x + e, z) + (rand() - 0.5) * 0.25 * e,
        2 * e,
        heightAt(x, z - e) - heightAt(x, z + e) + (rand() - 0.5) * 0.25 * e,
      ).normalize();
      const steep = normal.y < 0.8;
      const level = levelAt(x, z);
      // Thrift and grass on the upper ledges, slabs on the lower ones,
      // angular blocks on the risers
      const tuft = !steep && level >= 1.9 && rand() < 0.62;
      const pale = !(tuft || steep) && rand() < 0.07;
      const spot: Spot = {
        matrix: facing(
          new THREE.Vector3(x, y, z).addScaledVector(normal, 0.06 * u),
          normal,
          rand() * 6,
          pieceSize *
            (tuft
              ? 0.6 + rand() * 0.5
              : pale
                ? 0.45
                : steep
                  ? 0.8 + rand() ** 2 * 1.1
                  : 0.55 + rand() ** 2 * 1.2),
        ),
        picture: tuft
          ? THRIFT
          : pale
            ? SHELL
            : steep || rand() < 0.5
              ? SLAB_ROCK
              : BOULDER,
        from: tuft ? "tufts" : pale ? "sand" : "rocks",
        colour: Math.floor(rand() * 12),
        shade: (0.62 + 0.38 * Math.min(1, y / top)) * (0.8 + 0.2 * rand()),
      };
      (pale ? paleSpots : darkSpots).push(spot);
      i++;
    }
    // Shells and pale pebbles on the sand round the islet
    for (let i = 0; i < 46; i++) {
      // On the sand in front
      const azimuth = front + (rand() - 0.5) * 1.1;
      const r = reach * (0.98 + rand() * 0.2);
      paleSpots.push({
        matrix: facing(
          new THREE.Vector3(
            Math.cos(azimuth) * r,
            0.36 * u,
            Math.sin(azimuth) * r,
          ),
          new THREE.Vector3(
            (rand() - 0.5) * 0.3,
            1,
            (rand() - 0.5) * 0.3,
          ).normalize(),
          rand() * 6,
          (0.6 + rand() * 0.5) * u,
        ),
        picture: SHELL,
        from: "sand",
        colour: i,
        shade: 0.9 + 0.1 * rand(),
      });
    }
    for (let i = darkSpots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [darkSpots[i], darkSpots[j]] = [
        darkSpots[j] as Spot,
        darkSpots[i] as Spot,
      ];
    }
    const modulePieces = new Cards(
      darkPieces,
      cells.length + ringCells.length + 8,
      "dark",
      pieceShadow,
      1,
      domeShape(),
    );
    const sparePieces = new Cards(
      darkPieces,
      darkSpots.length + 8,
      "under",
      pieceShadow,
      1,
      domeShape(),
    );
    const paleCards = new Cards(
      palePieces,
      paleSpots.length + 8,
      "under",
      pieceShadow,
      1,
      domeShape(),
    );
    /** What each card is tinted from, to recolour by palette */
    const tints = new Map<Cards, Spot[]>([
      [modulePieces, []],
      [sparePieces, []],
      [paleCards, []],
    ]);
    const flat = new THREE.Vector3();
    /** A piece lying flat in a module, filling it */
    const layFlat = (cell: { x: number; y: number }, spot: Spot) => {
      const a = (Math.floor(rand() * 4) * Math.PI) / 2;
      flat.set(
        cell.x - half + 0.5 + Math.sin(a) * 0.49,
        0.04,
        cell.y - half + 0.5 + Math.cos(a) * 0.49,
      );
      const before = modulePieces.count;
      modulePieces.add(
        cell.x - half,
        cell.y - half,
        flat,
        new THREE.Euler(-Math.PI / 2, a, 0, "YXZ"),
        0.98,
        0x2e_2c_2a,
        spot.shade,
        Number.POSITIVE_INFINITY,
        { scale: 1, matrix: spot.matrix, variant: spot.picture },
      );
      if (modulePieces.count > before) tints.get(modulePieces)?.push(spot);
    };
    /** A piece that shrinks to nothing under a dark module's square */
    const tuckAway = (cards: Cards, spot: Spot) => {
      const cell = pick(cells);
      if (!cell) return;
      const before = cards.count;
      cards.add(
        cell.x - half,
        cell.y - half,
        new THREE.Vector3(cell.x - half + 0.5, 0.008, cell.y - half + 0.5),
        new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ"),
        0.001,
        0x2e_2c_2a,
        spot.shade,
        0.019,
        { scale: 1, matrix: spot.matrix, variant: spot.picture },
      );
      if (cards.count > before) tints.get(cards)?.push(spot);
    };
    for (const [i, cell] of cells.entries()) {
      const spot = darkSpots[i];
      if (spot) layFlat(cell, spot);
    }
    for (let i = cells.length; i < darkSpots.length; i++) {
      tuckAway(sparePieces, darkSpots[i] as Spot);
    }
    for (const spot of paleSpots) tuckAway(paleCards, spot);

    // ---- The finder eyes: a ring of boulders round a dark skerry
    for (const cell of ringCells) {
      layFlat(cell, {
        matrix: facing(
          new THREE.Vector3(cell.x - half + 0.5, 0.12, cell.y - half + 0.5),
          new THREE.Vector3(
            (rand() - 0.5) * 0.5,
            1,
            (rand() - 0.5) * 0.5,
          ).normalize(),
          rand() * 6,
          1.25 + rand() * 0.35,
        ),
        picture: rand() < 0.6 ? BOULDER : SLAB_ROCK,
        from: "rocks",
        colour: Math.floor(rand() * 6),
        shade: 0.75 + 0.25 * rand(),
      });
    }
    for (const eye of eyes) {
      const skerry = new THREE.Group();
      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(2.96, 0.5, 2.96),
        rocks[0],
      );
      foot.position.y = 0.25;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.42, 0),
        rocks[1],
      );
      rock.position.y = 0.9;
      rock.scale.y = 0.75;
      rock.rotation.y = eye.x * 0.7 + eye.y;
      const small = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.6, 0),
        rocks[2],
      );
      small.position.set(0.85, 0.75, 0.85);
      skerry.add(foot, rock, small);
      skerry.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      skerry.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = true;
      });
      group.add(skerry);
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

    // ---- Glossy buoys on the rock; as it faces you some settle on single
    // modules of their own tone, the rest shrink away
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`island-accents:${size}`)),
      (x, y) => !inEye(x, y),
    );
    group.userData.accentCount = accents.length;
    const hung = Math.max(accents.length, 14);
    const buoyShape = new THREE.SphereGeometry(1, 14, 9);
    interface Buoy {
      at: THREE.Vector3;
      home?: THREE.Vector3;
      object: THREE.Mesh;
      radius: number;
    }
    const buoys: Buoy[] = [];
    for (let i = 0; i < hung; i++) {
      const accent = accents[i];
      const isDark = accent ? accent.dark : rand() < 0.5;
      const radius = (hung > 40 ? 0.36 : 0.5) * u * (0.85 + rand() * 0.3);
      const object = new THREE.Mesh(
        buoyShape,
        (isDark ? buoysDark : buoysLight)[i % SLOTS],
      );
      object.castShadow = true;
      object.userData.keep = true;
      if (accent) object.userData.accent = true;
      group.add(object);
      buoys.push({
        at: (() => {
          const azimuth = i * 2.399_96 * 1.9;
          const r = shoreAt(azimuth) * (0.5 + ((i * 0.37) % 1) * 0.46);
          const x = Math.cos(azimuth) * r;
          const z = Math.sin(azimuth) * r;
          return new THREE.Vector3(x, heightAt(x, z) + radius * 0.8, z);
        })(),
        object,
        radius,
        home: accent
          ? new THREE.Vector3(accent.x - half + 0.5, 0.5, accent.y - half + 0.5)
          : undefined,
      });
    }

    // ---- The lamp: a ring of light round a bright heart, with rays. At an
    // angle it burns inside the lantern; as the scene faces you it comes
    // down to lie flat near the middle of the code, on the 3 × 3 modules
    // nearest the middle that hold no fixed pattern and no buoy. The
    // top-view test leaves it out (decor): the scan score is its check.
    const lampTop = new THREE.Group();
    const rays = new THREE.Group();
    {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.1, 6, 28),
        ember,
      );
      ring.rotation.x = Math.PI / 2;
      const heart = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 14, 8),
        ember,
      );
      heart.scale.y = 0.5;
      lampTop.add(ring, heart);
      const ray = new THREE.CapsuleGeometry(0.075, 0.42, 3, 6);
      ray.rotateZ(Math.PI / 2);
      for (let k = 0; k < 8; k++) {
        const spoke = new THREE.Mesh(ray, ember);
        const a = (k / 8) * Math.PI * 2;
        spoke.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5);
        spoke.rotation.y = -a;
        rays.add(spoke);
      }
      lampTop.add(rays);
      lampTop.traverse((o) => {
        o.userData.decor = true;
      });
      lampTop.userData.keep = true;
      group.add(lampTop);
    }
    const lampAt = new THREE.Vector3(0, galleryY + 1.55 * u, 0);
    const lampHome = new THREE.Vector3(0, 0.3, 0);
    {
      const fixed = functionMask(dark);
      const taken = new Set(accents.map((a) => `${a.x},${a.y}`));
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
            lampHome.set(x - half + 0.5, 0.3, y - half + 0.5);
          }
        }
      }
    }

    // ---- On the sand: a rowing boat, a creel, a heap of buoys and rope
    const shore = new THREE.Group();
    shore.userData.keep = true;
    const props: THREE.Group[] = [];
    const prop = (angle: number, distance: number, turn: number) => {
      const one = new THREE.Group();
      one.position.set(
        Math.cos(front + angle) * distance * u,
        0.32 * u,
        Math.sin(front + angle) * distance * u,
      );
      // Side on to the view, then its own turn
      one.rotation.y = -(front + angle + Math.PI / 2) + turn;
      one.scale.setScalar(u * PROP);
      props.push(one);
      shore.add(one);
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
      const one = new THREE.Mesh(geometry, material);
      one.position.set(x, y, z);
      one.castShadow = true;
      one.receiveShadow = true;
      to.add(one);
      return one;
    };
    {
      // The rowing boat, pulled up on the sand
      const boat = prop(-0.32, 13.6, 0.2);
      const hull = part(
        boat,
        new THREE.SphereGeometry(
          1,
          20,
          10,
          0,
          Math.PI * 2,
          Math.PI / 2,
          Math.PI / 2,
        ),
        paint,
        0,
        0.95,
        0,
      );
      hull.scale.set(2.9, 0.95, 1.15);
      (hull.material as THREE.Material).side = THREE.DoubleSide;
      const rim = part(
        boat,
        new THREE.TorusGeometry(1, 0.07, 6, 32),
        wall,
        0,
        0.95,
        0,
      );
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(2.9, 1.15, 1);
      for (const x of [-1.1, 0.9]) {
        part(boat, new THREE.BoxGeometry(0.5, 0.08, 1.9), wood, x, 0.72, 0);
      }
      for (const side of [-1, 1]) {
        const oar = part(
          boat,
          new THREE.CylinderGeometry(0.05, 0.05, 3.6, 6),
          wood,
          0.2,
          1.05,
          side * 0.75,
        );
        oar.rotation.z = Math.PI / 2 - 0.08;
        oar.rotation.y = side * 0.12;
        part(
          boat,
          new THREE.BoxGeometry(0.7, 0.04, 0.28),
          wood,
          2.1,
          1.2,
          side * 0.98,
        );
      }
    }
    {
      // A creel: hoops and laths, a rope coiled beside it
      const creel = prop(0.3, 13.9, 0.4);
      const cage = part(
        creel,
        new THREE.CylinderGeometry(0.9, 0.9, 2.2, 14, 1, false, 0, Math.PI),
        wood,
        0,
        0.02,
        0,
      );
      cage.rotation.z = Math.PI / 2;
      cage.rotation.y = Math.PI / 2;
      for (const x of [-1.05, -0.35, 0.35, 1.05]) {
        const hoop = part(
          creel,
          new THREE.TorusGeometry(0.92, 0.06, 6, 16, Math.PI),
          iron,
          x,
          0.02,
          0,
        );
        hoop.rotation.y = Math.PI / 2;
      }
      for (let k = 0; k < 3; k++) {
        const coil = part(
          creel,
          new THREE.TorusGeometry(0.62 - k * 0.1, 0.1, 6, 20),
          rope,
          1.9,
          0.1 + k * 0.17,
          0.9,
        );
        coil.rotation.x = Math.PI / 2;
      }
    }
    {
      // Buoys in a heap, a boathook through them
      const heap = prop(0.72, 13.4, 0);
      for (const [i, [x, y, z]] of (
        [
          [0, 0.55, 0],
          [1.0, 0.5, 0.3],
          [0.45, 0.5, -0.9],
          [0.5, 1.3, -0.15],
        ] as const
      ).entries()) {
        const float = part(
          heap,
          new THREE.SphereGeometry(0.58, 14, 10),
          i % 2 === 0 ? stripes[1] : stripes[0],
          x,
          y,
          z,
        );
        float.scale.y = 1.15;
        part(
          heap,
          new THREE.CylinderGeometry(0.1, 0.1, 0.3, 6),
          iron,
          x,
          y + 0.72,
          z,
        );
      }
      const hook = part(
        heap,
        new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6),
        wood,
        -0.9,
        0.3,
        0.4,
      );
      hook.rotation.z = Math.PI / 2 - 0.15;
      hook.rotation.y = 0.6;
    }
    group.add(shore);

    // ---- The tile (pale shallows) and its frame
    const shallows = shallowsTexture(rand);
    shallows.repeat.set(tile / 3, tile / 3);
    group.add(
      createTile({
        floor: standard(0xff_ff_ff, { map: shallows, roughness: 0.35 }),
        half: tile,
        side: sand,
        trim: iron,
      }),
    );
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "sea";
    const frameContext = { frame, kit, rand, size, rocks, sand, stripes };
    if (frameId === "sandbar") {
      frameSandbar(frameContext);
    } else if (frameId === "jetty") {
      frameJetty(frameContext);
    } else {
      frameSea(frameContext);
    }
    group.add(frame);

    const framePoints: THREE.Vector3[] = [
      new THREE.Vector3(0, galleryY + 6 * u, 0),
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
      const glow = GLOW[light] ?? GLOW.day;
      const left = 1 - smooth(0, 0.5, settle);
      lampGlass.emissiveIntensity = glow.lamp * left;
      // Down on the code the lamp keeps a steady glow, under the bloom
      ember.emissiveIntensity = glow.lamp * 0.5 * (1 - settle) + 0.5 * settle;
      windowGlow.emissiveIntensity = glow.windows * left;
      for (const m of kit.lights) m.emissiveIntensity = glow.windows * left;
      for (const m of kit.lamps) m.emissiveIntensity = glow.lamp * 0.6 * left;
      beam.opacity = Math.min(0.05, 0.012 + glow.lamp * 0.003) * left;
      surf.opacity = left;
      water.visible = left > 0.01;
      halo.opacity = Math.min(0.6, 0.3 + glow.lamp * 0.02) * left;
      sweep.visible = left > 0.01;
      warm.intensity = (WARMTH[light] ?? 0) * (1 - smooth(0.1, 0.7, settle));
      if (motion && settle < 0.001) {
        sweep.rotation.y = time * 0.55;
        for (const [i, wings] of gulls.entries()) {
          const beat = 0.25 + 0.35 * Math.sin(time * 5 + i * 1.3);
          (wings[0] as THREE.Mesh).rotation.z = -beat;
          (wings[1] as THREE.Mesh).rotation.z = beat;
        }
      }
    };
    const place = () => {
      const e = settle;
      for (const buoy of buoys) {
        const { object, at, home, radius } = buoy;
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
      shore.visible = e < 0.99;
      // The lamp comes down to lie near the middle of the code
      lampTop.position.lerpVectors(lampAt, lampHome, e);
      lampTop.position.y += Math.sin(Math.PI * e) * 1.5 * u;
      lampTop.scale.setScalar(1.05 * u + (LAMP_FACED - 1.05 * u) * e);
      rays.scale.setScalar(Math.max(0.0001, e));
      flock.scale.setScalar(Math.max(0.0001, 1 - smooth(0, 0.5, e)));
      flock.visible = e < 0.5;
      // The island sinks into the shallows as its rocks leave it
      const left = 1 - smooth(0.05, 0.62, e);
      body.scale.set(1, Math.max(0.0001, left), 1);
      body.visible = left > 0.01;
    };
    const colour = new THREE.Color();
    const recolour = (p: IslandPalette) => {
      const sandTones = [p.sand, 0xff_ff_ff, p.walls[0] as number];
      for (const [cards, list] of tints) {
        for (const [i, spot] of list.entries()) {
          const from =
            spot.from === "rocks"
              ? p.rocks
              : spot.from === "tufts"
                ? TUFTS
                : sandTones;
          colour
            .setHex(from[spot.colour % from.length] as number)
            .multiplyScalar(
              spot.shade * (spot.from === "tufts" ? (p.tufts ?? 1) : 1),
            );
          cards.mesh.setColorAt(i, colour);
        }
        if (cards.mesh.instanceColor) {
          cards.mesh.instanceColor.needsUpdate = true;
        }
      }
      stripes[0].color.setHex(p.stripes[0]);
      stripes[1].color.setHex(p.stripes[1]);
      cap.color.setHex(p.cap);
      roof.color.setHex(p.roofs[0] as number);
      wall.color.setHex(p.walls[0] as number);
      paint.color
        .setHex(p.roofs[1 % p.roofs.length] as number)
        .multiplyScalar(1.5);
      kit.slates.forEach((m, i) => {
        m.color.setHex(p.roofs[i % p.roofs.length] as number);
      });
      kit.plasters.forEach((m, i) => {
        m.color.setHex(p.walls[i % p.walls.length] as number);
      });
      rocks.forEach((m, i) => {
        m.color.setHex(p.rocks[i % p.rocks.length] as number);
      });
      bed.color.setHex(p.rocks[0] as number);
      eyeBed.color.setHex(p.rocks[0] as number);
      // The islet's stone: the rocks' colour, lifted (it's never part of the code)
      crag.color.setHex(p.rocks[0] as number).multiplyScalar(3.4);
      boulders.forEach((m, i) => {
        m.color
          .setHex(p.rocks[(i + 1) % p.rocks.length] as number)
          .multiplyScalar([2.2, 3.4, 4.6][i] as number);
      });
      sand.color.setHex(p.sand);
      for (let i = 0; i < SLOTS; i++) {
        const deep = buoysDark[i];
        if (deep) {
          // A dark buoy: the red stripe or a roof colour, deepened until it's a dark module's tone
          deep.color.setHex(
            i === 0 ? p.stripes[1] : (p.roofs[i % p.roofs.length] as number),
          );
          for (let k = 0; k < 40; k++) {
            colour.copy(deep.color).convertLinearToSRGB();
            if (0.299 * colour.r + 0.587 * colour.g + 0.114 * colour.b <= 0.36)
              break;
            deep.color.multiplyScalar(0.93);
          }
        }
        buoysLight[i]?.color.setHex(
          i === 0 ? p.stripes[0] : (p.walls[i % p.walls.length] as number),
        );
      }
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      recolour(PALETTES[options.colour] ?? (PALETTES.mixed as IslandPalette));
      light = options.light;
      apply(0);
    };
    group.userData.onTurn = (t: number) => {
      flatness.value = smooth(0.5, 0.92, t);
      // The rocks leave the islet for their modules over the middle of the turn
      tidy.value = smooth(0.1, 0.9, t);
      settle = smooth(0.12, 0.9, t);
      bed.opacity = smooth(0.5, 0.86, t);
      // Facing you, the buoys go matte: with the light and the eye both
      // straight above, a gloss would put a white spot on a dark module
      for (const material of glossies) {
        material.clearcoat = (GLOSS[light] ?? 1) * (1 - flatness.value);
        material.roughness = 0.25 + 0.75 * flatness.value;
        material.envMapIntensity = 1.4 * (1 - flatness.value);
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

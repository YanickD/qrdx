import * as THREE from "three";
import { createRandom } from "../random";
import {
  type Ambience,
  CREAM,
  deepen,
  type FoliageState,
  foliageMaterial,
  foliageState,
  lightnessOf,
  type Module,
  type ModuleGrid,
  moduleGrid,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  PICTURES,
  SLAB_SIDES,
  speck,
  TILE_MAX,
} from "./organic-kit";
import { paintTexture } from "./parts";
import { QUIET } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * True top: the 3D scenes whose turn is the camera alone (22 Dec).
 *
 * Every part of the scene stands on the code's own modules and nothing
 * moves when it turns: the stage swings the camera from the 45 degree view
 * to its faced, orthographic one, and the picture it ends on is the same
 * scene seen from straight above. So the scene is built to be the code from
 * above:
 *
 * - every part's plan (what it covers seen from above) is a set of whole
 *   dark modules, a `BEVEL` inside their outer edges;
 * - the topmost surface over a dark module is dark (`TOP_DARK`, two
 *   measures), over a light one pale (`TOP_PALE`): the pale floor, or the
 *   pale top of a raised light module (a hill raises both kinds);
 * - height is free: columns, walls, roofs, towers and canopies rise as
 *   high as the scene wants, their sides lit and lighter (`side` tones),
 *   their tops in the dark tone (`top` tones), which is how a block looks
 *   rich at an angle and reads dark from above;
 * - leaves, grass and flowers are upright cards (`CardSet`): exactly
 *   vertical, inside their own module's plan, swaying only in their own
 *   plane, so from straight above they have no width at all;
 * - the finder eyes are raised in the eye colour: the 7 by 7 ring as a low
 *   hedge or wall, the 3 by 3 core as a taller block (`eyeStructures`), the
 *   light ring between them flat and pale, nothing else within two modules.
 *
 * A scene is `trueTopScene({ id, looks, ids, build })`: `build` adds blocks,
 * roofs, towers and cards for one look; the scaffold adds the slab, the
 * dark bed, the ground tiles on every dark module left over and the eyes,
 * then merges everything into one mesh per skin. `turn(t)` does nothing.
 * tests/scene/true-top.test.ts checks every scene built this way.
 */

// ---- The rules, in numbers

/** The lightest a top over a dark module may be (sRGB lightness and the decoders' grey). */
export const TOP_DARK = TILE_MAX;
/** The darkest a top over a light module may be. */
export const TOP_PALE = 0.8;
/**
 * How far inside its module's outer edge every part stands, in modules.
 * Inside this margin a dark module shows its own tops and bevels (all in
 * its top tone) or the dark bed; a light module never shows anything but
 * pale, edge to edge.
 */
export const BEVEL = 0.06;
/** How far a card's tip may sway in its own plane, as a share of its width. */
const SWAY_REACH = 0.16;
/** The foliage state's sway with motion on (the blade shader's tip moves 0.26 of the width at 1) */
const SWAY = SWAY_REACH / 0.26;

/** The angled view: the organic look's 45 degree corner, a little higher so the code and the eyes read. */
export const TRUE_TOP_VIEW = {
  ...ORGANIC_VIEW,
  pitch: 33,
} as const satisfies SceneDefinition["angled"];

/** The organic look's daylight. */
export const TRUE_TOP_LIGHT = ORGANIC_LIGHT;

/**
 * The turn: calm (Day's light, no bloom, no pull-back), no spin and no blur
 * at all. The stage eases its light to the top light as it faces you; the
 * geometry, colours and materials never change.
 */
export const TRUE_TOP_HERO = {
  bloom: { radius: 0.2, strength: 0, threshold: 9 },
  calm: true,
  environment: 0.5,
  exposure: 1,
  light: { skyAngled: 0.6, skyFaced: 0.36, sunAngled: 2.2, sunFaced: 1.02 },
  snowfall: 0,
  spin: 0,
  turnBlur: 0,
  turnSeconds: 1.4,
} as const satisfies NonNullable<SceneDefinition["hero"]>;

// ---- Tones

const WHITE = new THREE.Color(0xff_ff_ff);

/** A top over a dark module: the hue kept, deepened until it reads dark by both measures. */
export const darkTone = (colour: number, max = TOP_DARK) =>
  deepen(new THREE.Color(colour), max);

/** A top over a light module: the hue kept, paled until it reads pale. */
export function paleTone(colour: number, min = TOP_PALE): THREE.Color {
  const out = new THREE.Color(colour);
  for (let i = 0; i < 60 && lightnessOf(out) < min; i++) {
    out.lerp(WHITE, 0.06);
  }
  return out;
}

/** One of a family's tones for a module, a little deeper or lighter by the module (never lighter than the family's lightest). */
export function toneOf(
  family: readonly THREE.Color[],
  cell: { x: number; y: number },
  seed: number,
  out = new THREE.Color(),
): THREE.Color {
  const pick = speck(cell.x, cell.y, seed);
  const base = family[Math.floor(pick * family.length) % family.length];
  out.copy(base as THREE.Color);
  return out.multiplyScalar(0.9 + 0.1 * speck(cell.y, cell.x, seed + 3));
}

/** Tones from hex colours: `darkTones` for tops, `sideTones` as given. */
export const darkTones = (colours: readonly number[], max = TOP_DARK) =>
  colours.map((c) => darkTone(c, max));
export const sideTones = (colours: readonly number[]) =>
  colours.map((c) => new THREE.Color(c));

// ---- The grid

/** A rectangle of modules: column `x`, row `y`, `w` across and `h` down, and its floor plan. */
export interface Rect {
  cells: readonly Module[];
  /** Its middle on the floor */
  cx: number;
  cz: number;
  h: number;
  w: number;
  x: number;
  /** The plan's edges on the floor (the modules' outer edges, no bevel) */
  x0: number;
  x1: number;
  y: number;
  z0: number;
  z1: number;
}

/** The code's modules, as true-top scenes see them. */
export interface TopGrid extends ModuleGrid {
  /** How many modules from the nearest finder eye's 7 by 7 box (0 inside it) */
  eyeGap: (cell: Module) => number;
  /** A rectangle of modules, or null where it leaves the code */
  rect: (x: number, y: number, w: number, h: number) => Rect | null;
}

/** The code's grid for a true-top scene. */
export function topGrid(dark: readonly (readonly boolean[])[]): TopGrid {
  const grid = moduleGrid(dark);
  const { half, size } = grid;
  const eyeGap = (cell: Module) => {
    let gap = Number.POSITIVE_INFINITY;
    for (const eye of grid.eyes) {
      const dx = Math.max(eye.x - cell.x, cell.x - (eye.x + 6), 0);
      const dy = Math.max(eye.y - cell.y, cell.y - (eye.y + 6), 0);
      gap = Math.min(gap, Math.max(dx, dy));
    }
    return gap;
  };
  const rect = (x: number, y: number, w: number, h: number): Rect | null => {
    if (x < 0 || y < 0 || x + w > size || y + h > size) return null;
    const cells: Module[] = [];
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        cells.push(grid.at(i, j) as Module);
      }
    }
    return {
      cells,
      cx: x + w / 2 - half,
      cz: y + h / 2 - half,
      h,
      w,
      x,
      x0: x - half,
      x1: x + w - half,
      y,
      z0: y - half,
      z1: y + h - half,
    };
  };
  return { ...grid, eyeGap, rect };
}

/**
 * Rectangles of dark modules for the subject's parts (houses, towers,
 * trunks): every module dark, free (`taken` does not hold it) and allowed
 * by `where`, at least `gap` modules apart, best `score` first. Sizes are
 * tried as given ([2, 2] then [2, 1]…), and each size both ways round.
 */
export function darkRects(
  grid: TopGrid,
  {
    gap = 1,
    limit = Number.POSITIVE_INFINITY,
    score,
    sizes,
    taken,
    where = () => true,
  }: {
    gap?: number;
    limit?: number;
    score: (rect: Rect) => number;
    sizes: readonly (readonly [number, number])[];
    taken: Set<number>;
    where?: (cell: Module) => boolean;
  },
): Rect[] {
  const found: Rect[] = [];
  const blocked = new Set<number>();
  const block = (r: Rect) => {
    for (let j = r.y - gap; j < r.y + r.h + gap; j++) {
      for (let i = r.x - gap; i < r.x + r.w + gap; i++) {
        const cell = grid.at(i, j);
        if (cell) blocked.add(cell.index);
      }
    }
  };
  for (const [w0, h0] of sizes) {
    const shapes: [number, number][] =
      w0 === h0
        ? [[w0, h0]]
        : [
            [w0, h0],
            [h0, w0],
          ];
    const candidates: { rect: Rect; value: number }[] = [];
    for (const [w, h] of shapes) {
      for (let y = 0; y + h <= grid.size; y++) {
        for (let x = 0; x + w <= grid.size; x++) {
          const r = grid.rect(x, y, w, h);
          if (
            r?.cells.every(
              (cell) =>
                cell.dark &&
                !taken.has(cell.index) &&
                !blocked.has(cell.index) &&
                where(cell),
            )
          ) {
            candidates.push({ rect: r, value: score(r) });
          }
        }
      }
    }
    candidates.sort((a, b) => b.value - a.value);
    for (const { rect: r } of candidates) {
      if (found.length >= limit) return found;
      if (r.cells.some((cell) => blocked.has(cell.index))) continue;
      found.push(r);
      for (const cell of r.cells) taken.add(cell.index);
      block(r);
    }
  }
  return found;
}

// ---- Painted skins (greys and soft colours, tinted by each face's tone)

/** What a face is painted with: one material, one draw call per look. */
export type SkinId =
  | "bark"
  | "leaf"
  | "leafTop"
  | "plain"
  | "plaster"
  | "roof"
  | "roofTop"
  | "soil"
  | "stone"
  | "stoneTop"
  | "turf"
  | "turfTop"
  | "wall"
  | "water"
  | "waterTop";

/**
 * The soft twin of a skin, for surfaces seen from above: the same picture
 * washed towards white, so the faced code has no fine speckle (a scanner
 * reading the faced picture at full size sees speckle as edges).
 */
const TOP_OF: Partial<Record<SkinId, SkinId>> = {
  leaf: "leafTop",
  roof: "roofTop",
  stone: "stoneTop",
  turf: "turfTop",
  water: "waterTop",
};
/** The skin a surface seen from above takes. */
export const topSkin = (skin: SkinId): SkinId => TOP_OF[skin] ?? skin;

/** A skin's material and how its picture lies on a face (modules per repeat). */
interface Skin {
  material: THREE.MeshStandardMaterial;
  /** Modules per repeat across a face */
  scale: number;
}

/** The skins every true-top scene shares (painted once per scene build). */
export type SkinBook = Record<SkinId, Skin>;

const painter = (seed: number) => createRandom(seed * 4931 + 7);
const grey = (v: number, a = 1) => {
  const c = Math.round(Math.min(255, Math.max(0, v * 255)));
  return `rgba(${c},${c},${c},${a})`;
};

/** Short blades and specks on a pale ground: a lawn's top. */
function turfPicture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(1);
    context.fillStyle = grey(0.93);
    context.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 520; k++) {
      const x = random() * 128;
      const y = random() * 128;
      context.strokeStyle = grey(0.7 + random() * 0.3, 0.8);
      context.lineWidth = 1.2;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + (random() - 0.5) * 3, y - 2 - random() * 4);
      context.stroke();
    }
  });
}

/** Layered earth with pebbles, for the sides of raised ground. */
function soilPicture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(2);
    context.fillStyle = grey(0.9);
    context.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 7; k++) {
      context.fillStyle = grey(0.78 + random() * 0.18, 0.5);
      context.fillRect(0, random() * 128, 128, 2 + random() * 5);
    }
    for (let k = 0; k < 70; k++) {
      context.fillStyle = grey(0.6 + random() * 0.4, 0.85);
      context.beginPath();
      context.ellipse(
        random() * 128,
        random() * 128,
        1.5 + random() * 3,
        1 + random() * 2,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  });
}

/** Many small leaves overlapping, lighter at their tips: a hedge's or a crown's sides and top. */
function leafPicture(): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    const random = painter(3);
    context.fillStyle = grey(0.5);
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 900; k++) {
      const x = random() * 256;
      const y = random() * 256;
      const a = random() * Math.PI * 2;
      const r = 5 + random() * 7;
      for (const dx of [-256, 0, 256]) {
        for (const dy of [-256, 0, 256]) {
          if (
            x + dx < -r ||
            x + dx > 256 + r ||
            y + dy < -r ||
            y + dy > 256 + r
          ) {
            continue;
          }
          const g = context.createLinearGradient(
            x + dx - Math.cos(a) * r,
            y + dy - Math.sin(a) * r,
            x + dx + Math.cos(a) * r,
            y + dy + Math.sin(a) * r,
          );
          const v = 0.62 + random() * 0.18;
          g.addColorStop(0, grey(v));
          g.addColorStop(1, grey(Math.min(1, v + 0.3)));
          context.fillStyle = g;
          context.beginPath();
          context.ellipse(x + dx, y + dy, r, r * 0.5, a, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
  });
}

/** Soft lime plaster, mottled. */
function plasterPicture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(4);
    context.fillStyle = grey(0.96);
    context.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 60; k++) {
      context.fillStyle = grey(random() < 0.6 ? 1 : 0.86, 0.25);
      context.beginPath();
      context.arc(random() * 128, random() * 128, 6 + random() * 16, 0, 7);
      context.fill();
    }
  });
}

/**
 * A wall one module wide and one storey high: plaster with a window in
 * the middle (white frame, blue-grey glass with a glint, wooden shutters
 * and a sill), a little grime low down.
 */
function wallPicture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(5);
    context.fillStyle = grey(0.97);
    context.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 40; k++) {
      context.fillStyle = grey(random() < 0.6 ? 1 : 0.86, 0.22);
      context.beginPath();
      context.arc(random() * 128, random() * 128, 5 + random() * 12, 0, 7);
      context.fill();
    }
    const g = context.createLinearGradient(0, 100, 0, 128);
    g.addColorStop(0, "rgba(120,100,80,0)");
    g.addColorStop(1, "rgba(120,100,80,0.25)");
    context.fillStyle = g;
    context.fillRect(0, 96, 128, 32);
    // Shutters, frame, glass (the picture's top is the wall's top: v runs up)
    context.fillStyle = "#7a5a3c";
    context.fillRect(28, 34, 12, 44);
    context.fillRect(88, 34, 12, 44);
    context.fillStyle = "#fffdf6";
    context.fillRect(40, 32, 48, 48);
    const glass = context.createLinearGradient(44, 36, 84, 76);
    glass.addColorStop(0, "#9ab4c8");
    glass.addColorStop(0.55, "#4a6276");
    glass.addColorStop(1, "#3a4e60");
    context.fillStyle = glass;
    context.fillRect(45, 37, 17, 17);
    context.fillRect(66, 37, 17, 17);
    context.fillRect(45, 58, 17, 17);
    context.fillRect(66, 58, 17, 17);
    context.fillStyle = "rgba(255,255,255,0.55)";
    context.fillRect(47, 39, 6, 3);
    context.fillRect(68, 39, 6, 3);
    context.fillStyle = "#e8e0d0";
    context.fillRect(36, 80, 56, 5);
  });
}

/** Rows of clay tiles, in greys (the roof's tone tints them). */
function roofPicture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(6);
    context.fillStyle = grey(0.62);
    context.fillRect(0, 0, 128, 128);
    const rows = 5;
    const across = 5;
    const h = 128 / rows;
    const w = 128 / across;
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i <= across; i++) {
        const x = i * w + (row % 2) * (w / 2) - w / 2;
        const y = row * h;
        const v = 0.86 + random() * 0.14;
        const fill = context.createLinearGradient(x, 0, x + w, 0);
        fill.addColorStop(0, grey(v * 0.75));
        fill.addColorStop(0.45, grey(v));
        fill.addColorStop(1, grey(v * 0.72));
        context.fillStyle = fill;
        context.beginPath();
        context.moveTo(x + 1, y);
        context.lineTo(x + w - 1, y);
        context.quadraticCurveTo(x + w, y + h * 0.9, x + w / 2, y + h - 1);
        context.quadraticCurveTo(x, y + h * 0.9, x + 1, y);
        context.fill();
      }
      context.fillStyle = grey(0.3, 0.25);
      context.fillRect(0, row * h + h - 3, 128, 3);
    }
  });
}

/** Dressed stone blocks with pale mortar. */
function stonePicture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(7);
    context.fillStyle = grey(0.74);
    context.fillRect(0, 0, 128, 128);
    const rows = 4;
    const h = 128 / rows;
    for (let row = 0; row < rows; row++) {
      let x = row % 2 === 0 ? 0 : -20;
      while (x < 128) {
        const w = 26 + random() * 22;
        const v = 0.9 + random() * 0.1;
        for (const dx of [0, -128, 128]) {
          context.fillStyle = grey(v);
          context.fillRect(x + dx + 1.5, row * h + 1.5, w - 3, h - 3);
          context.fillStyle = grey(1, 0.35);
          context.fillRect(x + dx + 1.5, row * h + 1.5, w - 3, 2);
          context.fillStyle = grey(0.5, 0.16);
          context.fillRect(x + dx + 1.5, row * h + h - 5, w - 3, 3);
        }
        x += w;
      }
    }
  });
}

/** Bark: furrows running up. */
function barkPicture(): THREE.CanvasTexture {
  return paintTexture(64, 128, (context) => {
    const random = painter(8);
    context.fillStyle = grey(0.86);
    context.fillRect(0, 0, 64, 128);
    for (let k = 0; k < 26; k++) {
      context.fillStyle = grey(0.55 + random() * 0.25, 0.7);
      const x = random() * 64;
      context.fillRect(x, 0, 1.5 + random() * 3, 128);
    }
    for (let k = 0; k < 30; k++) {
      context.fillStyle = grey(1, 0.4);
      context.fillRect(random() * 64, random() * 128, 4, 1.5);
    }
  });
}

/** Ripples on still water, in greys. */
function waterPicture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const random = painter(9);
    context.fillStyle = grey(0.86);
    context.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 70; k++) {
      context.strokeStyle = grey(0.95 + random() * 0.05, 0.9);
      context.lineWidth = 1 + random() * 1.5;
      const x = random() * 128;
      const y = random() * 128;
      const w = 8 + random() * 16;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + w / 2, y - 2, x + w, y);
      context.stroke();
    }
  });
}

/**
 * The skins, painted once. Each multiplies its face's tone, and every
 * picture's lightest texel is white, so a face is never lighter than its
 * tone: a dark top stays dark whatever its picture. Pale tops use `plain`
 * (no picture), so they are exactly their tone.
 */
export function skinBook(): SkinBook {
  /** The same picture washed towards white by `wash` */
  const soft = (picture: THREE.CanvasTexture, wash: number) => {
    const source = picture.image as HTMLCanvasElement;
    return paintTexture(source.width || 1, source.height || 1, (context) => {
      context.drawImage(source, 0, 0);
      context.fillStyle = grey(1, wash);
      context.fillRect(0, 0, source.width, source.height);
    });
  };
  const leaf = leafPicture();
  const roof = roofPicture();
  const stone = stonePicture();
  const turf = turfPicture();
  const water = waterPicture();
  const make = (
    map: THREE.Texture | null,
    scale: number,
    roughness = 0.86,
  ): Skin => {
    const material = new THREE.MeshStandardMaterial({
      map,
      roughness,
      vertexColors: true,
    });
    return { material, scale };
  };
  return {
    bark: make(barkPicture(), 1.2, 0.92),
    leaf: make(leaf, 2.2, 0.8),
    leafTop: make(soft(leaf, 0.62), 2.2, 0.85),
    plain: make(null, 1, 0.9),
    plaster: make(plasterPicture(), 1.5),
    roof: make(roof, 1.1, 0.7),
    roofTop: make(soft(roof, 0.4), 1.1, 0.7),
    soil: make(soilPicture(), 1.4, 0.95),
    stone: make(stone, 1.6),
    stoneTop: make(soft(stone, 0.6), 1.6),
    turf: make(turf, 1.2, 0.95),
    turfTop: make(soft(turf, 0.6), 1.2, 0.95),
    wall: make(wallPicture(), 1),
    water: make(water, 2.5, 0.35),
    waterTop: make(soft(water, 0.5), 2.5, 0.35),
  };
}

// ---- Blocks: every solid part, merged into one mesh per skin

/** A face's tone and skin. */
export interface Paint {
  skin: SkinId;
  tone: THREE.Color;
}

/** A box over a floor plan (already inside its modules), with a chamfered top edge. */
export interface BoxSpec {
  /** Chamfer on the top edges, in modules (0 for a sharp edge) */
  bevel?: number;
  /** How much darker the sides are at their foot (baked contact shade, 0 to 1) */
  foot?: number;
  /** A band at the top of the sides in its own tone (a lawn's lip over its earth): its height */
  lip?: { height: number; tone: THREE.Color };
  /** Which sides to draw: −x, +x, −z, +z (hidden ones cost nothing) */
  open?: readonly [boolean, boolean, boolean, boolean];
  side: Paint;
  /** The top (seen from above), or null for a top hidden under another part */
  top: Paint | null;
  /** For a wall's picture: v runs 0 to 1 over this height from `y0` (one storey) */
  storey?: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

class Buffers {
  readonly colours: number[] = [];
  readonly normals: number[] = [];
  readonly positions: number[] = [];
  readonly uvs: number[] = [];
}

const V = new THREE.Vector3();

/**
 * The scene's solid parts for one look. Add boxes, roofs, towers and
 * cones in modules; `build()` merges them into one mesh per skin (one draw
 * call each), casting and taking shadows. `top()` tells the highest point.
 */
export class BlockSet {
  private readonly buffers = new Map<SkinId, Buffers>();
  private tallest = 0;
  constructor(private readonly skins: SkinBook) {}

  /** The highest point added so far. */
  top() {
    return this.tallest;
  }

  private into(skin: SkinId) {
    let b = this.buffers.get(skin);
    if (!b) {
      b = new Buffers();
      this.buffers.set(skin, b);
    }
    return b;
  }

  /**
   * One triangle: corners, each with its tone; the normal from the
   * winding (counter-clockwise seen from outside); UVs from `uv`.
   */
  tri(
    skin: SkinId,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    tones: readonly [THREE.Color, THREE.Color, THREE.Color],
    uv: (p: THREE.Vector3) => [number, number],
    normal?: THREE.Vector3,
  ) {
    const buffer = this.into(skin);
    const n =
      normal ??
      V.subVectors(b, a)
        .cross(new THREE.Vector3().subVectors(c, a))
        .normalize();
    const scale = this.skins[skin].scale;
    for (const [i, p] of [a, b, c].entries()) {
      buffer.positions.push(p.x, p.y, p.z);
      buffer.normals.push(n.x, n.y, n.z);
      const t = tones[i] as THREE.Color;
      buffer.colours.push(t.r, t.g, t.b);
      const [u, v] = uv(p);
      buffer.uvs.push(u / scale, v / scale);
      this.tallest = Math.max(this.tallest, p.y);
    }
  }

  /** A quad a, b, c, d (counter-clockwise from outside), one tone at its foot (a, b) and one at its head (c, d). */
  quad(
    skin: SkinId,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    foot: THREE.Color,
    head: THREE.Color,
    uv: (p: THREE.Vector3) => [number, number],
    normal?: THREE.Vector3,
  ) {
    const n =
      normal ??
      new THREE.Vector3()
        .subVectors(b, a)
        .cross(new THREE.Vector3().subVectors(c, a))
        .normalize();
    this.tri(skin, a, b, c, [foot, foot, head], uv, n);
    this.tri(skin, a, c, d, [foot, head, head], uv, n);
  }

  /** A box: its top (and chamfer) in the top's paint, its sides banded foot, body and lip. */
  box(spec: BoxSpec) {
    const { x0, x1, y0, y1, z0, z1 } = spec;
    if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4 || y1 - y0 < 1e-4) return;
    const bevel = Math.min(
      spec.bevel ?? 0.05,
      (x1 - x0) / 3,
      (z1 - z0) / 3,
      (y1 - y0) / 2,
    );
    const open = spec.open ?? [true, true, true, true];
    const yTop = y1 - (spec.top ? bevel : 0);
    // The top and its chamfer
    if (spec.top) {
      const skin = topSkin(spec.top.skin);
      const { tone } = spec.top;
      const flat = (p: THREE.Vector3): [number, number] => [p.x, p.z];
      const i0 = new THREE.Vector3(x0 + bevel, y1, z0 + bevel);
      const i1 = new THREE.Vector3(x1 - bevel, y1, z0 + bevel);
      const i2 = new THREE.Vector3(x1 - bevel, y1, z1 - bevel);
      const i3 = new THREE.Vector3(x0 + bevel, y1, z1 - bevel);
      const o0 = new THREE.Vector3(x0, yTop, z0);
      const o1 = new THREE.Vector3(x1, yTop, z0);
      const o2 = new THREE.Vector3(x1, yTop, z1);
      const o3 = new THREE.Vector3(x0, yTop, z1);
      const up = new THREE.Vector3(0, 1, 0);
      this.quad(skin, i3, i2, i1, i0, tone, tone, flat, up);
      if (bevel > 0) {
        // Mostly up: faced, a chamfer lights like its top (no dark rims)
        const k = 0.42;
        const s = k / Math.hypot(1, k);
        const u = 1 / Math.hypot(1, k);
        this.quad(
          skin,
          o2,
          o1,
          i1,
          i2,
          tone,
          tone,
          flat,
          new THREE.Vector3(s, u, 0),
        );
        this.quad(
          skin,
          o0,
          o3,
          i3,
          i0,
          tone,
          tone,
          flat,
          new THREE.Vector3(-s, u, 0),
        );
        this.quad(
          skin,
          o3,
          o2,
          i2,
          i3,
          tone,
          tone,
          flat,
          new THREE.Vector3(0, u, s),
        );
        this.quad(
          skin,
          o1,
          o0,
          i0,
          i1,
          tone,
          tone,
          flat,
          new THREE.Vector3(0, u, -s),
        );
      }
    }
    // The sides, in bands from the foot up
    const { skin, tone } = spec.side;
    const footShade = spec.foot ?? 0.3;
    const footTop = Math.min(yTop, y0 + 0.7);
    const lip = spec.lip && spec.lip.height < yTop - y0 ? spec.lip : null;
    const lipFoot = lip ? yTop - lip.height : yTop;
    const dim = tone.clone().multiplyScalar(1 - footShade);
    const bands: [number, number, THREE.Color, THREE.Color][] = [];
    const toneAt = (y: number) =>
      y >= footTop
        ? tone
        : dim.clone().lerp(tone, (y - y0) / Math.max(1e-4, footTop - y0));
    const cut = Math.min(footTop, lipFoot);
    bands.push([y0, cut, dim, toneAt(cut)]);
    if (lipFoot > cut) bands.push([cut, lipFoot, toneAt(cut), tone]);
    if (lip) {
      // A soft step into the lip, then the lip itself
      const lipTone = lip.tone;
      bands.push([lipFoot, yTop, lipTone, lipTone]);
    }
    const storey = spec.storey;
    for (const [from, to, below, above] of bands) {
      if (to - from < 1e-4) continue;
      const along = (
        p: THREE.Vector3,
        axis: "x" | "z",
        sign: number,
      ): [number, number] => [
        sign * p[axis] + (storey ? 0.5 : 0),
        storey ? ((p.y - y0) / storey) * this.skins[skin].scale : p.y,
      ];
      const lipSkin =
        lip && from >= lipFoot - 1e-6 && skin === "soil" ? "turf" : skin;
      if (open[0]) {
        this.quad(
          lipSkin,
          new THREE.Vector3(x0, from, z0),
          new THREE.Vector3(x0, from, z1),
          new THREE.Vector3(x0, to, z1),
          new THREE.Vector3(x0, to, z0),
          below,
          above,
          (p) => along(p, "z", 1),
          new THREE.Vector3(-1, 0, 0),
        );
      }
      if (open[1]) {
        this.quad(
          lipSkin,
          new THREE.Vector3(x1, from, z1),
          new THREE.Vector3(x1, from, z0),
          new THREE.Vector3(x1, to, z0),
          new THREE.Vector3(x1, to, z1),
          below,
          above,
          (p) => along(p, "z", -1),
          new THREE.Vector3(1, 0, 0),
        );
      }
      if (open[2]) {
        this.quad(
          lipSkin,
          new THREE.Vector3(x1, from, z0),
          new THREE.Vector3(x0, from, z0),
          new THREE.Vector3(x0, to, z0),
          new THREE.Vector3(x1, to, z0),
          below,
          above,
          (p) => along(p, "x", -1),
          new THREE.Vector3(0, 0, -1),
        );
      }
      if (open[3]) {
        this.quad(
          lipSkin,
          new THREE.Vector3(x0, from, z1),
          new THREE.Vector3(x1, from, z1),
          new THREE.Vector3(x1, to, z1),
          new THREE.Vector3(x0, to, z1),
          below,
          above,
          (p) => along(p, "x", 1),
          new THREE.Vector3(0, 0, 1),
        );
      }
    }
    this.tallest = Math.max(this.tallest, y1);
  }

  /**
   * A gable roof over a plan: two slopes from the eaves (`eave` high, at the
   * plan's edge) to a ridge along the plan's long side (`ridge` high), the
   * slopes in the top's paint (seen from above: dark), the gable ends in
   * `end`'s paint. A thin edge of `thick` under the slopes shows at an angle.
   */
  gable({
    end,
    eave,
    ridge,
    roof,
    thick = 0.12,
    x0,
    x1,
    z0,
    z1,
    edge,
  }: {
    edge?: THREE.Color;
    end: Paint;
    eave: number;
    ridge: number;
    roof: Paint;
    thick?: number;
    x0: number;
    x1: number;
    z0: number;
    z1: number;
  }) {
    const alongX = x1 - x0 >= z1 - z0;
    // Work in (a, b): a along the ridge, b across it
    const [a0, a1, b0, b1] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
    const bm = (b0 + b1) / 2;
    const P = (a: number, y: number, b: number) =>
      alongX ? new THREE.Vector3(a, y, b) : new THREE.Vector3(b, y, a);
    const slopeUv =
      (start: number) =>
      (p: THREE.Vector3): [number, number] => {
        const a = alongX ? p.x : p.z;
        const b = alongX ? p.z : p.x;
        const run = Math.hypot(b - start, p.y - eave);
        return [a, run];
      };
    const { tone } = roof;
    const skin = topSkin(roof.skin);
    // Each slope: from its eave up to the ridge (wound to face outward)
    const s0 = [
      P(a0, eave, b0),
      P(a1, eave, b0),
      P(a1, ridge, bm),
      P(a0, ridge, bm),
    ];
    const s1 = [
      P(a1, eave, b1),
      P(a0, eave, b1),
      P(a0, ridge, bm),
      P(a1, ridge, bm),
    ];
    for (const [s, start] of [
      [s0, b0],
      [s1, b1],
    ] as const) {
      const [a, b, c, d] = s as [
        THREE.Vector3,
        THREE.Vector3,
        THREE.Vector3,
        THREE.Vector3,
      ];
      // Wind so the normal points up and out
      const n = new THREE.Vector3()
        .subVectors(b, a)
        .cross(new THREE.Vector3().subVectors(c, a))
        .normalize();
      if (n.y < 0) {
        this.quad(skin, b, a, d, c, tone, tone, slopeUv(start));
      } else {
        this.quad(skin, a, b, c, d, tone, tone, slopeUv(start));
      }
    }
    // The eaves' edge: a thin band under each slope's lower edge
    const rim = edge ?? end.tone;
    for (const b of [b0, b1]) {
      const out = b === b0 ? -1 : 1;
      const p0 = P(a0, eave - thick, b);
      const p1 = P(a1, eave - thick, b);
      const p2 = P(a1, eave, b);
      const p3 = P(a0, eave, b);
      const n = alongX
        ? new THREE.Vector3(0, 0, out)
        : new THREE.Vector3(out, 0, 0);
      const flip = new THREE.Vector3()
        .subVectors(p1, p0)
        .cross(new THREE.Vector3().subVectors(p2, p0))
        .dot(n);
      const flatUv = (p: THREE.Vector3): [number, number] => [
        alongX ? p.x : p.z,
        p.y,
      ];
      if (flip >= 0) this.quad(end.skin, p0, p1, p2, p3, rim, rim, flatUv, n);
      else this.quad(end.skin, p1, p0, p3, p2, rim, rim, flatUv, n);
    }
    // The gable ends: triangles from the eaves to the ridge, and the slopes' edges
    for (const a of [a0, a1]) {
      const out = a === a0 ? -1 : 1;
      const n = alongX
        ? new THREE.Vector3(out, 0, 0)
        : new THREE.Vector3(0, 0, out);
      const p0 = P(a, eave - thick, b0);
      const p1 = P(a, eave - thick, b1);
      const p2 = P(a, ridge, bm);
      const uv = (p: THREE.Vector3): [number, number] => [
        alongX ? p.z : p.x,
        p.y,
      ];
      const flip = new THREE.Vector3()
        .subVectors(p1, p0)
        .cross(new THREE.Vector3().subVectors(p2, p0))
        .dot(n);
      if (flip >= 0) {
        this.tri(end.skin, p0, p1, p2, [end.tone, end.tone, end.tone], uv, n);
      } else {
        this.tri(end.skin, p1, p0, p2, [end.tone, end.tone, end.tone], uv, n);
      }
    }
    this.tallest = Math.max(this.tallest, ridge);
  }

  /** A roof rising to a point over a plan (a hut's, a square tower's), its four slopes in the top's paint. */
  pyramid({
    apex,
    eave,
    roof,
    x0,
    x1,
    z0,
    z1,
  }: {
    apex: number;
    eave: number;
    roof: Paint;
    x0: number;
    x1: number;
    z0: number;
    z1: number;
  }) {
    const tip = new THREE.Vector3((x0 + x1) / 2, apex, (z0 + z1) / 2);
    const c = [
      new THREE.Vector3(x0, eave, z0),
      new THREE.Vector3(x0, eave, z1),
      new THREE.Vector3(x1, eave, z1),
      new THREE.Vector3(x1, eave, z0),
    ];
    const uv = (p: THREE.Vector3): [number, number] => [p.x + p.z, p.y * 1.4];
    for (let i = 0; i < 4; i++) {
      const a = c[i] as THREE.Vector3;
      const b = c[(i + 1) % 4] as THREE.Vector3;
      this.tri(
        topSkin(roof.skin),
        a,
        b,
        tip,
        [roof.tone, roof.tone, roof.tone],
        uv,
      );
    }
    this.tallest = Math.max(this.tallest, apex);
  }

  /**
   * A round body standing on the floor plan's circle (a tower, a trunk):
   * `radius` from (`x`, `z`), from `y0` to `y1`, its sides in `side`'s
   * paint with a shaded foot, its top a flat disc in `top`'s paint (or
   * none), `segments` round.
   */
  round({
    foot = 0.3,
    radius,
    segments = 18,
    side,
    top,
    x,
    y0,
    y1,
    z,
  }: {
    foot?: number;
    radius: number;
    segments?: number;
    side: Paint;
    top: Paint | null;
    x: number;
    y0: number;
    y1: number;
    z: number;
  }) {
    const dim = side.tone.clone().multiplyScalar(1 - foot);
    const footTop = Math.min(y1, y0 + 0.8);
    const mid = dim.clone().lerp(side.tone, 1);
    const ring = (i: number, y: number) => {
      const a = (i / segments) * Math.PI * 2;
      return new THREE.Vector3(
        x + Math.cos(a) * radius,
        y,
        z + Math.sin(a) * radius,
      );
    };
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const b = ((i + 1) / segments) * Math.PI * 2;
      const uv = (p: THREE.Vector3): [number, number] => {
        let angle = Math.atan2(p.z - z, p.x - x);
        if (angle < a - 0.01) angle += Math.PI * 2;
        return [angle * radius, p.y];
      };
      for (const [from, to, below, above] of [
        [y0, footTop, dim, mid],
        [footTop, y1, mid, side.tone],
      ] as const) {
        if (to - from < 1e-4) continue;
        const p0 = ring(i, from);
        const p1 = ring(i + 1, from);
        const p2 = ring(i + 1, to);
        const p3 = ring(i, to);
        // Smooth: each corner's normal points out from the axis
        const n0 = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const n1 = new THREE.Vector3(Math.cos(b), 0, Math.sin(b));
        this.triN(
          side.skin,
          [p1, p0, p3],
          [n1, n0, n0],
          [below, below, above],
          uv,
        );
        this.triN(
          side.skin,
          [p1, p3, p2],
          [n1, n0, n1],
          [below, above, above],
          uv,
        );
      }
      if (top) {
        const centre = new THREE.Vector3(x, y1, z);
        this.tri(
          topSkin(top.skin),
          ring(i + 1, y1),
          ring(i, y1),
          centre,
          [top.tone, top.tone, top.tone],
          (p) => [p.x, p.z],
          new THREE.Vector3(0, 1, 0),
        );
      }
    }
    this.tallest = Math.max(this.tallest, y1);
  }

  /** A cone roof: from a ring `radius` wide at `eave` to its tip at `apex`, in the top's paint (seen from above: all of it). */
  cone({
    apex,
    eave,
    radius,
    roof,
    segments = 18,
    x,
    z,
  }: {
    apex: number;
    eave: number;
    radius: number;
    roof: Paint;
    segments?: number;
    x: number;
    z: number;
  }) {
    const slope = Math.atan2(radius, apex - eave);
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const b = ((i + 1) / segments) * Math.PI * 2;
      const m = (a + b) / 2;
      const p0 = new THREE.Vector3(
        x + Math.cos(a) * radius,
        eave,
        z + Math.sin(a) * radius,
      );
      const p1 = new THREE.Vector3(
        x + Math.cos(b) * radius,
        eave,
        z + Math.sin(b) * radius,
      );
      const tip = new THREE.Vector3(x, apex, z);
      const n = (angle: number) =>
        new THREE.Vector3(
          Math.cos(angle) * Math.cos(slope),
          Math.sin(slope),
          Math.sin(angle) * Math.cos(slope),
        );
      const uv = (p: THREE.Vector3): [number, number] => {
        let angle = Math.atan2(p.z - z, p.x - x);
        if (angle < a - 0.01) angle += Math.PI * 2;
        if (p === tip) angle = m;
        return [angle * radius * 1.2, (apex - p.y) * 1.3];
      };
      this.triN(
        topSkin(roof.skin),
        [p1, p0, tip],
        [n(b), n(a), n(m)],
        [roof.tone, roof.tone, roof.tone],
        uv,
      );
    }
    this.tallest = Math.max(this.tallest, apex);
  }

  /** A triangle with its own normal at each corner. */
  triN(
    skin: SkinId,
    points: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3],
    normals: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3],
    tones: readonly [THREE.Color, THREE.Color, THREE.Color],
    uv: (p: THREE.Vector3) => [number, number],
  ) {
    const buffer = this.into(skin);
    const scale = this.skins[skin].scale;
    for (let i = 0; i < 3; i++) {
      const p = points[i] as THREE.Vector3;
      const n = normals[i] as THREE.Vector3;
      const t = tones[i] as THREE.Color;
      buffer.positions.push(p.x, p.y, p.z);
      buffer.normals.push(n.x, n.y, n.z);
      buffer.colours.push(t.r, t.g, t.b);
      const [u, v] = uv(p);
      buffer.uvs.push(u / scale, v / scale);
      this.tallest = Math.max(this.tallest, p.y);
    }
  }

  /** The meshes: one per skin, casting and taking shadows, kept whole by the stage. */
  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [skin, b] of this.buffers) {
      if (b.positions.length === 0) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(b.positions, 3),
      );
      geometry.setAttribute(
        "normal",
        new THREE.Float32BufferAttribute(b.normals, 3),
      );
      geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(b.colours, 3),
      );
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(b.uvs, 2));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, this.skins[skin].material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.keep = true;
      mesh.userData.skin = skin;
      group.add(mesh);
    }
    group.userData.keep = true;
    return group;
  }
}

/** A module's plan on the floor, `inset` inside its edges. */
export const planOf = (cell: Module, inset = BEVEL) => ({
  x0: cell.cx - 0.5 + inset,
  x1: cell.cx + 0.5 - inset,
  z0: cell.cz - 0.5 + inset,
  z1: cell.cz + 0.5 - inset,
});

/** A rectangle's plan on the floor, `inset` inside its edges. */
export const rectPlan = (r: Rect, inset = BEVEL) => ({
  x0: r.x0 + inset,
  x1: r.x1 - inset,
  z0: r.z0 + inset,
  z1: r.z1 - inset,
});

// ---- Upright cards: leaves, blades and flowers that vanish from above

/** One upright card: its foot on the floor plan, its home module, its size and picture. */
export interface UprightCard {
  /** Its module (its plan holds the whole card, swaying included) */
  home: Module;
  /** Height and width, in modules */
  height: number;
  /** Lit as if its face pointed here (a soft, rounded light) */
  normal: THREE.Vector3;
  picture: number;
  tone: THREE.Color;
  width: number;
  x: number;
  /** Its foot's height (a card hanging under a crown has its foot low and its picture upside down: `hang`) */
  y: number;
  /** Turned round the vertical (radians; 0 faces +z) */
  yaw: number;
  z: number;
  hang?: boolean;
}

/** How far a card reaches sideways from its foot, swaying included, along x and z. */
export function cardReach(card: Pick<UprightCard, "width" | "yaw">) {
  const half = card.width * (0.5 + SWAY_REACH);
  return {
    x: Math.abs(Math.cos(card.yaw)) * half,
    z: Math.abs(Math.sin(card.yaw)) * half,
  };
}

/** Whether a card stays inside its home module's plan (`BEVEL` inside its edges). */
export function cardFits(card: UprightCard): boolean {
  const reach = cardReach(card);
  const plan = planOf(card.home);
  return (
    card.x - reach.x >= plan.x0 - 1e-6 &&
    card.x + reach.x <= plan.x1 + 1e-6 &&
    card.z - reach.z >= plan.z0 - 1e-6 &&
    card.z + reach.z <= plan.z1 + 1e-6
  );
}

/** A set of upright cards on one picture atlas: one instanced mesh, one draw call. */
export interface CardSet {
  cards: readonly UprightCard[];
  mesh: THREE.InstancedMesh;
}

/**
 * Upright cards as one instanced mesh, drawn with the organic look's blade
 * shader (each card one picture of a 4-picture atlas, lit by its soft
 * normal, swaying only along its own width). Cards that would reach past
 * their module's plan are pulled in, or dropped if they cannot fit.
 */
export function uprightCards(
  cards: readonly UprightCard[],
  atlas: THREE.Texture,
  state: FoliageState,
  puff = 0.85,
): CardSet {
  const kept: UprightCard[] = [];
  for (const card of cards) {
    const reach = cardReach(card);
    const plan = planOf(card.home);
    const fits = (lo: number, hi: number, r: number) => hi - lo >= 2 * r;
    if (!(fits(plan.x0, plan.x1, reach.x) && fits(plan.z0, plan.z1, reach.z))) {
      continue;
    }
    kept.push({
      ...card,
      x: Math.min(plan.x1 - reach.x, Math.max(plan.x0 + reach.x, card.x)),
      z: Math.min(plan.z1 - reach.z, Math.max(plan.z0 + reach.z, card.z)),
    });
  }
  const { depth, material } = foliageMaterial(atlas, state, "blade", puff);
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const count = kept.length;
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
  mesh.count = count;
  const tile = new Float32Array(Math.max(1, count) * 3);
  const soft = new Float32Array(Math.max(1, count) * 3);
  const variant = new Float32Array(Math.max(1, count) * 2);
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const flip = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    Math.PI,
  );
  const random = createRandom(count * 31 + 5);
  for (const [i, card] of kept.entries()) {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), card.yaw);
    if (card.hang) q.multiply(flip);
    matrix.compose(
      new THREE.Vector3(card.x, card.y, card.z),
      q,
      new THREE.Vector3(card.width, card.height, 1),
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, card.tone);
    tile.set([card.tone.r, card.tone.g, card.tone.b], i * 3);
    const n = card.normal.clone().normalize();
    soft.set([n.x, n.y, n.z], i * 3);
    variant.set([card.picture, random()], i * 2);
  }
  geometry.setAttribute("aTile", new THREE.InstancedBufferAttribute(tile, 3));
  geometry.setAttribute("aPuff", new THREE.InstancedBufferAttribute(soft, 3));
  geometry.setAttribute("aVar", new THREE.InstancedBufferAttribute(variant, 2));
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.keep = true;
  // Upright: a ray straight down never meets it (the checks read `upright`)
  mesh.userData.upright = true;
  mesh.userData.uprightCards = kept;
  return { cards: kept, mesh };
}

/** The soft light every card takes: up and towards the view, a little each way. */
export function softNormal(rand: () => number, lift = 0.75) {
  return new THREE.Vector3(
    0.45 + (rand() - 0.5) * 0.5,
    lift + rand() * 0.25,
    0.45 + (rand() - 0.5) * 0.5,
  );
}

/**
 * A tuft of `count` cards on a module's top at height `y`: crossed and
 * turned a little each, `height` tall and `width` wide, tones and pictures
 * picked at random. The cards keep inside the module's plan.
 */
export function tuft({
  cell,
  count,
  height,
  pictures = [0, 1, 2, 3],
  rand,
  tones,
  width,
  y,
  hang = false,
}: {
  cell: Module;
  count: number;
  hang?: boolean;
  height: number;
  pictures?: readonly number[];
  rand: () => number;
  tones: readonly THREE.Color[];
  width: number;
  y: number;
}): UprightCard[] {
  const out: UprightCard[] = [];
  for (let k = 0; k < count; k++) {
    const yaw = Math.PI / 4 + (k % 2) * (Math.PI / 2) + (rand() - 0.5) * 0.7;
    const w = width * (0.8 + rand() * 0.3);
    const reach = cardReach({ width: w, yaw });
    const room = {
      x: Math.max(0, 0.5 - BEVEL - reach.x),
      z: Math.max(0, 0.5 - BEVEL - reach.z),
    };
    out.push({
      hang,
      height: height * (0.75 + rand() * 0.45),
      home: cell,
      normal: softNormal(rand),
      picture: pictures[Math.floor(rand() * pictures.length)] as number,
      tone: tones[Math.floor(rand() * tones.length)] as THREE.Color,
      width: w,
      x: cell.cx + (rand() * 2 - 1) * room.x,
      y,
      yaw,
      z: cell.cz + (rand() * 2 - 1) * room.z,
    });
  }
  return out;
}

// ---- The ground: dark tiles, the bed, the slab

/** What lies on the dark modules nobody built on: raised tiles of the scene's ground. */
export interface GroundLook {
  /** Their tops (deepened to `TOP_DARK` by the scaffold) */
  ground: readonly number[];
  /** Their lit sides: the earth, and the lawn's lip over it (none for water, sand or paving) */
  groundSide: number;
  groundLip?: number;
  /** The ground's kind: a lawn (turf over soil), water, or stone paving */
  groundKind?: "lawn" | "paving" | "water";
}

/** The tile height of a ground kind, in modules. */
export const GROUND_HEIGHT = { lawn: 0.34, paving: 0.2, water: 0.16 } as const;

/** One dark module's ground tile at its tone. */
export function groundTile(
  blocks: BlockSet,
  cell: Module,
  {
    height,
    kind,
    lip,
    side,
    top,
    y0 = 0,
  }: {
    height: number;
    kind: "lawn" | "paving" | "water";
    lip?: THREE.Color;
    side: THREE.Color;
    top: THREE.Color;
    y0?: number;
  },
) {
  const skin: SkinId =
    kind === "water" ? "water" : kind === "paving" ? "stone" : "turf";
  blocks.box({
    ...planOf(cell),
    bevel: kind === "water" ? 0.03 : 0.07,
    foot: 0.2,
    lip: lip ? { height: Math.min(0.12, height * 0.4), tone: lip } : undefined,
    side: { skin: kind === "lawn" ? "soil" : skin, tone: side },
    top: { skin, tone: top },
    y0,
    y1: y0 + height,
  });
}

/**
 * The slab under the code: a cream top a module past the quiet zone (the
 * light modules are this floor), its lit and shaded sides and a darker
 * foot. It never changes. `half` is its half width.
 */
export function trueTopSlab(size: number, deep = 1.6) {
  const half = size / 2 + QUIET + 1;
  const slab = new THREE.Group();
  slab.userData.keep = true;
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.94 }),
  );
  top.receiveShadow = true;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2, deep, half * 2),
    SLAB_SIDES.map(
      (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
    ),
  );
  body.position.y = -deep / 2 - 0.002;
  const foot = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 0.04, deep * 0.4, half * 2 + 0.04),
    new THREE.MeshStandardMaterial({ color: 0xb2_a6_9f, roughness: 0.9 }),
  );
  foot.position.y = -deep * 0.8 - 0.002;
  for (const side of [body, foot]) {
    side.userData.offCode = true;
    side.userData.upright = true;
  }
  slab.add(top, body, foot);
  return { half, slab };
}

/**
 * The dark bed: a flat dark square over every dark module, a hair above
 * the floor, so the margins between parts read dark from above.
 */
export function darkBed(grid: TopGrid, tone: THREE.Color): THREE.Mesh {
  const positions: number[] = [];
  const colours: number[] = [];
  for (const p of grid.darks) {
    const x0 = p.cx - 0.5;
    const z0 = p.cz - 0.5;
    positions.push(x0, 0, z0, x0, 0, z0 + 1, x0 + 1, 0, z0 + 1);
    positions.push(x0, 0, z0, x0 + 1, 0, z0 + 1, x0 + 1, 0, z0);
    for (let k = 0; k < 6; k++) colours.push(tone.r, tone.g, tone.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }),
  );
  mesh.position.y = 0.004;
  mesh.receiveShadow = true;
  mesh.userData.keep = true;
  return mesh;
}

// ---- The finder eyes

/** How a scene's eyes look: the ring's and core's tops (deepened) and lit sides, and what they are. */
export interface EyeLook {
  eye: number;
  /** The ring's and core's lit sides */
  eyeSide: number;
  /** A clipped hedge (leafy) or a stone wall */
  eyeKind: "hedge" | "wall";
}

/** The eyes' heights for a code of `size` modules: ring and core. */
export const eyeHeights = (size: number) => {
  const grow = (size / 29) ** 0.5;
  return { core: 2.1 * grow, ring: 1.05 * grow };
};

/**
 * How high a part on each module may stand and still leave every eye's
 * ring and core tops in sight of the angled camera (`view`): for each
 * eye module's top, the line towards the camera climbs `tan(pitch)` per
 * module of ground it crosses; a part whose plan it crosses stays under
 * it, by `room`. Infinity where no eye looks across.
 */
export function eyeHeadroom(
  grid: TopGrid,
  size: number,
  view: { pitch: number; yaw: number },
  room = 0.15,
): (cell: Module) => number {
  const { core, ring } = eyeHeights(size);
  const toCamera = new THREE.Vector3(0, 0, 1).applyEuler(
    new THREE.Euler(
      (-view.pitch * Math.PI) / 180,
      (view.yaw * Math.PI) / 180,
      0,
      "YXZ",
    ),
  );
  const flat = Math.hypot(toCamera.x, toCamera.z);
  const ux = toCamera.x / flat;
  const uz = toCamera.z / flat;
  const climb = toCamera.y / flat;
  const sights: { h: number; x: number; z: number }[] = [];
  for (const eye of grid.eyes) {
    for (let j = 0; j < 7; j++) {
      for (let i = 0; i < 7; i++) {
        const isCore = i >= 2 && i < 5 && j >= 2 && j < 5;
        const isRing = i === 0 || j === 0 || i === 6 || j === 6;
        if (!(isCore || isRing)) continue;
        // Its centre and corners: what a camera sees of the module's top
        for (const [a, b] of [
          [0.5, 0.5],
          [0.15, 0.15],
          [0.85, 0.15],
          [0.15, 0.85],
          [0.85, 0.85],
        ] as const) {
          sights.push({
            h: isCore ? core : ring,
            x: eye.x + i + a - grid.half,
            z: eye.y + j + b - grid.half,
          });
        }
      }
    }
  }
  const limits = new Float64Array(grid.cells.length).fill(
    Number.POSITIVE_INFINITY,
  );
  for (const cell of grid.cells) {
    if (grid.eyeGap(cell) === 0) continue;
    const x0 = cell.cx - 0.5;
    const x1 = cell.cx + 0.5;
    const z0 = cell.cz - 0.5;
    const z1 = cell.cz + 0.5;
    let limit = Number.POSITIVE_INFINITY;
    for (const sight of sights) {
      // Where the sight line's plan enters and leaves the module's square
      let near = 0;
      let far = Number.POSITIVE_INFINITY;
      for (const [from, dir, lo, hi] of [
        [sight.x, ux, x0, x1],
        [sight.z, uz, z0, z1],
      ] as const) {
        if (Math.abs(dir) < 1e-9) {
          if (from < lo || from > hi) far = -1;
          continue;
        }
        const a = (lo - from) / dir;
        const b = (hi - from) / dir;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
      }
      if (far < near) continue;
      limit = Math.min(limit, sight.h + near * climb - room);
    }
    limits[cell.index] = limit;
  }
  return (cell: Module) => limits[cell.index] ?? Number.POSITIVE_INFINITY;
}

/**
 * The three finder eyes, raised: the 7 by 7 ring as a low hedge or wall in
 * four runs, the 3 by 3 core as a taller block, all in the eye's tone on
 * top and its lit tone on the sides. Hedges get leaf tufts along their tops
 * (returned, for the scene's leaf cards). The light rings stay flat floor.
 */
export function eyeStructures({
  blocks,
  grid,
  look,
  rand,
  size,
  leafTones,
}: {
  blocks: BlockSet;
  grid: TopGrid;
  leafTones?: readonly THREE.Color[];
  look: EyeLook;
  rand: () => number;
  size: number;
}): UprightCard[] {
  const top = darkTone(look.eye);
  const side = new THREE.Color(look.eyeSide);
  const skin: SkinId = look.eyeKind === "hedge" ? "leaf" : "stone";
  const { core, ring } = eyeHeights(size);
  const half = grid.half;
  const cards: UprightCard[] = [];
  for (const eye of grid.eyes) {
    const x0 = eye.x - half;
    const z0 = eye.y - half;
    const run = (a: number, b: number, c: number, d: number) =>
      blocks.box({
        bevel: 0.1,
        foot: 0.25,
        side: { skin, tone: side },
        top: { skin, tone: top },
        x0: a + BEVEL,
        x1: b - BEVEL,
        y0: 0,
        y1: ring,
        z0: c + BEVEL,
        z1: d - BEVEL,
      });
    run(x0, x0 + 7, z0, z0 + 1);
    run(x0, x0 + 7, z0 + 6, z0 + 7);
    run(x0, x0 + 1, z0 + 1, z0 + 6);
    run(x0 + 6, x0 + 7, z0 + 1, z0 + 6);
    blocks.box({
      bevel: 0.14,
      foot: 0.25,
      side: { skin, tone: side },
      top: { skin, tone: top },
      x0: x0 + 2 + BEVEL,
      x1: x0 + 5 - BEVEL,
      y0: 0,
      y1: core,
      z0: z0 + 2 + BEVEL,
      z1: z0 + 5 - BEVEL,
    });
    if (look.eyeKind === "hedge" && leafTones) {
      for (let j = 0; j < 7; j++) {
        for (let i = 0; i < 7; i++) {
          const inCore = i >= 2 && i < 5 && j >= 2 && j < 5;
          const onRing = i === 0 || j === 0 || i === 6 || j === 6;
          if (!(inCore || onRing) || rand() > 0.55) continue;
          const cell = grid.at(eye.x + i, eye.y + j) as Module;
          cards.push(
            ...tuft({
              cell,
              count: 2,
              height: 0.5,
              rand,
              tones: leafTones,
              width: 0.5,
              y: (inCore ? core : ring) - 0.1,
            }),
          );
        }
      }
    }
  }
  return cards;
}

/** Whether a module is a finder eye's ring or core (the eyes' own dark modules). */
export const inEye = (grid: TopGrid, cell: Module) => grid.eyeGap(cell) === 0;

// ---- The scaffold

/** What every true-top look has: its ground and its eyes. */
export interface TrueTopLook extends GroundLook, EyeLook {}

/** What a scene's build gets for one look. */
export interface TrueTopKit {
  /** Every look's random stream starts the same, so placements never change with the colour */
  rand: () => number;
  blocks: BlockSet;
  /** Card sets the look adds (`uprightCards`) */
  cards: CardSet[];
  grid: TopGrid;
  /** (size / 29) ** 0.42: for heights and small things on the long link */
  grow: number;
  half: number;
  /** Modules something stands on (the ground tiles skip them) */
  taken: Set<number>;
  /** The ground under a module: where things on it stand (0 on flat floor) */
  ground: Map<number, number>;
  /** How high a part on a module may reach and leave the eyes in sight (`eyeHeadroom`) */
  headroom: (cell: Module) => number;
  seed: number;
  size: number;
  state: FoliageState;
}

/**
 * A true-top scene. `build(look, kit)` adds the subject for one look; the
 * scaffold adds the eyes, a ground tile on every dark module the look left
 * (`kit.taken` holds the ones it used), the dark bed and the slab, and
 * merges the blocks. Placements come from `kit.rand`, which starts the same
 * for every look. `air` builds things in the air once (only with motion on).
 */
export function trueTopScene<L extends TrueTopLook>({
  air,
  build,
  ids,
  looks,
  id,
  view = TRUE_TOP_VIEW,
}: {
  air?: (setup: {
    grow: number;
    half: number;
    /** What the first look's build handed back (chimney tops, a fire's place) */
    points: readonly THREE.Vector3[];
    size: number;
    tallest: number;
  }) => Ambience[];
  /** Adds one look's subject; may hand back points for the air (chimney tops) */
  build: (look: L, kit: TrueTopKit) => THREE.Vector3[] | undefined;
  id: string;
  ids: readonly string[];
  looks: Record<string, L>;
  view?: SceneDefinition["angled"];
}): SceneDefinition {
  const buildScene = ({ choice, dark, motion, rand, size }: BuildContext) => {
    const grid = topGrid(dark);
    const half = size / 2;
    const grow = (size / 29) ** 0.42;
    const seed = Math.floor(rand() * 1_000_000);
    const group = new THREE.Group();
    const { half: slabHalf, slab } = trueTopSlab(size);
    group.add(slab);
    const skins = skinBook();
    const state = foliageState();
    state.uSway.value = motion ? SWAY : 0;
    const sprigs = sprigAtlas();
    const headroom = eyeHeadroom(grid, size, view);
    const living = new THREE.Group();
    living.userData.keep = true;
    group.add(living);

    interface Built {
      cards: CardSet[];
      group: THREE.Group;
      points: readonly THREE.Vector3[];
      tallest: number;
    }
    const built = new Map<string, Built>();
    const lookOf = (name: string): Built => {
      const ready = built.get(name);
      if (ready) return ready;
      const look = looks[name] as L;
      const blocks = new BlockSet(skins);
      const kit: TrueTopKit = {
        blocks,
        cards: [],
        grid,
        ground: new Map(),
        grow,
        headroom,
        half,
        rand: createRandom(seed + 17),
        seed,
        size,
        state,
        taken: new Set(),
      };
      // The eyes and their clear ring are the scene's, not the subject's
      for (const cell of grid.cells) {
        if (grid.eyeGap(cell) <= 1) kit.taken.add(cell.index);
      }
      const points = build(look, kit) ?? [];
      const eyeCards = eyeStructures({
        blocks,
        grid,
        leafTones: sideTones([look.eyeSide]).map((c) =>
          c.clone().multiplyScalar(1.15),
        ),
        look,
        rand: createRandom(seed + 29),
        size,
      });
      // A tile on every dark module nobody built on
      const kind = look.groundKind ?? "lawn";
      const tops = darkTones(look.ground);
      const sideTone = new THREE.Color(look.groundSide);
      const lip =
        look.groundLip === undefined
          ? undefined
          : new THREE.Color(look.groundLip);
      for (const cell of grid.darks) {
        if (inEye(grid, cell) || kit.taken.has(cell.index)) continue;
        groundTile(blocks, cell, {
          height: GROUND_HEIGHT[kind],
          kind,
          lip,
          side: sideTone,
          top: toneOf(tops, cell, seed % 97),
        });
      }
      const parts = new THREE.Group();
      parts.userData.keep = true;
      parts.add(blocks.build());
      parts.add(darkBed(grid, darkTone(look.ground[0] as number, 0.22)));
      const cards = [...kit.cards];
      if (eyeCards.length > 0) {
        cards.push(uprightCards(eyeCards, sprigs, state));
      }
      for (const set of cards) parts.add(set.mesh);
      living.add(parts);
      const entry = { cards, group: parts, points, tallest: blocks.top() };
      built.set(name, entry);
      return entry;
    };

    let current = (
      choice?.colour && ids.includes(choice.colour) ? choice.colour : ids[0]
    ) as string;
    const first = lookOf(current);
    const effects: Ambience[] = [];
    if (motion && air) {
      for (const effect of air({
        grow,
        half,
        points: first.points,
        size,
        tallest: first.tallest,
      })) {
        effects.push(effect);
        group.add(effect.object);
      }
    }
    group.userData.applyOptions = (options: { colour: string }) => {
      current = ids.includes(options.colour)
        ? options.colour
        : (ids[0] as string);
      lookOf(current);
      for (const [name, entry] of built) {
        entry.group.visible = name === current;
      }
      group.userData.accentCount = 0;
    };
    // The turn is the camera's alone: nothing here changes with it
    group.userData.onTurn = () => undefined;
    if (motion) {
      group.userData.onFrame = (time: number) => {
        state.uTime.value = time;
        const water = skins.water.material.map;
        if (water) water.offset.set(Math.sin(time * 0.3) * 0.04, time * 0.015);
      };
      group.userData.effects = effects;
    }
    /** For checks: each look's upright cards */
    group.userData.uprightSets = (name: string) => lookOf(name).cards;
    group.userData.trueTop = true;
    frameTrueTop(group, {
      slabHalf,
      tallest: first.tallest,
      tile: half + QUIET + 2,
    });
    group.userData.applyOptions({ colour: current });
    return group;
  };
  return {
    id,
    limits: { maxW: 1, maxH: 1 },
    angled: view,
    ...TRUE_TOP_LIGHT,
    hero: TRUE_TOP_HERO,
    trueTop: true,
    build: buildScene,
  };
}

/**
 * What the stage reads to frame the scene: the slab's corners (its top and
 * its foot) with a little room, and the tallest point, so the code fills
 * the angled view; faced, the code and its quiet zone (`tile`).
 */
export function frameTrueTop(
  group: THREE.Group,
  {
    room = 1.06,
    slabHalf,
    tallest,
    tile,
  }: { room?: number; slabHalf: number; tallest: number; tile: number },
) {
  const corner = slabHalf * room;
  group.userData.framePoints = [
    new THREE.Vector3(0, tallest * 1.08, 0),
    ...[
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].flatMap(([sx, sz]) => [
      new THREE.Vector3((sx as number) * corner, 0, (sz as number) * corner),
      new THREE.Vector3((sx as number) * corner, -1.8, (sz as number) * corner),
    ]),
  ];
  group.userData.radius = Math.max(slabHalf * Math.SQRT2, tallest * 1.1);
  group.userData.faceRadius = tile;
  group.userData.footprint = () => slabHalf;
}

/** A small-leaf picture atlas for hedge, bush and crown tufts: 4 sprigs, greys (the card's tone tints them). */
export function sprigAtlas(): THREE.Texture {
  const texture = paintTexture(256 * PICTURES, 256, (context) => {
    const random = painter(21);
    for (let p = 0; p < PICTURES; p++) {
      const ox = p * 256;
      for (let k = 0; k < 9 + p * 2; k++) {
        const x = ox + 128 + (random() - 0.5) * 150;
        const y = 70 + random() * 170;
        const a = -Math.PI / 2 + (random() - 0.5) * 1.6;
        const r = 26 + random() * 18;
        const g = context.createLinearGradient(
          x,
          y,
          x + Math.cos(a) * r * 2,
          y + Math.sin(a) * r * 2,
        );
        g.addColorStop(0, grey(0.72));
        g.addColorStop(1, grey(1));
        context.fillStyle = g;
        context.beginPath();
        context.ellipse(
          x + Math.cos(a) * r,
          y + Math.sin(a) * r,
          r,
          r * 0.46,
          a,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

import * as THREE from "three";
import { flattenAsItFaces } from "../flatten";
import { drawHeightfield } from "./ground";
import { worldUVs } from "./parts";

/**
 * A mound's ground (the Hill village's hill, the Lighthouse island): one tall, soft mound, crowned at the
 * summit (the bell tower stands there). It is a single smooth surface: a
 * cosine bell from the summit to a wandering round foot just inside the
 * code, stepped into soft terraces (each a level ledge, then a rounded bank
 * of snow down to the next), with no walls or lips. From straight above it
 * is all snow, so only the parts on it make the code. The courtyards and
 * the garden sit on snowy platforms, the mound eased level round each.
 */

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface Terrain {
  /** The top of each flat square (in the order given), a snowy platform */
  flatTops: number[];
  /** The height of the ground at a world point (exactly the drawn surface) */
  heightAt: (x: number, z: number) => number;
  /** Highest and lowest ground under a rectangle */
  maxIn: (rect: Rect) => number;
  minIn: (rect: Rect) => number;
  object: THREE.Group;
  /**
   * The ground's surface, to be lit flat as the code faces you (village.ts
   * sets `flatness` from 0 to 1 as it turns): from straight above a slope
   * must read as the same white as level snow
   */
  setFlatness: (flatness: number) => void;
  summit: { x: number; z: number };
  /** The summit's height */
  top: number;
}

const SAMPLES = 192;
/** How far a platform stands above the ground under it. */
const PLATFORM_RAISE = 0.12;
/** How far the mound eases level round a flat square. */
const EASE = 2.4;

export function createTerrain({
  flats,
  materials,
  rand,
  size,
  summit,
  shape,
}: {
  shape: {
    exponent: number;
    /** The foot: a rounded blob this far from the code's middle */
    foot: number;
    /** The summit's height above the tile */
    height: number;
    /** How many soft terraces it climbs in */
    ledges: number;
    /** A low shelf over the whole foot (a beach), so its first ledge isn't at sea level */
    shelf?: number;
  };
  /**
   * Squares that must be level (the courtyards, the garden): each sits at
   * the mound's height at its middle, the mound easing level round it
   */
  flats: Rect[];
  /** The ground, and the platforms' sides and tops */
  materials: {
    ground: THREE.Material;
    platformSide: THREE.Material;
    platformTop: THREE.Material;
  };
  rand: () => number;
  /** The code's width in modules (the surface covers it) */
  size: number;
  summit: { x: number; z: number };
}): Terrain {
  const group = new THREE.Group();
  const { exponent, foot, height, ledges, shelf = 0 } = shape;

  // Distance from the summit to the foot, by direction, with a gentle
  // wander so no edge lines up with the code's grid
  const toFoot = (angle: number) => {
    const ux = Math.cos(angle);
    const uz = Math.sin(angle);
    let lo = 0;
    let hi = foot * 3;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const px = summit.x * 0.4 + ux * mid;
      const pz = summit.z * 0.4 + uz * mid;
      const f =
        Math.abs(px / foot) ** exponent + Math.abs(pz / foot) ** exponent;
      if (f > 1) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return Math.hypot(
      summit.x * 0.4 + ux * lo - summit.x,
      summit.z * 0.4 + uz * lo - summit.z,
    );
  };
  const phases = [rand(), rand(), rand()].map((p) => p * Math.PI * 2);
  const reach = Array.from({ length: SAMPLES }, (_, i) => {
    const angle = (i / SAMPLES) * Math.PI * 2;
    const wander =
      1 +
      0.035 * Math.sin(2 * angle + phases[0]) +
      0.025 * Math.sin(3 * angle + phases[1]) +
      0.015 * Math.sin(5 * angle + phases[2]);
    return toFoot(angle) * Math.min(1, wander);
  });
  const reachAt = (angle: number) => {
    const f = ((((angle / (Math.PI * 2)) % 1) + 1) % 1) * SAMPLES;
    const i = Math.floor(f) % SAMPLES;
    const t = f - Math.floor(f);
    return reach[i] * (1 - t) + reach[(i + 1) % SAMPLES] * t;
  };

  /** The mound's height before the flats: a cosine bell in soft terraces. */
  const mound = (x: number, z: number) => {
    const dx = x - summit.x;
    const dz = z - summit.z;
    const u = Math.hypot(dx, dz) / reachAt(Math.atan2(dz, dx));
    if (u >= 1) {
      return 0;
    }
    const bell = (1 + Math.cos(Math.PI * u)) / 2;
    // Terraces: level for the first part of each step, then a rounded bank
    // of snow up to the next
    const q = bell * ledges;
    const whole = Math.floor(q);
    const part = q - whole;
    const t = Math.min(1, Math.max(0, (part - 0.38) / 0.62));
    const bank = t * t * (3 - 2 * t);
    return shelf + (height * (whole + bank)) / ledges;
  };

  // Each flat square keeps the mound's height at its middle; round it the
  // mound eases level
  const flatHeights = flats.map((rect) =>
    mound((rect.x0 + rect.x1) / 2, (rect.z0 + rect.z1) / 2),
  );
  const shaped = (x: number, z: number) => {
    let h = mound(x, z);
    flats.forEach((rect, f) => {
      const dx = Math.max(rect.x0 - x, 0, x - rect.x1);
      const dz = Math.max(rect.z0 - z, 0, z - rect.z1);
      const d = Math.hypot(dx, dz);
      if (d < EASE) {
        const s = d / EASE;
        const w = 1 - s * s * (3 - 2 * s);
        h += (flatHeights[f] - h) * w;
      }
    });
    return Math.max(0, h);
  };

  // The surface on a grid over the code; heightAt reads the same grid and
  // triangles, so what stands on the ground stands on what is drawn
  const ground = drawHeightfield({
    half: size / 2,
    material: materials.ground,
    shape: shaped,
  });
  group.add(ground.object);
  const { cell, surfaceAt } = ground;

  const platforms: { rect: Rect; top: number }[] = [];
  const heightAt = (x: number, z: number) => {
    for (const platform of platforms) {
      const { rect } = platform;
      if (x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1) {
        return platform.top;
      }
    }
    return surfaceAt(x, z);
  };
  const sampleIn = (rect: Rect, pick: (a: number, b: number) => number) => {
    let value = Number.NaN;
    const nx = Math.max(2, Math.ceil((rect.x1 - rect.x0) / (cell / 2)));
    const nz = Math.max(2, Math.ceil((rect.z1 - rect.z0) / (cell / 2)));
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= nz; j++) {
        const h = heightAt(
          rect.x0 + ((rect.x1 - rect.x0) * i) / nx,
          rect.z0 + ((rect.z1 - rect.z0) * j) / nz,
        );
        value = Number.isNaN(value) ? h : pick(value, h);
      }
    }
    return value;
  };

  function addPlatform(rect: Rect): number {
    const ground = sampleIn(rect, Math.max);
    const top = ground + PLATFORM_RAISE;
    const w = rect.x1 - rect.x0;
    const d = rect.z1 - rect.z0;
    const bottom = Math.max(0, sampleIn(rect, Math.min) - 0.05);
    const tall = top - bottom;
    const box = new THREE.BoxGeometry(w, tall, d);
    worldUVs(box, { w, h: tall, d }, { u: 0.7, v: 0.7 });
    // Banked snow all round, the top snow too
    const block = new THREE.Mesh(box, [
      materials.platformSide,
      materials.platformSide,
      materials.platformTop,
      materials.platformTop,
      materials.platformSide,
      materials.platformSide,
    ]);
    block.position.set(
      (rect.x0 + rect.x1) / 2,
      bottom + tall / 2,
      (rect.z0 + rect.z1) / 2,
    );
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
    platforms.push({ rect, top });
    return top;
  }
  const flatTops = flats.map((rect) => addPlatform(rect));

  // Lit flat as it faces you: the surface's normals ease to straight up
  const flatness = { value: 0 };
  flattenAsItFaces([materials.ground], flatness);

  return {
    flatTops,
    object: group,
    heightAt,
    maxIn: (rect) => sampleIn(rect, Math.max),
    minIn: (rect) => sampleIn(rect, Math.min),
    setFlatness: (value) => {
      flatness.value = value;
    },
    summit,
    top: height,
  };
}

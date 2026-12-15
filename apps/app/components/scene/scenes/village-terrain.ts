import * as THREE from "three";
import { worldUVs } from "./parts";
import type { VillageKit } from "./village-kit";

/**
 * The Hill village's ground: a hill of terraces under snow on a round base.
 * Each terrace is a flat snowy top with an upright dry-stone wall, so from
 * straight above every terrace is the same plain white (the walls have no
 * width) and only the parts on it make the code. Terrace edges are smooth,
 * wandering curves round the summit, so at an angle nothing lines up with
 * the code's grid. The courtyards and the garden sit on square stone
 * stone platforms of their own, at the hill's level where they stand.
 */

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface Terrain {
  /** The top of each flat square (in the order given), a stone platform */
  flatTops: number[];
  /** The height of the ground at a world point */
  heightAt: (x: number, z: number) => number;
  levels: number;
  /** Highest and lowest ground under a rectangle */
  maxIn: (rect: Rect) => number;
  minIn: (rect: Rect) => number;
  object: THREE.Group;
  /** The hill's foot (its widest terrace) */
  radius: number;
  /** How far terrace `k`'s wall is from the summit at `angle` */
  radiusAt: (k: number, angle: number) => number;
  /** Height of one terrace */
  step: number;
  summit: { x: number; z: number };
  /** The summit terrace's height */
  top: number;
}

const SAMPLES = 192;
/** How far a platform stands above the highest ground under it. */
const PLATFORM_RAISE = 0.12;

export function createTerrain({
  flats,
  kit,
  rand,
  summit,
  shape,
}: {
  /** The hill: its terraces, their height, its foot and how square the foot is */
  shape: {
    exponent: number;
    foot: number;
    levels: number;
    step: number;
    topRadius: number;
  };
  /**
   * Squares that must be flat (the courtyards, the garden): each sits at
   * the hill's level at its middle, and the terraces above it bend round it
   */
  flats: Rect[];
  kit: VillageKit;
  rand: () => number;
  summit: { x: number; z: number };
}): Terrain {
  const group = new THREE.Group();
  const levels = shape.levels;
  const step = shape.step;
  const topRadius = shape.topRadius;
  // The hill's foot: a rounded blob a little past the code's sides
  const foot = shape.foot;
  const exponent = shape.exponent;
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
    // As seen from the summit
    return Math.hypot(
      summit.x * 0.4 + ux * lo - summit.x,
      summit.z * 0.4 + uz * lo - summit.z,
    );
  };

  const angles = Array.from(
    { length: SAMPLES },
    (_, i) => (i / SAMPLES) * Math.PI * 2,
  );
  const outer = angles.map(toFoot);
  // A cone that rounds off at the top: terraces close together up the
  // slopes, so the village climbs
  const shareOf = (k: number) => ((k - 1) / Math.max(1, levels - 1)) ** 0.92;
  const radii: number[][] = [];
  for (let k = 1; k <= levels; k++) {
    const share = shareOf(k);
    const phases = [rand(), rand(), rand(), rand()].map((p) => p * Math.PI * 2);
    const amplitude = 0.9 * (1 - share * 0.6);
    radii.push(
      angles.map((angle, i) => {
        const base = outer[i] + (topRadius - outer[i]) * share;
        const wobble =
          0.45 * Math.sin(2 * angle + phases[0]) +
          0.3 * Math.sin(3 * angle + phases[1]) +
          0.16 * Math.sin(5 * angle + phases[2]) +
          0.09 * Math.sin(7 * angle + phases[3]);
        return k === levels
          ? Math.max(topRadius, topRadius + 0.3 * wobble)
          : base + amplitude * wobble;
      }),
    );
  }

  const radiusAt = (k: number, angle: number) => {
    const row = radii[k - 1];
    const f = ((((angle / (Math.PI * 2)) % 1) + 1) % 1) * SAMPLES;
    const i = Math.floor(f) % SAMPLES;
    const j = (i + 1) % SAMPLES;
    const t = f - Math.floor(f);
    return row[i] * (1 - t) + row[j] * t;
  };
  const levelAt = (x: number, z: number) => {
    const dx = x - summit.x;
    const dz = z - summit.z;
    const angle = Math.atan2(dz, dx);
    const distance = Math.hypot(dx, dz);
    for (let k = levels; k >= 1; k--) {
      if (distance < radiusAt(k, angle)) {
        return k;
      }
    }
    return 0;
  };

  // Each flat square keeps the level at its middle; the terraces above it
  // bend round it (a soft notch, so the curve stays smooth)
  const flatLevels = flats.map((rect) =>
    levelAt((rect.x0 + rect.x1) / 2, (rect.z0 + rect.z1) / 2),
  );
  flats.forEach((rect, f) => {
    const limit = angles.map((angle) =>
      entry(summit, angle, {
        x0: rect.x0 - 0.45,
        x1: rect.x1 + 0.45,
        z0: rect.z0 - 0.45,
        z1: rect.z1 + 0.45,
      }),
    );
    const soft = limit.map((_, i) => {
      let best = Number.POSITIVE_INFINITY;
      for (let j = -3; j <= 3; j++) {
        best = Math.min(
          best,
          limit[(i + j + SAMPLES) % SAMPLES] + Math.abs(j) * 0.6,
        );
      }
      return best;
    });
    for (let k = flatLevels[f] + 1; k <= levels; k++) {
      radii[k - 1] = radii[k - 1].map((r, i) => Math.min(r, soft[i]));
    }
  });
  // Terraces nest, each at least a little inside the one below
  for (let k = 2; k <= levels; k++) {
    radii[k - 1] = radii[k - 1].map((r, i) =>
      Math.max(0.4, Math.min(r, radii[k - 2][i] - 0.55)),
    );
  }

  const platforms: { rect: Rect; top: number }[] = [];
  const terraceHeight = (x: number, z: number) => levelAt(x, z) * step;
  const heightAt = (x: number, z: number) => {
    for (const platform of platforms) {
      const { rect } = platform;
      if (x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1) {
        return platform.top;
      }
    }
    return terraceHeight(x, z);
  };
  const sampleIn = (rect: Rect, pick: (a: number, b: number) => number) => {
    let value = Number.NaN;
    const nx = Math.max(2, Math.ceil((rect.x1 - rect.x0) / 0.2));
    const nz = Math.max(2, Math.ceil((rect.z1 - rect.z0) / 0.2));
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

  // The terraces: a snowy top and a stone wall each
  for (let k = 1; k <= levels; k++) {
    const points = angles.map((angle, i) => {
      const r = radii[k - 1][i];
      return new THREE.Vector2(
        summit.x + Math.cos(angle) * r,
        summit.z + Math.sin(angle) * r,
      );
    });
    const y = k * step;
    const shape = new THREE.Shape(
      points.map((p) => new THREE.Vector2(p.x, -p.y)),
    );
    const cap = new THREE.Mesh(
      new THREE.ShapeGeometry(shape, 1),
      kit.snowGround,
    );
    cap.geometry.rotateX(-Math.PI / 2);
    cap.position.y = y;
    cap.receiveShadow = true;
    group.add(cap);
    const wall = new THREE.Mesh(
      terraceWall(points, y - step - 0.02, y),
      kit.terraceStone,
    );
    wall.castShadow = true;
    wall.receiveShadow = true;
    // Upright: a ray straight down never meets it (tests skip it)
    wall.userData.upright = true;
    group.add(wall);
  }

  const radius = foot;

  function addPlatform(rect: Rect, ground: number): number {
    const top = ground + PLATFORM_RAISE;
    const w = rect.x1 - rect.x0;
    const d = rect.z1 - rect.z0;
    const bottom = Math.max(0, sampleIn(rect, Math.min) - 0.05);
    const height = top - bottom;
    const geometry = new THREE.BoxGeometry(w, height, d);
    worldUVs(geometry, { w, h: height, d }, { u: 0.7, v: 0.7 });
    // Dressed stone, coursed like the terrace walls
    const block = new THREE.Mesh(geometry, [
      kit.ashlar,
      kit.ashlar,
      kit.snow,
      kit.snow,
      kit.ashlar,
      kit.ashlar,
    ]);
    block.position.set(
      (rect.x0 + rect.x1) / 2,
      bottom + height / 2,
      (rect.z0 + rect.z1) / 2,
    );
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
    platforms.push({ rect, top });
    return top;
  }

  const flatTops = flats.map((rect, f) =>
    addPlatform(rect, Math.max(flatLevels[f] * step, sampleIn(rect, Math.max))),
  );

  return {
    flatTops,
    object: group,
    heightAt,
    maxIn: (rect) => sampleIn(rect, Math.max),
    minIn: (rect) => sampleIn(rect, Math.min),
    levels,
    radius,
    radiusAt,
    step,
    summit,
    top: levels * step,
  };
}

/** How far along a ray from `from` at `angle` it enters `rect` (∞ if never). */
function entry(
  from: { x: number; z: number },
  angle: number,
  rect: Rect,
): number {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  let near = 0;
  let far = Number.POSITIVE_INFINITY;
  for (const [o, d, lo, hi] of [
    [from.x, dx, rect.x0, rect.x1],
    [from.z, dz, rect.z0, rect.z1],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) {
        return Number.POSITIVE_INFINITY;
      }
      continue;
    }
    const a = (lo - o) / d;
    const b = (hi - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Number.POSITIVE_INFINITY;
}

/** An upright wall along a closed curve, from `bottom` to `top`, facing out. */
function terraceWall(
  points: THREE.Vector2[],
  bottom: number,
  top: number,
): THREE.BufferGeometry {
  const count = points.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let along = 0;
  for (let i = 0; i <= count; i++) {
    const p = points[i % count];
    const prev = points[(i - 1 + count) % count];
    const next = points[(i + 1) % count];
    if (i > 0) {
      along += p.distanceTo(prev);
    }
    // Outward: the tangent turned a quarter (the curve runs anticlockwise
    // seen from above, x to z)
    const tx = next.x - prev.x;
    const tz = next.y - prev.y;
    const length = Math.hypot(tx, tz) || 1;
    const nx = tz / length;
    const nz = -tx / length;
    for (const y of [bottom, top]) {
      positions.push(p.x, y, p.y);
      normals.push(nx, 0, nz);
      uvs.push(along / 1.6, y === top ? 1 : 0);
    }
  }
  for (let i = 0; i < count; i++) {
    const b0 = i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    index.push(b0, t0, t1, b0, t1, b1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

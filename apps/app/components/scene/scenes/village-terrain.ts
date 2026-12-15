import * as THREE from "three";
import { worldUVs } from "./parts";
import type { VillageKit } from "./village-kit";

/**
 * The Hill village's ground: a soft, round hill of snowy terraces. Each
 * terrace is a flat top that falls to the one below in a bank of snow,
 * held at its foot by a low upright stone lip; from straight above it is
 * all snow, so only the parts on it make the code. The terraces follow a
 * bell: broad and gentle at the foot, closer and rounder near the summit,
 * their edges smooth wandering curves, so at an angle nothing lines up
 * with the code's grid. The courtyards and the garden sit on snowy
 * platforms of their own, at the hill's level where they stand.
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
/** How far out a terrace's snow bank runs, and the stone lip at its foot. */
const BANK = 0.62;
const LIP = 0.16;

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
  // A bell: terrace k's edge is where a gaussian hill reaches k steps, so
  // the terraces are broad and gentle at the foot and the summit is round
  const shareOf = (k: number) =>
    1 - Math.sqrt(Math.log(levels / k) / Math.log(levels));
  const radii: number[][] = [];
  for (let k = 1; k <= levels; k++) {
    const share = shareOf(k);
    const phases = [rand(), rand(), rand(), rand()].map((p) => p * Math.PI * 2);
    const amplitude = 0.8 * (1 - share * 0.7);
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
      radii[k - 1] = radii[k - 1].map((r, i) => Math.min(r, soft[i] - BANK));
    }
  });
  // Terraces nest, each with room for its bank inside the one below
  for (let k = 2; k <= levels; k++) {
    radii[k - 1] = radii[k - 1].map((r, i) =>
      Math.max(0.4, Math.min(r, radii[k - 2][i] - BANK - 0.4)),
    );
  }

  const platforms: { rect: Rect; top: number }[] = [];
  /** The ground: flat on a terrace, rounding down its bank to the lip. */
  const terraceHeight = (x: number, z: number) => {
    const dx = x - summit.x;
    const dz = z - summit.z;
    const angle = Math.atan2(dz, dx);
    const distance = Math.hypot(dx, dz);
    for (let k = levels; k >= 1; k--) {
      const r = radiusAt(k, angle);
      if (distance < r) {
        return k * step;
      }
      if (distance < r + BANK) {
        const fall = (1 - Math.cos(((distance - r) / BANK) * Math.PI)) / 2;
        return k * step - fall * (step - LIP);
      }
    }
    return 0;
  };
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
    // The bank: snow falling from the terrace's edge to the lip below
    const bank = new THREE.Mesh(
      snowBank(points, summit, y, step - LIP),
      kit.snowGround,
    );
    // No shadows to or from a bank: with the light overhead (the code
    // facing you) the soft shadow map drew grey rings round the hill along
    // the banks' feet, across the light modules
    bank.castShadow = false;
    bank.receiveShadow = false;
    group.add(bank);
    // The lip: a low course of stone at the bank's foot (upright, so a ray
    // straight down never meets it; the tests skip it)
    const foot = points.map((p) => {
      const dx = p.x - summit.x;
      const dz = p.y - summit.z;
      const d = Math.hypot(dx, dz) || 1;
      return new THREE.Vector2(p.x + (dx / d) * BANK, p.y + (dz / d) * BANK);
    });
    const lip = new THREE.Mesh(
      terraceWall(foot, y - step - 0.02, y - step + LIP),
      kit.stone,
    );
    lip.castShadow = true;
    lip.receiveShadow = true;
    lip.userData.upright = true;
    group.add(lip);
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
    // Banked snow all round, the top snow too
    const block = new THREE.Mesh(geometry, [
      kit.snowSide,
      kit.snowSide,
      kit.snow,
      kit.snow,
      kit.snowSide,
      kit.snowSide,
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

/**
 * A terrace's bank: a band from the terrace's edge (`points`, at `top`)
 * out by BANK from the summit and down by `drop`, in a few rings so it
 * rounds over at the crest and eases out at the foot.
 */
function snowBank(
  points: THREE.Vector2[],
  summit: { x: number; z: number },
  top: number,
  drop: number,
): THREE.BufferGeometry {
  const rings = 5;
  const count = points.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const fall = (1 - Math.cos(t * Math.PI)) / 2;
    for (let i = 0; i <= count; i++) {
      const p = points[i % count];
      const dx = p.x - summit.x;
      const dz = p.y - summit.z;
      const d = Math.hypot(dx, dz) || 1;
      const x = p.x + (dx / d) * BANK * t;
      const z = p.y + (dz / d) * BANK * t;
      positions.push(x, top - fall * drop, z);
      // World units, like the terrace caps, so the drifts run on
      uvs.push(x, -z);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < count; i++) {
      const a = j * (count + 1) + i;
      const b = a + count + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // Lit almost like the flat snow: from straight above, a bank must not
  // read as a grey ring across the light modules (its shape still shows at
  // an angle through its shadows and silhouette)
  const normal = geometry.attributes.normal;
  for (let i = 0; i < normal.count; i++) {
    const x = normal.getX(i) * 0.25;
    const y = normal.getY(i) * 0.25 + 0.75;
    const z = normal.getZ(i) * 0.25;
    const length = Math.hypot(x, y, z) || 1;
    normal.setXYZ(i, x / length, y / length, z / length);
  }
  return geometry;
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

import * as THREE from "three";

/**
 * The cake's decorations, one module each, so that from the side the tier
 * tops read as a lush, decorated surface at many heights rather than a
 * flat print. Every piece stays inside its own module (within 0.42 of its
 * middle), so from straight above a dark module's top is still all dark and
 * a light one's all light: dark pieces on dark modules (berry piles,
 * macaron stacks, standing shards, truffle pyramids, ganache rosettes,
 * crossed chocolate sticks), light ones on light modules (cream rosettes,
 * meringue kisses, pearl clusters, piped swirls).
 */

export interface PieceKit {
  /** Dark chocolate and glaze tones (lightness at most 0.3) */
  darks: THREE.Material[];
  /** The icing: cream rosettes and swirls */
  icing: THREE.Material;
  pearl: THREE.Material;
  /** Pale sugar tones (light), for meringues */
  sugars: THREE.Material[];
}

const pick = <T>(list: readonly T[], rand: () => number): T =>
  list[Math.floor(rand() * list.length)];

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.castShadow = true;
  object.receiveShadow = true;
  return object;
};

/** A piped rosette: rings narrowing upward and a tip, `r` across, standing on y = 0. */
function rosette(
  r: number,
  rings: number,
  material: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  let y = 0;
  for (let k = 0; k < rings; k++) {
    const share = 1 - k / (rings + 0.6);
    const tube = r * 0.32 * (0.85 + share * 0.3);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r * share - tube, tube, 8, 18),
      material,
    );
    ring.rotation.x = Math.PI / 2;
    y += tube * (k === 0 ? 1 : 1.35);
    ring.position.y = y;
    group.add(cast(ring));
  }
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(r * 0.24, r * 0.55, 10),
    material,
  );
  tip.position.y = y + r * 0.3;
  group.add(cast(tip));
  return group;
}

/** A meringue kiss: a teardrop on a lathe, `r` across at its foot, `h` tall. */
function kiss(r: number, h: number, material: THREE.Material): THREE.Mesh {
  const points: THREE.Vector2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Full at the foot, drawing in to a soft point
    const width = r * Math.sin((1 - t) * Math.PI * 0.5) ** 0.8 * (1 - 0.15 * t);
    points.push(new THREE.Vector2(Math.max(0.001, width), t * h));
  }
  return cast(new THREE.Mesh(new THREE.LatheGeometry(points, 16), material));
}

/** A dark macaron: two shells and a filling, `r` across. */
function darkMacaron(
  r: number,
  shell: THREE.Material,
  fill: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const lower = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 0.93, r * 0.36, 18),
    shell,
  );
  lower.position.y = r * 0.18;
  group.add(cast(lower));
  const filling = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.9, r * 0.9, r * 0.16, 18),
    fill,
  );
  filling.position.y = r * 0.44;
  group.add(filling);
  const upper = new THREE.Mesh(
    new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    shell,
  );
  upper.scale.set(1, 0.38, 1);
  upper.position.y = r * 0.52;
  group.add(cast(upper));
  return group;
}

/**
 * A dark decoration on the module whose middle is (x, z), standing on y.
 * About one in ten modules stays plain, glossy glaze.
 */
export function darkPiece(
  kit: PieceKit,
  rand: () => number,
  x: number,
  z: number,
  y: number,
): THREE.Object3D | null {
  const roll = rand();
  const group = new THREE.Group();
  if (roll < 0.05) {
    return null;
  }
  if (roll < 0.28) {
    // A pile of berries: a ring of five, two on top
    const turn = rand() * Math.PI * 2;
    for (let k = 0; k < 5; k++) {
      const r = 0.12 + rand() * 0.03;
      const a = turn + (k / 5) * Math.PI * 2;
      const berry = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 1),
        pick(kit.darks, rand),
      );
      berry.position.set(Math.cos(a) * 0.2, r, Math.sin(a) * 0.2);
      group.add(cast(berry));
    }
    for (let k = 0; k < 2; k++) {
      const r = 0.12 + rand() * 0.03;
      const berry = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 1),
        pick(kit.darks, rand),
      );
      berry.position.set(
        (k - 0.5) * 0.14,
        0.24 + r * 0.6 + k * 0.1,
        (rand() - 0.5) * 0.08,
      );
      group.add(cast(berry));
    }
  } else if (roll < 0.44) {
    // A stack of two to five dark macarons, each turned a little
    const count = 2 + Math.floor(rand() * 4);
    const shell = pick(kit.darks, rand);
    for (let k = 0; k < count; k++) {
      const m = darkMacaron(0.33, shell, kit.darks[0]);
      m.position.set((rand() - 0.5) * 0.05, k * 0.3, (rand() - 0.5) * 0.05);
      m.rotation.set(
        (rand() - 0.5) * 0.12,
        rand() * Math.PI,
        (rand() - 0.5) * 0.12,
      );
      group.add(m);
    }
  } else if (roll < 0.6) {
    // Shards of chocolate standing at angles
    const count = 2 + Math.floor(rand() * 2);
    for (let k = 0; k < count; k++) {
      const h = 0.55 + rand() * 0.55;
      const shard = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, h, 0.045),
        pick(kit.darks, rand),
      );
      shard.position.set(
        (rand() - 0.5) * 0.12,
        h * 0.42,
        (rand() - 0.5) * 0.12,
      );
      shard.rotation.set(
        (rand() - 0.5) * 0.3,
        rand() * Math.PI,
        (rand() < 0.5 ? -1 : 1) * (0.15 + rand() * 0.2),
      );
      group.add(cast(shard));
    }
  } else if (roll < 0.74) {
    // A pyramid of truffles: four, and one on top
    const material = pick(kit.darks, rand);
    for (const [dx, dz] of [
      [-0.15, -0.15],
      [0.15, -0.15],
      [-0.15, 0.15],
      [0.15, 0.15],
    ]) {
      const truffle = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 9),
        material,
      );
      truffle.position.set(dx, 0.15, dz);
      group.add(cast(truffle));
    }
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 9),
      pick(kit.darks, rand),
    );
    crown.position.y = 0.38;
    group.add(cast(crown));
  } else if (roll < 0.88) {
    // A glossy rosette of ganache
    group.add(
      rosette(
        0.3 + rand() * 0.06,
        3 + Math.floor(rand() * 2),
        pick(kit.darks, rand),
      ),
    );
  } else {
    // Chocolate sticks, crossed in a little stack
    const layers = 3 + Math.floor(rand() * 3);
    const turn = rand() * Math.PI;
    for (let k = 0; k < layers; k++) {
      for (const side of [-1, 1]) {
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.62, 8),
          pick(kit.darks, rand),
        );
        stick.rotation.set(0, turn + (k % 2) * (Math.PI / 2), Math.PI / 2);
        const along = turn + (k % 2) * (Math.PI / 2) + Math.PI / 2;
        stick.position.set(
          Math.cos(along) * side * 0.12,
          0.05 + k * 0.1,
          Math.sin(along) * side * 0.12,
        );
        group.add(cast(stick));
      }
    }
  }
  // Each its own height: from the side the tops overlap at many levels
  group.scale.y = 0.9 + rand() * 0.8;
  group.position.set(x, y, z);
  return group;
}

/**
 * A light decoration on the module whose middle is (x, z), standing on y.
 * About a third stay plain icing.
 */
export function lightPiece(
  kit: PieceKit,
  rand: () => number,
  x: number,
  z: number,
  y: number,
): THREE.Object3D | null {
  const roll = rand();
  if (roll < 0.15) {
    return null;
  }
  const group = new THREE.Group();
  if (roll < 0.45) {
    // A rosette of cream or pale sugar
    const cream = rand() < 0.5 ? kit.icing : pick(kit.sugars, rand);
    group.add(rosette(0.27 + rand() * 0.06, 3 + Math.floor(rand() * 2), cream));
  } else if (roll < 0.72) {
    // A meringue kiss, pale and tall
    group.add(kiss(0.27, 0.5 + rand() * 0.35, pick(kit.sugars, rand)));
  } else if (roll < 0.9) {
    // A cluster of pearls, a few stacked
    const count = 4 + Math.floor(rand() * 4);
    for (let k = 0; k < count; k++) {
      const r = 0.07 + rand() * 0.03;
      const a = rand() * Math.PI * 2;
      const d = rand() * 0.24;
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(r, 10, 8),
        kit.pearl,
      );
      bead.position.set(
        Math.cos(a) * d,
        r + Math.floor(k / 3) * 0.13,
        Math.sin(a) * d,
      );
      group.add(bead);
    }
  } else {
    // A tall piped swirl
    group.add(
      rosette(0.24, 5, rand() < 0.5 ? kit.icing : pick(kit.sugars, rand)),
    );
  }
  group.scale.y = 1 + rand() * 0.6;
  group.position.set(x, y, z);
  return group;
}

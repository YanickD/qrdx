import * as THREE from "three";
import { BAND, quietHalf, tileHalf } from "./tile";
import { squareLoop } from "./village-frames";

/**
 * The Flower dome's three frames, each filling the band past the quiet
 * zone: a border strewn with petals and posies, a trellis of climbing
 * roses, or a clipped box hedge with topiary at the corners.
 */

export interface FlowerFrameContext {
  deep: THREE.Material[];
  frame: THREE.Group;
  gold: THREE.Material;
  leafGreen: THREE.Material;
  pale: THREE.Material[];
  rand: () => number;
  size: number;
  stone: THREE.Material;
}

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/** A round posy: a few florets on a leafy mound, `r` across. */
function posy(
  r: number,
  rand: () => number,
  ctx: FlowerFrameContext,
): THREE.Group {
  const group = new THREE.Group();
  const mound = new THREE.Mesh(
    new THREE.IcosahedronGeometry(r, 1),
    ctx.leafGreen,
  );
  mound.scale.set(1, 0.55, 1);
  mound.position.y = r * 0.4;
  group.add(mound);
  const colours = rand() < 0.5 ? ctx.deep : ctx.pale;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + rand();
    const d = k === 0 ? 0 : r * 0.55;
    const floret = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r * 0.32, 0),
      colours[k % colours.length],
    );
    floret.position.set(
      Math.cos(a) * d,
      r * (k === 0 ? 0.85 : 0.65),
      Math.sin(a) * d,
    );
    group.add(floret);
  }
  return cast(group);
}

/** Petals strewn all over the band, posies along it, bigger ones at the corners. */
export function framePetals(ctx: FlowerFrameContext) {
  const { frame, rand, size } = ctx;
  const tile = tileHalf(size);
  const inner = quietHalf(size) + 0.25;
  const outer = tile - 0.15;
  const petals = [...ctx.pale, ...ctx.deep];
  for (let i = 0; i < size * 60; i++) {
    const x = (rand() * 2 - 1) * outer;
    const z = (rand() * 2 - 1) * outer;
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m < inner || m > outer) {
      continue;
    }
    const petal = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 8),
      petals[Math.floor(rand() * petals.length)],
    );
    petal.scale.set(1, 0.55, 1);
    petal.rotation.set(-Math.PI / 2, 0, rand() * Math.PI);
    petal.position.set(x, 0.02 + rand() * 0.02, z);
    frame.add(petal);
  }
  const r = tile - BAND * 0.5;
  squareLoop(r, 1.6).forEach((p) => {
    const corner =
      Math.abs(Math.abs(p.x) - r) < 0.01 && Math.abs(Math.abs(p.y) - r) < 0.01;
    const g = posy(corner ? 0.95 : 0.55 + rand() * 0.15, rand, ctx);
    g.position.set(p.x, 0, p.y);
    frame.add(g);
  });
}

/** A low white trellis round the edge with roses climbing it, an arch over each corner. */
export function frameTrellis(ctx: FlowerFrameContext) {
  const { frame, rand, size } = ctx;
  const tile = tileHalf(size);
  const r = tile - BAND * 0.45;
  const wood = new THREE.MeshStandardMaterial({
    color: 0xf4_f0_e8,
    roughness: 0.7,
  });
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    const length = r * 2;
    // Two rails and crossed slats
    for (const y of [0.25, 1.15]) {
      side.add(
        cast(
          new THREE.Mesh(new THREE.BoxGeometry(length, 0.08, 0.12), wood)
            .translateY(y)
            .translateZ(r),
        ),
      );
    }
    for (let x = -length / 2; x < length / 2; x += 0.5) {
      for (const lean of [-0.7, 0.7]) {
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 1.3, 0.05),
          wood,
        );
        slat.rotation.z = lean;
        slat.position.set(x + 0.25, 0.7, r);
        side.add(slat);
      }
    }
    // Climbing roses along it
    for (let x = -length / 2 + 0.4; x < length / 2; x += 0.55 + rand() * 0.4) {
      const leaf = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.28, 0),
        ctx.leafGreen,
      );
      leaf.position.set(x, 0.4 + rand() * 0.8, r + (rand() - 0.5) * 0.3);
      side.add(leaf);
      const rose = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.17, 1),
        (rand() < 0.6 ? ctx.deep : ctx.pale)[Math.floor(rand() * 4)],
      );
      rose.position.set(
        x + 0.1,
        leaf.position.y + 0.2,
        r + (rand() - 0.5) * 0.3,
      );
      side.add(rose);
    }
    frame.add(side);
  }
  // A rose arch over each corner
  for (const [x, z] of [
    [r, r],
    [-r, r],
    [r, -r],
    [-r, -r],
  ]) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.07, 6, 18, Math.PI),
      wood,
    );
    arch.position.set(x, 0, z);
    arch.rotation.y = Math.atan2(x, z) + Math.PI / 4;
    frame.add(cast(arch));
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * Math.PI;
      const rose = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.2, 1),
        ctx.deep[k % ctx.deep.length],
      );
      const local = new THREE.Vector3(
        Math.cos(a) * 0.9,
        Math.sin(a) * 0.9,
        0,
      ).applyAxisAngle(new THREE.Vector3(0, 1, 0), arch.rotation.y);
      rose.position.set(x + local.x, local.y, z + local.z);
      frame.add(rose);
    }
  }
}

/** A clipped box hedge round the edge, topiary balls on its corners, white flowers along its foot. */
export function frameHedge(ctx: FlowerFrameContext) {
  const { frame, rand, size } = ctx;
  const tile = tileHalf(size);
  const r = tile - BAND * 0.42;
  const thick = 1.3;
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    const hedge = new THREE.Mesh(
      new THREE.BoxGeometry(r * 2, 0.9, thick),
      ctx.leafGreen,
    );
    hedge.position.set(0, 0.45, r);
    side.add(cast(hedge));
    // Its top clipped round
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(
        thick / 2,
        thick / 2,
        r * 2,
        10,
        1,
        false,
        0,
        Math.PI,
      ),
      ctx.leafGreen,
    );
    crown.rotation.set(0, 0, Math.PI / 2);
    crown.scale.set(0.35, 1, 1);
    crown.position.set(0, 0.9, r);
    side.add(cast(crown));
    for (let x = -r + 0.3; x < r; x += 0.45) {
      const f = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.1, 0),
        ctx.pale[Math.floor(rand() * ctx.pale.length)],
      );
      f.position.set(x, 0.12, r - thick / 2 - 0.15);
      side.add(f);
    }
    frame.add(side);
  }
  for (const [x, z] of [
    [r, r],
    [-r, r],
    [r, -r],
    [-r, -r],
  ]) {
    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.85, 2),
      ctx.leafGreen,
    );
    ball.position.set(x, 1.55, z);
    frame.add(cast(ball));
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.6, 0.8, 16),
      ctx.stone,
    );
    pot.position.set(x, 0.4, z);
    frame.add(cast(pot));
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.06, 6, 20),
      ctx.gold,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(x, 0.8, z);
    frame.add(rim);
  }
}

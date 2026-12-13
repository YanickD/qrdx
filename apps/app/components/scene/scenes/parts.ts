import * as THREE from "three";
import type { Block } from "../partition";

/** A block's footprint in the world: one unit per module, code centred. */
export function footprint(block: Block, size: number) {
  const x0 = block.x - size / 2;
  const z0 = block.y - size / 2;
  return {
    cx: x0 + block.w / 2,
    cz: z0 + block.h / 2,
    w: block.w,
    d: block.h,
  };
}

/**
 * A gable roof over a `width` × `depth` footprint, ridge along x, eaves at
 * y = 0. Group 0 is the two slopes, group 1 the gable ends.
 */
export function gableRoof(
  width: number,
  depth: number,
  height: number
): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const fl = [-w, 0, d];
  const fr = [w, 0, d];
  const bl = [-w, 0, -d];
  const br = [w, 0, -d];
  const rl = [-w, height, 0];
  const rr = [w, height, 0];
  const slopes = [fl, fr, rr, fl, rr, rl, br, bl, rl, br, rl, rr];
  const gables = [bl, fl, rl, fr, br, rr];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([...slopes, ...gables].flat(), 3)
  );
  geometry.addGroup(0, slopes.length, 0);
  geometry.addGroup(slopes.length, gables.length, 1);
  geometry.computeVertexNormals();
  return geometry;
}

/** A small window or door: a thin box standing off a wall. */
export function pane(
  width: number,
  height: number,
  material: THREE.Material
): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.02), material);
}

/**
 * Sets a box's side UVs to world units × `density`, so one repeating
 * texture lays the same window grid on boxes of any size. The top and
 * bottom keep 0–1.
 */
export function worldUVs(
  geometry: THREE.BoxGeometry,
  { w, h, d }: { w: number; h: number; d: number },
  density: { u: number; v: number }
) {
  const uv = geometry.attributes.uv;
  // BoxGeometry faces: +x, -x, +y, -y, +z, -z, four vertices each
  const sides: [number, number][] = [
    [0, d],
    [1, d],
    [4, w],
    [5, w],
  ];
  for (const [face, across] of sides) {
    for (let i = 0; i < 4; i++) {
      const index = face * 4 + i;
      uv.setXY(
        index,
        uv.getX(index) * across * density.u,
        uv.getY(index) * h * density.v
      );
    }
  }
  uv.needsUpdate = true;
}

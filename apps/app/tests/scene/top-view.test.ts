import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";

// The scenes paint textures on canvases; in node a blank canvas will do,
// since this test only casts rays at the geometry.
beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

/** Lightness (0–1) of a material's base colour, as a camera would see it. */
function lightness(material: THREE.Material): number {
  const color = (material as THREE.MeshStandardMaterial).color;
  const c = color.clone().convertLinearToSRGB();
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

function shown(object: THREE.Object3D | null): boolean {
  for (let o = object; o; o = o.parent) {
    if (!o.visible) {
      return false;
    }
  }
  return true;
}

const LINKS = [
  "https://qrdx.dev",
  "https://qrdx.dev/scan?ref=card&utm_source=social&utm_medium=share&lang=en",
];
// Inside each module, away from its edges (parts keep hairline gaps there;
// the stage's dark bed fills them)
const SAMPLES = [0.25, 0.5, 0.75];

describe("each scene seen from straight above, as it faces you", () => {
  for (const [id, scene] of Object.entries(SCENES)) {
    for (const link of LINKS) {
      it(`${id}: dark tops on every dark module, nothing dark on a light one (${link.length} chars)`, () => {
        const { dark, size } = getSceneMatrix(link);
        const rand = createRandom(seedFrom(`${id}:${link}`));
        const blocks = partitionDark(dark, scene.limits, rand);
        const group = scene.build({ blocks, dark, rand, size });
        group.userData.onTurn?.(1);
        group.updateMatrixWorld(true);
        const raycaster = new THREE.Raycaster();
        const down = new THREE.Vector3(0, -1, 0);
        const problems: string[] = [];
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            for (const sy of SAMPLES) {
              for (const sx of SAMPLES) {
                raycaster.set(
                  new THREE.Vector3(x - size / 2 + sx, 100, y - size / 2 + sy),
                  down,
                );
                const hit = raycaster
                  .intersectObject(group, true)
                  .find((h) => shown(h.object));
                const mesh = hit?.object as THREE.Mesh | undefined;
                const material = mesh
                  ? Array.isArray(mesh.material)
                    ? mesh.material[hit?.face?.materialIndex ?? 0]
                    : mesh.material
                  : undefined;
                const value = material ? lightness(material) : null;
                const centre = sx === 0.5 && sy === 0.5;
                if (dark[y][x]) {
                  // The module's middle must be a part, and dark
                  if (centre && value === null) {
                    problems.push(`no part on dark (${x},${y})`);
                  }
                  if (value !== null && value > 0.32) {
                    problems.push(
                      `light top ${value.toFixed(2)} on dark (${x},${y})`,
                    );
                  }
                } else if (value !== null && value < 0.75) {
                  problems.push(
                    `part ${value.toFixed(2)} on light (${x},${y})`,
                  );
                }
              }
            }
          }
        }
        expect(problems).toEqual([]);
      });
    }
  }
});

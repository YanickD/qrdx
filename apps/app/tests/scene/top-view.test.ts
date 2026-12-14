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

/** Drawn at all: the object and its parents visible, and the material too. */
function shown(hit: THREE.Intersection): boolean {
  for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
    if (!o.visible) {
      return false;
    }
  }
  const material = materialOf(hit);
  // Faded parts (snow that melts as the scene faces you) count as gone
  return (
    !material ||
    (material.visible && !(material.transparent && material.opacity < 0.5))
  );
}

function materialOf(hit: THREE.Intersection): THREE.Material | undefined {
  const mesh = hit.object as THREE.Mesh;
  return Array.isArray(mesh.material)
    ? mesh.material[hit.face?.materialIndex ?? 0]
    : mesh.material;
}

/**
 * The objects a ray cast straight down can hit, grouped by the module their
 * bounding box covers. A downward ray inside a module can only hit objects
 * whose box covers that module, so casting at that module's group finds the
 * same hits as casting at the whole scene, much faster.
 */
function objectsByModule(
  group: THREE.Object3D,
  size: number,
): THREE.Object3D[][][] {
  const cells: THREE.Object3D[][][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => []),
  );
  const box = new THREE.Box3();
  const clamp = (value: number) =>
    Math.min(size - 1, Math.max(0, Math.floor(value + size / 2)));
  group.traverse((object) => {
    if (
      object === group ||
      object.type === "Group" ||
      object.type === "Object3D" ||
      // Upright walls: a ray straight down never meets them; the base's
      // rim and plinth lie wholly outside the code and its quiet zone
      object.userData.upright ||
      object.userData.offCode
    ) {
      return;
    }
    // Only this object's own geometry: its children get their own entries.
    box.makeEmpty();
    const geometry = (object as THREE.Mesh).geometry;
    if (geometry) {
      geometry.computeBoundingBox();
      if (geometry.boundingBox) {
        box.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld);
      }
    }
    if (box.isEmpty()) {
      box.set(
        new THREE.Vector3(-size, -Infinity, -size),
        new THREE.Vector3(size, Infinity, size),
      );
    }
    const eps = 1e-6;
    for (let y = clamp(box.min.z - eps); y <= clamp(box.max.z + eps); y++) {
      for (let x = clamp(box.min.x - eps); x <= clamp(box.max.x + eps); x++) {
        cells[y][x].push(object);
      }
    }
  });
  return cells;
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
        const cells = objectsByModule(group, size);
        const problems: string[] = [];
        /** The dark tops' lightness, and any that aren't a cool slate */
        const darkTops: number[] = [];
        const warm = new Set<string>();
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            for (const sy of SAMPLES) {
              for (const sx of SAMPLES) {
                raycaster.set(
                  new THREE.Vector3(x - size / 2 + sx, 100, y - size / 2 + sy),
                  down,
                );
                const hit = raycaster
                  .intersectObjects(cells[y][x], false)
                  .find(shown);
                const material = hit ? materialOf(hit) : undefined;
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
                  if (value !== null && material) {
                    darkTops.push(value);
                    const { r, b } = (material as THREE.MeshStandardMaterial)
                      .color;
                    if (b < r) {
                      warm.add(`#${(material as THREE.MeshStandardMaterial).color.getHexString()}`);
                    }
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
        // One deep slate family from above: cool, and close in tone
        expect([...warm]).toEqual([]);
        expect(Math.max(...darkTops) - Math.min(...darkTops)).toBeLessThan(
          0.06,
        );
      });
    }
  }
});

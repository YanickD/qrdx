import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HERO_CHOICES, PLAIN_HEROES } from "@/components/scene/catalog";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import {
  PIXEL_PALETTES,
  pixelPicture,
} from "@/components/scene/scenes/pixel-kit";

// The scenes paint textures on canvases; in node a blank canvas will do.
beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const LINKS = [
  "https://qrdx.dev",
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];

const lightness = (hex: number) =>
  (0.299 * ((hex >> 16) & 0xff) +
    0.587 * ((hex >> 8) & 0xff) +
    0.114 * (hex & 0xff)) /
  255;

describe("the picture-first scenes", () => {
  it("offer one light and nothing in the air", () => {
    for (const id of PLAIN_HEROES) {
      expect(SCENES[id].hero?.calm).toBe(true);
      expect(HERO_CHOICES[id].defaults.light).toBe("day");
      expect(HERO_CHOICES[id].defaults.sky).toBe("none");
    }
  });

  it("draw a picture whose tones are the code: deep on dark modules, pale on light ones, in every palette", () => {
    for (const kind of ["pixel", "fold"] as const) {
      for (const colour of Object.keys(PIXEL_PALETTES)) {
        for (const link of LINKS) {
          const { dark, size } = getSceneMatrix(link);
          const rows = pixelPicture(dark, createRandom(7), kind, colour);
          const hues = new Set<number>();
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const value = lightness(rows[y]?.[x] as number);
              hues.add(rows[y]?.[x] as number);
              if (dark[y]?.[x] ? value > 0.32 : value < 0.78) {
                throw new Error(
                  `${kind} ${colour} (${x},${y}): ${dark[y]?.[x] ? "dark" : "light"} module at ${value.toFixed(2)}`,
                );
              }
            }
          }
          // A picture, not one colour on another
          expect(hues.size).toBeGreaterThan(12);
        }
      }
    }
  });

  for (const id of PLAIN_HEROES) {
    for (const link of LINKS) {
      it(`${id}: every pixel, leaf and bead stays over its own module through the whole turn (${link.length} chars)`, () => {
        const scene = SCENES[id];
        const { dark, size } = getSceneMatrix(link);
        const rand = createRandom(seedFrom(`${id}:${link}`));
        const group = scene.build({
          blocks: partitionDark(dark, scene.limits, rand),
          dark,
          rand,
          size,
          choice: { colour: "mixed", frame: "pixels", light: "day" },
        });
        const instanced: THREE.InstancedMesh[] = [];
        const single: THREE.Object3D[] = [];
        group.traverse((o) => {
          if ((o as THREE.InstancedMesh).isInstancedMesh) {
            instanced.push(o as THREE.InstancedMesh);
          } else if (o.userData.accent || o.userData.upright) {
            single.push(o);
          }
        });
        expect(instanced.length).toBeGreaterThanOrEqual(4);
        const matrix = new THREE.Matrix4();
        const point = new THREE.Vector3();
        /** Where each part's middle is, as a module (column, row) */
        const homes = () => {
          group.updateMatrixWorld(true);
          const cells: string[] = [];
          for (const mesh of instanced) {
            // A top or a leaf is a unit square from (−0.5, 0) to (0.5, 1); a wall or a border block stands on its middle
            const middle = mesh.userData.decor ? 0.5 : 0;
            for (let i = 0; i < mesh.count; i++) {
              mesh.getMatrixAt(i, matrix);
              point.set(0, middle, 0).applyMatrix4(matrix);
              cells.push(
                `${Math.floor(point.x + size / 2)},${Math.floor(point.z + size / 2)}`,
              );
            }
          }
          for (const o of single) {
            o.getWorldPosition(point);
            cells.push(
              `${Math.floor(point.x + size / 2)},${Math.floor(point.z + size / 2)}`,
            );
          }
          return cells;
        };
        group.userData.onTurn?.(1);
        const faced = homes();
        // Dark tops and leaves stand on dark modules, light ones on light
        let index = 0;
        for (const mesh of instanced) {
          for (let i = 0; i < mesh.count; i++, index++) {
            const role = mesh.userData.cardRole as string | undefined;
            if (!role) continue;
            const [x, y] = (faced[index] as string).split(",").map(Number) as [
              number,
              number,
            ];
            expect(dark[y]?.[x], `${role} part at (${x},${y})`).toBe(
              role === "dark",
            );
          }
        }
        for (const turn of [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9]) {
          group.userData.onTurn?.(turn);
          expect(homes(), `turn ${turn}`).toEqual(faced);
        }
      });
    }
  }
});

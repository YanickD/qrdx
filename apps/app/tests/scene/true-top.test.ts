import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HERO_CHOICES, HERO_IDS } from "@/components/scene/catalog";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import { lightnessOf } from "@/components/scene/scenes/organic-kit";
import { QUIET } from "@/components/scene/scenes/tile";
import {
  BEVEL,
  type CardSet,
  cardFits,
  GROUND_HEIGHT,
  TOP_DARK,
  TOP_PALE,
  topGrid,
} from "@/components/scene/scenes/true-top-kit";

// The true-top rule (scenes with `trueTop`): the turn moves only the camera,
// and from straight above the scene is the code. Every dark module's
// topmost surface is deep, every light module shows the pale floor (or a
// pale raised top) with nothing over it, and the faced view at the start of
// the turn and at its end is the same. The eyes stand clear.

beforeAll(() => {
  // The skins paint on canvases; in node a blank canvas will do, since this
  // test reads geometry and colours (a skin's picture only ever darkens)
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const LINKS = [
  "https://qrdx.dev",
  // The 105-character link the page checks use
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];

/**
 * Where each module is sampled, from its corner: 0.02 from its edges and
 * across it. Parts keep `BEVEL` inside their module's edge; that margin
 * shows the dark bed on a dark module and the floor on a light one, so
 * every sample must read right.
 */
const SAMPLES = [0.02, 0.25, 0.5, 0.75, 0.98];

/** One triangle in world space: corners, their colours, and its skin's picture. */
interface Tri {
  /** Corners: x, y, z three times */
  p: Float64Array;
  /** Colours at the corners (linear: material × instance × vertex): r, g, b three times */
  c: Float64Array;
  map: boolean;
  name: string;
}

function shownMaterial(material: THREE.Material | undefined) {
  return Boolean(
    material?.visible && !(material.transparent && material.opacity < 0.5),
  );
}

function visible(object: THREE.Object3D) {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (!o.visible) return false;
  }
  return true;
}

/** Every drawn triangle of the scene, in world space, with its colours. */
function trianglesOf(group: THREE.Object3D): Tri[] {
  group.updateMatrixWorld(true);
  const out: Tri[] = [];
  const world = new THREE.Matrix4();
  const instance = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const tint = new THREE.Color();
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!(mesh.isMesh && visible(mesh))) return;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute("position");
    const colour = geometry.getAttribute("color");
    const index = geometry.index;
    const count = index ? index.count : position.count;
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    const groups =
      Array.isArray(mesh.material) && geometry.groups.length > 0
        ? geometry.groups
        : [{ start: 0, count, materialIndex: 0 }];
    const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh
      ? (mesh as THREE.InstancedMesh)
      : null;
    const copies = instanced ? instanced.count : 1;
    for (let k = 0; k < copies; k++) {
      world.copy(mesh.matrixWorld);
      tint.setRGB(1, 1, 1);
      if (instanced) {
        instanced.getMatrixAt(k, instance);
        world.multiply(instance);
        if (instanced.instanceColor) {
          tint.fromArray(instanced.instanceColor.array, k * 3);
        }
      }
      for (const part of groups) {
        const material = materials[part.materialIndex ?? 0] as
          | THREE.MeshStandardMaterial
          | undefined;
        if (!shownMaterial(material)) continue;
        const base = material?.color ?? new THREE.Color(1, 1, 1);
        const useVertex = Boolean(colour && material?.vertexColors);
        const end = Math.min(count, part.start + part.count);
        for (let t = part.start; t + 2 < end; t += 3) {
          const p = new Float64Array(9);
          const c = new Float64Array(9);
          for (let j = 0; j < 3; j++) {
            const i = index ? index.getX(t + j) : t + j;
            v.fromBufferAttribute(position, i).applyMatrix4(world);
            p.set([v.x, v.y, v.z], j * 3);
            const r = useVertex ? colour.getX(i) : 1;
            const g = useVertex ? colour.getY(i) : 1;
            const b = useVertex ? colour.getZ(i) : 1;
            c.set(
              [base.r * tint.r * r, base.g * tint.g * g, base.b * tint.b * b],
              j * 3,
            );
          }
          out.push({
            c,
            map: Boolean(material?.map),
            name: mesh.userData.skin ?? mesh.name ?? mesh.type,
            p,
          });
        }
      }
    }
  });
  return out;
}

/** What a ray straight down at (x, z) meets first. */
interface TopHit {
  height: number;
  lightness: number;
  map: boolean;
  name: string;
}

/**
 * A ray caster for rays straight down: triangles bucketed by the modules
 * their plan covers (a vertical face has no plan and never meets one).
 */
function topCaster(tris: readonly Tri[], size: number) {
  const span = size + 2 * QUIET + 4;
  const offset = span / 2;
  const buckets: Tri[][] = Array.from({ length: span * span }, () => []);
  for (const tri of tris) {
    const { p } = tri;
    const area = (p[3] - p[0]) * (p[8] - p[2]) - (p[6] - p[0]) * (p[5] - p[2]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.floor(Math.min(p[0], p[3], p[6]) + offset);
    const x1 = Math.floor(Math.max(p[0], p[3], p[6]) + offset);
    const z0 = Math.floor(Math.min(p[2], p[5], p[8]) + offset);
    const z1 = Math.floor(Math.max(p[2], p[5], p[8]) + offset);
    for (let z = Math.max(0, z0); z <= Math.min(span - 1, z1); z++) {
      for (let x = Math.max(0, x0); x <= Math.min(span - 1, x1); x++) {
        buckets[z * span + x]?.push(tri);
      }
    }
  }
  const colour = new THREE.Color();
  return (x: number, z: number): TopHit | null => {
    const bucket =
      buckets[Math.floor(z + offset) * span + Math.floor(x + offset)] ?? [];
    let best: TopHit | null = null;
    for (const { c, map, name, p } of bucket) {
      const d = (p[5] - p[8]) * (p[0] - p[6]) + (p[6] - p[3]) * (p[2] - p[8]);
      if (Math.abs(d) < 1e-12) continue;
      const w0 = ((p[5] - p[8]) * (x - p[6]) + (p[6] - p[3]) * (z - p[8])) / d;
      const w1 = ((p[8] - p[2]) * (x - p[6]) + (p[0] - p[6]) * (z - p[8])) / d;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
      const height = w0 * p[1] + w1 * p[4] + w2 * p[7];
      if (best && height <= best.height) continue;
      colour.setRGB(
        w0 * c[0] + w1 * c[3] + w2 * c[6],
        w0 * c[1] + w1 * c[4] + w2 * c[7],
        w0 * c[2] + w1 * c[5] + w2 * c[8],
      );
      best = { height, lightness: lightnessOf(colour), map, name };
    }
    return best;
  };
}

/**
 * Straight down at every module (`SAMPLES` across it): a dark module's
 * topmost surface no lighter than `TOP_DARK`, a light module's at least
 * `TOP_PALE` and unpainted (a picture would speckle the floor). Returns
 * what each sample saw, to compare two moments of the turn.
 */
function moduleTops(
  down: (x: number, z: number) => TopHit | null,
  dark: readonly (readonly boolean[])[],
  colour: string,
  say: (text: string) => void,
): string[] {
  const size = dark.length;
  const half = size / 2;
  const seen: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isDark = dark[y]?.[x] === true;
      for (const sz of SAMPLES) {
        for (const sx of SAMPLES) {
          const hit = down(x - half + sx, y - half + sz);
          const at = `${colour} (${x},${y}) +${sx},${sz}`;
          if (!hit) {
            say(`nothing under ${at}`);
            continue;
          }
          seen.push(`${hit.lightness.toFixed(4)}:${hit.height.toFixed(3)}`);
          if (isDark && hit.lightness > TOP_DARK + 0.005) {
            say(
              `light top ${hit.lightness.toFixed(2)} (${hit.name}) on dark ${at}`,
            );
          }
          if (!isDark && (hit.lightness < TOP_PALE || hit.map)) {
            say(
              `${hit.map ? "a painted" : "a dark"} ${hit.lightness.toFixed(2)} (${hit.name}) on light ${at}`,
            );
          }
        }
      }
    }
  }
  return seen;
}

/** Whether a ray from `from` along `dir` meets a triangle before `far`, outside `skip` (an eye's box). */
function blocked(
  tris: readonly Tri[],
  from: THREE.Vector3,
  dir: THREE.Vector3,
  skip: { x0: number; x1: number; z0: number; z1: number },
): string | null {
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const h = new THREE.Vector3();
  const s = new THREE.Vector3();
  const q = new THREE.Vector3();
  const a = new THREE.Vector3();
  for (const tri of tris) {
    const { p } = tri;
    a.set(p[0], p[1], p[2]);
    e1.set(p[3] - p[0], p[4] - p[1], p[5] - p[2]);
    e2.set(p[6] - p[0], p[7] - p[1], p[8] - p[2]);
    h.crossVectors(dir, e2);
    const det = e1.dot(h);
    if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det;
    s.subVectors(from, a);
    const u = f * s.dot(h);
    if (u < 0 || u > 1) continue;
    q.crossVectors(s, e1);
    const w = f * dir.dot(q);
    if (w < 0 || u + w > 1) continue;
    const t = f * e2.dot(q);
    if (t <= 0.02) continue;
    const hx = from.x + dir.x * t;
    const hz = from.z + dir.z * t;
    if (hx > skip.x0 && hx < skip.x1 && hz > skip.z0 && hz < skip.z1) {
      continue;
    }
    return `${tri.name} at (${hx.toFixed(1)}, ${(from.y + dir.y * t).toFixed(1)}, ${hz.toFixed(1)})`;
  }
  return null;
}

/** Everything a turn could change, as one string. */
function stateOf(group: THREE.Object3D): string {
  group.updateMatrixWorld(true);
  const parts: string[] = [];
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const materials = mesh.material
      ? Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]
      : [];
    parts.push(
      [
        o.visible ? 1 : 0,
        o.matrixWorld.elements.map((e) => e.toFixed(5)).join(","),
        materials
          .map((m) => {
            const s = m as THREE.MeshStandardMaterial;
            return `${s.color?.getHexString() ?? ""}/${s.opacity}/${s.visible}/${s.transparent}`;
          })
          .join(";"),
        (mesh as THREE.InstancedMesh).count ?? "",
      ].join("|"),
    );
  });
  return parts.join("\n");
}

const TRUE_TOP_IDS = HERO_IDS.filter((id) => SCENES[id].trueTop);

describe("true top: the turn is the camera's, and from above the scene is the code", () => {
  it("has scenes to check", () => {
    expect(TRUE_TOP_IDS.length).toBeGreaterThan(0);
  });

  for (const id of TRUE_TOP_IDS) {
    const scene = SCENES[id];

    it(`${id}: the turn has no blur and no spin`, () => {
      expect(scene.hero?.turnBlur ?? 0).toBe(0);
      expect(scene.hero?.spin ?? 0).toBe(0);
      // A calm scene without `soft` has no swing blur either
      expect(scene.hero?.calm).toBe(true);
      expect(scene.hero?.soft ?? false).toBe(false);
    });

    for (const link of LINKS) {
      it(`${id}: every colour, straight down at the start and the end of the turn (${link.length} chars)`, () => {
        const { colours } = HERO_CHOICES[id];
        const { dark, size } = getSceneMatrix(link);
        const rand = createRandom(seedFrom(`${id}:${link}`));
        const group = scene.build({
          blocks: partitionDark(dark, scene.limits, rand),
          dark,
          rand,
          size,
          choice: { colour: colours[0], frame: "plain", light: "day" },
        });
        // Reduced motion (and this build): no smoke, no frame updates
        expect(group.userData.effects ?? []).toEqual([]);
        expect(group.userData.onFrame).toBeUndefined();
        const grid = topGrid(dark);
        const half = size / 2;
        const problems: string[] = [];
        const say = (text: string) => {
          if (problems.length < 12) problems.push(text);
        };
        for (const colour of colours) {
          group.userData.applyOptions?.({ colour, light: "day" });
          // The turn changes nothing in the scene
          const states = [0, 0.5, 1].map((t) => {
            group.userData.onTurn?.(t);
            return stateOf(group);
          });
          if (states[0] !== states[1] || states[0] !== states[2]) {
            say(`${colour}: the scene changes with the turn`);
          }
          // Straight down, at the start of the turn and at its end
          const faced: string[][] = [];
          for (const t of [0, 1]) {
            group.userData.onTurn?.(t);
            const tris = trianglesOf(group);
            const down = topCaster(tris, size);
            const seen = moduleTops(down, dark, colour, say);
            // The quiet zone: the bare floor
            const edge = half + QUIET;
            for (let i = -edge + 0.02; i < edge; i += 0.5) {
              for (const inset of [0.02, 1, QUIET - 0.02]) {
                for (const [x, z] of [
                  [i, -edge + inset],
                  [i, edge - inset],
                  [-edge + inset, i],
                  [edge - inset, i],
                ] as const) {
                  const hit = down(x, z);
                  if (!hit || hit.lightness < TOP_PALE || hit.height > 0.01) {
                    say(
                      `${colour} quiet zone at (${x.toFixed(2)}, ${z.toFixed(2)}): ${hit ? `${hit.lightness.toFixed(2)} at ${hit.height.toFixed(2)}` : "nothing"}`,
                    );
                  }
                }
              }
            }
            // The eyes: the light ring between ring and core, and the
            // band round each eye, stay flat floor; nothing taller than a
            // ground tile stands in the next band
            for (const cell of grid.cells) {
              const gap = grid.eyeGap(cell);
              const inside =
                gap === 0 &&
                grid.eyes.some((eye) => {
                  const i = cell.x - eye.x;
                  const j = cell.y - eye.y;
                  return (
                    Math.max(Math.abs(i - 3), Math.abs(j - 3)) === 2 &&
                    i >= 0 &&
                    j >= 0 &&
                    i < 7 &&
                    j < 7
                  );
                });
              const limit = inside || gap === 1 ? 0.01 : gap === 2 ? 0.4 : null;
              if (limit === null) continue;
              for (const s of [0.1, 0.5, 0.9]) {
                for (const r of [0.1, 0.5, 0.9]) {
                  const hit = down(cell.cx - 0.5 + s, cell.cz - 0.5 + r);
                  if (hit && hit.height > limit) {
                    say(
                      `${colour} ${hit.name} ${hit.height.toFixed(2)} high by an eye (${cell.x},${cell.y})`,
                    );
                  }
                }
              }
            }
            faced.push(seen);
          }
          if (faced[0]?.length !== size * size * SAMPLES.length ** 2) {
            say(`${colour}: ${faced[0]?.length} samples seen`);
          }
          if (faced[0]?.join() !== faced[1]?.join()) {
            say(`${colour}: straight down differs between t=0 and t=1`);
          }

          // Upright cards: exactly vertical, and inside their dark module's
          // plan (swaying included), so straight down never meets them
          const sets = (group.userData.uprightSets?.(colour) ??
            []) as CardSet[];
          const matrix = new THREE.Matrix4();
          const up = new THREE.Vector3();
          const normal = new THREE.Vector3();
          for (const set of sets) {
            for (let i = 0; i < set.mesh.count; i++) {
              set.mesh.getMatrixAt(i, matrix);
              up.set(0, 1, 0).transformDirection(matrix);
              normal.set(0, 0, 1).transformDirection(matrix);
              if (
                Math.abs(normal.y) > 1e-6 ||
                Math.abs(Math.abs(up.y) - 1) > 1e-6
              ) {
                say(`${colour}: card ${i} of a set leans`);
              }
            }
            for (const card of set.cards) {
              const { x, y } = card.home;
              if (!(dark[y]?.[x] && cardFits(card))) {
                say(`${colour}: a card past its dark module (${x},${y})`);
              }
            }
          }

          // The eyes, seen from the angled camera: nothing outside an eye
          // stands between its ring or core tops and the camera
          const tris = trianglesOf(group);
          const toCamera = new THREE.Vector3(0, 0, 1).applyEuler(
            new THREE.Euler(
              (-scene.angled.pitch * Math.PI) / 180,
              ((scene.angled.yaw - (scene.hero?.back ? 180 : 0)) * Math.PI) /
                180,
              0,
              "YXZ",
            ),
          );
          for (const eye of grid.eyes) {
            const x0 = eye.x - half;
            const z0 = eye.y - half;
            const box = { x0, x1: x0 + 7, z0, z1: z0 + 7 };
            for (let j = 0; j < 7; j++) {
              for (let i = 0; i < 7; i++) {
                const isCore = i >= 2 && i < 5 && j >= 2 && j < 5;
                const isRing = i === 0 || j === 0 || i === 6 || j === 6;
                if (!(isCore || isRing)) continue;
                const cx = x0 + i + 0.5;
                const cz = z0 + j + 0.5;
                const top = trianglesTop(tris, cx, cz);
                const from = new THREE.Vector3(cx, top + 0.01, cz);
                const by = blocked(tris, from, toCamera, box);
                if (by) {
                  say(
                    `${colour}: the eye at (${eye.x},${eye.y}) is hidden at (${i},${j}) by ${by}`,
                  );
                }
              }
            }
          }
        }
        expect(problems).toEqual([]);
        // Long builds and many rays: slow on a loaded machine
      }, 240_000);
    }
  }
});

/** The highest surface over (x, z) among a few triangles' plans (eyes' tops). */
function trianglesTop(tris: readonly Tri[], x: number, z: number): number {
  let best = 0;
  for (const { p } of tris) {
    const d = (p[5] - p[8]) * (p[0] - p[6]) + (p[6] - p[3]) * (p[2] - p[8]);
    if (Math.abs(d) < 1e-12) continue;
    const w0 = ((p[5] - p[8]) * (x - p[6]) + (p[6] - p[3]) * (z - p[8])) / d;
    const w1 = ((p[8] - p[2]) * (x - p[6]) + (p[0] - p[6]) * (z - p[8])) / d;
    const w2 = 1 - w0 - w1;
    if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
    best = Math.max(best, w0 * p[1] + w1 * p[4] + w2 * p[7]);
  }
  return best;
}

describe("true top: the check itself", () => {
  it("catches a light top on a dark module and a part over a light one", () => {
    const id = TRUE_TOP_IDS[0];
    if (!id) return;
    const scene = SCENES[id];
    const { dark, size } = getSceneMatrix(LINKS[0] as string);
    const rand = createRandom(seedFrom(`${id}:check`));
    const group = scene.build({
      blocks: partitionDark(dark, scene.limits, rand),
      dark,
      rand,
      size,
      choice: {
        colour: HERO_CHOICES[id].colours[0],
        frame: "plain",
        light: "day",
      },
    });
    const half = size / 2;
    // The first dark and light data modules past the eyes
    const darkAt = { x: 8, y: 8 };
    const lightAt = { x: 8, y: 8 };
    for (let y = 8; y < size - 8; y++) {
      for (let x = 8; x < size - 8; x++) {
        if (dark[y]?.[x]) Object.assign(darkAt, { x, y });
        else Object.assign(lightAt, { x, y });
      }
    }
    const box = (at: { x: number; y: number }, color: number) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.5, 0.5),
        new THREE.MeshStandardMaterial({ color }),
      );
      mesh.position.set(at.x - half + 0.5, 9, at.y - half + 0.5);
      group.add(mesh);
    };
    box(darkAt, 0xff_ff_ff);
    box(lightAt, 0x22_22_22);
    const problems: string[] = [];
    moduleTops(topCaster(trianglesOf(group), size), dark, "check", (text) =>
      problems.push(text),
    );
    expect(
      problems.some((p) =>
        p.includes(`on dark check (${darkAt.x},${darkAt.y})`),
      ),
    ).toBe(true);
    expect(
      problems.some((p) =>
        p.includes(`on light check (${lightAt.x},${lightAt.y})`),
      ),
    ).toBe(true);
  });
});

describe("true top: the kit's margins", () => {
  it("keeps parts a bevel inside their module and ground tiles low", () => {
    expect(BEVEL).toBeGreaterThan(0);
    expect(BEVEL).toBeLessThan(0.1);
    expect(GROUND_HEIGHT.lawn).toBeLessThan(0.4);
  });
});

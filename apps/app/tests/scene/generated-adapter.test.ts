// The organic adapter (components/scene/generated/organic-adapter.ts), the
// kit adapter behind every generated scene: every form at every safety
// level in every palette keeps dark modules dark and light ones light from
// straight above; every card and piece stays by its own dark module through
// the whole turn; every id the spec's lists offer draws something; the
// ladder takes away what kit-adapter.ts says it does; and the air comes
// only with motion on.
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { SAFETY_LEVELS } from "@/components/scene/catalog";
import { generatedScene } from "@/components/scene/generated/adapter";
import {
  ladderSpec,
  stalkOf,
} from "@/components/scene/generated/organic-adapter";
import { lookOf } from "@/components/scene/generated/organic-look";
import {
  eyePieces,
  type PieceKit,
  STEMMED_THINGS,
  THING_DRAW,
  thingSets,
} from "@/components/scene/generated/organic-pieces";
import { LONG_LINK, SHORT_LINK } from "@/components/scene/generated/scan-check";
import {
  type SceneSpec,
  SPEC_EYE_PIECES,
  SPEC_THINGS,
  type SpecForm,
} from "@/components/scene/generated/spec";
import {
  faceAndColour,
  rasterTopView,
} from "@/components/scene/generated/top-raster";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import {
  foliageState,
  moduleGrid,
} from "@/components/scene/scenes/organic-kit";
import type { PlacedSet } from "@/components/scene/scenes/organic-solids";
import type { SceneDefinition } from "@/components/scene/scenes/types";
import { FORM_SPECS, formSpec, topViewBreaks } from "./generated-support";

// The kit paints textures on canvases; in node a blank one will do, since
// these tests read geometry and flat colours only.
beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const LINKS = [SHORT_LINK, LONG_LINK];
/** The furthest a card or piece may stand sideways from its own module, in modules (the built-in organic scenes' bound). */
const REACH = 1.5;

/** Builds a definition as the stage does (same seed, same blocks). */
function build(
  definition: SceneDefinition,
  link: string,
  { colour = "p0", motion = false }: { colour?: string; motion?: boolean } = {},
) {
  const { dark, size } = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const group = definition.build({
    blocks: partitionDark(dark, definition.limits, rand),
    choice: { colour, frame: "fine", light: "day" },
    dark,
    motion,
    rand,
    size,
  });
  return { dark, group, size };
}

const palettesOf = (spec: SceneSpec) =>
  spec.palettes.map((_, index) => `p${index}`);

describe("the organic adapter from straight above", () => {
  for (const [form, spec] of FORM_SPECS) {
    for (const link of LINKS) {
      it(`${form}: dark modules dark and light ones light at every level, in every palette (${link.length} chars)`, () => {
        for (const level of SAFETY_LEVELS) {
          const definition = generatedScene(`Test${form}`, spec, level);
          const { dark, group, size } = build(definition, link);
          for (const colour of palettesOf(spec)) {
            faceAndColour(group, colour);
            const raster = rasterTopView(group, size, {
              supersample: 1,
              width: 320,
            });
            expect(
              topViewBreaks(raster, dark),
              `${form} level ${level} ${colour}`,
            ).toEqual([]);
          }
        }
      });
    }
  }
});

describe("the organic adapter's cards and pieces", () => {
  for (const [form, spec] of FORM_SPECS) {
    for (const link of LINKS) {
      it(`${form}: every card and piece stays by its own dark module through the whole turn, in every palette (${link.length} chars)`, () => {
        const definition = generatedScene(`Test${form}`, spec, 0);
        const { dark, group, size } = build(definition, link);
        const at = new THREE.Vector3();
        for (const colour of palettesOf(spec)) {
          const sets: PlacedSet[] = group.userData.pieceSets(colour);
          expect(sets.length, colour).toBeGreaterThan(0);
          let placed = 0;
          let furthest = 0;
          for (const set of sets) {
            for (const [i, pose] of set.poses.entries()) {
              placed += 1;
              const [hx, hz] = pose.home;
              const x = Math.floor(hx + size / 2);
              const y = Math.floor(hz + size / 2);
              expect(dark[y]?.[x], `${colour} ${i} home`).toBe(true);
              for (let step = 0; step <= 10; step++) {
                set.at(i, step / 10, at);
                furthest = Math.max(furthest, Math.hypot(at.x - hx, at.z - hz));
              }
              // Facing you, it lies over its module's middle
              set.at(i, 1, at);
              expect(Math.hypot(at.x - hx, at.z - hz)).toBeLessThan(1e-6);
              expect(at.y).toBeLessThan(0.1);
            }
          }
          // Enough of them for the bound to mean something (a dish's things
          // have no stalks, so it places the fewest: 30 on a short link)
          expect(placed, colour).toBeGreaterThanOrEqual(20);
          expect(furthest, `${colour}: furthest sideways`).toBeLessThanOrEqual(
            REACH,
          );
        }
      });
    }
  }
});

describe("the organic adapter's vocabulary", () => {
  const { dark, size } = getSceneMatrix(SHORT_LINK);
  const grid = moduleGrid(dark);
  const spec = formSpec("crown");
  const look = lookOf(spec.palettes[0] as SceneSpec["palettes"][number], spec);
  const kit = (): PieceKit => ({
    big: 1,
    grid,
    grow: 1,
    random: createRandom(7),
    size,
    state: foliageState(),
    tileOf: () => new THREE.Color(0x30_30_30),
    toward: new THREE.Vector3(1, 0, 1).normalize(),
  });
  const cell = grid.darks.find((c) => !c.eye);

  it("draws every thing the spec offers", () => {
    expect(cell).toBeDefined();
    if (!cell) return;
    for (const thing of SPEC_THINGS) {
      expect(THING_DRAW[thing], thing).toBeDefined();
      const made = thingSets(
        [
          {
            at: new THREE.Vector3(cell.cx, 0, cell.cz),
            cell,
            colour: (l) => l.accentList[0] as number,
            stalk: 0,
            thing,
            wide: 1,
          },
        ],
        look,
        kit(),
      );
      const drawn =
        made.foliage.reduce((n, set) => n + set.poses.length, 0) +
        made.pieces.reduce((n, set) => n + set.poses.length, 0);
      expect(drawn, thing).toBeGreaterThan(0);
    }
  });

  it("stands only counted flowers and leaves on stalks, and nothing on a dish or a cake", () => {
    // The tuning run's fruit tart had strawberries on sticks
    for (const thing of SPEC_THINGS) {
      const counted = { kind: "counted" as const, rise: 0.1, thing };
      expect(stalkOf(counted, true, 29) > 0, thing).toBe(
        STEMMED_THINGS.has(thing),
      );
      expect(stalkOf(counted, false, 29), thing).toBe(0);
      expect(stalkOf({ ...counted, kind: "accent" }, true, 29), thing).toBe(0);
    }
    expect([...STEMMED_THINGS].sort()).toEqual([
      "bloom",
      "flower",
      "leaf",
      "petal",
      "wide-leaf",
    ]);
    /** Instances drawn with a counted flower on the subject rising `rise`. */
    const instances = (form: SpecForm, rise: number) => {
      const spec = formSpec(form);
      const flower = {
        ...(spec.things[2] as SceneSpec["things"][number]),
        on: "dark" as const,
        rise,
        where: "inside" as const,
      };
      const { group } = build(
        generatedScene("TestStalks", { ...spec, things: [flower] }, 0),
        SHORT_LINK,
      );
      let count = 0;
      group.traverse((object) => {
        const mesh = object as THREE.InstancedMesh;
        if (mesh.isInstancedMesh) count += mesh.count;
      });
      return count;
    };
    expect(instances("field", 0.15)).toBeGreaterThan(instances("field", 0));
    for (const form of ["dish", "tiers"] as const) {
      expect(instances(form, 0.15), form).toBe(instances(form, 0));
    }
  });

  it("draws every eye piece the spec offers, in all three eyes", () => {
    const eyes = grid.eyes.map(
      (eye) =>
        new THREE.Vector3(eye.x + 3.5 - grid.half, 0, eye.y + 3.5 - grid.half),
    );
    for (const kind of SPEC_EYE_PIECES) {
      const made = eyePieces(kind, eyes, look, kit());
      let meshes = 0;
      made.bodies.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes += 1;
      });
      const placed =
        made.foliage.reduce((n, set) => n + set.poses.length, 0) +
        made.pieces.reduce((n, set) => n + set.poses.length, 0);
      expect(meshes + placed, kind).toBeGreaterThanOrEqual(3);
    }
  });

  it("builds a scene with every eye piece and every topper on the form it suits", () => {
    for (const eyePiece of SPEC_EYE_PIECES) {
      const definition = generatedScene(
        "TestEyes",
        { ...formSpec("cone"), eyePiece },
        0,
      );
      const { dark: d, group, size: s } = build(definition, SHORT_LINK);
      faceAndColour(group, "p0");
      expect(
        topViewBreaks(
          rasterTopView(group, s, { supersample: 1, width: 320 }),
          d,
        ),
        eyePiece,
      ).toEqual([]);
    }
  });
});

describe("the organic adapter's safety ladder", () => {
  const spec = formSpec("crown");

  it("takes away what each level says, and nothing at 0", () => {
    expect(ladderSpec(spec, 0)).toBe(spec);
    const one = ladderSpec(spec, 1);
    expect(one.subject.reach).toBeCloseTo(spec.subject.reach * 0.85, 9);
    expect(one.shapes).toEqual(spec.shapes);
    expect(one.things).toEqual(spec.things);
    const two = ladderSpec(spec, 2);
    expect(two.subject.lift).toBe(0);
    expect(two.shapes.every((shape) => shape.onLight === -1)).toBe(true);
    expect(two.shapes.every((shape) => shape.onDark >= 0)).toBe(true);
    for (const [i, thing] of two.things.entries()) {
      const was = spec.things[i] as SceneSpec["things"][number];
      expect(thing.amount).toBeCloseTo(
        thing.kind === "accent" ? was.amount / 2 : was.amount,
        9,
      );
    }
    const three = ladderSpec(spec, 3);
    expect(three.shapes).toEqual([]);
    expect(three.zones).toEqual([]);
    expect(three.topper).toBe("none");
    expect(three.subject.tone).toBe("even");
    expect(three.things.every((thing) => thing.kind === "counted")).toBe(true);
    expect(three.things.length).toBeGreaterThan(0);
  });

  it("draws accent marks below level 3 and none at 3", () => {
    for (const level of SAFETY_LEVELS) {
      const { group } = build(
        generatedScene("TestLadder", spec, level),
        SHORT_LINK,
      );
      for (const colour of palettesOf(spec)) {
        group.userData.applyOptions({ colour });
        const count = group.userData.accentCount as number;
        if (level === 3) expect(count, `${colour}`).toBe(0);
        else expect(count, `${level} ${colour}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("the organic adapter's air and turn", () => {
  it("is a calm hero scene that turns, recolours and frames itself", () => {
    const definition = generatedScene("TestHero", formSpec("dome"), 0);
    expect(definition.hero?.calm).toBe(true);
    expect(definition.angled).toBeDefined();
    const { group } = build(definition, SHORT_LINK);
    expect(typeof group.userData.onTurn).toBe("function");
    expect(typeof group.userData.applyOptions).toBe("function");
  });

  it("brings its own air only with motion on, and none for no ambience", () => {
    const snowy = generatedScene("TestAir", formSpec("cone"), 0);
    const still = build(snowy, SHORT_LINK).group;
    expect(still.userData.effects ?? []).toEqual([]);
    expect(still.userData.onFrame).toBeUndefined();
    const moving = build(snowy, SHORT_LINK, { motion: true }).group;
    expect((moving.userData.effects as unknown[]).length).toBeGreaterThan(0);
    expect(typeof moving.userData.onFrame).toBe("function");
    const calm = generatedScene(
      "TestAir",
      { ...formSpec("cone"), ambience: "none" },
      0,
    );
    expect(
      build(calm, SHORT_LINK, { motion: true }).group.userData.effects,
    ).toEqual([]);
  });
});

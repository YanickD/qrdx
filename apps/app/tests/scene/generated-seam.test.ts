// Phase A of Generate on the scenes page: the kit adapter isn't written yet
// (components/scene/generated/kit-adapter.ts), so the seam says so loudly
// and nothing pretends to draw a generated scene. The server has no scan
// check to offer (lib/scenes/scene-check.ts answers null), which keeps
// Generate "not offered" on every deployment until phase B.
import { describe, expect, it } from "vitest";
import {
  GeneratedSceneNotBuiltError,
  generatedScene,
  generatedScenesBuilt,
} from "@/components/scene/generated/adapter";
import { sceneKitAdapter } from "@/components/scene/generated/kit-adapter";
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import { SCENE_EXAMPLES } from "@/lib/scenes/generate-prompt";
import { loadServerSceneCheck } from "@/lib/scenes/scene-check";

const spec = sanitizeSceneSpec(SCENE_EXAMPLES[0]!.answer);

describe("the generated scenes' adapter seam, before the kit adapter", () => {
  it("has no kit adapter and says it isn't built", () => {
    expect(sceneKitAdapter).toBeNull();
    expect(generatedScenesBuilt()).toBe(false);
  });

  it("throws a clear error instead of drawing anything", () => {
    expect(spec).not.toBeNull();
    if (!spec) return;
    for (const safety of [0, 1, 2, 3] as const) {
      expect(() => generatedScene("Fir0Example1", spec, safety)).toThrow(
        GeneratedSceneNotBuiltError,
      );
    }
    try {
      generatedScene("Fir0Example1", spec, 0);
    } catch (error) {
      expect((error as Error).name).toBe("GeneratedSceneNotBuiltError");
      expect((error as Error).message).toMatch(/not built yet/i);
    }
  });

  it("gives the server no scan check, so Generate stays not offered", async () => {
    expect(await loadServerSceneCheck()).toBeNull();
  });
});

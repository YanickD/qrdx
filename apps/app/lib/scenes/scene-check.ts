import "server-only";

import type { GeneratedSceneCheck } from "@/components/scene/generated/check-types";

// Where the server's scan check of a generated scene plugs in
// (components/scene/generated/scan-check.ts, checkGeneratedScene). It builds
// the scene through the same adapter the page draws with
// (components/scene/generated/adapter.ts) and scores it; it is loaded only
// when asked for, so no route that doesn't need it bundles three.js.
//
// While the kit adapter isn't written (components/scene/generated/
// kit-adapter.ts, phase B) there is no check, so Generate is not offered
// (lib/scenes/availability.ts): a scene nobody checked must never be kept.

/** The scan check, or null while this deployment has none. */
export async function loadServerSceneCheck(): Promise<GeneratedSceneCheck | null> {
  const { generatedScenesBuilt } = await import(
    "@/components/scene/generated/adapter"
  );
  if (!generatedScenesBuilt()) return null;
  return (await import("@/components/scene/generated/scan-check"))
    .checkGeneratedScene;
}

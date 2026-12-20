import "server-only";

import type { GeneratedSceneCheck } from "@/components/scene/generated/check-types";

// Where the server's scan check of a generated scene plugs in. The check
// (components/scene/generated/scan-check.ts, checkGeneratedScene) builds the
// scene with three.js and scores it; it is loaded only by the generate route,
// so no other route bundles it.
//
// Until the check is wired here, Generate is not offered (lib/scenes/
// availability.ts): a scene nobody checked must never be kept. At the join
// with the scenes branch this becomes:
//
//   return (await import("@/components/scene/generated/scan-check"))
//     .checkGeneratedScene;

/** The scan check, or null while this deployment has none. */
export async function loadServerSceneCheck(): Promise<GeneratedSceneCheck | null> {
  return null;
}

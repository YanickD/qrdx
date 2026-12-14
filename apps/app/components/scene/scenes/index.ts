import type { SceneDefinition } from "./types";
import { village } from "./village";

export const SCENES = { village } satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;

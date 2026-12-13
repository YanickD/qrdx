import { books } from "./books";
import { gifts } from "./gifts";
import { rooftops } from "./rooftops";
import { towers } from "./towers";
import type { SceneDefinition } from "./types";

export const SCENES = { rooftops, towers, books, gifts } satisfies Record<
  string,
  SceneDefinition
>;

export type SceneId = keyof typeof SCENES;

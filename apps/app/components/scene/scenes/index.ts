import { cake } from "./cake";
import { flowers } from "./flowers";
import { lighthouse } from "./lighthouse";
import { tree } from "./tree";
import type { SceneDefinition } from "./types";
import { village } from "./village";

export const SCENES = {
  flowers,
  tree,
  village,
  cake,
  lighthouse,
} satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;

import { cake } from "./cake";
import { flowers } from "./flowers";
import { lighthouse } from "./lighthouse";
import { pizza } from "./pizza";
import { samosa } from "./samosa";
import { tree } from "./tree";
import type { SceneDefinition } from "./types";
import { village } from "./village";

export const SCENES = {
  flowers,
  tree,
  village,
  cake,
  lighthouse,
  samosa,
  pizza,
} satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;

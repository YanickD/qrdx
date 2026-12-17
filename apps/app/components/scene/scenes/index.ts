import { cake } from "./cake";
import { flowers } from "./flowers";
import { lighthouse } from "./lighthouse";
import { pizza } from "./pizza";
import { samosa } from "./samosa";
import { tree } from "./tree";
import { diwali } from "./diwali";
import { biryani } from "./biryani";
import { dosa } from "./dosa";
import { chai } from "./chai";
import { burger } from "./burger";
import { ramen } from "./ramen";
import { sweets } from "./sweets";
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
  diwali,
  biryani,
  dosa,
  chai,
  burger,
  ramen,
  sweets,
} satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;

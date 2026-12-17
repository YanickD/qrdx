import { backwaters } from "./backwaters";
import { balloons } from "./balloons";
import { bengaluru } from "./bengaluru";
import { bonsai } from "./bonsai";
import { cake } from "./cake";
import { diwali } from "./diwali";
import { eid } from "./eid";
import { flowers } from "./flowers";
import { halloween } from "./halloween";
import { holi } from "./holi";
import { lighthouse } from "./lighthouse";
import { lunar } from "./lunar";
import { onam } from "./onam";
import { pizza } from "./pizza";
import { pongal } from "./pongal";
import { samosa } from "./samosa";
import { tree } from "./tree";
import type { SceneDefinition } from "./types";
import { village } from "./village";
import { wedding } from "./wedding";

export const SCENES = {
  flowers,
  tree,
  village,
  cake,
  lighthouse,
  samosa,
  pizza,
  diwali,
  bengaluru,
  backwaters,
  bonsai,
  holi,
  eid,
  pongal,
  onam,
  lunar,
  halloween,
  wedding,
  balloons,
} satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;

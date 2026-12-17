import { backwaters } from "./backwaters";
import { bengaluru } from "./bengaluru";
import { bonsai } from "./bonsai";
import { cake } from "./cake";
import { diwali } from "./diwali";
import { flowers } from "./flowers";
import { lighthouse } from "./lighthouse";
import { pizza } from "./pizza";
import { samosa } from "./samosa";
import { tree } from "./tree";
import { holi } from "./holi";
import { eid } from "./eid";
import { pongal } from "./pongal";
import { onam } from "./onam";
import { lunar } from "./lunar";
import { halloween } from "./halloween";
import { wedding } from "./wedding";
import { balloons } from "./balloons";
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

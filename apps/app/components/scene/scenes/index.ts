import { backwaters } from "./backwaters";
import { balloons } from "./balloons";
import { bengaluru } from "./bengaluru";
import { biryani } from "./biryani";
import { bonsai } from "./bonsai";
import { burger } from "./burger";
import { cake } from "./cake";
import { chai } from "./chai";
import { diwali } from "./diwali";
import { dosa } from "./dosa";
import { eid } from "./eid";
import { flowers } from "./flowers";
import { halloween } from "./halloween";
import { holi } from "./holi";
import { lighthouse } from "./lighthouse";
import { lunar } from "./lunar";
import { onam } from "./onam";
import { pizza } from "./pizza";
import { pongal } from "./pongal";
import { ramen } from "./ramen";
import { samosa } from "./samosa";
import { sweets } from "./sweets";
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
  biryani,
  dosa,
  chai,
  burger,
  ramen,
  sweets,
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

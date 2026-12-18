import { backwaters } from "./backwaters";
import { balloons } from "./balloons";
import { banyan } from "./banyan";
import { beach } from "./beach";
import { bengaluru } from "./bengaluru";
import { biryani } from "./biryani";
import { blossom } from "./blossom";
import { bonsai } from "./bonsai";
import { burger } from "./burger";
import { cactus } from "./cactus";
import { cake } from "./cake";
import { chai } from "./chai";
import { diwali } from "./diwali";
import { dosa } from "./dosa";
import { eid } from "./eid";
import { flowers } from "./flowers";
import { halloween } from "./halloween";
import { holi } from "./holi";
import { lighthouse } from "./lighthouse";
import { lotus } from "./lotus";
import { lotusPixel } from "./lotus-pixel";
import { lunar } from "./lunar";
import { maple } from "./maple";
import { maplePixel } from "./maple-pixel";
import { monsoon } from "./monsoon";
import { onam } from "./onam";
import { pizza } from "./pizza";
import { pizzaPixel } from "./pizza-pixel";
import { pongal } from "./pongal";
import { ramen } from "./ramen";
import { samosa } from "./samosa";
import { sunflower } from "./sunflower";
import { sweets } from "./sweets";
import { tree } from "./tree";
import { treePixel } from "./tree-pixel";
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
  maple,
  monsoon,
  blossom,
  beach,
  sunflower,
  lotus,
  cactus,
  banyan,
  "tree-pixel": treePixel,
  "lotus-pixel": lotusPixel,
  "maple-pixel": maplePixel,
  "pizza-pixel": pizzaPixel,
} satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;

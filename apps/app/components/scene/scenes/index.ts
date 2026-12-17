import { backwaters } from "./backwaters";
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
import { flowers } from "./flowers";
import { lighthouse } from "./lighthouse";
import { lotus } from "./lotus";
import { maple } from "./maple";
import { monsoon } from "./monsoon";
import { pizza } from "./pizza";
import { ramen } from "./ramen";
import { samosa } from "./samosa";
import { sunflower } from "./sunflower";
import { sweets } from "./sweets";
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
  maple,
  monsoon,
  blossom,
  beach,
  sunflower,
  lotus,
  cactus,
  banyan,
} satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;

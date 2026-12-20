// The 3D scenes' options as data (pure: no DOM, no three.js), so the page,
// its share links and the tests read one list. Each scene has its own
// palettes and frames; the light and the sky are shared.

/** The hero scenes, in the picker's order. */
export const HERO_IDS = [
  "flowers",
  "tree",
  "village",
  "cake",
  "lighthouse",
  "samosa",
  "pizza",
  "diwali",
  "bengaluru",
  "backwaters",
  "bonsai",
  "biryani",
  "dosa",
  "chai",
  "burger",
  "ramen",
  "sweets",
  "holi",
  "eid",
  "pongal",
  "onam",
  "lunar",
  "halloween",
  "wedding",
  "balloons",
  "maple",
  "monsoon",
  "blossom",
  "beach",
  "sunflower",
  "lotus",
  "cactus",
  "banyan",
  "rajasthan",
  "kashmir",
  "goa",
  "gujarat",
  "tamil-nadu",
  "punjab",
  "sikkim-tea",
  "himachal",
  "delhi",
  "west-bengal",
  "mumbai",
  "jaipur",
  "paris",
  "new-york",
  "tokyo",
  "london",
  "carousel",
  "hot-air-balloons",
  "castle",
  "rocket",
  "treasure-island",
  "seasons",
] as const;
export type HeroId = (typeof HERO_IDS)[number];

/** Light: the scene's mood at an angle; it eases to a readable top light as it faces you. */
export const LIGHT_IDS = ["day", "golden", "night"] as const;
export type LightId = (typeof LIGHT_IDS)[number];

/** Gentle things in the air at an angle; thinned to nothing as it faces you. */
export const SKY_IDS = [
  "none",
  "snow",
  "petals",
  "leaves",
  "fireflies",
] as const;
export type SkyId = (typeof SKY_IDS)[number];

/**
 * The studio behind the scene (stage.ts drawBackdrop): a soft radial
 * gradient, lighter behind the hero, and a faint floor fading into it. It
 * never reaches the framed square, so it can't change what scans.
 */
export const BACKDROP_IDS = [
  "paper",
  "mist",
  "blush",
  "sage",
  "dusk",
  "night",
] as const;
export type BackdropId = (typeof BACKDROP_IDS)[number];

/** The backdrop each light suggests when it's picked (the backdrop can still be changed after). */
export const LIGHT_BACKDROPS: Record<LightId, BackdropId> = {
  day: "paper",
  golden: "blush",
  night: "night",
};

/** Each scene's palettes (the first is "mixed") and frames, by id. */
export const HERO_CHOICES = {
  tree: {
    colours: ["forest", "spruce", "holly", "gilded", "plum", "midnight"],
    frames: ["fine"],
    defaults: {
      colour: "forest",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  village: {
    colours: ["mixed", "slate", "terracotta", "forest", "midnight", "heather"],
    frames: ["wall", "garland", "moat"],
    defaults: { colour: "mixed", frame: "wall", light: "day", sky: "snow" },
  },
  cake: {
    colours: [
      "chocolate",
      "berry",
      "blueberry",
      "pistachio",
      "caramel",
      "plum",
    ],
    frames: ["fine"],
    defaults: {
      colour: "chocolate",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  flowers: {
    colours: ["rose", "lilac", "sunset", "meadow", "berry", "ink"],
    frames: ["fine"],
    defaults: {
      colour: "rose",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  lighthouse: {
    colours: ["classic", "teal", "navy", "sunset", "sage", "storm"],
    frames: ["fine"],
    defaults: {
      colour: "classic",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  samosa: {
    colours: ["brass", "chutney", "tamarind", "indigo", "masala", "plum"],
    frames: ["fine"],
    defaults: {
      colour: "brass",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  pizza: {
    colours: ["tomato", "basil", "paprika", "beet", "truffle", "charcoal"],
    frames: ["fine"],
    defaults: {
      colour: "tomato",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  diwali: {
    colours: ["kumkum", "peacock", "marigold", "jewel", "indigo", "emerald"],
    frames: ["fine"],
    defaults: {
      colour: "kumkum",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  bengaluru: {
    colours: ["raintree", "gulmohar", "jacaranda", "tabebuia", "lake", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "raintree",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  backwaters: {
    colours: ["monsoon", "paddy", "lagoon", "lotus", "dusk", "coir"],
    frames: ["fine"],
    defaults: {
      colour: "monsoon",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  bonsai: {
    colours: ["juniper", "maple", "blossom", "moss", "ginkgo", "wisteria"],
    frames: ["fine"],
    defaults: {
      colour: "juniper",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  biryani: {
    colours: ["saffron", "masala", "mint", "kokum", "clove", "coal"],
    frames: ["fine"],
    defaults: {
      colour: "saffron",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  dosa: {
    colours: ["leaf", "ghee", "chilli", "coffee", "tamarind", "steel"],
    frames: ["fine"],
    defaults: {
      colour: "leaf",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  chai: {
    colours: ["masala", "elaichi", "kulhad", "monsoon", "rose", "coal"],
    frames: ["fine"],
    defaults: {
      colour: "masala",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  burger: {
    colours: ["classic", "ketchup", "garden", "mustard", "berry", "smoky"],
    frames: ["fine"],
    defaults: {
      colour: "classic",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  ramen: {
    colours: ["shoyu", "miso", "spicy", "matcha", "beni", "kuro"],
    frames: ["fine"],
    defaults: {
      colour: "shoyu",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  sweets: {
    colours: ["kesar", "rose", "pista", "chocolate", "jamun", "midnight"],
    frames: ["fine"],
    defaults: {
      colour: "kesar",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  holi: {
    colours: ["gulal", "sunshine", "teal", "violet", "indigo", "leaf"],
    frames: ["fine"],
    defaults: {
      colour: "gulal",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  eid: {
    colours: ["sapphire", "turquoise", "amethyst", "rose", "bronze", "slate"],
    frames: ["fine"],
    defaults: {
      colour: "sapphire",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  pongal: {
    colours: ["terracotta", "turmeric", "leaf", "kumkum", "cane", "indigo"],
    frames: ["fine"],
    defaults: {
      colour: "terracotta",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  onam: {
    colours: ["marigold", "chethi", "leaf", "vadamalli", "lotus", "peacock"],
    frames: ["fine"],
    defaults: {
      colour: "marigold",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  lunar: {
    colours: ["crimson", "amber", "jade", "plum", "indigo", "rosewood"],
    frames: ["fine"],
    defaults: {
      colour: "crimson",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  halloween: {
    colours: ["pumpkin", "midnight", "moss", "blood", "plum", "ink"],
    frames: ["fine"],
    defaults: {
      colour: "pumpkin",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  wedding: {
    colours: ["rose", "marigold", "ivory", "peacock", "emerald", "plum"],
    frames: ["fine"],
    defaults: {
      colour: "rose",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  balloons: {
    colours: ["candy", "ocean", "citrus", "grape", "mint", "midnight"],
    frames: ["fine"],
    defaults: {
      colour: "candy",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  maple: {
    colours: ["rust", "amber", "crimson", "plum", "olive", "umber"],
    frames: ["fine"],
    defaults: {
      colour: "rust",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  monsoon: {
    colours: ["rain", "emerald", "indigo", "slate", "plum", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "rain",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  blossom: {
    colours: ["sakura", "plum", "peach", "leaf", "wisteria", "ink"],
    frames: ["fine"],
    defaults: {
      colour: "sakura",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  beach: {
    colours: ["lagoon", "coral", "sunset", "palm", "deep", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "lagoon",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  sunflower: {
    colours: ["meadow", "gold", "flame", "cocoa", "sky", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "meadow",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  lotus: {
    colours: ["teal", "jade", "lagoon", "dusk", "moss", "ink"],
    frames: ["fine"],
    defaults: {
      colour: "teal",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  cactus: {
    colours: ["desert", "sage", "sunset", "dusk", "slate", "coal"],
    frames: ["fine"],
    defaults: {
      colour: "desert",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  banyan: {
    colours: ["forest", "olive", "teal", "rust", "plum", "ink"],
    frames: ["fine"],
    defaults: {
      colour: "forest",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  rajasthan: {
    colours: ["sandstone", "rose", "indigo", "saffron", "emerald", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "sandstone",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  kashmir: {
    colours: ["lake", "dawn", "pine", "saffron", "dusk", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "lake",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  goa: {
    colours: ["sea", "sunset", "palm", "coral", "night", "lagoon"],
    frames: ["fine"],
    defaults: {
      colour: "sea",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  gujarat: {
    colours: ["sandstone", "indigo", "rose", "emerald", "saffron", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "sandstone",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "tamil-nadu": {
    colours: ["earth", "indigo", "leaf", "plum", "teal", "saffron"],
    frames: ["fine"],
    defaults: {
      colour: "earth",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  punjab: {
    colours: ["soil", "indigo", "phulkari", "leaf", "brick", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "soil",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "sikkim-tea": {
    colours: ["tea", "mist", "earth", "rhododendron", "dusk", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "tea",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  himachal: {
    colours: ["pine", "sky", "apple", "earth", "dusk", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "pine",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  delhi: {
    colours: ["sandstone", "lawn", "indigo", "dusk", "winter", "marigold"],
    frames: ["fine"],
    defaults: {
      colour: "sandstone",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "west-bengal": {
    colours: ["leaf", "indigo", "plum", "teal", "mustard", "slate"],
    frames: ["fine"],
    defaults: {
      colour: "leaf",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  mumbai: {
    colours: ["dusk", "slate", "palm", "coral", "ochre", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "dusk",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  jaipur: {
    colours: ["sky", "indigo", "teal", "emerald", "saffron", "plum"],
    frames: ["fine"],
    defaults: {
      colour: "sky",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  paris: {
    colours: ["slate", "garden", "bordeaux", "bronze", "plum", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "slate",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "new-york": {
    colours: ["midnight", "brownstone", "hudson", "park", "theatre", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "midnight",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  tokyo: {
    colours: ["indigo", "matcha", "sakura", "persimmon", "wisteria", "celadon"],
    frames: ["fine"],
    defaults: {
      colour: "indigo",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  london: {
    colours: ["thames", "rain", "brick", "park", "ale", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "thames",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  carousel: {
    colours: ["plum", "ruby", "night", "meadow", "lagoon", "toffee"],
    frames: ["fine"],
    defaults: {
      colour: "plum",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "hot-air-balloons": {
    colours: ["meadow", "sky", "dawn", "harvest", "dusk", "lake"],
    frames: ["fine"],
    defaults: {
      colour: "meadow",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  castle: {
    colours: ["moss", "royal", "rose", "amber", "plum", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "moss",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  rocket: {
    colours: ["night", "steel", "mars", "nebula", "ember", "field"],
    frames: ["fine"],
    defaults: {
      colour: "night",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "treasure-island": {
    colours: ["lagoon", "ocean", "jungle", "rum", "sunset", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "lagoon",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  seasons: {
    colours: ["spring", "summer", "autumn", "winter"],
    frames: ["plain"],
    defaults: {
      colour: "spring",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
} as const satisfies Record<
  HeroId,
  {
    colours: readonly string[];
    defaults: { colour: string; frame: string; light: LightId; sky: SkyId };
    frames: readonly string[];
  }
>;

export interface SceneChoice {
  backdrop: BackdropId;
  colour: string;
  frame: string;
  /**
   * A generated scene's public id (Generate, components/scene/generate):
   * when set, the scene drawn is that one and `scene` is only the built-in
   * scene to fall back to when it can't be shown.
   */
  gen?: string;
  light: LightId;
  /** A generated scene's safety level (`gen` only): the picture its scan check settled on */
  safety?: SafetyLevel;
  scene: HeroId;
  sky: SkyId;
}

/**
 * A generated scene's safety levels, the scan check's ladder: 0 as the AI
 * wrote it, 1 to 3 each plainer than the last (generate spec, section 2).
 */
export const SAFETY_LEVELS = [0, 1, 2, 3] as const;
export type SafetyLevel = (typeof SAFETY_LEVELS)[number];
export const MAX_SAFETY: SafetyLevel = 3;

/** A whole number in 0..3, else 0. */
export function toSafetyLevel(value: unknown): SafetyLevel {
  return (SAFETY_LEVELS as readonly unknown[]).includes(value)
    ? (value as SafetyLevel)
    : 0;
}

/** A generated scene's palettes by their place in its spec: `p0`, `p1`, `p2`. */
export const GENERATED_COLOURS = ["p0", "p1", "p2"] as const;
export type GeneratedColour = (typeof GENERATED_COLOURS)[number];
export const isGeneratedColour = (value: unknown): value is GeneratedColour =>
  (GENERATED_COLOURS as readonly unknown[]).includes(value);

/**
 * A generated scene's definition id: the stage seeds its picture from
 * `${id}:${link}`, so the page and the server's scan check build with this.
 */
export const generatedDefinitionId = (publicId: string) => `gen:${publicId}`;

/**
 * What the stage caches a generated scene's picture under (and the scan
 * score names it by): one per safety level, since every level has the same
 * definition id and seed but draws a different picture.
 */
export const generatedSceneKey = (publicId: string, safety: SafetyLevel) =>
  `${generatedDefinitionId(publicId)}:s${safety}`;

/** The picture a choice draws, as the stage names it (stage.ts CodePixels.drawn.scene). */
export const sceneDrawKey = (choice: SceneChoice): string =>
  choice.gen
    ? generatedSceneKey(choice.gen, choice.safety ?? 0)
    : choice.scene;

/**
 * A generated scene's choice: its palette (`p0`…), a backdrop, the safety
 * level; one light (Day), nothing in the air and the kit's one frame (a
 * generated scene is calm, like the picture-first scenes). `scene` is the
 * built-in scene the page falls back to.
 */
export function generatedChoice(
  publicId: string,
  {
    backdrop,
    colour = "p0",
    safety = 0,
  }: { backdrop?: BackdropId; colour?: string; safety?: SafetyLevel } = {},
): SceneChoice {
  const base = defaultChoice(DEFAULT_HERO);
  return {
    ...base,
    backdrop: backdrop ?? base.backdrop,
    colour: isGeneratedColour(colour) ? colour : "p0",
    frame: "fine",
    gen: publicId,
    light: "day",
    safety,
    sky: "none",
  };
}

/** The scene a page opens on. */
export const DEFAULT_HERO: HeroId = "flowers";

/**
 * The picture-first scenes: one plain light and nothing in the air (the
 * stage draws them calm), so the editor offers neither for them.
 */
export const PLAIN_HEROES: readonly HeroId[] = [
  "tree",
  "lotus",
  "maple",
  "pizza",
  "flowers",
  "cake",
  "samosa",
  "diwali",
  "holi",
  "lighthouse",
  "balloons",
  "eid",
  "halloween",
  "lunar",
  "biryani",
  "dosa",
  "chai",
  "burger",
  "ramen",
  "sweets",
  "blossom",
  "monsoon",
  "beach",
  "sunflower",
  "cactus",
  "banyan",
  "bengaluru",
  "backwaters",
  "bonsai",
  "pongal",
  "onam",
  "wedding",
  "rajasthan",
  "kashmir",
  "goa",
  "gujarat",
  "tamil-nadu",
  "punjab",
  "sikkim-tea",
  "himachal",
  "delhi",
  "west-bengal",
  "mumbai",
  "jaipur",
  "paris",
  "new-york",
  "tokyo",
  "london",
  "carousel",
  "hot-air-balloons",
  "castle",
  "rocket",
  "treasure-island",
];
export const isPlainHero = (scene: HeroId) => PLAIN_HEROES.includes(scene);

/**
 * Scenes that bring their own light and weather (a season's): the stage
 * draws them calm too, so the editor offers neither for them either.
 */
export const WEATHER_HEROES: readonly HeroId[] = ["seasons"];
export const hasOwnWeather = (scene: HeroId) => WEATHER_HEROES.includes(scene);

/** A scene's default choice. */
export function defaultChoice(scene: HeroId = DEFAULT_HERO): SceneChoice {
  const defaults = HERO_CHOICES[scene].defaults;
  return { scene, ...defaults, backdrop: LIGHT_BACKDROPS[defaults.light] };
}

/** Every combination the editor offers (scenes × their palettes × frames × lights × skies × backdrops). */
export const COMBINATION_COUNT = HERO_IDS.reduce(
  (total, id) =>
    total +
    HERO_CHOICES[id].colours.length *
      HERO_CHOICES[id].frames.length *
      (isPlainHero(id) || hasOwnWeather(id)
        ? 1
        : LIGHT_IDS.length * SKY_IDS.length) *
      BACKDROP_IDS.length,
  0,
);

export const isHeroId = (value: unknown): value is HeroId =>
  (HERO_IDS as readonly unknown[]).includes(value);

/**
 * A choice from loose values (a share link's query): unknown or missing
 * values fall back to the scene's defaults, one by one.
 */
export function resolveChoice(values: {
  backdrop?: string | null;
  colour?: string | null;
  frame?: string | null;
  light?: string | null;
  scene?: string | null;
  sky?: string | null;
}): SceneChoice {
  const scene = isHeroId(values.scene) ? values.scene : DEFAULT_HERO;
  const base = defaultChoice(scene);
  const { colours, frames } = HERO_CHOICES[scene];
  const pick = <T extends string>(
    list: readonly T[],
    value: unknown,
    fallback: T,
  ) => ((list as readonly unknown[]).includes(value) ? (value as T) : fallback);
  const light = pick(LIGHT_IDS, values.light, base.light);
  return {
    scene,
    colour: pick(colours as readonly string[], values.colour, base.colour),
    frame: pick(frames as readonly string[], values.frame, base.frame),
    light,
    sky: pick(SKY_IDS, values.sky, base.sky),
    // An older link without one: the backdrop its light suggests
    backdrop: pick(BACKDROP_IDS, values.backdrop, LIGHT_BACKDROPS[light]),
  };
}

/** A random combination (the editor's Shuffle), from `rand` in [0, 1). */
export function shuffleChoice(rand: () => number = Math.random): SceneChoice {
  const one = <T>(list: readonly T[]) =>
    list[Math.floor(rand() * list.length)] as T;
  const scene = one(HERO_IDS);
  const { colours, frames } = HERO_CHOICES[scene];
  return {
    scene,
    colour: one(colours as readonly string[]),
    frame: one(frames as readonly string[]),
    light: one(LIGHT_IDS),
    sky: one(SKY_IDS),
    backdrop: one(BACKDROP_IDS),
  };
}

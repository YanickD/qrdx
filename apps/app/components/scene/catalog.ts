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
  "tree-pixel",
  "lotus-pixel",
  "maple-pixel",
  "pizza-pixel",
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
    colours: ["mixed", "alpine", "frost", "holly", "gilded", "midnight"],
    frames: ["knit", "birch", "lanterns"],
    defaults: { colour: "mixed", frame: "knit", light: "day", sky: "snow" },
  },
  village: {
    colours: ["mixed", "slate", "terracotta", "forest", "midnight", "heather"],
    frames: ["wall", "garland", "moat"],
    defaults: { colour: "mixed", frame: "wall", light: "day", sky: "snow" },
  },
  cake: {
    colours: ["mixed", "chocolate", "berry", "blueberry", "pistachio", "noir"],
    frames: ["macarons", "ribbon", "flowers"],
    defaults: {
      colour: "mixed",
      frame: "macarons",
      light: "day",
      sky: "none",
    },
  },
  flowers: {
    colours: ["mixed", "rose", "lilac", "sunset", "meadow", "ink"],
    frames: ["petals", "trellis", "hedge"],
    defaults: {
      colour: "mixed",
      frame: "petals",
      light: "day",
      sky: "petals",
    },
  },
  lighthouse: {
    colours: ["mixed", "classic", "navy", "sage", "sunset", "noir"],
    frames: ["sea", "sandbar", "jetty"],
    defaults: {
      colour: "mixed",
      frame: "sea",
      light: "day",
      sky: "none",
    },
  },
  samosa: {
    colours: ["mixed", "brass", "chutney", "tamarind", "indigo", "noir"],
    frames: ["marigolds", "blockprint", "leaf"],
    defaults: {
      colour: "mixed",
      frame: "marigolds",
      light: "day",
      sky: "none",
    },
  },
  pizza: {
    colours: ["mixed", "pepperoni", "verde", "funghi", "olive", "noir"],
    frames: ["gingham", "tomatoes", "board"],
    defaults: {
      colour: "mixed",
      frame: "gingham",
      light: "day",
      sky: "none",
    },
  },
  diwali: {
    colours: ["mixed", "kumkum", "peacock", "marigold", "jewel", "noir"],
    frames: ["garland", "lamps", "rangoli"],
    defaults: {
      colour: "mixed",
      frame: "garland",
      light: "night",
      sky: "fireflies",
    },
  },
  bengaluru: {
    colours: ["mixed", "gulmohar", "raintree", "jacaranda", "tabebuia", "noir"],
    frames: ["garden", "stone", "redoxide"],
    defaults: {
      colour: "mixed",
      frame: "garden",
      light: "day",
      sky: "none",
    },
  },
  backwaters: {
    colours: ["mixed", "monsoon", "paddy", "lotus", "dusk", "noir"],
    frames: ["coir", "kasavu", "lilies"],
    defaults: {
      colour: "mixed",
      frame: "coir",
      light: "day",
      sky: "none",
    },
  },
  bonsai: {
    colours: ["mixed", "maple", "blossom", "moss", "juniper", "noir"],
    frames: ["tatami", "pebbles", "lacquer"],
    defaults: {
      colour: "mixed",
      frame: "tatami",
      light: "day",
      sky: "none",
    },
  },
  biryani: {
    colours: ["mixed", "saffron", "mint", "masala", "indigo", "noir"],
    frames: ["cloth", "lattice", "petals"],
    defaults: {
      colour: "mixed",
      frame: "cloth",
      light: "day",
      sky: "none",
    },
  },
  dosa: {
    colours: ["mixed", "ghee", "leaf", "chilli", "coffee", "noir"],
    frames: ["leaf", "kolam", "steel"],
    defaults: {
      colour: "mixed",
      frame: "leaf",
      light: "day",
      sky: "none",
    },
  },
  chai: {
    colours: ["mixed", "masala", "elaichi", "kulhad", "monsoon", "noir"],
    frames: ["awning", "tiles", "jute"],
    defaults: {
      colour: "mixed",
      frame: "awning",
      light: "day",
      sky: "none",
    },
  },
  burger: {
    colours: ["mixed", "classic", "garden", "ketchup", "smoky", "noir"],
    frames: ["diner", "sauces", "bun"],
    defaults: {
      colour: "mixed",
      frame: "diner",
      light: "day",
      sky: "none",
    },
  },
  ramen: {
    colours: ["mixed", "shoyu", "miso", "matcha", "spicy", "noir"],
    frames: ["waves", "bamboo", "lacquer"],
    defaults: {
      colour: "mixed",
      frame: "waves",
      light: "day",
      sky: "none",
    },
  },
  sweets: {
    colours: ["mixed", "kesar", "pista", "rose", "chocolate", "noir"],
    frames: ["zari", "silver", "diamonds"],
    defaults: {
      colour: "mixed",
      frame: "zari",
      light: "day",
      sky: "none",
    },
  },
  holi: {
    colours: ["mixed", "gulal", "sunshine", "teal", "violet", "noir"],
    frames: ["splashes", "thalis", "bunting"],
    defaults: {
      colour: "mixed",
      frame: "splashes",
      light: "day",
      sky: "petals",
    },
  },
  eid: {
    colours: ["mixed", "emerald", "sapphire", "amethyst", "rose", "noir"],
    frames: ["stars", "arches", "lanterns"],
    defaults: {
      colour: "mixed",
      frame: "stars",
      light: "night",
      sky: "none",
    },
  },
  pongal: {
    colours: ["mixed", "terracotta", "turmeric", "leaf", "kumkum", "noir"],
    frames: ["kolam", "toran", "cane"],
    defaults: {
      colour: "mixed",
      frame: "kolam",
      light: "day",
      sky: "none",
    },
  },
  onam: {
    colours: ["mixed", "marigold", "chethi", "leaf", "vadamalli", "noir"],
    frames: ["kasavu", "leaf", "jasmine"],
    defaults: {
      colour: "mixed",
      frame: "kasavu",
      light: "day",
      sky: "petals",
    },
  },
  lunar: {
    colours: ["mixed", "crimson", "gold", "jade", "plum", "noir"],
    frames: ["lattice", "lacquer", "blossom"],
    defaults: {
      colour: "mixed",
      frame: "lattice",
      light: "day",
      sky: "petals",
    },
  },
  halloween: {
    colours: ["mixed", "pumpkin", "midnight", "moss", "blood", "noir"],
    frames: ["web", "candy", "fence"],
    defaults: {
      colour: "mixed",
      frame: "web",
      light: "night",
      sky: "none",
    },
  },
  wedding: {
    colours: ["mixed", "rose", "marigold", "ivory", "peacock", "noir"],
    frames: ["marigold", "zari", "petals"],
    defaults: {
      colour: "mixed",
      frame: "marigold",
      light: "day",
      sky: "petals",
    },
  },
  balloons: {
    colours: ["mixed", "candy", "ocean", "citrus", "grape", "noir"],
    frames: ["bunting", "stripes", "dots"],
    defaults: {
      colour: "mixed",
      frame: "bunting",
      light: "day",
      sky: "none",
    },
  },
  maple: {
    colours: ["mixed", "crimson", "amber", "russet", "moss", "noir"],
    frames: ["leaves", "plaid", "birch"],
    defaults: {
      colour: "mixed",
      frame: "leaves",
      light: "day",
      sky: "leaves",
    },
  },
  monsoon: {
    colours: ["mixed", "emerald", "indigo", "slate", "plum", "noir"],
    frames: ["ripples", "bricks", "bamboo"],
    defaults: {
      colour: "mixed",
      frame: "ripples",
      light: "day",
      sky: "none",
    },
  },
  blossom: {
    colours: ["mixed", "sakura", "plum", "peach", "leaf", "noir"],
    frames: ["petals", "gingham", "lattice"],
    defaults: {
      colour: "mixed",
      frame: "petals",
      light: "day",
      sky: "petals",
    },
  },
  beach: {
    colours: ["mixed", "lagoon", "coral", "sunset", "palm", "noir"],
    frames: ["waves", "towel", "rope"],
    defaults: {
      colour: "mixed",
      frame: "waves",
      light: "day",
      sky: "none",
    },
  },
  sunflower: {
    colours: ["mixed", "gold", "flame", "lemon", "cocoa", "noir"],
    frames: ["seeds", "fence", "burlap"],
    defaults: {
      colour: "mixed",
      frame: "seeds",
      light: "day",
      sky: "none",
    },
  },
  lotus: {
    colours: ["mixed", "rose", "violet", "gold", "jade", "noir"],
    frames: ["pads", "stone", "scales"],
    defaults: {
      colour: "mixed",
      frame: "pads",
      light: "day",
      sky: "none",
    },
  },
  cactus: {
    colours: ["mixed", "sage", "lime", "sunset", "desert", "noir"],
    frames: ["tiles", "blanket", "pebbles"],
    defaults: {
      colour: "mixed",
      frame: "tiles",
      light: "day",
      sky: "none",
    },
  },
  banyan: {
    colours: ["mixed", "forest", "olive", "dusk", "rust", "noir"],
    frames: ["figs", "weave", "brick"],
    defaults: {
      colour: "mixed",
      frame: "figs",
      light: "day",
      sky: "none",
    },
  },
  "tree-pixel": {
    colours: ["forest", "spruce", "holly", "gilded", "plum", "midnight"],
    frames: ["fine"],
    defaults: {
      colour: "forest",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "lotus-pixel": {
    colours: ["teal", "jade", "lagoon", "dusk", "moss", "ink"],
    frames: ["fine"],
    defaults: {
      colour: "teal",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "maple-pixel": {
    colours: ["rust", "amber", "crimson", "plum", "olive", "umber"],
    frames: ["fine"],
    defaults: {
      colour: "rust",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "pizza-pixel": {
    colours: ["tomato", "pesto", "paprika", "beet", "truffle", "charcoal"],
    frames: ["fine"],
    defaults: {
      colour: "tomato",
      frame: "fine",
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
  light: LightId;
  scene: HeroId;
  sky: SkyId;
}

/** The scene a page opens on. */
export const DEFAULT_HERO: HeroId = "flowers";

/**
 * The picture-first scenes: one plain light and nothing in the air (the
 * stage draws them calm), so the editor offers neither for them.
 */
export const PLAIN_HEROES: readonly HeroId[] = [
  "tree-pixel",
  "lotus-pixel",
  "maple-pixel",
  "pizza-pixel",
];
export const isPlainHero = (scene: HeroId) => PLAIN_HEROES.includes(scene);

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
      (isPlainHero(id) ? 1 : LIGHT_IDS.length * SKY_IDS.length) *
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

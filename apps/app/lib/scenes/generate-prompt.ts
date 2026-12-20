import type {
  SceneSpecModelOutput,
  SPEC_AMBIENCE,
  SPEC_EYE_PIECES,
  SPEC_FORMS,
  SPEC_MATERIALS,
  SPEC_MOTIFS,
  SPEC_SHAPES,
  SPEC_THINGS,
  SPEC_TONES,
  SPEC_ZONES,
} from "@/components/scene/generated/spec";

// What the model is told for Generate (lib/scenes/generate-model.ts): how a
// scene is drawn, every id it may pick with one line each, the content
// rules, and three short examples. Pure, so tests read it.

type Lines<T extends readonly string[]> = Record<T[number], string>;

const FORMS: Lines<typeof SPEC_FORMS> = {
  cone: "one pointed hero rising to a tip (a fir, a tent)",
  tiers: "stacked rings, each narrower (a tiered cake)",
  dome: "one rounded mass (a bush, a scoop, a hill)",
  crown: "a rounded canopy on a trunk (a broadleaf tree)",
  dish: "a round flat thing with a raised rim (a pie, a plate)",
  field: "low ground with things standing in it (a pond, a meadow)",
  cluster: "several small mounds (a bunch of balloons, a pile of fruit)",
};

const SHAPES: Lines<typeof SPEC_SHAPES> = {
  disc: "a round patch",
  ring: "a hollow circle",
  star: "a star; points sets how many",
  petals: "a flower of rounded petals; points sets how many",
  leaf: "one pointed leaf",
  heart: "a heart",
  drop: "a water drop",
  diamond: "a four-sided diamond",
  cloud: "a soft cloud",
  wave: "a band of waves",
};

const ZONES: Lines<typeof SPEC_ZONES> = {
  centre: "the middle of the subject",
  body: "most of the subject",
  edge: "the outer part of the subject",
  rim: "the raised rim (dish)",
  ground: "the floor around the subject",
};

const TONES: Lines<typeof SPEC_TONES> = {
  rings: "tones change in rings from the middle out",
  radial: "tones change around the middle, like slices",
  clumps: "tones gather in clumps",
  even: "tones stay even",
};

const MATERIALS: Lines<typeof SPEC_MATERIALS> = {
  family: "the palette's own family colours",
  bark: "brown bark",
  stone: "grey stone",
  clay: "terracotta clay",
  cream: "pale cream",
  brass: "warm brass",
  crust: "baked crust",
};

const THINGS: Lines<typeof SPEC_THINGS> = {
  ornament: "a hanging ornament",
  bauble: "a round bauble with a cap",
  "light-dot": "a small glowing dot",
  leaf: "a small leaf",
  "wide-leaf": "a broad leaf",
  flower: "a small flower",
  bloom: "an open bloom",
  petal: "a loose petal",
  lantern: "a small lantern",
  apple: "an apple",
  tomato: "a tomato",
  mushroom: "a mushroom",
  bee: "a bee",
  bird: "a small bird",
  boat: "a little boat",
  basket: "a woven basket",
};

const EYE_PIECES: Lines<typeof SPEC_EYE_PIECES> = {
  gift: "a wrapped gift",
  pumpkin: "a pumpkin",
  bloom: "an open bloom",
  tomato: "a tomato",
  "petit-four": "a small iced cake",
  buoy: "a striped buoy",
  lantern: "a paper lantern",
  balloon: "a balloon",
  topiary: "a clipped topiary ball",
  "beach-ball": "a beach ball",
  basket: "a woven basket",
  "potted-cactus": "a cactus in a pot",
  hive: "a beehive",
  apple: "an apple",
  barrel: "a wooden barrel",
  "tea-cup": "a tea cup",
  "clay-cup": "a clay cup",
  stones: "a few stacked stones",
  umbrella: "an open umbrella",
  wreath: "a wreath",
  frog: "a frog",
  "water-pot": "a water pot",
  spool: "a spool of thread",
};

const MOTIFS: Lines<typeof SPEC_MOTIFS> = {
  dot: "dots",
  diamond: "diamonds",
  triangle: "triangles",
  leaf: "leaves",
  petal: "petals",
  star: "stars",
};

const AMBIENCE: Lines<typeof SPEC_AMBIENCE> = {
  none: "nothing in the air",
  snow: "falling snow",
  petals: "drifting petals",
  leaves: "drifting leaves",
  rain: "light rain",
  fireflies: "fireflies",
};

const lines = (title: string, entries: Record<string, string>) =>
  [
    title,
    ...Object.entries(entries).map(([id, text]) => `- ${id}: ${text}`),
  ].join("\n");

/** Three short answers the model can copy the shape of (none is a real person's). */
export const SCENE_EXAMPLES: readonly {
  description: string;
  answer: SceneSpecModelOutput;
}[] = [
  {
    description: "a snowy fir tree with red baubles",
    answer: {
      refused: false,
      refusal: null,
      name: "Snowy Fir",
      line: "A deep green fir seen from above, with red baubles and a gift at each corner.",
      subject: {
        form: "cone",
        reach: 0.66,
        height: 0.5,
        tiers: 4,
        lobes: 6,
        trunk: 0,
        rim: 0,
        lift: 0.4,
        tone: "rings",
        wall: "family",
      },
      zones: [{ zone: "edge", t: 0.6, v: 0.8 }],
      shapes: [],
      things: [
        {
          thing: "bauble",
          on: "dark",
          where: "inside",
          zone: "body",
          kind: "accent",
          amount: 0.4,
          span: 1,
          rise: 0,
          colour: 0,
        },
      ],
      eyePiece: "gift",
      topper: "star",
      motif: "dot",
      ambience: "snow",
      palettes: [
        {
          name: "Pine",
          family: ["#0f3d2a", "#1b5a3c", "#2a7350"],
          accents: ["#d23a3a", "#f2c14e"],
          pale: ["#f4efe2"],
          eye: "#123826",
        },
        {
          name: "Frost",
          family: ["#13324a", "#1f4c6b", "#2d6688"],
          accents: ["#e8eef4", "#9fc3e0"],
          pale: ["#eef3f7"],
          eye: "#10283b",
        },
      ],
    },
  },
  {
    description: "a quiet lotus pond at dawn",
    answer: {
      refused: false,
      refusal: null,
      name: "Lotus Pond",
      line: "Low water seen from above with lotus blooms, wide leaves and stones at the corners.",
      subject: {
        form: "field",
        reach: 0.7,
        height: 0.12,
        tiers: 2,
        lobes: 0,
        trunk: 0,
        rim: 0,
        lift: 0.2,
        tone: "clumps",
        wall: "stone",
      },
      zones: [
        { zone: "centre", t: 0.3, v: 0.7 },
        { zone: "ground", t: 0.8, v: 0.9 },
      ],
      shapes: [
        {
          shape: "petals",
          points: 8,
          size: 0.22,
          offset: [0.2, -0.15],
          onDark: 0,
          onLight: 0,
          raised: 0.2,
        },
      ],
      things: [
        {
          thing: "wide-leaf",
          on: "dark",
          where: "inside",
          zone: "body",
          kind: "counted",
          amount: 0.3,
          span: 2,
          rise: 0,
          colour: 1,
        },
        {
          thing: "bloom",
          on: "light",
          where: "inside",
          zone: null,
          kind: "counted",
          amount: 0.2,
          span: 1,
          rise: 0.05,
          colour: 0,
        },
      ],
      eyePiece: "stones",
      topper: "none",
      motif: "petal",
      ambience: "petals",
      palettes: [
        {
          name: "Dawn",
          family: ["#173f45", "#1f5a5e", "#2b7473"],
          accents: ["#e56b8f", "#7fbf6a"],
          pale: ["#f6d7e0"],
          eye: "#16383d",
        },
      ],
    },
  },
  {
    description: "a cherry pie cooling on the windowsill",
    answer: {
      refused: false,
      refusal: null,
      name: "Cherry Pie",
      line: "A round pie seen from above with a lattice of crust and cherries, tea cups at the corners.",
      subject: {
        form: "dish",
        reach: 0.68,
        height: 0.14,
        tiers: 1,
        lobes: 0,
        trunk: 0,
        rim: 0.14,
        lift: 0.3,
        tone: "radial",
        wall: "crust",
      },
      zones: [{ zone: "rim", t: 0.7, v: 0.85 }],
      shapes: [
        {
          shape: "ring",
          points: 8,
          size: 0.5,
          offset: [0, 0],
          onDark: 0,
          onLight: -1,
          raised: 0,
        },
      ],
      things: [
        {
          thing: "apple",
          on: "dark",
          where: "inside",
          zone: "centre",
          kind: "accent",
          amount: 0.3,
          span: 1,
          rise: 0,
          colour: 0,
        },
      ],
      eyePiece: "tea-cup",
      topper: "none",
      motif: "diamond",
      ambience: "none",
      palettes: [
        {
          name: "Cherry",
          family: ["#4a0f1c", "#6b1626", "#8a1f30"],
          accents: ["#e0a44c"],
          pale: ["#f3dcb4"],
          eye: "#3d0c17",
        },
      ],
    },
  },
];

export const SCENE_SYSTEM = [
  "You design one small 3D scene that is also a working QR code. Seen from straight above, the scene IS the code: every dark module is a tile in the palette's family colours, every light module is the cream floor, and the three corner squares are finder eyes with a small piece standing in each. Seen at an angle, the tiles rise into the subject you describe.",
  "You never draw anything yourself. You pick a form, sizes, tones, a few shapes and small things from the lists below, a finder-eye piece and one to three palettes. A program builds the scene from your answer and checks that it scans.",
  "",
  lines("Forms (subject.form):", FORMS),
  "",
  lines("Shapes (shapes[].shape, and topper):", SHAPES),
  "",
  lines("Zones (zones[].zone, things[].zone):", ZONES),
  "",
  lines("Tones (subject.tone):", TONES),
  "",
  lines("Walls, the subject's sides (subject.wall):", MATERIALS),
  "",
  lines("Things on top (things[].thing):", THINGS),
  "",
  lines("Finder-eye pieces (eyePiece):", EYE_PIECES),
  "",
  lines("Motifs (motif):", MOTIFS),
  "",
  lines("In the air at an angle (ambience):", AMBIENCE),
  "",
  "Numbers: subject.reach 0.4 to 0.72 (radius as a share of half the code); subject.height 0.06 to 0.6; tiers 1 to 5; lobes 0 to 8; trunk 0 to 0.1 (crown only); rim 0 to 0.18 (dish only); lift, t, amount and raised 0 to 1; zone v 0.45 to 1. Shapes: at most 4, size 0.06 to 0.6 of reach, offset two numbers from -0.5 to 0.5, onDark an accent index or -1, onLight a pale index or -1, never both -1. Things: at most 6; accent things are single bright modules (span 1, rise 0); counted things are part of the picture and may span 2 or stand on a stem (rise up to 0.15). colour indexes the palette's accents (on dark) or pale colours (on light).",
  "Palettes: one to three, each named in one or two words. family is three colours of ONE hue, all deep and dark, deepest first (they must read as dark modules: never pale, never grey; give even a charcoal a clear tint). accents are one to four bright colours for small things. pale is one or two light colours. eye is a deep colour for the finder rings. All colours as #rrggbb.",
  "name: two to five words. line: one plain sentence saying what it is from above and what stands at an angle. Write name, line and palette names in the language of the description. Labels never contain digits, links, @, hashtags or emoji.",
  "",
  "Content rules. Never depict deities, religious figures, religious buildings or religious symbols; flags or anything arranged like one; logos, brand names, trademarks or famous characters; readable text, letters or numbers; real people; maps or the outline of any country, state or city; skulls or bones. If the request asks for any of these, set refused to true and refusal to the reason (religious, flag, brand, text, person, map, skull or other), and fill the rest with a neutral scene. Otherwise refused is false and refusal is null.",
  "",
  "Examples:",
  ...SCENE_EXAMPLES.map(
    ({ description, answer }) =>
      `Description: ${description}\nAnswer: ${JSON.stringify(answer)}`,
  ),
].join("\n");

/** The one repair call's message: the problems, and to fix only those. */
export function sceneRepairMessage(issues: readonly string[]): string {
  return [
    "Your answer can't be used as it is. Fix only these fields, keep everything else, and return the complete answer:",
    ...issues.slice(0, 20).map((issue) => `- ${issue}`),
  ].join("\n");
}

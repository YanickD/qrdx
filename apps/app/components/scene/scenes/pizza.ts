import * as THREE from "three";
import { createRandom } from "../random";
import {
  type Ambience,
  accentMarks,
  crownSprays,
  Foliage,
  foliageMaterial,
  foliageState,
  frameHero,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  moduleGrid,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  organicBase,
  organicSide,
  paleMarks,
  setFoliageTurn,
  sprayCrown,
  type TileFamilies,
  tileTone,
  turnCurves,
} from "./organic-kit";
import {
  bodyMaterial,
  clayTexture,
  crustTexture,
  cutSliceGeometry,
  type DishPaint,
  dishTopTexture,
  dollopGeometry,
  foldBody,
  latheBody,
  lyingCards,
  mushroomSliceGeometry,
  oliveRingGeometry,
  type PiecePose,
  Pieces,
  type PlacedSet,
  pieceMaterial,
  pieceOn,
  placeCards,
  risingAir,
  shadowed,
  shiftedGrid,
  spacedDarks,
  tomatoSliceTexture,
  wholeTomatoGeometry,
  woodTexture,
} from "./organic-solids";
import { QUIET } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * A pizza on a wooden board, in the organic look. Seen from straight above
 * it is a plain code: the dark modules under the pizza in its sauce's
 * family, the rest in the board's wood, the finder eyes in basil or
 * tomato. At an angle the tiles pale to stone and the board stands on
 * them: a round pizza with a puffed, blistered crust, melted cheese over
 * its sauce, toppings lying on it (each over its own dark module), a
 * little steam; cherry tomatoes and basil leaves in two finder eyes and a
 * pot of basil in the third. As it turns the board and the pizza fold
 * down into the slab and every topping comes down onto its module.
 * The colour choice is the pizza.
 */

export const PIZZA_IDS = ["tomato", "basil", "truffle"] as const;
type PizzaId = (typeof PIZZA_IDS)[number];

interface PizzaLook extends TileFamilies {
  /** The top's paint: sauce, its pools, cheese, baked marks, herbs */
  top: DishPaint;
  /** What lies on it in slices, and their tone */
  slice: "mushroom" | "tomato";
  sliceTone: number;
  /** Fresh cheese in soft dollops */
  cheese: number;
  /** Olive rings */
  olive: number;
  /** The basil's leaves, lit tones */
  basil: readonly number[];
  /** The accent marks' colours on a few of the pizza's tiles, seen from above */
  flecks: readonly number[];
  /** The paving at an angle: two close stone tones */
  stone: readonly [number, number];
}

const LOOKS: Record<PizzaId, PizzaLook> = {
  // A margherita: tomato sauce, cheese, tomato and basil
  tomato: {
    canopy: [0x76_1c_12, 0x6a_18_10, 0x80_22_16, 0x60_16_0e],
    ground: [0x4a_2e_1e, 0x54_34_20, 0x40_28_1a, 0x5c_3a_24],
    eye: 0x1f_4a_1c,
    flecks: [0x2a_8a_3a],
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
    top: {
      sauce: "#c8341c",
      deep: "#8e1e10",
      cheese: "#fbeed2",
      char: "#7a3a14",
      herb: "#2f6a22",
    },
    slice: "tomato",
    sliceTone: 0xff_ff_ff,
    cheese: 0xff_f6_e4,
    olive: 0x2a_22_2a,
    basil: [0x5a_ac_3c, 0x4a_9a_30, 0x66_b8_46],
  },
  // Pesto: a green sauce, cheese, tomato slices and basil
  basil: {
    canopy: [0x1a_2e_0c, 0x16_2a_0a, 0x1e_34_0e, 0x14_26_08],
    ground: [0x4a_2e_1e, 0x54_34_20, 0x40_28_1a, 0x5c_3a_24],
    eye: 0x7a_1c_14,
    flecks: [0xc8_2a_2a],
    stone: [0xd4_cc_b8, 0xc6_bd_a6],
    top: {
      sauce: "#6a9430",
      deep: "#3e6a1a",
      cheese: "#f8f0d8",
      char: "#6a4a1a",
      herb: "#24501a",
    },
    slice: "tomato",
    sliceTone: 0xff_ff_ff,
    cheese: 0xff_f8_ea,
    olive: 0x2a_22_2a,
    basil: [0x4a_9a_30, 0x3e_88_28, 0x58_a8_3a],
  },
  // A white pizza with mushrooms, olives and herbs
  truffle: {
    canopy: [0x4a_2e_1e, 0x54_36_22, 0x40_28_18, 0x5a_3c_26],
    ground: [0x2e_2b_2e, 0x36_32_30, 0x28_26_28, 0x3a_34_30],
    eye: 0x2a_3e_1c,
    flecks: [0xb0_7a_2a],
    stone: [0xd2_ca_be, 0xc2_b9_ab],
    top: {
      sauce: "#f2e4c0",
      deep: "#d8c08e",
      cheese: "#fff8e6",
      char: "#8a5a24",
      herb: "#3e6024",
    },
    slice: "mushroom",
    sliceTone: 0xd8_bc_94,
    cheese: 0xff_f6_e0,
    olive: 0x26_20_26,
    basil: [0x52_8a_34, 0x46_7c_2c, 0x5e_96_3c],
  },
};

const BASIL_LEAF: LeafPaint = {
  heart: "#b4d4a0",
  shape: "oval",
  tip: "#f4ffe8",
  vein: "#eaffd8",
};

/** The view's side (the free corner): what faces the camera, where the sun is. */
const SIDE = organicSide(false);
/** How far the slab reaches past the code at an angle, in modules (the board's edge and a little stone) */
const MARGIN = 0.75;

/** The board: a square of wood the size of the code, its corners rounded and its edges bevelled. */
function boardGeometry(halfWidth: number, height: number, corner: number) {
  const w = halfWidth;
  const c = corner;
  const shape = new THREE.Shape();
  shape.moveTo(-w + c, -w);
  shape.lineTo(w - c, -w);
  shape.quadraticCurveTo(w, -w, w, -w + c);
  shape.lineTo(w, w - c);
  shape.quadraticCurveTo(w, w, w - c, w);
  shape.lineTo(-w + c, w);
  shape.quadraticCurveTo(-w, w, -w, w - c);
  shape.lineTo(-w, -w + c);
  shape.quadraticCurveTo(-w, -w, -w + c, -w);
  const bevel = Math.min(0.18, height * 0.3);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 8,
    depth: height - bevel * 2,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, bevel, 0);
}

/** The pizza's body: a thin base and a puffed crust round it, turned from one profile. */
export function pizzaProfile(radius: number, crust: number, height: number) {
  const r = radius;
  const w = crust;
  const h = height;
  const floor = 0.42 * h;
  return {
    floor,
    profile: [
      [0, 0],
      [r - 0.6, 0],
      [r - 0.2, 0.06],
      [r - 0.02, 0.3 * h],
      [r, 0.55 * h],
      [r - 0.12, 0.82 * h],
      [r - 0.4, 0.98 * h],
      [r - w * 0.5, h],
      [r - w * 0.78, 0.9 * h],
      [r - w, 0.62 * h],
      [r - w - 0.2, floor + 0.04],
      [r - w - 0.6, floor],
      [0, floor],
    ] as [number, number][],
  };
}

type Kind = "basil" | "cheese" | "olive" | "slice";
/** The toppings by turns, so each kind is spread over the whole pizza */
const TOPPING_ORDER: readonly Kind[] = [
  "slice",
  "cheese",
  "basil",
  "slice",
  "olive",
  "cheese",
  "basil",
  "slice",
  "olive",
  "cheese",
];

/** What one look puts on the board. */
interface LookParts {
  accents: number;
  /** The cards and pieces that come down onto their modules */
  sets: (Foliage | Pieces)[];
  group: THREE.Group;
  turn: (k: number, t: number) => void;
}

export function buildPizza({
  choice,
  dark,
  motion,
  rand,
  size,
}: BuildContext): THREE.Group {
  const half = size / 2;
  // The floor round the code: its quiet zone and a narrow margin
  const tile = half + QUIET + 2;
  const group = new THREE.Group();
  const grid = moduleGrid(dark);
  const { cells, darks } = grid;
  /** Props as large against the code on a long link (heights a little less) */
  const grow = (size / 29) ** 0.42;
  const big = (size / 29) ** 0.8;
  const seed = Math.floor(rand() * 1_000_000);

  // ---- Sizes: the board, the pizza on it, its crust
  const boardHalf = half + 0.25;
  const boardHeight = 0.8 * grow;
  const pizzaRadius = half * 0.84;
  const crustWidth = 1.7 * big;
  const crustHeight = 1.2 * grow;
  const pizza = pizzaProfile(pizzaRadius, crustWidth, crustHeight);
  const topY = boardHeight + pizza.floor + 0.03;
  const canopyOf = (cell: Module) => !cell.eye && cell.r < pizzaRadius - 0.3;
  const canopy = cells.map(canopyOf);

  // ---- The eyes: which is at the back (the basil pot), which at the sides
  const eyeMiddles = grid.eyes.map(
    (eye) => new THREE.Vector3(eye.x + 3.5 - half, 0, eye.y + 3.5 - half),
  );
  const back = eyeMiddles.reduce((a, b) => (b.x + b.z < a.x + a.z ? b : a));
  const sides = eyeMiddles.filter((eye) => eye !== back);
  const inEye = (cell: Module, eye: THREE.Vector3) =>
    Math.abs(cell.cx - eye.x) < 3.5 && Math.abs(cell.cz - eye.z) < 3.5;

  // ---- The base, and each look's tiles as the code faces you
  const base = organicBase({ grid, tile });
  group.add(...base.objects);
  const tones = {} as Record<PizzaId, THREE.Color[]>;
  for (const id of PIZZA_IDS) {
    tones[id] = cells.map((cell) =>
      tileTone(
        LOOKS[id],
        cell,
        canopy[cell.index] === true,
        seed % 97,
        new THREE.Color(),
      ),
    );
  }

  // ---- The bodies every look shares: the board, the pizza's shape, the pot
  const body = new THREE.Group();
  const grain = woodTexture("#c08a56", "#7a4a26");
  grain.repeat.set(1 / 9, 1 / 9);
  const board = new THREE.Mesh(
    boardGeometry(boardHalf, boardHeight, 2.4 * big),
    bodyMaterial(0xff_ff_ff, grain, 0.78),
  );
  body.add(shadowed(board));
  const crustPicture = crustTexture();
  crustPicture.repeat.set(9, 1);
  const crustMaterial = bodyMaterial(0xff_ff_ff, crustPicture, 0.8);
  const crust = new THREE.Mesh(latheBody(pizza.profile, 72), crustMaterial);
  crust.position.y = boardHeight;
  body.add(shadowed(crust));
  const topMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.62);
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(pizzaRadius - crustWidth + 0.2, 72).rotateX(
      -Math.PI / 2,
    ),
    topMaterial,
  );
  top.position.y = topY - 0.02;
  top.receiveShadow = true;
  body.add(top);
  // A clay pot of basil in the back eye
  const potHeight = 2.8 * grow;
  const potRadius = 2.1 * grow;
  const pot = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [potRadius * 0.72, 0],
        [potRadius * 0.8, 0.08 * potHeight],
        [potRadius * 0.92, 0.78 * potHeight],
        [potRadius * 1.04, 0.8 * potHeight],
        [potRadius * 1.06, potHeight],
        [potRadius * 0.94, potHeight],
        [potRadius * 0.9, 0.9 * potHeight],
        [0, 0.88 * potHeight],
      ],
      36,
    ),
    bodyMaterial(0xff_ff_ff, clayTexture("#c46a40"), 0.88),
  );
  pot.position.set(back.x, boardHeight, back.z);
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(potRadius * 0.9, 28).rotateX(-Math.PI / 2),
    bodyMaterial(0x4a_32_22, undefined, 1),
  );
  soil.position.set(back.x, boardHeight + 0.9 * potHeight, back.z);
  body.add(shadowed(pot), soil);
  group.add(body);
  const potTop = boardHeight + 0.9 * potHeight;

  // ---- What every look shares: how cards and pieces are drawn
  const state = foliageState();
  const basilCards = foliageMaterial(leafCardAtlas(BASIL_LEAF), state, "card");
  const slicePicture = tomatoSliceTexture();
  const tallest = potTop + 5.6 * grow;

  /** One look's toppings, eye pieces and basil (each look the same places, its own colours and tiles). */
  const lookParts = (id: PizzaId): LookParts => {
    const look = LOOKS[id];
    // Every look draws the same stream, so each pizza is laid out alike
    const random = createRandom(seed + 10);
    const parts = new THREE.Group();
    const tileOf = (cell: Module) => tones[id][cell.index] as THREE.Color;
    const own = new THREE.Color();
    const pose = (
      cell: Module,
      y: number,
      width: number,
      tall: number,
      tone: number,
      jitter = 0.28,
    ): PiecePose =>
      pieceOn(
        cell,
        y,
        new THREE.Vector3(width, tall, width),
        own.setHex(tone),
        tileOf(cell),
        random,
        { jitter, tip: 0.08 },
      );

    // The toppings: on the pizza's top, spread out, each kind by turns
    const onTop = darks.filter(
      (cell) => !cell.eye && cell.r < pizzaRadius - crustWidth - 0.9,
    );
    const spots = spacedDarks(onTop, 2.25 * big, random);
    const byKind: Record<Kind, PiecePose[]> = {
      basil: [],
      cheese: [],
      olive: [],
      slice: [],
    };
    const leafCells: Module[] = [];
    for (const [i, cell] of spots.entries()) {
      const kind = TOPPING_ORDER[i % TOPPING_ORDER.length] as Kind;
      if (kind === "basil") {
        leafCells.push(cell);
        continue;
      }
      const sizes = {
        cheese: [2.1 * big, 2],
        olive: [1.15 * big, 1],
        slice: look.slice === "tomato" ? [2.3 * big, 1.4] : [2.2 * big, 1.3],
      }[kind] as [number, number];
      const tone =
        kind === "cheese"
          ? look.cheese
          : kind === "olive"
            ? look.olive
            : look.sliceTone;
      byKind[kind].push(pose(cell, topY, sizes[0], sizes[1], tone));
    }
    const leafSize = 2.8 * big;
    const lying = lyingCards({
      cells: leafCells,
      lift: 0.25,
      rand: random,
      size: leafSize,
      tileOf,
      tones: look.basil,
      view: SIDE.toward,
      y: topY + 0.12,
    });

    // The side eyes: cherry tomatoes on the eye's middle, basil round them
    const tomatoes: PiecePose[] = [];
    for (const eye of sides) {
      const middle = darks.filter((cell) => cell.eyeCore && inEye(cell, eye));
      for (const cell of spacedDarks(middle, 1.35, random, 4)) {
        tomatoes.push(
          pose(cell, boardHeight, 1.75 * big, 1.6, 0xff_ff_ff, 0.2),
        );
      }
      const ring = darks.filter(
        (cell) => cell.eye && !cell.eyeCore && inEye(cell, eye),
      );
      lying.push(
        ...lyingCards({
          cells: spacedDarks(ring, 2.6, random, 3),
          lift: 0.3,
          rand: random,
          size: leafSize * 0.9,
          tileOf,
          tones: look.basil,
          view: SIDE.toward,
          y: boardHeight + 0.08,
        }),
      );
    }

    // The basil in the pot: a small round plant of the kit's sprays
    const plantGrid = shiftedGrid(grid, back.x, back.z);
    const plant = placeCards(
      sprayCrown({
        density: 4.6,
        grid: plantGrid,
        leaf: 1.6 * grow,
        rand: random,
        sprays: crownSprays(
          {
            axis: -Math.PI / 4,
            base: 0,
            open: 0,
            reach: [3.3 * grow, 3 * grow],
            tiers: 3,
            top: 5.4 * grow,
          },
          random,
        ),
        sun: SIDE.sun,
        tileOf,
        tones: { lit: look.basil, mix: 0.3, shade: 0x24_5a_30 },
        view: SIDE.toward,
      }),
      back.x,
      potTop - 0.4,
      back.z,
    );

    const leaves = new Foliage(
      [...lying, ...plant],
      basilCards.material,
      basilCards.depth,
      random,
    );
    parts.add(leaves.mesh);

    // The pieces: one instanced mesh per kind
    const sets: (Foliage | Pieces)[] = [leaves];
    const solid = (
      poses: PiecePose[],
      geometry: THREE.BufferGeometry,
      material: THREE.Material | THREE.Material[],
    ) => {
      if (poses.length === 0) return;
      const pieces = new Pieces(poses, geometry, material);
      parts.add(pieces.mesh);
      sets.push(pieces);
    };
    if (look.slice === "tomato") {
      // The side and the underside in the skin's red, the cut face its picture
      const skin = pieceMaterial(state, { color: 0xb8_22_12, roughness: 0.45 });
      solid(byKind.slice, cutSliceGeometry(), [
        skin,
        pieceMaterial(state, { map: slicePicture, roughness: 0.4 }),
        skin,
      ]);
    } else {
      solid(
        byKind.slice,
        mushroomSliceGeometry(),
        pieceMaterial(state, { roughness: 0.7, vertexColors: true }),
      );
    }
    solid(
      byKind.cheese,
      dollopGeometry(),
      pieceMaterial(state, { roughness: 0.55 }),
    );
    solid(
      byKind.olive,
      oliveRingGeometry(),
      pieceMaterial(state, { roughness: 0.3 }),
    );
    solid(
      tomatoes,
      wholeTomatoGeometry(),
      pieceMaterial(state, { roughness: 0.28, vertexColors: true }),
    );

    // The accents: a few brighter marks under the pizza (hidden by it at an angle)
    const marks = accentMarks({
      colours: look.flecks,
      dark,
      grid,
      into: parts,
      kind: (i) => (i % 3 === 0 ? "leaf" : "dot"),
      rand: random,
      share: 0.5,
      where: (cell) => canopy[cell.index] === true,
    });
    const pale = new THREE.Color(look.stone[0]);
    return {
      accents: marks.placed.length,
      group: parts,
      sets,
      turn(k, t) {
        for (const set of sets) {
          set.mesh.visible = t < 0.995;
          set.turn(k);
        }
        paleMarks(marks.materials, pale, base.stone.uStone.value);
      },
    };
  };

  // ---- The air: a little steam off the pizza (built only with motion on)
  const effects: Ambience[] = [];
  if (motion) {
    const steam = risingAir({
      at: new THREE.Vector3(0, topY + 0.6, 0),
      count: Math.round(12 * (size / 29) ** 0.6),
      height: 9 * grow,
      opacity: 0.3,
      size: 3.6 * grow,
      speed: 0.9,
      width: pizzaRadius * 1.1,
    });
    effects.push(steam);
    group.add(steam.object);
  }

  // ---- A look is built when it is first shown, and kept
  const living = new THREE.Group();
  living.userData.keep = true;
  group.add(living);
  // The bodies turn and are repainted after the stage's first merge: keep them whole
  body.userData.keep = true;
  const built: Partial<Record<PizzaId, LookParts>> = {};
  const lookOf = (id: PizzaId): LookParts => {
    let parts = built[id];
    if (!parts) {
      parts = lookParts(id);
      living.add(parts.group);
      built[id] = parts;
    }
    return parts;
  };
  const tops: Partial<Record<PizzaId, THREE.Texture>> = {};

  let current: PizzaId = "tomato";
  let turned = 0;
  const onTurn = (t: number) => {
    turned = t;
    const curves = turnCurves(t, motion === true);
    base.turn(t, curves, MARGIN);
    setFoliageTurn(state, curves);
    lookOf(current).turn(curves.k, t);
    foldBody(body, curves.k);
  };
  group.userData.onTurn = onTurn;
  group.userData.applyOptions = (options: { colour: string }) => {
    current = (PIZZA_IDS as readonly string[]).includes(options.colour)
      ? (options.colour as PizzaId)
      : "tomato";
    const look = LOOKS[current];
    for (const id of PIZZA_IDS) {
      const parts = id === current ? lookOf(id) : built[id];
      if (parts) parts.group.visible = id === current;
    }
    tops[current] ??= dishTopTexture(look.top);
    topMaterial.map = tops[current] as THREE.Texture;
    topMaterial.needsUpdate = true;
    base.paint(
      { bed: look.ground[1] as number, stone: look.stone },
      (cell) => tones[current][cell.index] as THREE.Color,
    );
    group.userData.accentCount = lookOf(current).accents;
    onTurn(turned);
  };
  if (motion) {
    group.userData.onFrame = (time: number) => {
      state.uTime.value = time;
    };
    group.userData.effects = effects;
  }

  frameHero(group, {
    footprint: (t) => tile * base.widthAt(t, MARGIN),
    half,
    tallest,
    tile,
  });
  /** For checks: each look's cards and pieces, built on demand */
  group.userData.pieceSets = (id: PizzaId): PlacedSet[] => lookOf(id).sets;
  group.userData.applyOptions({ colour: choice?.colour ?? "tomato" });
  return group;
}

/** The scene: calm light and one soft shadow, a little steam, a quick soft turn. */
export const pizza: SceneDefinition = {
  id: "pizza",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build: buildPizza,
};

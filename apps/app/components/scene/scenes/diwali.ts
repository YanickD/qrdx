import * as THREE from "three";
import { createRandom } from "../random";
import {
  type Ambience,
  accentMarks,
  airBox,
  createDrift,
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
  smoothStep,
  type TileFamilies,
  tileTone,
  turnCurves,
} from "./organic-kit";
import {
  bodyMaterial,
  fadeBody,
  flames,
  foldBody,
  lampGeometry,
  latheBody,
  lyingCards,
  type PiecePose,
  Pieces,
  type PlacedSet,
  petalRingsTexture,
  pieceMaterial,
  pieceOn,
  plasterTexture,
  roundedDiscProfile,
  ruffleGeometry,
  shadowed,
  smoothLathe,
  spacedDarks,
  teaLightGeometry,
} from "./organic-solids";
import { QUIET } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * Diwali lamps in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the rangoli in its colour's family,
 * the rest in the courtyard's deep floor, the finder eyes in a third
 * colour. At an angle the tiles pale to stone and a low round platform
 * stands on them with a rangoli painted on its top, a tall brass lamp
 * with five flames at its middle, a ring of lit clay lamps round its edge
 * and a garland of marigolds round its foot; a large clay lamp and
 * marigolds in two finder eyes, a brass bowl of water with floating
 * flowers and lamps in the third, small tea lights on the floor. The
 * flames flicker and glow with motion on, and a few petals drift. As it
 * turns the flames go out, the platform and the lamp fold down into the
 * slab and every lamp and flower comes down onto its module. No figures,
 * no writing. The colour choice is the rangoli.
 */

export const DIWALI_IDS = ["kumkum", "peacock", "marigold"] as const;
type DiwaliId = (typeof DIWALI_IDS)[number];

interface DiwaliLook extends TileFamilies {
  /** The rangoli's colours by rings (CSS), painted on `floor` */
  rangoli: readonly [string, string, string, string];
  /** The platform's plaster (CSS), the rangoli's ground */
  floor: string;
  /** The accent marks' colours on a few of the rangoli's tiles, seen from above */
  flecks: readonly number[];
  /** The paving at an angle: two close stone tones */
  stone: readonly [number, number];
}

const LOOKS: Record<DiwaliId, DiwaliLook> = {
  // Kumkum red, marigold, white and leaf green
  kumkum: {
    canopy: [0x6e_12_20, 0x62_10_1c, 0x78_16_24, 0x5a_0e_1a],
    ground: [0x3e_22_1c, 0x46_26_1e, 0x36_1e_18, 0x4e_2a_20],
    eye: 0x1e_4a_2a,
    flecks: [0xe0_a0_2a],
    stone: [0xd8_cc_bc, 0xca_bc_aa],
    floor: "#9a3428",
    rangoli: ["#e23a4e", "#ffb82e", "#fff2dc", "#2e9a5a"],
  },
  // Peacock blues and greens with gold
  peacock: {
    canopy: [0x0e_3e_4e, 0x0c_38_46, 0x12_46_56, 0x0a_32_40],
    ground: [0x26_22_36, 0x2c_26_3c, 0x22_1e_30, 0x30_2a_40],
    eye: 0x2a_1e_5a,
    flecks: [0x2a_b0_a0],
    stone: [0xd2_cc_c2, 0xc4_bd_b2],
    floor: "#1c5662",
    rangoli: ["#20b0b4", "#ffd060", "#3a5ad8", "#4aa84a"],
  },
  // Marigold orange and yellow with white and red
  marigold: {
    canopy: [0x7a_36_08, 0x6e_30_06, 0x84_3c_0a, 0x66_2c_06],
    ground: [0x3a_24_14, 0x42_28_16, 0x34_20_12, 0x48_2c_18],
    eye: 0x6a_12_2a,
    flecks: [0xff_c0_2a],
    stone: [0xd8_ce_bc, 0xca_be_aa],
    floor: "#8e4412",
    rangoli: ["#ff8a14", "#ffd236", "#fff4e0", "#d42a44"],
  },
};

/** Marigold heads by turns: orange, yellow, deep orange */
const MARIGOLDS = [0xf2_8a_12, 0xff_ba_1c, 0xe0_66_0c] as const;
/** A loose marigold petal, tinted by its tone */
const PETAL: LeafPaint = {
  heart: "#ffe2b8",
  shape: "oval",
  tip: "#fff8ee",
};
/** Clay lamps by turns */
const CLAY = [0xc4_62_36, 0xb2_52_2c, 0xd2_76_46] as const;

/** The view's side (the free corner): what faces the camera, where the sun is. */
const SIDE = organicSide(false);
/** How far the slab reaches past the code at an angle, in modules */
const MARGIN = 0.3;

/**
 * The tall brass lamp: a round stepped foot, a slim stem with two knobs,
 * a wide bowl drawn out to five spouts, a small finial; about 6.2 tall.
 */
const STAND: readonly [number, number][] = [
  [0, 0],
  [1.55, 0],
  [1.65, 0.1],
  [1.6, 0.28],
  [1.3, 0.4],
  [0.95, 0.48],
  [0.8, 0.62],
  [0.5, 0.8],
  [0.3, 1],
  [0.24, 1.3],
  [0.22, 1.9],
  [0.4, 2],
  [0.42, 2.15],
  [0.24, 2.28],
  [0.2, 3.4],
  [0.36, 3.5],
  [0.38, 3.62],
  [0.2, 3.74],
  [0.18, 4.3],
  [0.32, 4.42],
  [0.9, 4.62],
  [1.35, 4.8],
  [1.5, 4.95],
  [1.52, 5.05],
  [1.38, 5.08],
  [1.1, 4.94],
  [0.4, 4.86],
  [0.22, 4.95],
  [0.16, 5.4],
  [0.28, 5.6],
  [0.16, 5.85],
  [0, 6.2],
];
const SPOUTS = 5;
/** Where each spout's wick is, before the lamp is scaled */
const WICK = { r: 1.66, y: 5.1 };

function standGeometry(turn: number): THREE.BufferGeometry {
  const geometry = latheBody(STAND, 60);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const x = position.getX(i);
    const z = position.getZ(i);
    if (y < 4.55 || Math.hypot(x, z) < 0.6) continue;
    // The bowl's rim drawn out to five spouts
    const lobe = Math.max(0, Math.cos(SPOUTS * (Math.atan2(z, x) - turn))) ** 6;
    const out = 1 + 0.24 * lobe * smoothStep(4.55, 5, y);
    position.setX(i, x * out);
    position.setZ(i, z * out);
  }
  return smoothLathe(geometry);
}

/** A wide shallow brass bowl (an urli), about 6.2 across and 1.3 tall; water stands in it at 0.95. */
const BOWL: readonly [number, number][] = [
  [0, 0],
  [1.5, 0],
  [2.3, 0.3],
  [2.85, 0.8],
  [3.05, 1.15],
  [3.1, 1.28],
  [2.96, 1.3],
  [2.82, 1.1],
  [2.5, 0.8],
  [1.5, 0.45],
  [0, 0.4],
];
const WATER = { r: 2.6, y: 0.95 };

/** One lamp's flame: which piece it sits on, and where its wick is on that piece (at its own size 1). */
interface Wick {
  pieces: Pieces;
  index: number;
  local: THREE.Vector3;
}

interface LookParts {
  accents: number;
  /** Flickers the flames */
  frame: (time: number) => void;
  /** The flames' glow, an effect (shown with motion on) */
  glow: Ambience;
  group: THREE.Group;
  /** The lamps, flowers and petals that come down onto their modules */
  sets: (Foliage | Pieces)[];
  turn: (k: number, t: number) => void;
}

export function buildDiwali({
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

  // ---- Sizes: the platform and its rangoli
  const reach = half * 0.6;
  const platform = 1.0 * grow;
  const canopyOf = (cell: Module) => !cell.eye && cell.r < reach - 0.3;
  const canopy = cells.map(canopyOf);

  // ---- The eyes: the bowl of water in one at the side (the brass lamp
  // would stand in front of one at the back), large clay lamps in the others
  const eyeMiddles = grid.eyes.map(
    (eye) => new THREE.Vector3(eye.x + 3.5 - half, 0, eye.y + 3.5 - half),
  );
  const back = eyeMiddles.reduce((a, b) => (b.x + b.z < a.x + a.z ? b : a));
  const bowlEye = eyeMiddles.find((eye) => eye !== back) as THREE.Vector3;
  const lampEyes = eyeMiddles.filter((eye) => eye !== bowlEye);
  const inEye = (cell: Module, eye: THREE.Vector3) =>
    Math.abs(cell.cx - eye.x) < 3.5 && Math.abs(cell.cz - eye.z) < 3.5;

  // ---- The base, and each look's tiles as the code faces you
  const base = organicBase({ grid, tile });
  group.add(...base.objects);
  const tones = {} as Record<DiwaliId, THREE.Color[]>;
  for (const id of DIWALI_IDS) {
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

  // ---- The bodies every look shares: the platform, the brass lamp, the bowl
  const body = new THREE.Group();
  const floorMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.9);
  const dais = new THREE.Mesh(
    latheBody(
      roundedDiscProfile(reach, platform, Math.min(0.2, platform * 0.4)),
      96,
    ),
    floorMaterial,
  );
  body.add(shadowed(dais));
  const rangoliMaterial = new THREE.MeshStandardMaterial({
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.92,
    transparent: true,
  });
  const rangoli = new THREE.Mesh(
    new THREE.CircleGeometry(reach - 0.25, 96).rotateX(-Math.PI / 2),
    rangoliMaterial,
  );
  rangoli.position.y = platform + 0.005;
  rangoli.receiveShadow = true;
  body.add(rangoli);
  // The brass lamp at the middle, a spout either side of the view
  // As tall against the platform on a long link as on a short one
  const lampTall = 1.5 * big ** 0.85;
  const spoutTurn = Math.atan2(SIDE.toward.z, SIDE.toward.x) + Math.PI / SPOUTS;
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd8_a8_4a,
    metalness: 0.55,
    roughness: 0.3,
  });
  const stand = new THREE.Mesh(standGeometry(spoutTurn), brass);
  stand.scale.setScalar(lampTall);
  stand.position.y = platform;
  body.add(shadowed(stand));
  // The bowl of water in an eye at the side
  const bowlScale = Math.min(grow, 3.4 / 3.1);
  const bowl = new THREE.Mesh(latheBody(BOWL, 64), brass);
  bowl.scale.setScalar(bowlScale);
  bowl.position.set(bowlEye.x, 0, bowlEye.z);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(WATER.r * bowlScale, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x2c_64_74,
      metalness: 0.1,
      roughness: 0.12,
    }),
  );
  water.position.set(bowlEye.x, WATER.y * bowlScale, bowlEye.z);
  water.receiveShadow = true;
  body.add(shadowed(bowl), water);
  group.add(body);
  const waterY = WATER.y * bowlScale;

  // ---- What every look shares: how pieces are drawn
  const state = foliageState();
  const clayMaterial = pieceMaterial(state, { roughness: 0.82 });
  const flowerMaterial = pieceMaterial(state, { roughness: 0.7 });
  const lightMaterial = pieceMaterial(state, {
    roughness: 0.4,
    vertexColors: true,
  });
  const petalCards = foliageMaterial(leafCardAtlas(PETAL), state, "card");
  const lampShape = lampGeometry();
  const flowerShape = ruffleGeometry();
  const teaShape = teaLightGeometry();
  const tallest = platform + 6.2 * lampTall + 0.7 * lampTall;

  /** One look's lamps and flowers (each look the same places, its own tiles). */
  const lookParts = (id: DiwaliId): LookParts => {
    const look = LOOKS[id];
    // Every look draws the same stream, so each is laid out alike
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
      jitter = 0.2,
    ): PiecePose =>
      pieceOn(
        cell,
        y,
        new THREE.Vector3(width, tall, width),
        own.setHex(tone),
        tileOf(cell),
        random,
        { jitter, tip: 0.06 },
      );
    /** A pose standing at a point on a ring, over the dark module nearest it (or none). */
    const onRing = (
      x: number,
      z: number,
      y: number,
      width: number,
      tall: number,
      tone: number,
      taken: Set<number>,
    ): PiecePose | null => {
      const cell = grid.nearestDark(
        x,
        z,
        1.3,
        (c) => !c.eye && !taken.has(c.index),
      );
      if (!cell) return null;
      taken.add(cell.index);
      const at = pose(cell, y, width, tall, tone, 0);
      at.position.set(x, y, z);
      return at;
    };

    const lamps: PiecePose[] = [];
    const flowers: PiecePose[] = [];
    const lights: PiecePose[] = [];
    const taken = new Set<number>();

    // A ring of clay lamps round the rangoli's edge
    const ringAt = reach - 1.1;
    const ringCount = Math.round((2 * Math.PI * ringAt) / (2.6 * big));
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2 + 0.2;
      const lamp = onRing(
        Math.cos(a) * ringAt,
        Math.sin(a) * ringAt,
        platform,
        1.5 * big,
        1.3,
        CLAY[i % CLAY.length] as number,
        taken,
      );
      if (lamp) {
        // Its spout turned outwards
        lamp.quaternion.setFromEuler(
          new THREE.Euler(
            (random() - 0.5) * 0.1,
            -a,
            (random() - 0.5) * 0.1,
            "YXZ",
          ),
        );
        lamps.push(lamp);
      }
    }
    // A garland of marigolds round the platform's foot
    const garlandAt = reach + 0.5;
    const garlandCount = Math.round((2 * Math.PI * garlandAt) / (0.95 * big));
    for (let i = 0; i < garlandCount; i++) {
      const a = (i / garlandCount) * Math.PI * 2;
      const head = onRing(
        Math.cos(a) * garlandAt,
        Math.sin(a) * garlandAt,
        0,
        1.05 * big,
        1,
        MARIGOLDS[i % MARIGOLDS.length] as number,
        taken,
      );
      if (head) flowers.push(head);
    }
    // Two eyes: a large clay lamp on the middle, marigolds round it
    const eyeLamp = 2.8 * big;
    for (const eye of lampEyes) {
      const middle = darks
        .filter((cell) => cell.eyeCore && inEye(cell, eye))
        .sort(
          (a, b) =>
            Math.hypot(a.cx - eye.x, a.cz - eye.z) -
            Math.hypot(b.cx - eye.x, b.cz - eye.z),
        )[0];
      if (middle) lamps.push(pose(middle, 0, eyeLamp, 2.4, CLAY[0], 0));
      const ring = darks.filter(
        (cell) => cell.eye && !cell.eyeCore && inEye(cell, eye),
      );
      for (const [i, cell] of spacedDarks(ring, 2.3, random, 5).entries()) {
        flowers.push(
          pose(
            cell,
            0,
            1.3 * big,
            1.1,
            MARIGOLDS[i % MARIGOLDS.length] as number,
          ),
        );
      }
    }
    // The third: flowers and two small lamps floating in the bowl
    const floating = spacedDarks(
      darks.filter((cell) => cell.eyeCore && inEye(cell, bowlEye)),
      1.4,
      random,
      6,
    );
    for (const [i, cell] of floating.entries()) {
      if (i < 2) {
        lamps.push(pose(cell, waterY - 0.05, 1.2 * big, 1.1, CLAY[1], 0.15));
      } else {
        flowers.push(
          pose(
            cell,
            waterY - 0.12,
            1.25 * big,
            0.9,
            MARIGOLDS[i % 3] as number,
            0.15,
          ),
        );
      }
    }
    // Tea lights on the floor, away from the platform and the eyes
    const floor = darks.filter(
      (cell) =>
        !cell.eye &&
        cell.r > reach + 2 &&
        cell.edge < 0.97 &&
        eyeMiddles.every(
          (eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 6,
        ),
    );
    const lightCells = spacedDarks(floor, 3.6 * big, random, 12);
    for (const cell of lightCells) {
      lights.push(pose(cell, 0, 1.05 * big, 1.2, 0xff_ff_ff, 0.15));
    }
    // A few loose petals on the floor between them
    const used = new Set(lightCells.map((cell) => cell.index));
    const petals = new Foliage(
      lyingCards({
        cells: spacedDarks(
          darks.filter(
            (cell) =>
              !cell.eye && cell.r > reach + 1.2 && !used.has(cell.index),
          ),
          1.9 * big,
          random,
          Math.round(28 * big),
        ),
        lift: 0.2,
        rand: random,
        size: 0.85 * big,
        tileOf,
        tones: MARIGOLDS,
        view: SIDE.toward,
        y: 0.04,
      }),
      petalCards.material,
      petalCards.depth,
      random,
    );
    parts.add(petals.mesh);

    const sets: (Foliage | Pieces)[] = [petals];
    const solid = (
      poses: PiecePose[],
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
    ) => {
      const pieces = new Pieces(poses, geometry, material);
      parts.add(pieces.mesh);
      sets.push(pieces);
      return pieces;
    };
    const lampSet = solid(lamps, lampShape, clayMaterial);
    solid(flowers, flowerShape, flowerMaterial);
    const lightSet = solid(lights, teaShape, lightMaterial);

    // The flames: every clay lamp's at its spout, every tea light's at its
    // middle, and the brass lamp's five
    const wicks: Wick[] = [
      ...lamps.map((_, index) => ({
        index,
        // Between the oil's middle and the spout, so it reads as the lamp's
        local: new THREE.Vector3(0.3, 0.3, 0),
        pieces: lampSet,
      })),
      ...lights.map((_, index) => ({
        index,
        local: new THREE.Vector3(0, 0.34, 0),
        pieces: lightSet,
      })),
    ];
    const spouts = Array.from({ length: SPOUTS }, (_, i) => {
      const a = spoutTurn + (i / SPOUTS) * Math.PI * 2;
      return new THREE.Vector3(
        Math.cos(a) * WICK.r * lampTall,
        WICK.y * lampTall,
        Math.sin(a) * WICK.r * lampTall,
      );
    });
    const places = [...wicks, ...spouts].map(() => new THREE.Vector3());
    const sizes = [
      ...lamps.map((lamp) => 0.45 * lamp.scale.x ** 0.8),
      ...lights.map(() => 0.42 * grow),
      ...spouts.map(() => 0.42 * lampTall),
    ];
    const fire = flames(places, sizes);
    parts.add(fire.mesh);
    if (motion) {
      fire.glow.setActive(false);
      parts.add(fire.glow.object);
    }
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const flat = new THREE.Quaternion();
    const placeFlames = (k: number) => {
      for (const [i, wick] of wicks.entries()) {
        const piece = wick.pieces.poses[wick.index] as PiecePose;
        wick.pieces.at(wick.index, k, p);
        q.copy(piece.quaternion).slerp(flat, k);
        s.set(
          piece.scale.x + (0.94 - piece.scale.x) * k,
          piece.scale.y + (0.02 - piece.scale.y) * k,
          piece.scale.z + (0.94 - piece.scale.z) * k,
        );
        (places[i] as THREE.Vector3)
          .copy(wick.local)
          .multiply(s)
          .applyQuaternion(q)
          .add(p);
      }
      for (const [j, spout] of spouts.entries()) {
        (places[wicks.length + j] as THREE.Vector3).set(
          spout.x,
          platform + spout.y * body.scale.y,
          spout.z,
        );
      }
    };

    // The accents: a few brighter marks under the rangoli (hidden by it at an angle)
    const marks = accentMarks({
      colours: look.flecks,
      dark,
      grid,
      into: parts,
      kind: (i) => (i % 2 === 0 ? "round" : "dot"),
      rand: random,
      share: 0.5,
      where: (cell) => canopy[cell.index] === true,
    });
    const pale = new THREE.Color(look.stone[0]);
    return {
      accents: marks.placed.length,
      frame: fire.frame,
      glow: fire.glow,
      group: parts,
      sets,
      turn(k, t) {
        for (const set of sets) {
          set.mesh.visible = t < 0.995;
          set.turn(k);
        }
        placeFlames(k);
        fire.shown(1 - smoothStep(0.02, 0.3, k));
        paleMarks(marks.materials, pale, base.stone.uStone.value);
      },
    };
  };

  // ---- The air: a few marigold petals (built only with motion on)
  const drift: Ambience[] = [];
  if (motion) {
    const petals = createDrift({
      ...airBox(half, tallest),
      colours: [0xff_a0_1a, 0xff_c8_3a, 0xe8_6a_0c],
      count: Math.round(14 * (size / 29) ** 0.6),
      fall: [1.2, 2.4],
      shape: "petal",
      size: 0.85 * grow,
      sway: 1.5,
    });
    drift.push(petals);
    group.add(petals.object);
  }

  // ---- A look is built when it is first shown, and kept
  const living = new THREE.Group();
  living.userData.keep = true;
  group.add(living);
  // The bodies turn and are repainted after the stage's first merge: keep them whole
  body.userData.keep = true;
  const built: Partial<Record<DiwaliId, LookParts>> = {};
  const lookOf = (id: DiwaliId): LookParts => {
    let parts = built[id];
    if (!parts) {
      parts = lookParts(id);
      living.add(parts.group);
      built[id] = parts;
    }
    return parts;
  };
  const rangolis: Partial<Record<DiwaliId, THREE.Texture>> = {};
  const plasters: Partial<Record<DiwaliId, THREE.Texture>> = {};

  let current: DiwaliId = "kumkum";
  let turned = 0;
  const onTurn = (t: number) => {
    turned = t;
    const curves = turnCurves(t, motion === true);
    base.turn(t, curves, MARGIN);
    setFoliageTurn(state, curves);
    foldBody(body, curves.k);
    fadeBody(rangoli, [rangoliMaterial], t, 0.15, 0.55);
    lookOf(current).turn(curves.k, t);
  };
  group.userData.onTurn = onTurn;
  group.userData.applyOptions = (options: { colour: string }) => {
    current = (DIWALI_IDS as readonly string[]).includes(options.colour)
      ? (options.colour as DiwaliId)
      : "kumkum";
    const look = LOOKS[current];
    for (const id of DIWALI_IDS) {
      const parts = id === current ? lookOf(id) : built[id];
      if (parts) {
        parts.group.visible = id === current;
        parts.glow.setActive(motion === true && id === current);
      }
    }
    rangolis[current] ??= petalRingsTexture(look.rangoli);
    plasters[current] ??= plasterTexture(look.floor);
    rangoliMaterial.map = rangolis[current] as THREE.Texture;
    rangoliMaterial.needsUpdate = true;
    floorMaterial.map = plasters[current] as THREE.Texture;
    floorMaterial.needsUpdate = true;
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
      lookOf(current).frame(time);
    };
    // Every look's glow is listed now (the stage takes its list once); only the shown one is on
    group.userData.effects = [
      ...drift,
      ...DIWALI_IDS.map((id) => lookOf(id).glow),
    ];
  }

  frameHero(group, {
    footprint: (t) => tile * base.widthAt(t, MARGIN),
    half,
    tallest,
    tile,
  });
  /** For checks: each look's lamps and flowers, built on demand */
  group.userData.pieceSets = (id: DiwaliId): PlacedSet[] => lookOf(id).sets;
  group.userData.applyOptions({ colour: choice?.colour ?? "kumkum" });
  return group;
}

/** The scene: calm light and one soft shadow, flames and a few petals, a quick soft turn. */
export const diwali: SceneDefinition = {
  id: "diwali",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build: buildDiwali,
};

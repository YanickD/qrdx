import * as THREE from "three";
import {
  bodyWick,
  DIYA_WICK,
  diyaGeometry,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  garland,
  marigoldHead,
  type RangoliLayer,
  raisedRangoli,
  type Wick,
} from "./organic-festive-kit";
import { circlePoints, ringHomes } from "./organic-food-kit";
import {
  airBox,
  createDrift,
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import {
  bodyMaterial,
  clayTexture,
  darksWithin,
  latheBody,
  lyingCards,
  pieceMaterial,
  roundedBlock,
  shadowed,
  spacedDarks,
  teaLightGeometry,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import type { SceneDefinition } from "./types";

/**
 * Diwali lamps in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the rangoli in its colour's family,
 * the rest in the courtyard's deep floor, the finder eyes in a third
 * colour. At an angle the tiles pale to stone and a rangoli of coloured
 * powder lies on them, raised a little in layers (scallops, petals, dots
 * and a lotus at its heart), a garland of marigolds and jasmine round its
 * edge and a ring of lit clay lamps outside it, a tiered clay lamp stand
 * at its middle with a flame on every lamp, a large clay lamp with
 * marigolds in the back finder eye, a brass bowl of water with floating
 * flowers and lamps in one side eye and a plate of sweets in the other,
 * small tea lights and loose petals on the floor. The flames flicker and
 * glow with motion on, and a few petals drift. As it turns the flames go
 * out, the rangoli, the garland and the stand fold down into the slab and
 * every lamp, flower and sweet comes down onto its module. No figures, no
 * writing. The colour choice is the rangoli's.
 */

export const DIWALI_IDS = ["kumkum", "peacock", "marigold"] as const;
type DiwaliId = (typeof DIWALI_IDS)[number];

interface DiwaliLook extends FestiveLook {
  /** The rangoli's powders: its ground, then outside in scallops, band, petals, dots, ring, lotus, heart */
  rangoli: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
}

const LOOKS: Record<DiwaliId, DiwaliLook> = {
  // Kumkum red, rose, marigold, white and leaf green
  kumkum: {
    canopy: [0x6e_12_20, 0x62_10_1c, 0x78_16_24, 0x5a_0e_1a],
    ground: [0x3e_22_1c, 0x46_26_1e, 0x36_1e_18, 0x4e_2a_20],
    eye: 0x1e_4a_2a,
    flecks: [0xe0_a0_2a],
    stone: [0xd8_cc_bc, 0xca_bc_aa],
    rangoli: [
      0xa8_12_3e, 0xff_c2_1e, 0xff_f4_e4, 0xff_7a_14, 0xff_f4_e4, 0x1e_8a_4a,
      0xf0_3a_6a, 0xff_d2_3a,
    ],
  },
  // Peacock blues and greens with gold
  peacock: {
    canopy: [0x0e_3e_4e, 0x0c_38_46, 0x12_46_56, 0x0a_32_40],
    ground: [0x26_22_36, 0x2c_26_3c, 0x22_1e_30, 0x30_2a_40],
    eye: 0x2a_1e_5a,
    flecks: [0x2a_b0_a0],
    stone: [0xd2_cc_c2, 0xc4_bd_b2],
    rangoli: [
      0x1a_3a_8a, 0x20_b8_b0, 0xff_f4_e4, 0x2e_a8_4a, 0xff_d2_4a, 0xff_c8_3a,
      0x18_9a_c0, 0xff_f4_e4,
    ],
  },
  // Marigold orange and yellow with white and red
  marigold: {
    canopy: [0x7a_36_08, 0x6e_30_06, 0x84_3c_0a, 0x66_2c_06],
    ground: [0x3a_24_14, 0x42_28_16, 0x34_20_12, 0x48_2c_18],
    eye: 0x6a_12_2a,
    flecks: [0xff_c0_2a],
    stone: [0xd8_ce_bc, 0xca_be_aa],
    rangoli: [
      0xb8_1c_22, 0xff_d2_2a, 0xff_f4_e4, 0xff_8a_12, 0xff_f4_e4, 0x2a_8a_3a,
      0xff_b0_1e, 0xff_f4_e4,
    ],
  },
};

/** The rangoli's layers, outside in; their colours come from the look */
const LAYERS: readonly Omit<RangoliLayer, "colour">[] = [
  { count: 0, from: 0, kind: "disc", lift: 0.1, to: 0.94 },
  { count: 24, from: 0.86, kind: "round", lift: 0.16, to: 1.02 },
  { count: 0, from: 0.76, kind: "disc", lift: 0.16, to: 0.81 },
  { count: 12, from: 0.4, kind: "petal", lift: 0.22, to: 0.76 },
  { count: 12, from: 0.6, kind: "dot", lift: 0.2, to: 0.68, turn: 0.5 },
  { count: 0, from: 0.27, kind: "disc", lift: 0.26, to: 0.36 },
  { count: 8, from: 0.08, kind: "petal", lift: 0.3, to: 0.3, turn: 0.5 },
  { count: 0, from: 0, kind: "disc", lift: 0.34, to: 0.1 },
];

/** Marigold heads by turns: orange, yellow, deep orange */
const MARIGOLDS = [0xf2_8a_12, 0xff_ba_1c, 0xe0_66_0c] as const;
/** A loose marigold petal, tinted by its tone */
const PETAL: LeafPaint = { heart: "#ffe2b8", shape: "oval", tip: "#fff8ee" };
/** Clay lamps by turns */
const CLAY = [0xc4_62_36, 0xb2_52_2c, 0xd2_76_46] as const;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const reach = half * 0.6;
  const stand = 1.05 * big ** 0.85;
  return {
    /** The ring of clay lamps outside the rangoli */
    ring: reach + 1.45 * big,
    /** Where the water stands in the bowl */
    water: 0.95 * Math.min(grow, 3.4 / 3.1),
    /** The rangoli's radius */
    rangoli: reach - 0.35,
    reach,
    /** The tiered stand's scale */
    stand,
    /** The tallest flame's top */
    tallest: 4.9 * stand + 0.9 * grow,
  };
}

/**
 * The tiered clay lamp stand: a round foot, a stem with three plates, a
 * lamp on top. Each plate's rim carries lamps (`TIERS`), about 4.4 tall
 * at scale 1.
 */
const STAND: readonly [number, number][] = [
  [0, 0],
  [1.5, 0],
  [1.55, 0.12],
  [1.2, 0.34],
  [0.5, 0.6],
  [0.36, 0.9],
  [0.34, 1.1],
  [2.1, 1.22],
  [2.2, 1.34],
  [2.05, 1.42],
  [0.42, 1.5],
  [0.3, 1.9],
  [0.28, 2.4],
  [1.45, 2.52],
  [1.55, 2.64],
  [1.4, 2.72],
  [0.34, 2.8],
  [0.24, 3.2],
  [0.22, 3.6],
  [0.8, 3.7],
  [0.86, 3.82],
  [0, 3.86],
];
/** The plates' rims: lamps on each, where they stand */
const TIERS = [
  { count: 8, r: 1.78, y: 1.42 },
  { count: 6, r: 1.18, y: 2.72 },
  { count: 1, r: 0, y: 3.84 },
] as const;

/** A brass bowl (an urli), about 6.2 across and 1.3 tall; water stands in it at 0.95 */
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
/** A low brass plate, about 6 across */
const PLATE: readonly [number, number][] = [
  [0, 0],
  [2.4, 0],
  [2.9, 0.18],
  [3.05, 0.34],
  [2.95, 0.36],
  [2.75, 0.24],
  [0, 0.2],
];

function brass() {
  return new THREE.MeshStandardMaterial({
    color: 0xd8_a8_4a,
    metalness: 0.55,
    roughness: 0.3,
  });
}

/** A sweet ball (a laddoo): a little bumpy round, about 1 across, standing on y = 0. */
function laddooGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(0.5, 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    const r =
      0.5 * (1 + 0.04 * (Math.sin(v.x * 17) + Math.sin(v.y * 19 + v.z * 13)));
    position.setXYZ(i, v.x * r, v.y * r * 0.94 + 0.47, v.z * r);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function diwaliBody(setting: FestiveSetting) {
  const { big, grow, motion, side, sides } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();

  // ---- The rangoli, raised a little in layers
  const rangoli = raisedRangoli(
    size.rangoli,
    LAYERS.map((layer) => ({ ...layer, colour: 0xff_ff_ff })),
  );
  rangoli.group.scale.y = grow ** 0.5;
  group.add(rangoli.group);

  // ---- A garland of marigolds and jasmine round its edge
  const ringPoints = circlePoints(size.rangoli + 0.55, 48, 0.5 * big);
  const heads = new THREE.Mesh(
    garland({
      colours: MARIGOLDS,
      curve: new THREE.CatmullRomCurve3(ringPoints, true),
      jasmine: 4,
      size: 1.15 * big,
      step: 0.62 * big,
    }),
    new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
  );
  group.add(shadowed(heads));

  // ---- The tiered lamp stand at its middle, a lamp on every rim
  const clay = bodyMaterial(0xff_ff_ff, clayTexture("#b4562c"), 0.85);
  const stand = new THREE.Mesh(latheBody(STAND, 48), clay);
  stand.scale.setScalar(size.stand);
  stand.position.y = 0.4 * grow ** 0.5;
  group.add(shadowed(stand));
  const lamp = diyaGeometry();
  const lampClay = new THREE.MeshStandardMaterial({
    color: 0xc8_6a_3c,
    roughness: 0.85,
    vertexColors: true,
  });
  const wicks: Wick[] = [];
  const lampMatrix = new THREE.Matrix4();
  const lamps: THREE.Matrix4[] = [];
  for (const tier of TIERS) {
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + 0.3;
      const width = tier.count === 1 ? 1.5 : 0.82;
      const at = new THREE.Vector3(
        Math.cos(a) * tier.r * size.stand,
        stand.position.y + tier.y * size.stand,
        Math.sin(a) * tier.r * size.stand,
      );
      lampMatrix.compose(
        at,
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          tier.count === 1 ? Math.atan2(-side.toward.z, side.toward.x) : -a,
        ),
        new THREE.Vector3(1, 1, 1).multiplyScalar(width * size.stand),
      );
      lamps.push(lampMatrix.clone());
      const wick = DIYA_WICK.clone().multiplyScalar(width * size.stand);
      wicks.push(
        bodyWick(
          group,
          wick
            .applyQuaternion(
              new THREE.Quaternion().setFromRotationMatrix(lampMatrix),
            )
            .add(at),
          0.62 * (width * size.stand) ** 0.8,
        ),
      );
    }
  }
  const tierLamps = new THREE.InstancedMesh(lamp, lampClay, lamps.length);
  for (const [i, matrix] of lamps.entries()) tierLamps.setMatrixAt(i, matrix);
  group.add(shadowed(tierLamps));

  // ---- A brass bowl of water in one side eye, a plate in the other
  const metal = brass();
  const bowlEye = sides[0] as THREE.Vector3;
  const plateEye = sides[1] as THREE.Vector3;
  const bowlScale = Math.min(grow, 3.4 / 3.1);
  const bowl = new THREE.Mesh(latheBody(BOWL, 48), metal);
  bowl.scale.setScalar(bowlScale);
  bowl.position.set(bowlEye.x, 0, bowlEye.z);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(2.6 * bowlScale, 40).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x2c_64_74,
      metalness: 0.1,
      roughness: 0.12,
    }),
  );
  water.position.set(bowlEye.x, size.water, bowlEye.z);
  water.receiveShadow = true;
  const plate = new THREE.Mesh(latheBody(PLATE, 48), metal);
  plate.scale.setScalar(bowlScale);
  plate.position.set(plateEye.x, 0, plateEye.z);
  group.add(shadowed(bowl), water, shadowed(plate));

  // ---- The air: a few marigold petals (built only with motion on)
  const effects = motion
    ? [
        createDrift({
          ...airBox(setting.half, size.tallest),
          colours: [0xff_a0_1a, 0xff_c8_3a, 0xe8_6a_0c],
          count: Math.round(16 * big ** 0.75),
          fall: [1.2, 2.4],
          shape: "petal",
          size: 0.85 * grow,
          sway: 1.5,
        }),
      ]
    : [];

  return {
    effects,
    group,
    paint(id: DiwaliId) {
      for (const [i, material] of rangoli.materials.entries()) {
        material.color.setHex(LOOKS[id].rangoli[i] as number);
      }
    },
    tallest: size.tallest,
    wicks,
  };
}

const build = festiveScene<DiwaliId, DiwaliLook>({
  body: diwaliBody,
  canopy: (setting) => {
    const { reach } = sizes(setting);
    return (cell) => cell.r < reach - 0.3;
  },
  ids: DIWALI_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { back, big, grid, grow, inEye, side, sides, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: Module) => !cell.eye && !taken.has(cell.index);
    const clayMaterial = pieceMaterial(state, {
      roughness: 0.82,
      vertexColors: true,
    });
    const lamp = diyaGeometry();

    // ---- A ring of clay lamps round the rangoli, spouts out
    const ringCount = Math.round((2 * Math.PI * size.ring) / (2.6 * big));
    const lamps = ringHomes(
      grid,
      circlePoints(size.ring, ringCount, 0, 0.2),
      free,
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const pose = kit.pose(cell, 0, 2.05 * big, 1.5, CLAY[i % 3] as number, {
        jitter: 0,
      });
      pose.position.set(at.x, 0, at.z);
      pose.quaternion.setFromEuler(
        new THREE.Euler(0, -Math.atan2(at.z, at.x), 0),
      );
      return pose;
    });
    // ---- The back eye: a large clay lamp, marigolds round it
    const eyeCore = (eye: THREE.Vector3) =>
      grid.darks
        .filter((cell) => cell.eyeCore && inEye(cell, eye))
        .sort(
          (a, b) =>
            Math.hypot(a.cx - eye.x, a.cz - eye.z) -
            Math.hypot(b.cx - eye.x, b.cz - eye.z),
        );
    const middle = eyeCore(back)[0];
    if (middle) {
      const big1 = kit.pose(middle, 0, 3.1 * big, 2.3, CLAY[0], { jitter: 0 });
      big1.quaternion.setFromEuler(
        new THREE.Euler(0, Math.atan2(-side.toward.z, side.toward.x), 0),
      );
      lamps.push(big1);
    }
    // ---- Two small lamps floating in the bowl
    const bowlEye = sides[0] as THREE.Vector3;
    const floating = spacedDarks(eyeCore(bowlEye), 1.4, random, 6);
    for (const cell of floating.slice(0, 2)) {
      lamps.push(
        kit.pose(cell, size.water - 0.05, 1.25 * big, 1.1, CLAY[1], {
          jitter: 0.15,
        }),
      );
    }
    const lampSet = kit.solid(lamps, lamp, clayMaterial);
    kit.flamesOn(lampSet, DIYA_WICK, (pose) => 0.72 * pose.scale.x ** 0.8);

    // ---- Marigolds: round the back eye's lamp, floating in the bowl
    const flowers = [];
    const ring = grid.darks.filter(
      (cell) => cell.eye && !cell.eyeCore && inEye(cell, back),
    );
    for (const [i, cell] of spacedDarks(ring, 2.2, random, 6).entries()) {
      flowers.push(
        kit.pose(cell, 0, 1.35 * big, 1.25, MARIGOLDS[i % 3] as number),
      );
    }
    for (const [i, cell] of floating.slice(2).entries()) {
      flowers.push(
        kit.pose(
          cell,
          size.water - 0.2,
          1.3 * big,
          1,
          MARIGOLDS[i % 3] as number,
          {
            jitter: 0.15,
          },
        ),
      );
    }
    kit.solid(
      flowers,
      marigoldHead(),
      pieceMaterial(state, { roughness: 0.8, vertexColors: true }),
    );

    // ---- Sweets on the plate in the other side eye: laddoos and barfi
    const plateEye = sides[1] as THREE.Vector3;
    const plateY = 0.22 * Math.min(grow, 3.4 / 3.1);
    const onPlate = spacedDarks(
      darksWithin(grid, plateEye.x, plateEye.z, 2.6).filter((cell) => cell.eye),
      1.25 * big,
      random,
      7,
    );
    const laddoos = onPlate.slice(0, 4).map((cell) =>
      kit.pose(cell, plateY, 1.35 * big, 1.35 * big, 0xf0_9a_1e, {
        jitter: 0.1,
        tip: 0.3,
      }),
    );
    kit.solid(
      laddoos,
      laddooGeometry(),
      pieceMaterial(state, { roughness: 0.75 }),
    );
    const barfi = onPlate
      .slice(4)
      .map((cell, i) =>
        kit.pose(
          cell,
          plateY,
          1.3 * big,
          1.3 * big,
          i === 1 ? 0xb8_d0_7a : 0xf4_e6_ca,
          { jitter: 0.1, tip: 0 },
        ),
      );
    kit.solid(
      barfi,
      roundedBlock(1, 0.45, 1, 0.1),
      pieceMaterial(state, { roughness: 0.8 }),
    );

    // ---- Tea lights on the floor, away from the rangoli and the eyes
    const eyes = [back, ...sides];
    const floor = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.r > size.ring + 1.6 &&
        cell.edge < 0.97 &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 6),
    );
    const lightCells = spacedDarks(floor, 3.3 * big, random, 14);
    for (const cell of lightCells) taken.add(cell.index);
    const lights = kit.solid(
      lightCells.map((cell) =>
        kit.pose(cell, 0, 1.1 * big, 1.25, 0xff_ff_ff, { jitter: 0.15 }),
      ),
      teaLightGeometry(),
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
    kit.flamesOn(lights, new THREE.Vector3(0, 0.34, 0), () => 0.5 * grow);

    // ---- Loose marigold heads on the floor, the most at the front
    const loose = spacedDarks(
      floor.filter(
        (cell) => free(cell) && cell.cx + cell.cz > 0 && cell.edge < 0.9,
      ),
      2.4 * big,
      random,
      Math.round(9 * big),
    );
    for (const cell of loose) taken.add(cell.index);
    kit.solid(
      loose.map((cell, i) =>
        kit.pose(cell, 0, 1.2 * big, 1.1, MARIGOLDS[i % 3] as number, {
          tip: 0.3,
        }),
      ),
      marigoldHead(),
      pieceMaterial(state, { roughness: 0.8, vertexColors: true }),
    );

    // ---- Loose petals on the floor between them
    kit.cards(
      lyingCards({
        cells: spacedDarks(
          grid.darks.filter((cell) => free(cell) && cell.r > size.reach + 0.6),
          1.8 * big,
          random,
          Math.round(30 * big),
        ),
        lift: 0.2,
        rand: random,
        size: 0.9 * big,
        tileOf: kit.tileOf,
        tones: MARIGOLDS,
        view: side.toward,
        y: 0.04,
      }),
      foliageMaterial(leafCardAtlas(PETAL), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, flames and a few petals, a quick soft turn, seen closer and from higher than the other organic scenes (organic-view.ts). */
export const diwali: SceneDefinition = framedClose(
  {
    id: "diwali",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);

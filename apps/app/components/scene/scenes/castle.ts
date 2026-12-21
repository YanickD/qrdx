import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  type ColouredPart,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  joinColoured,
} from "./organic-festive-kit";
import {
  bladeAtlas,
  type CardPose,
  foliageMaterial,
  grassFlowers,
  grassHedge,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import {
  flowerAtlas,
  roundCards,
  shrinkAway,
  turnGrass,
} from "./organic-plants-kit";
import {
  joinedMesh,
  moundBody,
  moundHeight,
  part,
  placed,
  shoreColour,
  stoneTexture,
  type WaterTones,
  waterSheet,
} from "./organic-showpiece-kit";
import {
  bodyMaterial,
  foldBody,
  latheBody,
  roofTexture,
  shadowed,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A made-up fairy-tale castle in the organic look. Seen from straight
 * above it is a plain code: the dark modules under the castle's hill in
 * the look's deep colour, the meadow's in deep greens, the finder eyes in
 * a third colour. At an angle the castle stands on a green hill ringed by
 * a moat: cream stone walls with battlements between four round corner
 * towers, a gatehouse with two turrets and an arched gate, a tall round
 * keep and a slender tower behind, every tower under a tiled cone roof
 * with a pennant on its tip and plain banners hanging by the gate. A
 * wooden bridge crosses the moat to a sandy path up the hill; bushes dot
 * the slopes, swans float on the water, round trees stand in the finder
 * eyes and tall grass and flowers edge the meadow. No flags of any
 * country, no emblems. With motion on the pennants wave, the water
 * ripples and the swans glide round the moat. As the code turns to face
 * you the swans and the water go, the castle and its hill fold down into
 * the slab and every leaf and flower comes down onto its module. The
 * colour choice is the roofs' and the banners'.
 */

export const CASTLE_IDS = ["royal", "rose", "teal"] as const;
type CastleId = (typeof CASTLE_IDS)[number];

interface CastleLook extends FestiveLook {
  /** The roof tiles: base, deep and light, CSS */
  roof: readonly [string, string, string];
  /** The banners and pennants, by turns */
  banners: readonly [number, number];
  water: WaterTones;
}

const LOOKS: Record<CastleId, CastleLook> = {
  // Blue roofs, red and gold banners
  royal: {
    canopy: [0x14_2a_5e, 0x16_30_66, 0x12_26_56, 0x1a_34_6e],
    ground: [0x1e_3c_1e, 0x22_42_22, 0x1a_36_1a, 0x26_46_24],
    eye: 0x4a_16_22,
    flecks: [0xf0_c0_40, 0xd8_3a_2e],
    stone: [0xda_d6_ce, 0xcc_c8_c0],
    roof: ["#3a62c8", "#22408a", "#6a8ae0"],
    banners: [0xd8_3a_2e, 0xf0_c0_40],
    water: { deep: 0x2a_7a_9a, foam: 0xe8_f4_f0, shallow: 0x5a_b4_b8 },
  },
  // Pink roofs, blue and cream banners
  rose: {
    canopy: [0x5a_14_30, 0x62_16_36, 0x52_12_2c, 0x68_1a_3a],
    ground: [0x1e_3c_1e, 0x22_42_22, 0x1a_36_1a, 0x26_46_24],
    eye: 0x22_22_4e,
    flecks: [0xf0_8a_aa, 0x5a_82_e0],
    stone: [0xdc_d4_d0, 0xce_c6_c2],
    roof: ["#e0608a", "#a83a5e", "#f290b0"],
    banners: [0x3a_62_d0, 0xf6_f0_e2],
    water: { deep: 0x2a_7a_9a, foam: 0xe8_f4_f0, shallow: 0x5a_b4_b8 },
  },
  // Teal roofs, violet and gold banners
  teal: {
    canopy: [0x0e_3a_44, 0x10_40_4a, 0x0c_34_3e, 0x14_46_50],
    ground: [0x20_3a_1e, 0x24_40_22, 0x1c_34_1a, 0x28_44_26],
    eye: 0x34_16_4a,
    flecks: [0xa8_6a_e8, 0xf0_c0_40],
    stone: [0xd6_d6_d0, 0xc8_c8_c2],
    roof: ["#2a9a98", "#1a6a6a", "#62c4bc"],
    banners: [0x8e_4a_d0, 0xf0_c0_40],
    water: { deep: 0x2a_6a_8a, foam: 0xe8_f4_f0, shallow: 0x58_aa_b0 },
  },
};

const STONE = "#efe4cc";
const MORTAR = "#bfae90";
const DARK = 0x2e_28_30;
const WOOD = 0x8a_5e_38;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  const hill = { flat: 0.72, height: 2.4 * s, radius: 8.7 * s };
  return {
    /** The hill's height over a floor point */
    ground: moundHeight(hill),
    hill,
    /** The moat: from the hill's foot to the meadow's bank */
    moat: { inner: 7.9 * s, outer: 10.3 * s },
    s,
    spread: (big / grow) ** 0.8,
    tallest: 2.4 * s + 16.5 * s,
    /** Half the wall's side: the corner towers stand at its corners */
    wall: 3.4 * s,
  };
}

/** The roofs' and pennants' shared materials, painted per look. */
interface Paints {
  banners: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  roof: THREE.MeshStandardMaterial;
}

/** Everything the castle is made of, gathered so that each material draws once. */
interface CastleParts {
  /** Where each pennant's pole stands, its colour (0 or 1) and size */
  flags: { at: THREE.Vector3; colour: 0 | 1; size: number }[];
  roofs: THREE.BufferGeometry[];
  /** The castle's unit (`s`), for the stone and tile sizes */
  s: number;
  stone: THREE.BufferGeometry[];
  trims: ColouredPart[];
}

/** One size of block and tile everywhere: a geometry's uv scaled to its `width` (round or along) and `height`. */
function sizedUv(
  geometry: THREE.BufferGeometry,
  width: number,
  height: number,
): THREE.BufferGeometry {
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * width, uv.getY(i) * height);
  }
  return geometry;
}

/** A pennant's cloth, for a pole 1 tall standing on y = 0: a plain triangle flying towards +x near the top. */
function pennantGeometry(): THREE.BufferGeometry {
  const flag = new THREE.BufferGeometry();
  flag.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [0, 0.88, 0, 0, 0.58, 0, 0.85, 0.74, 0],
      3,
    ),
  );
  flag.computeVertexNormals();
  return flag;
}

/**
 * A round tower standing at `at`, `height` tall and `radius` round: a
 * stone drum, a corbelled ring at its top, a tiled cone roof `cone` tall,
 * a pole on its tip for a pennant (`flag` its colour) and dark slit
 * windows round it in two rows.
 */
function tower(
  parts: CastleParts,
  at: THREE.Vector3,
  radius: number,
  height: number,
  cone: number,
  flagSize: number,
  flag: 0 | 1,
) {
  const { s } = parts;
  parts.stone.push(
    sizedUv(
      new THREE.CylinderGeometry(radius, radius * 1.04, height, 24, 1, true),
      (2 * Math.PI * radius) / (2.6 * s),
      height / (1.6 * s),
    ).translate(at.x, at.y + height / 2, at.z),
  );
  parts.trims.push(
    part(
      new THREE.CylinderGeometry(
        radius * 1.16,
        radius * 1.02,
        radius * 0.32,
        24,
      ),
      0xe6_d8_bc,
      placed(at.x, at.y + height - radius * 0.1, at.z),
    ),
  );
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + row * 0.8 + 0.4;
      const y = at.y + height - (1.9 + row * 1.4) * s;
      parts.trims.push(
        part(
          new THREE.CapsuleGeometry(0.13 * s, 0.32 * s, 2, 6).scale(1, 1, 0.5),
          DARK,
          placed(
            at.x + Math.cos(a) * radius * 0.98,
            y,
            at.z + Math.sin(a) * radius * 0.98,
            1,
            Math.PI / 2 - a,
          ),
        ),
      );
    }
  }
  const slant = Math.hypot(radius * 1.28, cone);
  parts.roofs.push(
    sizedUv(
      new THREE.ConeGeometry(radius * 1.28, cone, 24, 1, true),
      (2 * Math.PI * radius * 1.28) / (1.3 * s),
      slant / (1.1 * s),
    ).translate(at.x, at.y + height + cone / 2 - radius * 0.05, at.z),
  );
  const tip = at.y + height + cone - radius * 0.1;
  parts.trims.push(
    part(
      new THREE.CylinderGeometry(
        0.035 * flagSize,
        0.035 * flagSize,
        0.9 * flagSize,
        5,
      ),
      0x6a_5a_4a,
      placed(at.x, tip + 0.45 * flagSize, at.z),
    ),
  );
  parts.flags.push({
    at: new THREE.Vector3(at.x, tip, at.z),
    colour: flag,
    size: flagSize,
  });
}

/** A swan about 1.2 long facing +x, floating with its waterline at y = 0: a round body, raised wings, a curved neck, an orange beak. */
function swanGeometry(): THREE.BufferGeometry {
  const white = 0xfa_f8_f2;
  const neck = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.3, 0.28, 0),
    new THREE.Vector3(0.46, 0.55, 0),
    new THREE.Vector3(0.4, 0.85, 0),
    new THREE.Vector3(0.48, 1.04, 0),
    new THREE.Vector3(0.6, 1.04, 0),
  ]);
  const parts: ColouredPart[] = [
    part(
      new THREE.SphereGeometry(0.5, 14, 10).scale(1, 0.48, 0.6),
      white,
      placed(0, 0.16, 0),
    ),
    part(new THREE.TubeGeometry(neck, 16, 0.075, 6), white),
    part(
      new THREE.SphereGeometry(0.11, 10, 8).scale(1.25, 1, 1),
      white,
      placed(0.6, 1.04, 0),
    ),
    part(
      new THREE.ConeGeometry(0.055, 0.2, 6).rotateZ(-Math.PI / 2),
      0xf0_7a_22,
      placed(0.8, 1.01, 0),
    ),
    part(
      new THREE.SphereGeometry(0.045, 6, 4),
      0x2a_24_22,
      placed(0.69, 1.04, 0),
    ),
  ];
  // Wings: soft rounds on each side, raised towards the tail
  for (const side of [-1, 1]) {
    parts.push(
      part(
        new THREE.SphereGeometry(0.42, 12, 8).scale(1, 0.42, 0.42),
        0xf2_f0_ea,
        placed(
          -0.08,
          0.36,
          side * 0.2,
          1,
          0,
          new THREE.Euler(side * 0.25, 0, 0.3),
        ),
      ),
    );
  }
  return joinColoured(parts);
}

function castleBody(setting: FestiveSetting) {
  const { half, motion } = setting;
  const size = sizes(setting);
  const { ground, hill, moat, s, wall } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The meadow beyond the moat: a low grassy ring with a soft bank
  const edge = half * 0.97;
  const meadow = shadowed(
    new THREE.Mesh(
      latheBody(
        [
          [edge, 0.1 * s],
          [edge - 0.3 * s, 0.6 * s],
          [moat.outer + 0.5 * s, 0.6 * s],
          [moat.outer, 0.45 * s],
          [moat.outer - 0.3 * s, 0.02],
        ],
        72,
      ),
      bodyMaterial(0x8c_c0_4c, undefined, 0.95),
    ),
  );
  folding.add(meadow);

  // ---- The hill
  const land = moundBody({
    bands: [
      { at: 0, colour: 0x6e_8a_3c },
      { at: 0.12, colour: 0x7a_b0_44 },
      { at: 0.6, colour: 0x8c_c0_4c },
    ],
    flat: hill.flat,
    height: hill.height,
    lump: 0.05,
    radius: hill.radius,
    seed: 4,
  });
  folding.add(land.mesh);
  const top = ground(0, 0);

  // ---- The moat
  const colourAt =
    (look: CastleLook) => (x: number, z: number, out: THREE.Color) => {
      const r = Math.hypot(x, z);
      const distance = Math.min(r - moat.inner, moat.outer - r) / s;
      return shoreColour(look.water, Math.max(0, distance), out, {
        fade: 1.2,
        foam: 0.35,
      });
    };
  const water = waterSheet({
    colourAt: colourAt(LOOKS.royal),
    depth: 2 * moat.outer,
    disc: true,
    level: 0.12,
    motion,
    segments: 48,
    wave: 0.05 * s,
    width: 2 * moat.outer,
  });
  folding.add(water.mesh);

  // ---- The castle, a wall facing you
  const paints: Paints = {
    banners: [
      new THREE.MeshStandardMaterial({
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
      new THREE.MeshStandardMaterial({
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
    ],
    roof: new THREE.MeshStandardMaterial({
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  };
  const castle = new THREE.Group();
  castle.rotation.y = Math.PI / 4;
  castle.position.y = top - 0.5 * s;
  folding.add(castle);
  const parts: CastleParts = { flags: [], roofs: [], s, stone: [], trims: [] };
  const wallTall = 3.2 * s;
  const thick = 0.7 * s;
  // Four walls between the corner towers, battlements on top
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    parts.stone.push(
      sizedUv(
        new THREE.BoxGeometry(2 * wall, wallTall, thick),
        (2 * wall) / (2.6 * s),
        wallTall / (1.6 * s),
      )
        .rotateY(a)
        .translate(Math.sin(a) * wall, wallTall / 2, Math.cos(a) * wall),
    );
    const merlons = 7;
    for (let m = 0; m < merlons; m++) {
      const along = -wall + ((m + 0.5) / merlons) * 2 * wall;
      for (const out of [-1, 1]) {
        const local = new THREE.Vector3(
          along,
          wallTall + 0.25 * s,
          out * thick * 0.36,
        );
        local.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
        parts.trims.push(
          part(
            new THREE.BoxGeometry(0.5 * s, 0.5 * s, thick * 0.3),
            0xe8_dc_c2,
            placed(
              local.x + Math.sin(a) * wall,
              local.y,
              local.z + Math.cos(a) * wall,
              1,
              a,
            ),
          ),
        );
      }
    }
  }
  // Four corner towers, each foot on the hill where it stands, every top level
  for (const [i, [x, z]] of (
    [
      [wall, wall],
      [-wall, wall],
      [wall, -wall],
      [-wall, -wall],
    ] as const
  ).entries()) {
    const world = new THREE.Vector3(x, 0, z).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      Math.PI / 4,
    );
    const drop = top - ground(world.x, world.z);
    tower(
      parts,
      new THREE.Vector3(x, -drop, z),
      1.2 * s,
      5.2 * s + drop,
      3.1 * s,
      1.6 * s,
      i === 1 || i === 2 ? 1 : 0,
    );
  }
  // The keep and a slender tower behind it
  tower(
    parts,
    new THREE.Vector3(-0.9 * s, 0, -0.9 * s),
    2.1 * s,
    8.4 * s,
    4.4 * s,
    2 * s,
    0,
  );
  tower(
    parts,
    new THREE.Vector3(1.3 * s, 0, -1.9 * s),
    0.85 * s,
    10.6 * s,
    3.4 * s,
    1.5 * s,
    1,
  );
  // The gatehouse on the front wall: a block with an arched gate, two turrets
  parts.stone.push(
    sizedUv(
      new THREE.BoxGeometry(3 * s, 4.2 * s, 1.5 * s),
      3 / 2.6,
      4.2 / 1.6,
    ).translate(0, 2.1 * s, wall),
  );
  tower(
    parts,
    new THREE.Vector3(-1.5 * s, 0, wall + 0.55 * s),
    0.6 * s,
    5.6 * s,
    2 * s,
    1.1 * s,
    1,
  );
  tower(
    parts,
    new THREE.Vector3(1.5 * s, 0, wall + 0.55 * s),
    0.6 * s,
    5.6 * s,
    2 * s,
    1.1 * s,
    0,
  );
  parts.trims.push(
    // The arch: a dark opening under a round top, a pale stone rim
    part(
      new THREE.BoxGeometry(1.3 * s, 1.5 * s, 0.1 * s),
      DARK,
      placed(0, 1.25 * s, wall + 0.76 * s),
    ),
    part(
      new THREE.CircleGeometry(0.65 * s, 16, 0, Math.PI),
      DARK,
      placed(0, 2 * s, wall + 0.81 * s),
    ),
    part(
      new THREE.TorusGeometry(0.72 * s, 0.1 * s, 6, 16, Math.PI),
      0xe6_d8_bc,
      placed(0, 2 * s, wall + 0.78 * s),
    ),
  );
  const stoneMap = stoneTexture(STONE, MORTAR);
  castle.add(
    shadowed(
      new THREE.Mesh(
        mergeGeometries(parts.stone),
        new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.85 }),
      ),
    ),
  );
  castle.add(
    shadowed(new THREE.Mesh(mergeGeometries(parts.roofs), paints.roof)),
  );
  castle.add(joinedMesh(parts.trims, { roughness: 0.8 }));
  // The pennants: one instanced set per colour, waving with motion on
  const cloth = pennantGeometry();
  const pennants = ([0, 1] as const).map((colour) => {
    const own = parts.flags.filter((flag) => flag.colour === colour);
    const mesh = new THREE.InstancedMesh(
      cloth,
      paints.banners[colour],
      own.length,
    );
    mesh.frustumCulled = false;
    castle.add(mesh);
    return { mesh, own };
  });
  const flutter = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3();
  const wave = (time: number) => {
    for (const { mesh, own } of pennants) {
      for (const [i, flag] of own.entries()) {
        turn.setFromAxisAngle(
          up,
          0.35 * Math.sin(time * 2.2 + flag.at.x * 0.7 + flag.at.z),
        );
        flutter.compose(flag.at, turn, scale.setScalar(flag.size));
        mesh.setMatrixAt(i, flutter);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  wave(0.8);
  // Plain banners hanging either side of the gate
  const banners = [-1, 1].map((side) => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.3 * s, 0);
    shape.lineTo(0.3 * s, 0);
    shape.lineTo(0.3 * s, -1.5 * s);
    shape.lineTo(0, -1.15 * s);
    shape.lineTo(-0.3 * s, -1.5 * s);
    shape.closePath();
    return new THREE.ShapeGeometry(shape).translate(
      side * 0.95 * s,
      3.95 * s,
      wall + 0.77 * s,
    );
  });
  castle.add(new THREE.Mesh(mergeGeometries(banners), paints.banners[0]));

  // ---- A sandy path from the gate down the hill, and a wooden bridge over the moat
  const toward = new THREE.Vector3(1, 0, 1).normalize();
  const pathFrom = wall + 0.9 * s;
  const pathTo = moat.inner + 0.2 * s;
  const path = new THREE.PlaneGeometry(1.5 * s, pathTo - pathFrom, 1, 14);
  path.rotateX(-Math.PI / 2);
  const pathPosition = path.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pathPosition.count; i++) {
    const across = pathPosition.getX(i);
    const along = (pathFrom + pathTo) / 2 - pathPosition.getZ(i);
    const at = toward.clone().multiplyScalar(along);
    at.add(new THREE.Vector3(-toward.z, 0, toward.x).multiplyScalar(across));
    pathPosition.setXYZ(i, at.x, ground(at.x, at.z) + 0.04 * s, at.z);
  }
  path.computeVertexNormals();
  const pathMesh = new THREE.Mesh(
    path,
    bodyMaterial(0xdc_c8_98, undefined, 0.95),
  );
  pathMesh.receiveShadow = true;
  folding.add(pathMesh);
  const planks: ColouredPart[] = [];
  const bridgeFrom = moat.inner - 0.4 * s;
  const bridgeTo = moat.outer + 0.5 * s;
  const span = bridgeTo - bridgeFrom;
  const count = 12;
  for (let i = 0; i < count; i++) {
    const f = (i + 0.5) / count;
    const along = bridgeFrom + f * span;
    const y = 0.45 * s + 0.35 * s * Math.sin(f * Math.PI);
    planks.push(
      part(
        new THREE.BoxGeometry(1.7 * s, 0.14 * s, span / count - 0.05 * s),
        i % 2 ? WOOD : 0x9a_6c_42,
        placed(toward.x * along, y, toward.z * along, 1, Math.PI / 4),
      ),
    );
    if (i % 3 === 0 || i === count - 1) {
      for (const side of [-1, 1]) {
        planks.push(
          part(
            new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 0.8 * s, 6),
            0x6a_44_28,
            placed(
              toward.x * along + side * 0.8 * s * -toward.z,
              y + 0.4 * s,
              toward.z * along + side * 0.8 * s * toward.x,
            ),
          ),
        );
      }
    }
  }
  folding.add(joinedMesh(planks, { roughness: 0.85 }));

  // ---- Swans on the moat
  const swans = new THREE.Group();
  group.add(swans);
  const swanShape = swanGeometry();
  const swanMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.5,
    vertexColors: true,
  });
  const swanRing = (moat.inner + moat.outer) / 2 + 0.2 * s;
  // Each swan paddles a slow small loop of its own, either side of the bridge, side on to you at rest
  const swanList = [0.3, 1.27].map((angle) => {
    const swan = shadowed(new THREE.Mesh(swanShape, swanMaterial));
    swan.scale.setScalar(1.9 * s);
    swans.add(swan);
    return { angle, swan };
  });
  const loop = 0.55 * s;
  const placeSwans = (time: number) => {
    for (const [i, { angle, swan }] of swanList.entries()) {
      const f = Math.PI / 4 + i * 0.4 + time * 0.12;
      swan.position.set(
        Math.cos(angle) * swanRing + Math.cos(f) * loop,
        0.1 + 0.03 * s * Math.sin(time * 1.3 + i),
        Math.sin(angle) * swanRing + Math.sin(f) * loop,
      );
      // Head first along the loop
      swan.rotation.y = -f - Math.PI / 2;
    }
  };
  placeSwans(0);

  const paint = (look: CastleLook) => {
    paints.roof.map?.dispose();
    const tiles = roofTexture(...look.roof);
    paints.roof.map = tiles;
    paints.roof.needsUpdate = true;
    paints.banners[0].color.setHex(look.banners[0]);
    paints.banners[1].color.setHex(look.banners[1]);
    water.paint(colourAt(look));
  };
  paint(LOOKS.royal);

  return {
    frame(time: number) {
      water.frame(time);
      placeSwans(time);
      wave(time);
    },
    group,
    paint(id: CastleId) {
      paint(LOOKS[id]);
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      water.fade(t);
      shrinkAway(swans, k, 0.4);
    },
  };
}

const build = festiveScene<CastleId, CastleLook>({
  body: castleBody,
  canopy: (setting) => {
    const { moat } = sizes(setting);
    return (cell) => Math.hypot(cell.cx, cell.cz) < moat.inner;
  },
  ids: CASTLE_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { back, big, grid, grow, inEye, sides, state } = setting;
    const { ground, moat, s, spread, wall } = sizes(setting);
    const { random } = kit;
    const r = (cell: Module) => Math.hypot(cell.cx, cell.cz);
    const meadow = (cell: Module) => r(cell) > moat.outer + 0.4 * s;
    // The castle's own ground: inside the walls, and the path and bridge
    const local = (cell: Module) =>
      new THREE.Vector3(cell.cx, 0, cell.cz).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        -Math.PI / 4,
      );
    const castleFoot = (cell: Module) => {
      const p = local(cell);
      return Math.abs(p.x) < wall + 1.6 * s && Math.abs(p.z) < wall + 1.8 * s;
    };
    const onPath = (cell: Module) => {
      const p = local(cell);
      return Math.abs(p.x) < 1.6 * s && p.z > 0;
    };

    // ---- Tall grass and flowers in the meadow
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter((cell) => meadow(cell) && !onPath(cell)),
      colours: [0x8e_c4_4e, 0x76_ac_3e, 0xa6_cc_5a],
      grow: grow * 0.7,
      inner: 0.12,
      rand: random,
      skip: (cell) => cell.eye,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + 0.55 * s, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }
    const flowers = grassFlowers({
      cells: grid.darks.filter(
        (cell) =>
          !cell.eye &&
          !onPath(cell) &&
          (meadow(cell) ||
            (r(cell) < moat.inner - 0.6 * s && !castleFoot(cell))),
      ),
      colours: [0xff_ff_ff, 0xff_c8_d8, 0xff_d8_5a],
      grow: grow * 1.1,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers) {
      const { x, z } = pose.position;
      pose.position.y += Math.hypot(x, z) > moat.outer ? 0.6 * s : ground(x, z);
    }
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- Bushes on the hill's slopes, round trees in the finder eyes
    const leaves: CardPose[] = [];
    const tones = [0x9a_cc_5a, 0x7a_b4_48, 0x5e_98_3e, 0x2e_5a_3e];
    const bush = (
      x: number,
      z: number,
      radius: number,
      count: number,
      lift: number,
      accept: ((cell: Module) => boolean) | undefined,
      leaf: number,
    ) => {
      leaves.push(
        ...roundCards({
          accept,
          centre: new THREE.Vector3(x, lift + radius * 0.75, z),
          count,
          grid,
          high: radius * 0.9,
          leaf: leaf * big,
          pull: true,
          radius,
          rand: random,
          tileOf: kit.tileOf,
          tones,
        }),
      );
    };
    const slopes = [-2.4, -1.7, -0.9, 0.2, 1.1, 2.6, 3.3];
    for (const [i, a] of slopes.entries()) {
      const d = 6.6 * s + (i % 2) * 0.5 * s;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      bush(
        x,
        z,
        (0.9 + (i % 3) * 0.2) * s,
        Math.round(55 * spread),
        ground(x, z) - 0.2 * s,
        undefined,
        1.7,
      );
    }
    for (const eye of [back, ...sides]) {
      const radius = 2.2 * s * spread;
      bush(
        eye.x,
        eye.z,
        radius,
        Math.round(170 * spread * spread),
        1 * s,
        (cell) => inEye(cell, eye),
        2,
      );
    }
    kit.cards(
      leaves,
      foliageMaterial(
        leafCardAtlas({
          heart: "#5e8a3a",
          shape: "oval",
          tip: "#c8e08a",
          vein: "#4a6e2e",
        }),
        state,
        "card",
      ),
    );
  },
});

/** The scene: calm light, a castle on its hill in a moat, pennants that wave and swans that glide with motion on, a quick soft turn. */
export const castle: SceneDefinition = {
  id: "castle",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};

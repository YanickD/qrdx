import * as THREE from "three";
import {
  accentMarks,
  type CardPose,
  createButterflies,
  deepen,
  Foliage,
  facing,
  foliageMaterial,
  grassHedge,
  leafAtlas,
  type Module,
  paleMarks,
  smoothStep,
  speck,
  TILE_MAX,
  tileTone,
} from "./organic-kit";
import {
  flowerAtlas,
  hedgeCards,
  type PlantLook,
  plantScene,
  roundCards,
  turnGrass,
  turnSets,
} from "./organic-plants-kit";

/**
 * Flowers: a small formal garden. From straight above it is a plain code:
 * the dark modules of each flower bed in its flowers' deep colour, the
 * hedges and lawn in deep greens; the light modules cream. At an angle the
 * tiles pale to stone and the garden stands on them: a round bed in the
 * middle round a clipped ball, four long beds round it, each edged with a
 * low clipped hedge, every bed thick with small flowers over their leaves
 * (three colours to a choice), clipped balls where the lawn paths cross,
 * grass along the edges and in the finder eyes, and butterflies.
 */

interface FlowerBed {
  /** The flowers' colours at an angle, lightest first */
  flowers: readonly number[];
  /** The bed's dark modules' tones from above (deepened) */
  tile: readonly number[];
  /** The flower pictures it grows (`flowerAtlas`'s order) */
  kinds: readonly number[];
}

interface FlowerLook extends PlantLook {
  /** The middle bed, the beds before and behind it, the beds left and right */
  beds: readonly [FlowerBed, FlowerBed, FlowerBed];
  /** The hedges' and balls' leaves, lightest first; the last is their shade */
  hedge: readonly number[];
  /** The leaves under the flowers */
  leaves: readonly number[];
}

const GREENS = {
  canopy: [0x24_56_26, 0x20_4e_22, 0x2a_5e_2a],
  eye: 0x1c_3c_1c,
  ground: [0x2e_5a_22, 0x28_52_1e, 0x34_62_26, 0x26_4c_1c],
  grass: [0x6c_b0_34, 0x5a_a0_2e, 0x82_c0_42, 0x4e_92_2a],
  hedge: [0x86_bc_54, 0x6c_a8_44, 0x56_92_3a, 0x2c_56_28],
  leaves: [0x6a_a8_44, 0x5a_96_3c, 0x7a_b4_4c, 0x4a_84_34],
  stone: [0xd6_ce_bc, 0xc8_c0_ac] as const,
  tip: 0xd8_e0_7a,
  tipMix: 0.4,
};

const LOOKS: Record<string, FlowerLook> = {
  rose: {
    ...GREENS,
    air: ["petals"],
    airColours: { petals: [0xf8_b0_c8, 0xff_f0_f4, 0xf0_8a_aa] },
    beds: [
      {
        flowers: [0xff_8a_b0, 0xf2_6a_96, 0xe8_50_80],
        kinds: [1, 0],
        tile: [0x8a_1c_46, 0x7e_18_40, 0x96_22_4e],
      },
      {
        flowers: [0xff_fc_f6, 0xfa_f0_ee, 0xff_f4_f8],
        kinds: [0, 3],
        tile: [0x6a_2a_4a, 0x60_26_44, 0x72_2e_50],
      },
      {
        flowers: [0xc8_8a_f0, 0xb4_74_e6, 0xd8_a2_f8],
        kinds: [3, 1],
        tile: [0x4e_2a_7a, 0x46_26_70, 0x56_30_82],
      },
    ],
    flecks: [0xff_d0_e0, 0xff_f4_c8],
    pale: 0xf0_d8_e0,
  },
  lilac: {
    ...GREENS,
    air: ["petals"],
    airColours: { petals: [0xe0_cc_ff, 0xff_ff_ff, 0xc8_b0_f8] },
    beds: [
      {
        flowers: [0xd0_aa_ff, 0xbc_92_f6, 0xa8_7c_ea],
        kinds: [3, 1],
        tile: [0x52_32_8a, 0x4a_2c_80, 0x5a_38_94],
      },
      {
        flowers: [0xff_ff_fc, 0xf4_f4_ff, 0xfa_f8_ff],
        kinds: [0, 1],
        tile: [0x3c_3a_6e, 0x36_34_66, 0x42_40_76],
      },
      {
        flowers: [0x9a_c0_ff, 0x84_ac_f6, 0xb0_d0_ff],
        kinds: [1, 3],
        tile: [0x26_3e_7a, 0x22_38_72, 0x2a_44_84],
      },
    ],
    flecks: [0xe8_dc_ff, 0xff_f4_c8],
    pale: 0xe4_dc_f4,
  },
  sunset: {
    ...GREENS,
    air: ["petals"],
    airColours: { petals: [0xff_c0_5a, 0xff_e0_8a, 0xf8_8a_3a] },
    beds: [
      {
        flowers: [0xff_a8_2a, 0xf8_90_1e, 0xff_bc_3a],
        kinds: [2, 2, 1],
        tile: [0x9a_42_0c, 0x8e_3c_0a, 0xa4_48_10],
      },
      {
        flowers: [0xff_e0_4a, 0xff_d0_32, 0xff_ec_6a],
        kinds: [0, 2],
        tile: [0x72_5a_0c, 0x6a_52_0a, 0x7a_60_10],
      },
      {
        flowers: [0xf0_4a_32, 0xe0_3a_2a, 0xff_6a_44],
        kinds: [1, 3],
        tile: [0x8a_1e_16, 0x80_1a_12, 0x94_24_1a],
      },
    ],
    flecks: [0xff_e8_9a, 0xff_c8_6a],
    pale: 0xf4_e0_c0,
  },
};

interface Bed {
  flower: 0 | 1 | 2;
  rx: number;
  rz: number;
  x: number;
  z: number;
}

/** How far out of a bed's outline a point is, in modules (negative inside). */
function outside(bed: Bed, x: number, z: number): number {
  const u = (x - bed.x) / bed.rx;
  const v = (z - bed.z) / bed.rz;
  const e = Math.hypot(u, v);
  if (e < 1e-6) return -Math.min(bed.rx, bed.rz);
  const slope = Math.hypot(u / bed.rx, v / bed.rz) / e;
  return (e - 1) / slope;
}

/** The lawn round the beds, a hedge or clipped ball, or a bed (its flowers' place in the look). */
const LAWN = -2;
const HEDGE = -1;

export const flowers = plantScene<FlowerLook>({
  id: "flowers",
  looks: LOOKS,
  setup: ({ grid, grow, half }) => {
    const beds: Bed[] = [
      { flower: 0, rx: half * 0.24, rz: half * 0.24, x: 0, z: 0 },
      { flower: 1, rx: half * 0.4, rz: half * 0.2, x: 0, z: -half * 0.58 },
      { flower: 1, rx: half * 0.4, rz: half * 0.2, x: 0, z: half * 0.58 },
      { flower: 2, rx: half * 0.2, rz: half * 0.4, x: -half * 0.58, z: 0 },
      { flower: 2, rx: half * 0.2, rz: half * 0.4, x: half * 0.58, z: 0 },
    ];
    // The hedges stand a little out from the four long beds' edges
    const gap = 0.75 * grow;
    const hedgeWide = 0.95 * grow;
    // Clipped balls where the lawn paths cross
    const balls = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].map(([sx, sz]) => ({
      r: 1.1 * grow,
      x: (sx as number) * half * 0.4,
      z: (sz as number) * half * 0.4,
    }));
    // A standard rose in the middle bed: a ball of leaves and flowers on a stem
    // (as large against the beds on a long link as on a short one)
    const big = (half / 14.5) ** 0.8;
    const stemHigh = 2.7 * big;
    const head = 1.55 * big;
    // How high each bed's flowers mound over a module (0 at its edge)
    const rise = grid.cells.map(() => 0);
    const zone = grid.cells.map((cell) => {
      if (cell.eye) return LAWN;
      for (const ball of balls) {
        if (Math.hypot(cell.cx - ball.x, cell.cz - ball.z) < ball.r * 0.85) {
          return HEDGE;
        }
      }
      for (const [i, bed] of beds.entries()) {
        const d = outside(bed, cell.cx, cell.cz);
        if (d < 0) {
          const e = Math.hypot(
            (cell.cx - bed.x) / bed.rx,
            (cell.cz - bed.z) / bed.rz,
          );
          rise[cell.index] = (i === 0 ? 0.5 : 1) * (1 - e * e);
          return bed.flower;
        }
        if (i > 0 && Math.abs(d - gap) < hedgeWide * 0.6) return HEDGE;
      }
      return LAWN;
    });
    const zoneOf = (cell: Module) => zone[cell.index] as number;
    const tallest = stemHigh + head * 1.8;
    return {
      canopy: (cell) => zoneOf(cell) !== LAWN,
      tallest,
      tone: (look, cell, canopy, seed, out) => {
        const at = zoneOf(cell);
        if (cell.eye || !canopy) return tileTone(look, cell, canopy, seed, out);
        const family =
          at >= 0 ? (look.beds[at] as FlowerBed).tile : look.canopy;
        const hex = family[
          Math.floor(speck(cell.x, cell.y, seed + 3) * family.length)
        ] as number;
        return deepen(out.setHex(hex), TILE_MAX).multiplyScalar(
          0.88 + 0.12 * speck(cell.x, cell.y, seed + 7),
        );
      },
      make: (look, kit) => {
        const { blades, base, random, size, tileOf, under } = kit;
        const parts = new THREE.Group();
        const s = half / 14.5;
        const leafSize = 1.25 * (size / 29) ** 0.85;
        const toward = kit.side.toward;
        const up = new THREE.Vector3(0, 1, 0);

        // The beds: leaves low over every module, flowers above them, each
        // card belonging to the dark module it stands over or the nearest
        const flowerPoses: CardPose[] = [];
        const leafPoses: CardPose[] = [];
        const jitter = () =>
          new THREE.Vector3(random() - 0.5, 0, random() - 0.5);
        const leafOver = (home: Module, x: number, z: number, y: number) => {
          const face = up
            .clone()
            .addScaledVector(toward, 0.3)
            .add(jitter().multiplyScalar(1.1))
            .normalize();
          leafPoses.push({
            home: [home.cx, home.cz],
            normal: face.clone(),
            position: new THREE.Vector3(
              x + (random() - 0.5) * 1.1,
              y + grow * (0.15 + 0.35 * random()),
              z + (random() - 0.5) * 1.1,
            ),
            quaternion: facing(face, jitter()),
            size: leafSize * (1.5 + 0.6 * random()),
            tile: tileOf(home).clone(),
            tone: new THREE.Color(
              look.leaves[Math.floor(random() * look.leaves.length)] as number,
            ).multiplyScalar(0.62 + 0.3 * random()),
            variant: Math.floor(random() * 4),
          });
        };
        const flowerOver = (
          home: Module,
          bed: FlowerBed,
          x: number,
          z: number,
          y: number,
        ) => {
          const face = up
            .clone()
            .addScaledVector(toward, 0.45)
            .add(jitter().multiplyScalar(0.6))
            .normalize();
          const kind = bed.kinds[
            Math.floor(random() * bed.kinds.length)
          ] as number;
          flowerPoses.push({
            home: [home.cx, home.cz],
            normal: up.clone(),
            position: new THREE.Vector3(
              x + (random() - 0.5) * 0.9,
              y + grow * (0.55 + 0.5 * random()),
              z + (random() - 0.5) * 0.9,
            ),
            quaternion: facing(face, jitter()),
            size:
              leafSize *
              (kind === 1 || kind === 3 ? 1.3 : 0.95) *
              (0.8 + 0.4 * random()),
            tile: tileOf(home).clone(),
            tone: new THREE.Color(
              bed.flowers[Math.floor(random() * bed.flowers.length)] as number,
            ).multiplyScalar(0.9 + 0.14 * random()),
            variant: kind,
          });
        };
        // As many to a bed on a long link as on a short one
        const each = 2.7 / s ** 1.25;
        const inBed = (cell: Module) => zoneOf(cell) >= 0;
        for (const cell of grid.cells) {
          const at = zoneOf(cell);
          if (at < 0) continue;
          const bed = look.beds[at] as FlowerBed;
          const mound = (rise[cell.index] as number) * grow * 0.95;
          if (cell.dark) {
            leafOver(cell, cell.cx, cell.cz, mound);
            for (let j = 0; j < 2; j++) {
              if (random() < 0.75 / s) leafOver(cell, cell.cx, cell.cz, mound);
            }
            const count = Math.floor(each + random());
            for (let j = 0; j < count; j++) {
              flowerOver(cell, bed, cell.cx, cell.cz, mound);
            }
            continue;
          }
          // A light module in a bed: its neighbours' leaves and flowers
          // lean over it, so the bed has no holes at an angle
          const home = grid.nearestDark(cell.cx, cell.cz, 1.3, inBed);
          if (!home) continue;
          if (random() < 0.9 / s) leafOver(home, cell.cx, cell.cz, mound);
          if (random() < 0.85 / s ** 1.25) {
            flowerOver(home, bed, cell.cx, cell.cz, mound);
          }
        }

        // The hedges round the four long beds, and the clipped balls
        const hedgePoses: CardPose[] = [];
        const deeper = look.hedge.map((hex) =>
          new THREE.Color(hex).multiplyScalar(0.72).getHex(),
        );
        const notEye = (cell: Module) => !cell.eye;
        for (const bed of beds.slice(1)) {
          const rx = bed.rx + gap;
          const rz = bed.rz + gap;
          const around = 2 * Math.PI * Math.sqrt((rx * rx + rz * rz) / 2);
          const steps = Math.max(12, Math.round(around / (0.6 * grow)));
          const path = Array.from({ length: steps + 1 }, (_, k) => {
            const a = (k / steps) * Math.PI * 2;
            return new THREE.Vector3(
              bed.x + Math.cos(a) * rx,
              0,
              bed.z + Math.sin(a) * rz,
            );
          });
          hedgePoses.push(
            ...hedgeCards({
              grid,
              high: 1.05 * grow,
              leaf: leafSize * 0.9,
              path,
              rand: random,
              step: 0.34 * grow,
              tileOf,
              tones: look.hedge,
              wide: hedgeWide,
            }),
          );
        }
        for (const ball of balls) {
          hedgePoses.push(
            ...roundCards({
              accept: notEye,
              centre: new THREE.Vector3(ball.x, ball.r, ball.z),
              count: Math.round(44 * (ball.r / grow) ** 2 * grow ** 0.4),
              grid,
              high: ball.r * 0.95,
              leaf: leafSize * 0.95,
              radius: ball.r,
              rand: random,
              tileOf,
              tones: deeper,
            }),
          );
        }

        const crown = new THREE.Vector3(0, stemHigh + head * 0.7, 0);
        for (const shell of [0.62, 0.95]) {
          leafPoses.push(
            ...roundCards({
              accept: notEye,
              centre: crown,
              count: Math.round(70 * shell * grow ** 1.4),
              grid,
              high: head * shell * 0.92,
              leaf: leafSize * 1.15,
              radius: head * shell,
              rand: random,
              tileOf,
              tones: deeper,
            }),
          );
        }
        const middle = look.beds[0];
        for (const pose of roundCards({
          accept: notEye,
          centre: crown,
          count: Math.round(72 * grow ** 1.4),
          grid,
          high: head,
          leaf: leafSize * 1.15,
          radius: head * 1.06,
          rand: random,
          tileOf,
          tones: middle.flowers,
        })) {
          pose.variant = middle.kinds[
            Math.floor(random() * middle.kinds.length)
          ] as number;
          flowerPoses.push(pose);
        }

        const leafCards = foliageMaterial(leafAtlas(true), kit.state, "card");
        const flowerCards = foliageMaterial(flowerAtlas(), kit.state, "card");
        const leaves = new Foliage(
          [...leafPoses, ...hedgePoses],
          leafCards.material,
          leafCards.depth,
          random,
        );
        const blooms = new Foliage(
          flowerPoses,
          flowerCards.material,
          flowerCards.depth,
          random,
        );
        parts.add(leaves.mesh, blooms.mesh);

        // The standard rose's stem
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(
            0.14 * big,
            0.22 * big,
            stemHigh,
            7,
          ).translate(0, stemHigh / 2, 0),
          new THREE.MeshStandardMaterial({ color: 0x6a_52_3a, roughness: 0.9 }),
        );
        stem.castShadow = true;
        parts.add(stem);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.42,
          inner: 0.16,
          rand: random,
          skip: (cell) => zoneOf(cell) !== LAWN,
        });
        if (tufts) parts.add(tufts);
        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: () => "blossom",
          rand: random,
          share: 0.5,
          where: (cell) => under(cell) && zoneOf(cell) >= 0,
        });
        const flyers = kit.motion
          ? createButterflies(half * 0.62, 4.2 * grow, grow)
          : null;
        if (flyers) parts.add(flyers.group);
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [leaves, blooms],
          frame: flyers ? (time) => flyers.frame(time) : undefined,
          group: parts,
          turn(curves, t) {
            turnSets([leaves, blooms], curves.k, t);
            stem.visible = curves.k < 0.5;
            stem.scale.y = Math.max(0.001, 1 - smoothStep(0, 0.5, curves.k));
            turnGrass(tufts, curves.k);
            paleMarks(marks.materials, pale, base.stone.uStone.value);
            if (flyers) {
              flyers.group.visible = t < 0.5;
              flyers.group.scale.setScalar(
                Math.max(0.001, 1 - smoothStep(0.05, 0.45, t)),
              );
            }
          },
        };
      },
    };
  },
});

import * as THREE from "three";
import {
  bladeAtlas,
  blossomAtlas,
  type Module,
  needleAtlas,
} from "./organic-kit";
import { risingAir } from "./organic-solids";
import {
  BEVEL,
  type BlockSet,
  darkRects,
  darkTone,
  darkTones,
  planOf,
  type Rect,
  rectPlan,
  sideTones,
  sprigAtlas,
  type TrueTopKit,
  type TrueTopLook,
  toneOf,
  trueTopScene,
  tuft,
  type UprightCard,
  uprightCards,
} from "./true-top-kit";

/**
 * A hill village, seen from straight above as the code itself (true top:
 * the turn is the camera alone). A stepped green hill rises from the
 * middle of the code, every module of it raised: the dark ones with deep
 * grass on top, the light ones with pale stone tops. On the hill's dark
 * blocks stand plastered houses with windows, doors and chimneys under
 * tiled gable roofs; round trees (leafy blocks on bark trunks) and small
 * stepped firs stand on single dark modules round them; the meadow's dark
 * modules are raised lawn tiles with grass and flowers poking up; the
 * finder eyes are clipped hedges, a low ring round a tall core. With
 * motion on, smoke rises from the chimneys (gone before the code faces
 * you) and the leaves and grass sway in place. The colour choice is the
 * roofs.
 */

export const VILLAGE_IDS = ["mixed", "terracotta", "slate"] as const;
type VillageId = (typeof VILLAGE_IDS)[number];

interface VillageLook extends TrueTopLook {
  /** Each house's roof in turn (deepened on top), and its lit edge */
  roofs: readonly number[];
}

const MEADOW = [0x2c_7a_34, 0x24_6c_2e, 0x35_86_3a, 0x1f_62_30];
const GROUND = {
  eye: 0x1d_5c_2c,
  eyeKind: "hedge",
  eyeSide: 0x4c_94_3a,
  ground: MEADOW,
  groundKind: "lawn",
  groundLip: 0x6e_b0_3e,
  groundSide: 0x9a_74_4e,
} as const;
const TERRACOTTA = 0xc0_58_3a;
const SLATE = 0x5e_6e_86;
const OCHRE = 0xb0_70_3a;

const LOOKS: Record<VillageId, VillageLook> = {
  mixed: { ...GROUND, roofs: [TERRACOTTA, SLATE, OCHRE] },
  terracotta: { ...GROUND, roofs: [TERRACOTTA, 0xb4_4a_30, 0xc8_64_40] },
  slate: { ...GROUND, roofs: [SLATE, 0x52_62_7c, 0x66_78_90] },
};

/** The hill's grass on top (deepened), on its sides and its lip, and its light modules' stone */
const HILL_TOP = [0x3a_7e_30, 0x34_74_2c, 0x42_86_34];
const HILL_SIDE = 0x6a_ac_40;
const HILL_LIP = 0x86_c4_4c;
const HILL_STONE = 0xf4_ea_d2;
/** The houses' plaster, their doors, the roofs' edge */
const WALLS = [0xf6_ec_d8, 0xf4_e2_c4, 0xf6_e6_de, 0xee_ec_e2] as const;
const DOORS = [0x6a_4a_2e, 0x3a_5a_7a, 0x7a_3a_2a, 0x4a_6a_3a] as const;
const TRIM = 0xfa_f6_ee;
/** Round trees: leafy sides, the crown's deep top; firs */
const LEAVES = [0x8c_c8_50, 0x74_b8_44, 0x9a_d0_5a] as const;
const LEAF_TOP = [0x2e_6a_2c, 0x28_60_2a];
const FIR = [0x3e_86_50, 0x34_78_4a] as const;
const FIR_TOP = [0x1e_4e_34];
const BARK = 0xb8_96_72;
const FLOWERS = [0xff_ff_ff, 0xff_e0_6a, 0xf6_c8_e0, 0xf8_9a_6a] as const;
const BLADES = [0x7c_c8_3a, 0x6a_b8_30, 0x8e_d0_46] as const;

/** The hill: middle (a share of the code's half width, towards the view's corner), radius and height. */
const HILL = { at: 0.08, radius: 0.64, height: 0.3 };

const lit = (colours: readonly number[]) => sideTones(colours);

function hillHeights(kit: TrueTopKit) {
  const { grid, half, grow } = kit;
  const cx = HILL.at * half;
  const cz = HILL.at * half;
  const radius = HILL.radius * half;
  const top = HILL.height * half;
  const step = 0.42 * grow;
  const heights = new Map<number, number>();
  for (const cell of grid.cells) {
    // The eyes keep a flat band round them (the hill fades out first)
    if (grid.eyeGap(cell) <= 2) continue;
    const r = Math.hypot(cell.cx - cx, cell.cz - cz) / radius;
    if (r >= 1) continue;
    const wobble = 0.06 * Math.sin(cell.x * 1.7 + cell.y * 0.9);
    const h = top * (1 - r * r) ** 0.85 * (1 + wobble);
    // Never so high it hides an eye from the camera
    const stepped = Math.min(
      Math.round(h / step) * step,
      Math.floor(kit.headroom(cell) / step) * step,
    );
    if (stepped > 0.05) heights.set(cell.index, stepped);
  }
  return { cx, cz, heights, radius };
}

/** A plastered house on a rectangle of dark modules: walls, a door, a chimney, a gable roof. */
function house(
  blocks: BlockSet,
  r: Rect,
  base: number,
  i: number,
  {
    chimney,
    grow,
    limit,
    roof,
  }: { chimney: boolean; grow: number; limit: number; roof: number },
) {
  const plan = rectPlan(r);
  const eave = 0.16;
  const across = r.w >= r.h ? r.h : r.w;
  const rise = across * 0.62 * Math.min(1, grow);
  // Under the eyes' line of sight, chimney included
  const wall = Math.min(
    (1.7 + (i % 3) * 0.3) * grow,
    limit - base - rise - (chimney ? 0.35 : 0) + 0.06,
  );
  const wallTone = new THREE.Color(WALLS[i % WALLS.length]);
  blocks.box({
    bevel: 0.04,
    foot: 0.25,
    side: { skin: "wall", tone: wallTone },
    storey: wall,
    top: null,
    x0: plan.x0 + eave,
    x1: plan.x1 - eave,
    y0: base,
    y1: base + wall,
    z0: plan.z0 + eave,
    z1: plan.z1 - eave,
  });
  // The door on the side facing the view's corner (+z for a house along x, +x for one along z)
  const alongX = r.w >= r.h;
  const door = new THREE.Color(DOORS[i % DOORS.length]);
  const doorW = 0.38;
  const doorH = Math.min(wall * 0.62, 1);
  if (alongX) {
    const dx = r.x0 + (Math.floor(r.w / 2) + 0.5);
    blocks.box({
      bevel: 0.02,
      foot: 0,
      side: { skin: "plain", tone: door },
      top: { skin: "plain", tone: darkTone(DOORS[i % DOORS.length] as number) },
      x0: dx - doorW / 2,
      x1: dx + doorW / 2,
      y0: base,
      y1: base + doorH,
      z0: plan.z1 - eave - 0.02,
      z1: plan.z1 - eave + 0.05,
    });
  } else {
    const dz = r.z0 + (Math.floor(r.h / 2) + 0.5);
    blocks.box({
      bevel: 0.02,
      foot: 0,
      side: { skin: "plain", tone: door },
      top: { skin: "plain", tone: darkTone(DOORS[i % DOORS.length] as number) },
      x0: plan.x1 - eave - 0.02,
      x1: plan.x1 - eave + 0.05,
      y0: base,
      y1: base + doorH,
      z0: dz - doorW / 2,
      z1: dz + doorW / 2,
    });
  }
  const eaveY = base + wall - 0.06;
  const ridge = eaveY + rise;
  const roofTone = darkTone(roof);
  blocks.gable({
    edge: new THREE.Color(TRIM),
    end: { skin: "plaster", tone: wallTone },
    eave: eaveY,
    ridge,
    roof: { skin: "roof", tone: roofTone },
    thick: 0.12,
    ...plan,
  });
  if (!chimney) return null;
  // A chimney through the roof near one end, its top dark
  const cx = alongX ? plan.x0 + 0.55 : (plan.x0 + plan.x1) / 2 + 0.22;
  const cz = alongX ? (plan.z0 + plan.z1) / 2 + 0.22 : plan.z0 + 0.55;
  const s = 0.17;
  const topY = ridge + 0.35;
  blocks.box({
    bevel: 0.03,
    foot: 0,
    side: { skin: "stone", tone: new THREE.Color(0xd8_c8_b0) },
    top: { skin: "plain", tone: darkTone(0x5a_4a_40) },
    x0: cx - s,
    x1: cx + s,
    y0: eaveY,
    y1: topY,
    z0: cz - s,
    z1: cz + s,
  });
  return new THREE.Vector3(cx, topY, cz);
}

/** A round tree: a bark trunk on its module and leafy blocks over the dark modules round it, domed. */
function roundTree(
  kit: TrueTopKit,
  trunk: Module,
  base: (cell: Module) => number,
  { crown, height }: { crown: number; height: number },
  cards: { leaves: UprightCard[] },
  standing: Set<number>,
) {
  const { blocks, grid, rand, taken } = kit;
  const foot = base(trunk);
  const stem = height * 0.42;
  const w = 0.22;
  blocks.box({
    bevel: 0.03,
    foot: 0.35,
    side: { skin: "bark", tone: new THREE.Color(BARK) },
    top: { skin: "bark", tone: darkTone(BARK) },
    x0: trunk.cx - w,
    x1: trunk.cx + w,
    y0: foot,
    y1: foot + stem + 0.3,
    z0: trunk.cz - w,
    z1: trunk.cz + w,
  });
  taken.add(trunk.index);
  const tops = darkTones(LEAF_TOP);
  const sides = lit(LEAVES);
  const cellsNear: Module[] = [];
  const span = Math.ceil(crown);
  for (let j = -span; j <= span; j++) {
    for (let i = -span; i <= span; i++) {
      const cell = grid.at(trunk.x + i, trunk.y + j);
      // A clear band round the eyes: nothing tall on the next modules
      if (!cell?.dark || grid.eyeGap(cell) <= 2) continue;
      const d = Math.hypot(i, j);
      if (d > crown) continue;
      if (cell !== trunk && standing.has(cell.index)) continue;
      cellsNear.push(cell);
    }
  }
  for (const cell of cellsNear) {
    standing.add(cell.index);
    const d =
      Math.hypot(cell.x - trunk.x, cell.y - trunk.y) / Math.max(1, crown);
    const low = Math.max(base(cell) + 0.7, foot + stem + d * d * height * 0.22);
    // Its tufts included, under the eyes' line of sight
    const high = Math.min(
      foot + height * (1 - 0.3 * d * d) + rand() * 0.3,
      kit.headroom(cell) - 0.65,
    );
    if (high - low < 0.5) continue;
    const tone = toneOf(tops, cell, 5);
    blocks.box({
      ...planOf(cell),
      bevel: 0.12,
      foot: 0.4,
      side: { skin: "leaf", tone: toneOf(sides, cell, 9) },
      top: { skin: "leaf", tone },
      y0: low,
      y1: high,
    });
    const lightTones = sides.map((c) => c.clone().multiplyScalar(1.1));
    cards.leaves.push(
      ...tuft({
        cell,
        count: 3,
        height: 0.6,
        rand,
        tones: lightTones,
        width: 0.52,
        y: high - 0.14,
      }),
      ...tuft({
        cell,
        count: 1,
        hang: true,
        height: 0.45,
        rand,
        tones: lightTones,
        width: 0.5,
        y: low + 0.1,
      }),
    );
  }
}

/** A small fir: stepped tiers of needles on one dark module, narrower as they rise. */
function fir(
  kit: TrueTopKit,
  cell: Module,
  foot: number,
  height: number,
  cards: { needles: UprightCard[] },
  standing: Set<number>,
) {
  const { blocks, rand, taken } = kit;
  taken.add(cell.index);
  standing.add(cell.index);
  const tiers = 4;
  // Its top tuft included, under the eyes' line of sight
  const room = Math.min(height, (kit.headroom(cell) - foot) / 1.12);
  const tierH = room / (tiers + 0.6);
  const sides = lit(FIR);
  const top = darkTones(FIR_TOP);
  // The trunk's foot
  blocks.box({
    bevel: 0.02,
    foot: 0.3,
    side: { skin: "bark", tone: new THREE.Color(BARK) },
    top: null,
    x0: cell.cx - 0.12,
    x1: cell.cx + 0.12,
    y0: foot,
    y1: foot + tierH * 0.8,
    z0: cell.cz - 0.12,
    z1: cell.cz + 0.12,
  });
  for (let k = 0; k < tiers; k++) {
    const inset = BEVEL + k * 0.085;
    const y0 = foot + tierH * (0.6 + k * 0.92);
    blocks.box({
      ...planOf(cell, inset),
      bevel: 0.06,
      foot: 0.45,
      side: { skin: "leaf", tone: toneOf(sides, cell, 3 + k) },
      top: { skin: "leaf", tone: toneOf(top, cell, 4 + k) },
      y0,
      y1: y0 + tierH * 1.05,
    });
  }
  cards.needles.push(
    ...tuft({
      cell,
      count: 2,
      height: tierH * 0.9,
      rand,
      tones: sides,
      width: 0.36,
      y: foot + tierH * (0.6 + (tiers - 1) * 0.92) + tierH,
    }),
  );
}

export const village = trueTopScene<VillageLook>({
  id: "village",
  ids: VILLAGE_IDS,
  looks: LOOKS,
  air: ({ grow, points }) =>
    points.map((top, i) =>
      risingAir({
        at: top,
        colour: 0xf4_f2_ee,
        count: 7,
        height: 7 * grow,
        opacity: 0.3 - i * 0.03,
        size: 2.4 * grow,
        speed: 0.7,
        width: 1.4 * grow,
      }),
    ),
  build: (look, kit) => {
    const { blocks, grid, grow, rand, size, state, taken } = kit;
    const big = (size / 29) ** 0.8;
    const hill = hillHeights(kit);
    const heightOf = (cell: Module) => hill.heights.get(cell.index) ?? 0;

    // ---- The houses: on the hill's dark blocks, the larger near its top
    const houses = darkRects(grid, {
      limit: Math.round(6 * big),
      score: (r) =>
        -Math.hypot(r.cx - hill.cx, r.cz - hill.cz) / hill.radius +
        r.w * r.h * 0.12,
      sizes: [
        [3, 2],
        [2, 2],
        [3, 1],
        [2, 1],
      ],
      taken,
      where: (cell) =>
        grid.eyeGap(cell) >= 3 &&
        kit.headroom(cell) - heightOf(cell) > 3.6 * grow &&
        Math.hypot(cell.cx - hill.cx, cell.cz - hill.cz) < hill.radius * 0.82,
    });
    const tops: THREE.Vector3[] = [];
    /** Modules a house, a trunk or a crown already stands on */
    const standing = new Set<number>();
    for (const [i, r] of houses.entries()) {
      for (const cell of r.cells) standing.add(cell.index);
      const base = Math.max(...r.cells.map(heightOf));
      for (const cell of r.cells) hill.heights.set(cell.index, base);
      const chimney = house(blocks, r, base, i, {
        chimney: i % 2 === 0,
        grow,
        limit: Math.min(...r.cells.map(kit.headroom)),
        roof: look.roofs[i % look.roofs.length] as number,
      });
      if (chimney) tops.push(chimney);
    }

    // ---- The hill: every module raised, dark ones grass on top, light ones stone
    const grass = darkTones(HILL_TOP);
    const stone = new THREE.Color(HILL_STONE);
    const side = new THREE.Color(HILL_SIDE);
    const lip = new THREE.Color(HILL_LIP);
    for (const cell of grid.cells) {
      const h = hill.heights.get(cell.index);
      if (h === undefined) continue;
      const lower = (dx: number, dy: number) => {
        const n = grid.at(cell.x + dx, cell.y + dy);
        return !n || (hill.heights.get(n.index) ?? 0) < h - 1e-6;
      };
      blocks.box({
        ...planOf(cell, cell.dark ? BEVEL : 0),
        bevel: cell.dark ? 0.07 : 0.02,
        foot: 0.15,
        lip: { height: Math.min(0.14, h * 0.4), tone: lip },
        open: [lower(-1, 0), lower(1, 0), lower(0, -1), lower(0, 1)],
        side: { skin: "turf", tone: side },
        top: cell.dark
          ? { skin: "turf", tone: toneOf(grass, cell, 13) }
          : { skin: "plain", tone: stone },
        y0: 0,
        y1: h,
      });
      if (cell.dark) taken.add(cell.index);
    }

    // ---- Trees: round ones and firs on single dark modules, off the houses
    const leaves: UprightCard[] = [];
    const needles: UprightCard[] = [];
    const spots = grid.darks
      .filter(
        (cell) =>
          grid.eyeGap(cell) >= 3 &&
          kit.headroom(cell) - heightOf(cell) > 3.4 * grow &&
          !houses.some((r) => r.cells.includes(cell)) &&
          Math.hypot(cell.cx - hill.cx, cell.cz - hill.cz) < hill.radius * 1.25,
      )
      .map((cell) => ({ cell, key: rand() }));
    spots.sort((a, b) => a.key - b.key);
    const placed: Module[] = [];
    const want = Math.round(8 * big);
    for (const { cell } of spots) {
      if (placed.length >= want) break;
      if (placed.some((p) => Math.hypot(p.x - cell.x, p.y - cell.y) < 4.2)) {
        continue;
      }
      if (
        houses.some(
          (r) =>
            cell.x >= r.x - 1 &&
            cell.x <= r.x + r.w &&
            cell.y >= r.y - 1 &&
            cell.y <= r.y + r.h,
        )
      ) {
        continue;
      }
      placed.push(cell);
    }
    for (const [i, cell] of placed.entries()) {
      const foot = heightOf(cell) || 0.34;
      if (i % 3 === 2) {
        fir(kit, cell, foot, 4.2 * grow, { needles }, standing);
      } else {
        roundTree(
          kit,
          cell,
          (c) => heightOf(c) || 0.34,
          { crown: 2.2, height: 4.4 * grow },
          { leaves },
          standing,
        );
      }
    }

    // ---- The meadow: grass and flowers poking up from its tiles
    const flowers: UprightCard[] = [];
    const blades: UprightCard[] = [];
    const flowerTones = lit(FLOWERS);
    const bladeTones = lit(BLADES);
    for (const cell of grid.darks) {
      if (taken.has(cell.index) || grid.eyeGap(cell) <= 1) continue;
      const roll = rand();
      if (roll < 0.3) {
        flowers.push(
          ...tuft({
            cell,
            count: 2,
            height: 0.5,
            rand,
            tones: flowerTones,
            width: 0.42,
            y: 0.3,
          }),
        );
      } else if (roll < 0.75) {
        blades.push(
          ...tuft({
            cell,
            count: 2,
            height: 0.55,
            rand,
            tones: bladeTones,
            width: 0.5,
            y: 0.3,
          }),
        );
      }
    }
    kit.cards.push(
      uprightCards(leaves, sprigAtlas(), state),
      uprightCards(needles, needleAtlas(), state),
      uprightCards(flowers, blossomAtlas(), state, 0.5),
      uprightCards(blades, bladeAtlas(), state, 0.6),
    );
    return tops;
  },
});

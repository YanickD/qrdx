import * as THREE from "three";
import { accentCells, finderOrigins, functionMask } from "../qr-layout";
import { createRandom } from "../random";
import {
  type Ambience,
  barkTexture,
  bladeAtlas,
  blossomAtlas,
  type CardPose,
  CREAM,
  createDrift,
  createTwinkle,
  deepen,
  FLECK_MAX,
  Foliage,
  type FoliageState,
  facing,
  foliageMaterial,
  foliageState,
  knitTexture,
  leafAtlas,
  needleAtlas,
  PICTURES,
  pavingMaterial,
  smoothStep,
  snowAtlas,
  speck,
  TILE_MAX,
} from "./organic-kit";
import { QUIET } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * One tree through the year. Seen from straight above it is a plain code:
 * the dark modules under the crown in the crown's colour, the rest in the
 * ground's, each a natural tone of its family; the light modules cream. At
 * an angle the tiles pale to paving and a tree stands on them: a crown of
 * small leaf or blossom cards, each risen from its own module, on a trunk,
 * with grass along the edges and in the finder eyes. Spring is in blossom,
 * summer is green on a pale trunk, autumn turns and it rains, and winter is
 * a fir with ornaments, lights and snow. The colour choice is the season.
 */

export const SEASON_IDS = ["spring", "summer", "autumn", "winter"] as const;
export type SeasonId = (typeof SEASON_IDS)[number];

interface Look {
  /** The air: what drifts down at an angle */
  air: "leaves" | "petals" | "seeds" | "snow";
  /** The tiles under the crown as the code faces you: close tones of one family */
  canopy: readonly number[];
  /** The crown's cards at an angle: tones, and how often each atlas picture shows */
  crown: readonly number[];
  /** A few cards in another colour (young leaves among blossom), in picture 3 */
  crownOdd?: number;
  /** What the crown's shaded cards tend to: its colour in shadow, not grey */
  deep: number;
  /** How far the crown's tones mix across its lit and shaded sides (0.7: a clear light side) */
  mix: number;
  eye: number;
  /** What lies on the paving near the trunk at an angle */
  fallen: readonly number[];
  /** Small brighter marks on a few of the crown's tiles, seen from above */
  flecks: readonly number[];
  /** Small flowers standing in the grass (none in the cold seasons) */
  flowers?: readonly number[];
  grass: readonly number[];
  /** The tint the grass's tips take, and how much of it */
  tip: number;
  tipMix: number;
  /** The tiles outside the crown */
  ground: readonly number[];
  /** The paving at an angle: two close stone tones */
  stone: readonly [number, number];
  trunk: number;
}

const LOOKS: Record<SeasonId, Look> = {
  spring: {
    air: "petals",
    canopy: [0xb3_2a_62, 0xa8_24_58, 0xc0_36_6e, 0x9c_20_50],
    ground: [0x2c_7a_34, 0x24_6c_2e, 0x35_86_3a, 0x1f_62_30],
    eye: 0x1d_5c_2c,
    flecks: [0xe0_5a_8c],
    stone: [0xcf_c7_b5, 0xc0_b7_a3],
    crown: [0xff_fa_fb, 0xff_ee_f4, 0xff_dc_ea, 0xfd_c4_dc, 0xf9_a8_cc],
    crownOdd: 0xa8_cc_70,
    deep: 0xb6_9c_aa,
    mix: 0.9,
    flowers: [0xff_ff_ff, 0xff_ee_9c, 0xff_d6_e4],
    grass: [0x8e_d8_3a, 0x7a_ca_30, 0xa6_e4_4e, 0x66_ba_2c],
    tip: 0xf6_9a_b8,
    tipMix: 0.8,
    fallen: [0xf8_c0_d4, 0xff_e0_ea, 0xf0_9c_ba],
    trunk: 0xff_ff_ff,
  },
  summer: {
    air: "seeds",
    canopy: [0x1e_6e_3c, 0x25_7a_40, 0x18_62_38, 0x2c_84_48],
    ground: [0x4a_7a_1e, 0x56_86_22, 0x40_70_1c, 0x60_8c_2a],
    eye: 0x3a_66_1a,
    flecks: [0x7a_b0_30],
    stone: [0xcf_c7_b5, 0xc0_b7_a3],
    crown: [0x86_c2_4a, 0x5c_a8_3c, 0x3f_8f_36, 0x2c_74_30],
    deep: 0x1c_56_2e,
    mix: 0.7,
    flowers: [0xff_ff_ff, 0xff_e0_6a, 0xf6_f0_ff],
    grass: [0x6c_c0_30, 0x58_ae_2a, 0x86_d0_3e, 0x4a_9c_28],
    tip: 0xe8_e8_6a,
    tipMix: 0.55,
    fallen: [0x6a_a8_3a, 0x8a_bc_4a],
    trunk: 0xff_ff_ff,
  },
  autumn: {
    air: "leaves",
    canopy: [0xc2_5a_12, 0xb0_48_10, 0xcc_70_14, 0xa2_3a_14],
    ground: [0x8a_6a_1c, 0x7c_5e_18, 0x96_74_22, 0x70_54_18],
    eye: 0x6a_50_16,
    flecks: [0xd8_78_10, 0xc8_30_18],
    stone: [0xcc_c2_ac, 0xbd_b1_98],
    crown: [0xf8_c0_34, 0xf2_96_20, 0xe6_6a_1c, 0xcc_40_1c],
    deep: 0x8c_30_14,
    mix: 1.5,
    grass: [0xd8_b0_48, 0xc0_94_38, 0xe6_c8_6a, 0xa8_8a_3a],
    tip: 0xe0_6a_24,
    tipMix: 0.6,
    fallen: [0xf0_8a_1c, 0xe2_5a_1a, 0xf6_b8_2c, 0xc8_3a_1c],
    trunk: 0xd8_c8_b8,
  },
  winter: {
    air: "snow",
    canopy: [0x16_5a_3a, 0x1c_66_40, 0x12_50_36, 0x20_6e_48],
    ground: [0x1a_52_4c, 0x16_4a_46, 0x20_5c_54, 0x14_44_40],
    eye: 0x12_42_3c,
    flecks: [0xc8_20_28, 0xc8_7a_10, 0x28_58_c0],
    stone: [0xd6_dc_e4, 0xc4_cd_d8],
    crown: [0x3c_86_4e, 0x2a_6e_42, 0x24_62_52, 0x1f_5a_38],
    deep: 0x10_38_28,
    mix: 0.7,
    grass: [],
    tip: 0xff_ff_ff,
    tipMix: 0,
    fallen: [],
    trunk: 0xc8_b8_a8,
  },
};

/** One module, as the scene sees it. */
interface Cell {
  /** Under the crown (the season's own footprint) */
  canopy: boolean;
  cx: number;
  cz: number;
  dark: boolean;
  /** In a finder eye or its separator */
  eye: boolean;
  /** In a finder eye's dark 3 by 3 middle */
  eyeCore: boolean;
  /** How near the code's edge (0 in the middle, 1 on the outermost row) */
  edge: number;
  fixed: boolean;
  r: number;
  x: number;
  y: number;
}

/** A soft round part of a crown: an ellipsoid of leaves. */
interface Blob {
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  ry: number;
}

/**
 * The round crown, as wide as the code and high on its trunk: a ring of
 * flat clumps low down, a big one in the middle above them, two more
 * leaning out higher up and one on top. Clumps at different heights leave
 * gaps between them. `half` is half the code's width.
 */
function crownBlobs(half: number, rand: () => number): Blob[] {
  const turn = rand() * Math.PI * 2;
  const blobs: Blob[] = [
    { cx: 0, cy: half * 1.4, cz: 0, rx: half * 0.56, ry: half * 0.44 },
  ];
  // Low clumps reaching out to the code's border, at uneven heights
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const rx = half * (0.36 + 0.1 * rand());
    const out = half * (0.88 + 0.03 * rand()) - rx;
    blobs.push({
      cx: Math.cos(a) * out,
      cy: half * (i % 2 === 0 ? 0.92 : 1.16) + half * 0.1 * rand(),
      cz: Math.sin(a) * out,
      rx,
      ry: rx * (0.62 + 0.12 * rand()),
    });
  }
  for (let i = 0; i < 3; i++) {
    const a = turn + 0.5 + (i / 3) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const rx = half * (0.3 + 0.08 * rand());
    blobs.push({
      cx: Math.cos(a) * half * 0.4,
      cy: half * (1.74 + 0.16 * rand()),
      cz: Math.sin(a) * half * 0.4,
      rx,
      ry: rx * 0.76,
    });
  }
  blobs.push({
    cx: half * 0.06,
    cy: half * 2.1,
    cz: -half * 0.05,
    rx: half * 0.32,
    ry: half * 0.27,
  });
  return blobs;
}

const footprint = (blob: Blob, x: number, z: number) =>
  Math.hypot(x - blob.cx, z - blob.cz) / blob.rx;

/** How deep a point lies inside a blob (0 at its skin, 1 at its heart; below 0 outside). */
const depthIn = (blob: Blob, p: THREE.Vector3) =>
  1 -
  Math.hypot(
    (p.x - blob.cx) / blob.rx,
    (p.y - blob.cy) / (blob.ry * (p.y < blob.cy ? 0.62 : 1)),
    (p.z - blob.cz) / blob.rx,
  );

const pick = <T>(list: readonly T[], rand: () => number) =>
  list[Math.floor(rand() * list.length)] as T;

const tmpColour = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
/** Towards the day's sun at an angle (lights.ts: azimuth -50, elevation 40). */
const SUN = new THREE.Vector3(-0.587, 0.643, 0.492);

/** A tile's tone as the code faces you: one of its family's close tones, held dark. */
function tileTone(
  look: Look,
  cell: Cell,
  seed: number,
  out: THREE.Color,
): THREE.Color {
  if (cell.eye) {
    return deepen(out.setHex(look.eye), TILE_MAX - 0.08).multiplyScalar(
      0.9 + 0.1 * speck(cell.x, cell.y, seed),
    );
  }
  const family = cell.canopy ? look.canopy : look.ground;
  const tone = family[
    Math.floor(speck(cell.x, cell.y, seed + 3) * family.length)
  ] as number;
  return deepen(out.setHex(tone), TILE_MAX).multiplyScalar(
    0.88 + 0.12 * speck(cell.x, cell.y, seed + 7),
  );
}

/** The round crown's cards: every dark module under it sends a few up to the crown's skin above it. */
function roundCrown(
  cells: readonly Cell[],
  blobs: readonly Blob[],
  look: Look,
  size: number,
  rand: () => number,
  tileOf: (cell: Cell) => THREE.Color,
): CardPose[] {
  const poses: CardPose[] = [];
  const grow = (size / 29) ** 0.42;
  const low = Math.min(...blobs.map((b) => b.cy - b.ry * 0.62));
  const high = Math.max(...blobs.map((b) => b.cy + b.ry));
  const heart = new THREE.Vector3(0, (low + high) / 2, 0);
  const p = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const jitter = new THREE.Vector3();
  for (const cell of cells) {
    if (!(cell.dark && cell.canopy)) continue;
    let placed = 0;
    for (const [index, blob] of blobs.entries()) {
      const q0 = footprint(blob, cell.cx, cell.cz);
      if (q0 >= 1.12) continue;
      const steep = 1 / Math.max(0.3, Math.sqrt(Math.max(0, 1 - q0 * q0)));
      // More cards where the skin is steep (its side), a few under the rim
      const tops = Math.min(7, Math.round(steep * 2.3));
      const unders = q0 > 0.4 ? Math.min(3, Math.round(steep * 0.9)) : 0;
      for (let j = 0; j < tops + unders; j++) {
        const under = j >= tops;
        // Fanned out a little from its module, never far
        const a = rand() * Math.PI * 2;
        const d = rand() * 1.05;
        const x = cell.cx + Math.cos(a) * d;
        const z = cell.cz + Math.sin(a) * d;
        const q = Math.min(0.985, footprint(blob, x, z));
        const s = Math.sqrt(1 - q * q);
        p.set(
          x,
          blob.cy + (under ? -0.62 : 1) * blob.ry * s + (rand() - 0.5) * 0.5,
          z,
        );
        // Not one buried in a neighbouring clump (its module keeps one all the same)
        const buried = blobs.some(
          (other, k) => k !== index && depthIn(other, p) > 0.2,
        );
        if (buried && !(placed === 0 && j === tops + unders - 1)) continue;
        normal
          .set(
            (p.x - blob.cx) / (blob.rx * blob.rx),
            (p.y - blob.cy) / (blob.ry * blob.ry * (under ? 0.4 : 1)),
            (p.z - blob.cz) / (blob.rx * blob.rx),
          )
          .normalize();
        const soft = normal
          .clone()
          .multiplyScalar(0.6)
          .addScaledVector(p.clone().sub(heart).normalize(), 0.4)
          .normalize();
        jitter.set(rand() - 0.5, rand() - 0.5, rand() - 0.5);
        const face = normal.clone().addScaledVector(jitter, 1.1).normalize();
        // Hanging a little: a card's tip tends down and out
        const up = new THREE.Vector3(
          rand() - 0.5,
          -0.35 + (rand() - 0.5),
          rand() - 0.5,
        ).addScaledVector(normal, 0.3);
        // Each clump is light on top and shaded under its own rim
        const lift = under
          ? 0.1 * ((p.y - low) / (high - low))
          : Math.min(1, (p.y - (blob.cy - blob.ry * 0.3)) / (blob.ry * 1.3));
        const odd = look.crownOdd !== undefined && rand() < 0.06;
        // The crown's tones run from its lightest to its deepest: the side
        // towards the sun takes the light ones, the far side the deep ones
        const lit = 0.5 + 0.5 * soft.dot(SUN);
        const place = Math.min(
          0.999,
          Math.max(0, 1.05 - lit * 1.1 + (rand() - 0.5) * look.mix),
        );
        const tone = new THREE.Color(
          odd
            ? (look.crownOdd as number)
            : (look.crown[Math.floor(place * look.crown.length)] as number),
        );
        // Deeper low down, under the rim and between clumps: towards the
        // crown's own shadow colour
        const depth = Math.max(0, ...blobs.map((other) => depthIn(other, p)));
        const shadeBy =
          1 -
          (0.66 + 0.34 * lift) *
            (under ? 0.72 : 1) *
            (1 - 0.4 * Math.min(1, depth * 2.2));
        if (!odd)
          tone.lerp(tmpColour.setHex(look.deep), Math.min(1, shadeBy * 1.5));
        tone.multiplyScalar((1 - 0.25 * shadeBy) * (0.94 + 0.12 * rand()));
        poses.push({
          home: [cell.cx, cell.cz],
          normal: soft,
          position: p.clone().addScaledVector(normal, rand() * 0.5),
          quaternion: facing(face, up),
          size: grow * (2.5 + rand() * 1.3) * (odd ? 0.72 : 1),
          tile: tileOf(cell).clone(),
          tone,
          variant: odd
            ? 3
            : ([0, 2, 0, 2, 1][Math.floor(rand() * 5)] as number),
        });
        placed += 1;
      }
    }
    // One more, deep in the highest clump over it: what shows between the others
    const inner = blobs
      .filter((blob) => footprint(blob, cell.cx, cell.cz) < 0.92)
      .sort((a, b) => b.cy - a.cy)[0];
    if (inner) {
      for (let j = 0; j < 2; j++) {
        const q = footprint(inner, cell.cx, cell.cz);
        p.set(
          cell.cx + (rand() - 0.5) * 0.9,
          inner.cy +
            inner.ry * Math.sqrt(1 - q * q) * (j === 0 ? 0.45 : -0.1) +
            (rand() - 0.5) * 0.8,
          cell.cz + (rand() - 0.5) * 0.9,
        );
        normal
          .copy(p)
          .sub(heart)
          .normalize()
          .add(jitter.set(rand() - 0.5, rand() - 0.5, rand() - 0.5))
          .normalize();
        poses.push({
          home: [cell.cx, cell.cz],
          normal: p.clone().sub(heart).normalize(),
          position: p.clone(),
          quaternion: facing(
            normal,
            new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5),
          ),
          size: grow * (3.3 + rand() * 0.9),
          tile: tileOf(cell).clone(),
          tone: new THREE.Color(look.deep).multiplyScalar(0.8 + 0.2 * rand()),
          variant: Math.floor(rand() * 3),
        });
      }
    }
  }
  return poses;
}

/** The fir's shape: its skin's height at a radius, in tiers. */
function firShape(reach: number, size: number) {
  const tiers = size > 40 ? 8 : 7;
  const base = reach * 0.34;
  const apex = reach * 2.56;
  const cone = (f: number) =>
    base + (apex - base) * (1 - Math.min(1, f)) ** 1.12;
  return {
    apex,
    base,
    tiers,
    /** The skin over radius `r`: each tier a flatter skirt, its tips standing out over the next */
    skin(r: number) {
      const f = Math.min(0.999, r / reach);
      const tier = Math.floor(f * tiers);
      const u = f * tiers - tier;
      const top = cone(tier / tiers);
      const foot = cone((tier + 1) / tiers);
      const drop = top - foot;
      return { u, y: top - drop * 0.1 - u * drop * 0.42, drop };
    },
  };
}

/** The fir's boughs: every dark module under it sends a few sprays up to the tier above it. */
function firCrown(
  cells: readonly Cell[],
  reach: number,
  look: Look,
  size: number,
  rand: () => number,
  tileOf: (cell: Cell) => THREE.Color,
): { boughs: CardPose[]; snow: CardPose[] } {
  const boughs: CardPose[] = [];
  const snow: CardPose[] = [];
  const shape = firShape(reach, size);
  const grow = (size / 29) ** 0.42;
  const radial = new THREE.Vector3();
  for (const cell of cells) {
    if (!(cell.dark && cell.canopy)) continue;
    // A full, dense tree: several sprays to a module, some tucked under
    const count = 5 + (rand() < 0.5 ? 1 : 0);
    for (let j = 0; j < count; j++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 0.9;
      const x = cell.cx + Math.cos(a) * d;
      const z = cell.cz + Math.sin(a) * d;
      const r = Math.hypot(x, z);
      const { drop, u, y } = shape.skin(r);
      if (r < 0.01) radial.set(1, 0, 0);
      else radial.set(x / r, 0, z / r);
      // Near the tip the sprays stand up; lower down they droop outwards
      const f = r / reach;
      const droop =
        f < 0.14 ? -1.1 + f * 4 : 0.28 + 0.4 * u + (rand() - 0.5) * 0.3;
      const tip = radial
        .clone()
        .multiplyScalar(Math.cos(droop))
        .addScaledVector(UP, -Math.sin(droop));
      const face = UP.clone()
        .multiplyScalar(Math.cos(droop))
        .addScaledVector(radial, Math.sin(droop))
        .add(
          new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5).multiplyScalar(0.5),
        )
        .normalize();
      const under = j > 0 ? rand() * drop * 0.55 : 0;
      const tone = new THREE.Color(pick(look.crown, rand));
      tone.multiplyScalar(
        (0.62 + 0.38 * (1 - f)) *
          (j > 0 ? 0.62 + 0.2 * rand() : 0.92 + 0.2 * rand()) *
          (0.72 + 0.28 * u),
      );
      const position = new THREE.Vector3(
        x,
        y - under + (rand() - 0.5) * 0.3,
        z,
      );
      boughs.push({
        home: [cell.cx, cell.cz],
        normal: radial.clone().multiplyScalar(0.7).addScaledVector(UP, 0.72),
        position,
        quaternion: facing(face, tip),
        size: grow * (2.7 + rand() * 1.3) * (0.66 + 0.5 * f),
        tile: tileOf(cell).clone(),
        tone,
        variant: Math.floor(rand() * PICTURES),
      });
      // Snow lying on some of the upper sprays
      if (j === 0 && rand() < 0.2) {
        snow.push({
          home: [cell.cx, cell.cz],
          normal: UP.clone().multiplyScalar(0.9).addScaledVector(radial, 0.3),
          position: position.clone().addScaledVector(UP, 0.22),
          quaternion: facing(
            UP.clone().addScaledVector(radial, 0.35 + 0.6 * Math.sin(droop)),
            tip,
          ),
          size: grow * (1 + rand() * 0.7),
          tile: tileOf(cell).clone(),
          tone: new THREE.Color(0xf2_f6_fb).multiplyScalar(0.9 + 0.1 * rand()),
          variant: Math.floor(rand() * PICTURES),
        });
      }
    }
  }
  return { boughs, snow };
}

/** A trunk: tapered, a little bent, flared at its foot. */
function trunkGeometry(
  height: number,
  radius: number,
  bend: number,
): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 14, 12, true);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const a = Math.atan2(position.getZ(i), position.getX(i));
    const r =
      radius *
      (0.7 + 0.3 * (1 - y)) *
      (1 + 0.9 * Math.exp(-y * 11)) *
      (1 + 0.07 * Math.sin(a * 3 + y * 9));
    position.setXYZ(
      i,
      Math.cos(a) * r + Math.sin(y * 2.4) * bend,
      y * height,
      Math.sin(a) * r + Math.sin(y * 1.7 + 1) * bend * 0.6,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A limb from one point to another, tapering. */
function limb(
  from: THREE.Vector3,
  to: THREE.Vector3,
  r0: number,
  r1: number,
  material: THREE.Material,
): THREE.Mesh {
  const length = from.distanceTo(to);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r1, r0, length, 7, 1, true),
    material,
  );
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
  mesh.castShadow = true;
  return mesh;
}

/** A five-pointed star, upright, a little thick. */
function starGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? 1 : 0.44;
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: false,
    depth: 0.24,
  }).translate(0, 0, -0.12);
}

/** A flat mark inside a module's square: a small blossom, a leaf, or a round. */
function fleckGeometry(kind: "blossom" | "dot" | "leaf" | "round") {
  if (kind === "round" || kind === "dot") {
    return new THREE.CircleGeometry(kind === "round" ? 0.43 : 0.2, 20).rotateX(
      -Math.PI / 2,
    );
  }
  const shape = new THREE.Shape();
  if (kind === "leaf") {
    shape.moveTo(0, -0.42);
    shape.quadraticCurveTo(0.36, -0.05, 0, 0.42);
    shape.quadraticCurveTo(-0.36, -0.05, 0, -0.42);
  } else {
    for (let k = 0; k <= 50; k++) {
      const a = (k / 50) * Math.PI * 2;
      const r = 0.27 + 0.14 * Math.abs(Math.cos(a * 2.5));
      if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  return new THREE.ShapeGeometry(shape, 6).rotateX(-Math.PI / 2);
}

/** A wrapped box with a ribbon round it and a bow, standing on y = 0. */
function giftBox(
  width: number,
  height: number,
  paper: number,
  ribbon: number,
): THREE.Group {
  const group = new THREE.Group();
  const wrap = new THREE.MeshStandardMaterial({ color: paper, roughness: 0.6 });
  const band = new THREE.MeshStandardMaterial({
    color: ribbon,
    roughness: 0.45,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), wrap);
  box.position.y = height / 2;
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.07, height * 0.2, width * 1.07),
    wrap,
  );
  lid.position.y = height * 0.92;
  group.add(box, lid);
  for (const turn of [0, Math.PI / 2]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.09, height * 1.045, width * 0.17),
      band,
    );
    strip.position.y = height * 0.515;
    strip.rotation.y = turn;
    group.add(strip);
  }
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(width * 0.17, width * 0.055, 6, 12),
      band,
    );
    loop.position.set(side * width * 0.17, height * 1.05 + width * 0.13, 0);
    loop.rotation.set(0, 0, side * 0.5);
    group.add(loop);
  }
  group.traverse((o) => {
    o.castShadow = true;
  });
  return group;
}

/** What one season puts on the tile. */
interface SeasonParts {
  /** How many marks it lays on dark modules (the accents) */
  accents: number;
  /** What `turn` moves: crowns' cards */
  foliage: Foliage[];
  group: THREE.Group;
  /** Called with the turn: `k` is how far the tree has come down (0 to 1) */
  turn: (k: number, t: number) => void;
}

const SEASON_VIEW = { yaw: 45, pitch: 30, fov: 22, zoom: 1, targetY: 0 };
/** How thick the stone slab is, in modules. */
const SLAB_DEEP = 1.5;
/** The knitted band on winter's slab, in modules across. */
const KNIT = 1.5;

export function buildSeasons({
  choice,
  dark,
  motion,
  rand,
  size,
}: BuildContext): THREE.Group {
  const half = size / 2;
  // The floor round the code: its quiet zone and a narrow margin (no frame band)
  const tile = half + QUIET + 2;
  const group = new THREE.Group();
  const fixed = functionMask(dark);
  const eyes = finderOrigins(size);
  // The crown is as wide as the code within its border modules
  const reach = half * 0.86;
  const grow = (size / 29) ** 0.42;
  const seed = Math.floor(rand() * 1_000_000);
  const blobs = crownBlobs(half, createRandom(seed + 1));

  // ---- The modules
  const cells: Cell[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = x + 0.5 - half;
      const cz = y + 0.5 - half;
      const eye = eyes.find(
        (o) => x >= o.x - 1 && x < o.x + 8 && y >= o.y - 1 && y < o.y + 8,
      );
      cells.push({
        canopy: false,
        cx,
        cz,
        dark: dark[y]?.[x] === true,
        edge: Math.max(Math.abs(cx), Math.abs(cz)) / (half - 0.5),
        eye: eye !== undefined,
        eyeCore:
          eye !== undefined &&
          x >= eye.x + 2 &&
          x < eye.x + 5 &&
          y >= eye.y + 2 &&
          y < eye.y + 5,
        fixed: fixed[y]?.[x] === true,
        r: Math.hypot(cx, cz),
        x,
        y,
      });
    }
  }
  const darks = cells.filter((cell) => cell.dark);
  const underRound = (cell: Cell) =>
    !cell.eye && blobs.some((blob) => footprint(blob, cell.cx, cell.cz) < 1);
  const underFir = (cell: Cell) => !cell.eye && cell.r < reach;

  // ---- The tile, the dark bed and the paving
  const floor = new THREE.MeshStandardMaterial({
    color: CREAM,
    roughness: 0.94,
  });
  // The base: at an angle a stone slab no wider than the code (the grass is
  // its border); as it turns to face you it widens into the quiet zone
  const slab = new THREE.Group();
  slab.userData.keep = true;
  {
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(tile * 2, tile * 2).rotateX(-Math.PI / 2),
      floor,
    );
    top.position.y = 0.001;
    top.receiveShadow = true;
    const sides = new THREE.Mesh(
      new THREE.BoxGeometry(tile * 2, SLAB_DEEP, tile * 2),
      [0xd9_cf_c8, 0xc6_ba_b2, CREAM, 0xb4_a8_a0, 0xcf_c4_bc, 0xbd_b1_a9].map(
        (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
      ),
    );
    sides.position.y = -SLAB_DEEP / 2 - 0.002;
    sides.userData.offCode = true;
    sides.userData.upright = true;
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(tile * 2 + 0.03, SLAB_DEEP * 0.42, tile * 2 + 0.03),
      new THREE.MeshStandardMaterial({ color: 0xb2_a6_9f, roughness: 0.9 }),
    );
    foot.position.y = -SLAB_DEEP * 0.79 - 0.002;
    foot.userData.offCode = true;
    foot.userData.upright = true;
    slab.add(top, sides, foot);
  }
  group.add(slab);
  /** How far the slab reaches past the code at an angle, by season (winter keeps a knitted band) */
  const marginOf = (id: SeasonId) => (id === "winter" ? KNIT + 0.35 : 0.14);
  const bed = new THREE.MeshStandardMaterial({ roughness: 1 });
  {
    const positions: number[] = [];
    for (const p of darks) {
      const x0 = p.cx - 0.5;
      const z0 = p.cz - 0.5;
      positions.push(x0, 0, z0, x0, 0, z0 + 1, x0 + 1, 0, z0 + 1);
      positions.push(x0, 0, z0, x0 + 1, 0, z0 + 1, x0 + 1, 0, z0);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.computeVertexNormals();
    const mask = new THREE.Mesh(geometry, bed);
    mask.position.y = 0.004;
    group.add(mask);
  }
  const stone = {
    uStone: { value: 1 },
    uStoneA: { value: new THREE.Color() },
    uStoneB: { value: new THREE.Color() },
  };
  const paving = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    pavingMaterial(stone),
    darks.length,
  );
  {
    const stones = new Float32Array(darks.length);
    const flat = new THREE.Matrix4();
    // A hair inside its module all round (the dark bed fills the hairline)
    const lay = new THREE.Matrix4()
      .makeTranslation(0, 0, 0.499)
      .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))
      .multiply(new THREE.Matrix4().makeScale(0.998, 0.998, 1));
    for (const [i, p] of darks.entries()) {
      flat.makeTranslation(p.cx, 0.02, p.cz).multiply(lay);
      paving.setMatrixAt(i, flat);
      stones[i] = speck(p.x, p.y, 11) < 0.5 ? 0 : 1;
    }
    paving.geometry.setAttribute(
      "aStone",
      new THREE.InstancedBufferAttribute(stones, 1),
    );
  }
  paving.receiveShadow = true;
  paving.frustumCulled = false;
  paving.userData.keep = true;
  paving.userData.decor = true;
  paving.userData.cardRole = "dark";
  group.add(paving);

  // ---- What every season shares: how foliage is drawn
  const state: FoliageState = foliageState();
  const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
  /** The small flowers' cards: blossom pictures, made once for the seasons that have them */
  let flowerCards: ReturnType<typeof foliageMaterial> | null = null;
  const flowerMaterial = () => {
    flowerCards ??= foliageMaterial(blossomAtlas(), state, "card", 0.5);
    return flowerCards;
  };
  const tones: Record<SeasonId, THREE.Color[]> = {
    spring: [],
    summer: [],
    autumn: [],
    winter: [],
  };
  const canopyOf: Record<SeasonId, boolean[]> = {
    spring: [],
    summer: [],
    autumn: [],
    winter: [],
  };
  for (const id of SEASON_IDS) {
    for (const cell of cells) {
      cell.canopy = id === "winter" ? underFir(cell) : underRound(cell);
      canopyOf[id].push(cell.canopy);
      tones[id].push(tileTone(LOOKS[id], cell, seed % 97, new THREE.Color()));
    }
  }
  const indexOf = (cell: Cell) => cell.y * size + cell.x;

  /** Grass tufts standing on the ground's dark modules: along the edges, in the eyes, a few between. */
  const grass = (
    look: Look,
    canopy: readonly boolean[],
    random: () => number,
  ): THREE.InstancedMesh | null => {
    if (look.grass.length === 0) return null;
    const spots: { cell: Cell; tall: number }[] = [];
    for (const cell of darks) {
      if (canopy[indexOf(cell)]) continue;
      // A thick hedge on the border modules and in the eyes, thinner inside
      const border = smoothStep(0.8, 0.93, cell.edge);
      const share = cell.eye ? 1 : 0.34 + 0.66 * border;
      if (random() > share) continue;
      spots.push({
        cell,
        tall: cell.eyeCore ? 3.4 : cell.eye ? 2.7 : 1.7 + 1.5 * border,
      });
    }
    const each = 5;
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      blades.material,
      Math.max(1, spots.length * each),
    );
    mesh.count = spots.length * each;
    const puff = new Float32Array(mesh.count * 3);
    const variant = new Float32Array(mesh.count * 2);
    const tileTones = new Float32Array(mesh.count * 3);
    const matrix = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const euler = new THREE.Euler();
    for (const [s, { cell, tall }] of spots.entries()) {
      const turn = random() * Math.PI;
      for (let j = 0; j < each; j++) {
        const i = s * each + j;
        const high = tall * grow * (0.7 + random() * 0.6);
        euler.set(
          (random() - 0.5) * 0.5,
          turn + (j / each) * Math.PI + (random() - 0.5) * 0.5,
          0,
          "YXZ",
        );
        matrix.compose(
          new THREE.Vector3(
            cell.cx + (random() - 0.5) * 0.7,
            0.02,
            cell.cz + (random() - 0.5) * 0.7,
          ),
          q.setFromEuler(euler),
          new THREE.Vector3(high * 0.62, high, 1),
        );
        mesh.setMatrixAt(i, matrix);
        puff.set([0, 1, 0], i * 3);
        variant.set([Math.floor(random() * PICTURES), random()], i * 2);
        tmpColour
          .setHex(pick(look.grass, random))
          .multiplyScalar(0.86 + 0.24 * random());
        mesh.setColorAt(i, tmpColour);
      }
    }
    mesh.geometry.setAttribute(
      "aPuff",
      new THREE.InstancedBufferAttribute(puff, 3),
    );
    mesh.geometry.setAttribute(
      "aVar",
      new THREE.InstancedBufferAttribute(variant, 2),
    );
    mesh.geometry.setAttribute(
      "aTile",
      new THREE.InstancedBufferAttribute(tileTones, 3),
    );
    mesh.customDepthMaterial = blades.depth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  };

  /** The marks on a few dark modules: part of the code's picture from above (the accents). */
  const flecks = (
    look: Look,
    canopy: readonly boolean[],
    kind: (i: number) => "blossom" | "dot" | "leaf" | "round",
    share: number,
    random: () => number,
    into: THREE.Group,
  ) => {
    const taken = accentCells(dark, random, (x, y) => {
      const at = y * size + x;
      return dark[y]?.[x] === true && canopy[at] === true && random() < share;
    });
    const materials = look.flecks.map((hex) => {
      const material = new THREE.MeshStandardMaterial({ roughness: 0.6 });
      deepen(material.color.setHex(hex), FLECK_MAX);
      material.userData.own = material.color.clone();
      return material;
    });
    const geometries = new Map<string, THREE.BufferGeometry>();
    const placed: { cell: Cell; colour: number; kind: string }[] = [];
    for (const [i, at] of taken.entries()) {
      const cell = cells[at.y * size + at.x] as Cell;
      const shape = kind(i);
      let geometry = geometries.get(shape);
      if (!geometry) {
        geometry = fleckGeometry(shape);
        geometries.set(shape, geometry);
      }
      // A light dot is always the second colour (amber); the rest take turns
      const colour = shape === "dot" ? 1 : i % materials.length;
      const mesh = new THREE.Mesh(
        geometry,
        materials[colour % materials.length] as THREE.Material,
      );
      mesh.position.set(cell.cx, 0.045, cell.cz);
      mesh.rotation.y = random() * Math.PI * 2;
      mesh.receiveShadow = true;
      mesh.userData.accent = true;
      mesh.userData.cell = [cell.cx - 0.5, cell.cz - 0.5];
      into.add(mesh);
      placed.push({ cell, colour, kind: shape });
    }
    return { materials, placed };
  };

  /** What lies on the paving near the trunk at an angle; it thins to nothing as the scene faces you. */
  const fallen = (
    look: Look,
    shape: "leaf" | "petal",
    random: () => number,
  ) => {
    if (look.fallen.length === 0) return null;
    const count = Math.round(size * 2.6);
    const map = fallenTexture(shape);
    const material = new THREE.MeshStandardMaterial({
      alphaTest: 0.3,
      map,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      material,
      count,
    );
    const matrix = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const euler = new THREE.Euler();
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const d = reach * (0.08 + 0.92 * random() ** 0.8);
      const s = grow * (0.5 + random() * 0.4);
      euler.set((random() - 0.5) * 0.3, random() * Math.PI * 2, 0, "YXZ");
      matrix.compose(
        new THREE.Vector3(
          Math.cos(a) * d,
          0.05 + (i % 9) * 0.004,
          Math.sin(a) * d,
        ),
        q.setFromEuler(euler),
        new THREE.Vector3(s * 0.7, 1, s),
      );
      mesh.setMatrixAt(i, matrix);
      tmpColour
        .setHex(pick(look.fallen, random))
        .multiplyScalar(0.9 + 0.2 * random());
      mesh.setColorAt(i, tmpColour);
    }
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return { material, mesh };
  };

  const top = Math.max(...blobs.map((b) => b.cy + b.ry));

  // ---- The shade the tree lays on the paving at an angle (gone as it faces you)
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x3a_30_28,
      depthWrite: false,
      map: shadeTexture(),
      opacity: 0.22,
      transparent: true,
    }),
  );
  shade.position.set(reach * 0.1, 0.06, -reach * 0.08);
  shade.scale.setScalar(reach * 2.3);
  shade.renderOrder = 1;
  shade.userData.keep = true;
  group.add(shade);

  /** Spring, summer and autumn: the round tree. */
  const roundSeason = (id: SeasonId, order: number): SeasonParts => {
    const look = LOOKS[id];
    const random = createRandom(seed + 10 + order);
    const parts = new THREE.Group();
    const canopy = canopyOf[id];
    for (const cell of cells) cell.canopy = canopy[indexOf(cell)] === true;
    const tileOf = (cell: Cell) => tones[id][indexOf(cell)] as THREE.Color;
    const cards = foliageMaterial(
      id === "spring" ? blossomAtlas() : leafAtlas(id === "autumn"),
      state,
      "card",
    );
    const cards0 = roundCrown(cells, blobs, look, size, random, tileOf);
    const blooms: CardPose[] = [];
    // Small flowers standing in the grass: in the eyes' middles, a few along the edges
    if (look.flowers) {
      for (const cell of darks) {
        if (canopy[indexOf(cell)]) continue;
        const share = cell.eyeCore ? 0.62 : cell.edge > 0.8 ? 0.14 : 0.03;
        if (random() > share) continue;
        const tall = grow * (cell.eyeCore ? 2.2 : 1.3) * (0.8 + 0.4 * random());
        blooms.push({
          home: [cell.cx, cell.cz],
          normal: UP.clone(),
          position: new THREE.Vector3(
            cell.cx + (random() - 0.5) * 0.5,
            tall,
            cell.cz + (random() - 0.5) * 0.5,
          ),
          quaternion: facing(
            new THREE.Vector3(random() - 0.2, 1.1, random() + 0.3),
            new THREE.Vector3(random() - 0.5, 0, random() - 0.5),
          ),
          size: grow * (1.25 + 0.5 * random()),
          tile: tileOf(cell).clone(),
          tone: new THREE.Color(pick(look.flowers, random)),
          variant: 1,
        });
      }
    }
    const crown = new Foliage(cards0, cards.material, cards.depth, random);
    parts.add(crown.mesh);
    const sets = [crown];
    if (blooms.length > 0) {
      const flowerCards = flowerMaterial();
      const flowers = new Foliage(
        blooms,
        flowerCards.material,
        flowerCards.depth,
        random,
      );
      parts.add(flowers.mesh);
      sets.push(flowers);
    }

    // The trunk and its limbs, each reaching into a clump
    const wood = new THREE.Group();
    const bark = barkTexture(id === "summer" ? "birch" : "bark");
    const trunkHeight = half * 1.36;
    const trunkRadius = Math.max(0.85, size * 0.036);
    bark.repeat.set(2, Math.max(1, Math.round(trunkHeight / 5)));
    const barkTone = new THREE.MeshStandardMaterial({
      color: look.trunk,
      map: bark,
      roughness: 0.9,
    });
    const trunk = new THREE.Mesh(
      trunkGeometry(trunkHeight, trunkRadius, trunkRadius * 0.35),
      barkTone,
    );
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    wood.add(trunk);
    for (const blob of blobs.slice(1, 6)) {
      wood.add(
        limb(
          new THREE.Vector3(0, trunkHeight * (0.46 + 0.12 * random()), 0),
          new THREE.Vector3(blob.cx * 0.8, blob.cy * 0.98, blob.cz * 0.8),
          trunkRadius * 0.4,
          trunkRadius * 0.13,
          barkTone,
        ),
      );
    }
    parts.add(wood);

    const tufts = grass(look, canopy, random);
    if (tufts) parts.add(tufts);
    const lying = fallen(look, id === "spring" ? "petal" : "leaf", random);
    if (lying) parts.add(lying.mesh);
    const marks = flecks(
      look,
      canopy,
      () => (id === "spring" ? "blossom" : "leaf"),
      0.5,
      random,
      parts,
    );

    return {
      accents: marks.placed.length,
      foliage: sets,
      group: parts,
      turn(k, t) {
        const standing = k < 0.985;
        for (const set of sets) {
          set.mesh.visible = t < 0.995;
          set.turn(k);
        }
        wood.visible = k < 0.7;
        wood.scale.y = Math.max(0.001, 1 - smoothStep(0, 0.7, k));
        if (tufts) {
          tufts.visible = standing;
          tufts.scale.y = Math.max(0.001, 1 - smoothStep(0.1, 0.9, k));
        }
        if (lying) {
          const gone = smoothStep(0.25, 0.8, t);
          lying.mesh.visible = gone < 0.99;
          lying.material.alphaTest = 0.3 + 0.72 * gone;
        }
      },
    };
  };

  /** Winter: the fir, its ornaments and lights, wreaths and wrapped boxes. */
  const firPlan = (() => {
    const look = LOOKS.winter;
    const random = createRandom(seed + 20);
    const parts = new THREE.Group();
    const canopy = canopyOf.winter;
    const shape = firShape(reach, size);
    const marks = flecks(
      look,
      canopy,
      (i) => (i % 5 < 2 ? "round" : "dot"),
      0.8,
      random,
      parts,
    );
    const up = (cell: Cell) =>
      new THREE.Vector3(cell.cx, shape.skin(cell.r).y + 0.5, cell.cz);
    return { look, marks, parts, random, shape, up };
  })();
  // The garland: small warm lights on a line winding down the tree
  const garland: THREE.Vector3[] = [];
  {
    const turns = size > 40 ? 8 : 6.5;
    const steps = Math.round(turns * 26);
    for (let i = 0; i <= steps; i++) {
      // Even along its length: the line is longer low down, where it is wide
      const f = 0.05 + 0.93 * Math.sqrt(i / steps);
      const a = f * turns * Math.PI * 2;
      const r = reach * f;
      // Lying on the boughs: it dips a little between them
      const y =
        firPlan.shape.skin(r * 0.94).y + 0.5 + 0.4 * Math.sin(a * 5) * f;
      garland.push(
        new THREE.Vector3(
          Math.cos(a) * r * 0.94,
          y,
          Math.sin(a) * r * 0.94,
        ),
      );
    }
  }
  const lightSpots = firPlan.marks.placed.filter((m) => m.kind === "dot");
  const lightsFrom = [
    ...garland.filter((_, i) => i % 2 === 0),
    ...lightSpots.map((m) => firPlan.up(m.cell)),
  ];
  const starAt = firPlan.shape.apex + grow * 1.7;
  let winterBand: {
    knitted: THREE.Group;
    veil: THREE.MeshBasicMaterial;
  } | null = null;

  const winterSeason = (
    lights: ReturnType<typeof createTwinkle> | null,
    glow: ReturnType<typeof createTwinkle> | null,
  ) => {
    const { look, marks, parts, random, shape, up } = firPlan;
    const canopy = canopyOf.winter;
    for (const cell of cells) cell.canopy = canopy[indexOf(cell)] === true;
    const tileOf = (cell: Cell) => tones.winter[indexOf(cell)] as THREE.Color;
    const boughCards = foliageMaterial(needleAtlas(), state, "card");
    const snowCards = foliageMaterial(snowAtlas(), state, "card", 0.5);
    const fir = firCrown(cells, reach, look, size, random, tileOf);

    // Wreaths: low sprays lying round each finder eye's ring
    for (const cell of darks) {
      if (!cell.eye || cell.eyeCore) continue;
      const eye = eyes.find(
        (o) =>
          cell.x >= o.x - 1 &&
          cell.x < o.x + 8 &&
          cell.y >= o.y - 1 &&
          cell.y < o.y + 8,
      );
      if (!eye) continue;
      const mx = eye.x + 3.5 - half;
      const mz = eye.y + 3.5 - half;
      const out = new THREE.Vector3(cell.cx - mx, 0, cell.cz - mz).normalize();
      const along = new THREE.Vector3(-out.z, 0, out.x);
      for (let j = 0; j < 3; j++) {
        const tip = along
          .clone()
          .multiplyScalar(j === 1 ? -1 : 1)
          .addScaledVector(out, (random() - 0.5) * 0.8)
          .addScaledVector(UP, 0.25)
          .normalize();
        fir.boughs.push({
          home: [cell.cx, cell.cz],
          normal: UP.clone().addScaledVector(out, 0.3),
          position: new THREE.Vector3(
            cell.cx + (random() - 0.5) * 0.4,
            0.5 + random() * 0.8,
            cell.cz + (random() - 0.5) * 0.4,
          ),
          quaternion: facing(
            UP.clone().add(
              new THREE.Vector3(random() - 0.5, 0, random() - 0.5),
            ),
            tip,
          ),
          size: grow * (2.5 + random() * 0.9),
          tile: tileOf(cell).clone(),
          tone: new THREE.Color(pick(look.crown, random)).multiplyScalar(
            0.8 + 0.3 * random(),
          ),
          variant: Math.floor(random() * PICTURES),
        });
      }
    }
    const boughs = new Foliage(
      fir.boughs,
      boughCards.material,
      boughCards.depth,
      random,
    );
    const snow = new Foliage(
      fir.snow,
      snowCards.material,
      snowCards.depth,
      random,
    );
    parts.add(boughs.mesh, snow.mesh);

    // The trunk under the lowest tier
    const wood = new THREE.Group();
    const bark = barkTexture("bark");
    bark.repeat.set(2, 1);
    const barkTone = new THREE.MeshStandardMaterial({
      color: look.trunk,
      map: bark,
      roughness: 0.9,
    });
    const trunkRadius = Math.max(0.7, size * 0.03);
    const trunk = new THREE.Mesh(
      trunkGeometry(shape.base + reach * 0.6, trunkRadius, 0),
      barkTone,
    );
    trunk.castShadow = true;
    wood.add(trunk);

    // Wrapped boxes: one in each eye, a few under the tree
    const boxes = new THREE.Group();
    const papers = [
      [0xc8_2a_30, 0xf2_d0_6a],
      [0x2a_62_b8, 0xf4_f0_e6],
      [0xd8_3a_6a, 0xf2_d0_6a],
      [0xe8_e2_d4, 0xc8_2a_30],
      [0x2a_a8_98, 0xf4_f0_e6],
      [0xd8_9a_20, 0x2a_6e_42],
    ] as const;
    for (const [i, eye] of eyes.entries()) {
      const [paper, ribbon] = papers[i % papers.length] as readonly [
        number,
        number,
      ];
      const box = giftBox(3.3 * grow, 2.7 * grow, paper, ribbon);
      box.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      box.rotation.y = 0.2 + i * 0.5;
      boxes.add(box);
    }
    // Several sizes under the tree, the larger ones further out
    for (let i = 0; i < 8; i++) {
      const a = 0.6 + i * 2.4 + random() * 0.5;
      const d = reach * (0.5 + ((i * 5) % 8) * 0.075);
      const [paper, ribbon] = papers[(i + 1) % papers.length] as readonly [
        number,
        number,
      ];
      const w = grow * (1.1 + ((i * 5) % 8) * 0.2 + random() * 0.4);
      const box = giftBox(w, w * (0.6 + random() * 0.4), paper, ribbon);
      box.position.set(Math.cos(a) * d, 0.02, Math.sin(a) * d);
      box.rotation.y = random() * Math.PI;
      boxes.add(box);
    }
    parts.add(wood, boxes);

    // A star on the tip (it folds away with the tree)
    const star = new THREE.Mesh(
      starGeometry(),
      new THREE.MeshStandardMaterial({
        color: 0xff_d2_4a,
        emissive: 0xc8_86_10,
        roughness: 0.35,
      }),
    );
    star.position.y = shape.apex + grow * 1.7;
    star.rotation.y = (SEASON_VIEW.yaw * Math.PI) / 180;
    star.scale.setScalar(grow * 2.3);
    star.castShadow = true;
    wood.add(star);

    // Ornaments on the boughs over their own modules, by colour
    const balls = look.flecks.map((hex, colour) => {
      const mine = marks.placed.filter(
        (m) => m.kind === "round" && m.colour === colour,
      );
      const material = new THREE.MeshStandardMaterial({
        color: hex,
        metalness: 0.45,
        roughness: 0.16,
      });
      const mesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 16, 12),
        material,
        Math.max(1, mine.length),
      );
      mesh.count = mine.length;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      parts.add(mesh);
      return { mesh, mine };
    });

    // The garland's wire: a thin line winding down the tree under its lights
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(garland.map((g) => g.clone())),
        garland.length * 2,
        0.04 * grow,
        4,
      ),
      new THREE.MeshStandardMaterial({ color: 0xd9_b8_5c, roughness: 0.5 }),
    );
    wood.add(wire);

    // A knitted band on the slab's edge, winter's only: it rides the slab
    // out as the scene faces you and pales there, clear of the quiet zone
    const from = (half + marginOf("winter")) / tile;
    const across = KNIT / from;
    const knit = knitTexture("#c8323a", "#2f7d52");
    knit.repeat.set(Math.round((tile * 2) / (across * 2)), 1);
    const band = new THREE.MeshStandardMaterial({ map: knit, roughness: 0.9 });
    const veil = new THREE.MeshBasicMaterial({
      color: CREAM,
      opacity: 0,
      transparent: true,
    });
    const knitted = new THREE.Group();
    for (let side = 0; side < 4; side++) {
      const arm = new THREE.Group();
      arm.rotation.y = (side * Math.PI) / 2;
      for (const [material, y] of [
        [band, 0.004],
        [veil, 0.007],
      ] as const) {
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(tile * 2, across).rotateX(-Math.PI / 2),
          material,
        );
        strip.position.set(0, y, tile - across / 2 - 0.1 / from);
        strip.receiveShadow = true;
        arm.add(strip);
      }
      knitted.add(arm);
    }
    knitted.visible = false;
    slab.add(knitted);
    winterBand = { knitted, veil };

    const matrix = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const stoneTone = new THREE.Color();
    const parts_: SeasonParts = {
      accents: marks.placed.length,
      foliage: [boughs, snow],
      group: parts,
      turn(k, t) {
        const standing = k < 0.985;
        for (const set of [boughs, snow]) {
          set.mesh.visible = t < 0.995;
          set.turn(k);
        }
        for (const part of [wood, boxes]) {
          part.visible = standing;
          part.scale.y = Math.max(0.001, 1 - k);
        }
        const big = grow * 0.9;
        for (const { mesh, mine } of balls) {
          mesh.visible = t < 0.995;
          for (const [i, m] of mine.entries()) {
            p.copy(up(m.cell)).lerp(
              new THREE.Vector3(m.cell.cx, 0.05, m.cell.cz),
              k,
            );
            const radius = big + (0.43 - big) * k;
            // Flat as a disc by the time it lies on its module
            s.set(radius, radius * Math.max(0.02, 1 - k), radius);
            mesh.setMatrixAt(i, matrix.compose(p, q, s));
          }
          mesh.instanceMatrix.needsUpdate = true;
        }
        // The marks under the tree pale with the paving at an angle
        stoneTone.copy(stone.uStoneA.value);
        for (const material of marks.materials) {
          material.color
            .copy(material.userData.own as THREE.Color)
            .lerp(stoneTone, stone.uStone.value);
        }
        veil.opacity = 0.5 * smoothStep(0.45, 0.95, t);
        veil.visible = veil.opacity > 0.01;
        // The lights come down with the tree (the stage fades them as it turns)
        lights?.move((i, out) => {
          out.copy(lightsFrom[i] as THREE.Vector3);
          out.y *= 1 - k;
          return out;
        });
        glow?.move((_, out) => out.set(0, starAt * (1 - k), 0));
      },
    };
    return parts_;
  };

  // ---- The air, every season's made now (the stage takes its list once)
  const air: Partial<Record<SeasonId, Ambience[]>> = {};
  let lights: ReturnType<typeof createTwinkle> | null = null;
  let glow: ReturnType<typeof createTwinkle> | null = null;
  let butterflies: {
    group: THREE.Group;
    frame: (time: number) => void;
  } | null = null;
  const firTop = firShape(reach, size).apex;
  const tallest = Math.max(top, firTop);
  if (motion) {
    // Across the whole stage, not just over the slab
    const box = { bottom: -half * 1.4, height: tallest * 1.5 + half * 1.4, width: half * 9 };
    air.spring = [
      createDrift({
        ...box,
        colours: LOOKS.spring.fallen,
        count: Math.round(size * 5),
        fall: [1.6, 3.2],
        shape: "petal",
        size: 0.8 * grow,
        sway: 1.6,
      }),
    ];
    air.summer = [
      createDrift({
        ...box,
        colours: [0xff_ff_ff, 0xf6_f2_e0],
        count: Math.round(size * 2.2),
        fall: [0.5, 1.2],
        opacity: 0.8,
        shape: "seed",
        size: 0.85 * grow,
        spin: 0.15,
        sway: 1.6,
      }),
    ];
    air.autumn = [
      createDrift({
        ...box,
        colours: [0x7e_92_a8, 0x94_a6_ba],
        count: Math.round(size * 9),
        fall: [26, 34],
        opacity: 0.42,
        seed: 43,
        shape: "streak",
        size: 2.6 * grow,
        spin: 0,
        sway: 0,
      }),
      createDrift({
        ...box,
        colours: LOOKS.autumn.fallen,
        count: Math.round(size * 3.4),
        fall: [2, 3.8],
        shape: "leaf",
        size: 1.1 * grow,
        sway: 1.7,
      }),
    ];
    lights = createTwinkle(
      lightsFrom,
      [0xff_d0_7a, 0xff_e6_a8, 0xff_b8_5a],
      1.7 * grow,
      true,
    );
    // The star's glow
    glow = createTwinkle(
      [new THREE.Vector3(0, starAt, 0)],
      [0xff_c8_3a],
      12 * grow,
      "soft",
    );
    air.winter = [
      createDrift({
        ...box,
        colours: [0xff_ff_ff, 0xd4_e2_ee, 0xc2_d6_e6],
        count: Math.round(size * 16),
        fall: [1.6, 3.4],
        shape: "flake",
        size: 0.5 * grow,
        spin: 0,
        sway: 0.9,
      }),
      // A few large soft flakes close to the eye, out of focus
      createDrift({
        ...box,
        colours: [0xc6_da_e8, 0xd8_e6_f0],
        count: 18,
        fall: [2.2, 3.6],
        front: true,
        opacity: 0.42,
        seed: 47,
        shape: "soft",
        size: 3.4 * grow,
        spin: 0,
        sway: 1.4,
      }),
      glow,
      lights,
    ];
    for (const list of Object.values(air)) {
      for (const effect of list) group.add(effect.object);
    }
    butterflies = createButterflies(reach, top * 0.9, grow);
    group.add(butterflies.group);
  }

  // ---- A season is built when it is first shown, and kept
  // The stage merges what a build returns into new meshes and keeps only
  // marked parts as they are: a season built later goes into this kept group
  const living = new THREE.Group();
  living.userData.keep = true;
  group.add(living);
  const built: Partial<Record<SeasonId, SeasonParts>> = {};
  const seasonOf = (id: SeasonId): SeasonParts => {
    let parts = built[id];
    if (!parts) {
      parts =
        id === "winter"
          ? winterSeason(lights, glow)
          : roundSeason(id, SEASON_IDS.indexOf(id));
      living.add(parts.group);
      built[id] = parts;
    }
    return parts;
  };

  let season: SeasonId = "spring";
  let turned = 0;
  /** The slab's width at a turn, as a share of the faced tile's */
  const slabScale = (t: number) => {
    const from = (half + marginOf(season)) / tile;
    return from + (1 - from) * smoothStep(0.2, 0.86, t);
  };
  const bedTone = new THREE.Color();
  const onTurn = (t: number) => {
    turned = t;
    const parts = seasonOf(season);
    // The tree comes down onto the code; the paving takes its colour back
    const k = smoothStep(0.04, 0.9, t);
    stone.uStone.value = 1 - smoothStep(0.45, 0.97, t);
    state.uTidy.value = smoothStep(0.5, 0.94, t);
    state.uPuff.value = 1 - smoothStep(0.3, 0.9, t);
    state.uSway.value = motion ? 1 - smoothStep(0.1, 0.7, t) : 0;
    bed.color.copy(bedTone).lerp(stone.uStoneA.value, stone.uStone.value);
    const wide = slabScale(t);
    slab.scale.set(wide, 1, wide);
    parts.turn(k, t);
    const shaded = 0.22 * (1 - smoothStep(0.1, 0.6, t));
    (shade.material as THREE.MeshBasicMaterial).opacity = shaded;
    shade.visible = shaded > 0.005;
    if (butterflies) {
      butterflies.group.visible = season === "summer" && t < 0.5;
      butterflies.group.scale.setScalar(
        Math.max(0.001, 1 - smoothStep(0.05, 0.45, t)),
      );
    }
  };
  group.userData.onTurn = onTurn;
  group.userData.applyOptions = (options: { colour: string }) => {
    season = (SEASON_IDS as readonly string[]).includes(options.colour)
      ? (options.colour as SeasonId)
      : "spring";
    const look = LOOKS[season];
    state.uTip.value.setHex(look.tip);
    state.uTipMix.value = look.tipMix;
    for (const id of SEASON_IDS) {
      const parts = id === season ? seasonOf(id) : built[id];
      if (parts) parts.group.visible = id === season;
      for (const effect of air[id] ?? []) effect.setActive(id === season);
    }
    for (const [i, cell] of darks.entries()) {
      paving.setColorAt(i, tones[season][indexOf(cell)] as THREE.Color);
    }
    if (paving.instanceColor) paving.instanceColor.needsUpdate = true;
    if (winterBand) winterBand.knitted.visible = season === "winter";
    stone.uStoneA.value.setHex(look.stone[0]);
    stone.uStoneB.value.setHex(look.stone[1]);
    deepen(bedTone.setHex(look.ground[1] as number), TILE_MAX - 0.04);
    group.userData.accentCount = seasonOf(season).accents;
    onTurn(turned);
  };
  if (motion) {
    group.userData.onFrame = (time: number) => {
      state.uTime.value = time;
      if (season === "summer") butterflies?.frame(time);
    };
    group.userData.effects = Object.values(air).flat();
  }

  // The view keeps the slab and the whole tree in the middle with room
  // round them: the slab about two fifths of a wide stage, the tree's top
  // near its top fifth
  const roomy = half * 1.62;
  group.userData.framePoints = [
    new THREE.Vector3(0, tallest * 1.24, 0),
    new THREE.Vector3(0, -half * 0.5, 0),
    ...[
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].flatMap(([sx, sz]) => [
      new THREE.Vector3((sx as number) * roomy, 0, (sz as number) * roomy),
    ]),
  ];
  group.userData.radius = Math.max(tile * Math.SQRT2, tallest * 1.1);
  group.userData.faceRadius = tile;
  group.userData.footprint = (t: number) => tile * slabScale(t);
  /** For checks: each season's cards, built on demand */
  group.userData.seasonFoliage = (id: SeasonId) => seasonOf(id).foliage;
  group.userData.applyOptions({ colour: choice?.colour ?? "spring" });
  return group;
}

/** A soft round shade: deepest under the trunk, gone at its rim. */
function shadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const soft = context.createRadialGradient(64, 64, 4, 64, 64, 64);
    soft.addColorStop(0, "rgba(255,255,255,1)");
    soft.addColorStop(0.45, "rgba(255,255,255,0.62)");
    soft.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = soft;
    context.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
}

/** A petal or a leaf lying flat, solid at its heart and thinner to its edge (it thins away from there). */
function fallenTexture(shape: "leaf" | "petal"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    context.save();
    context.beginPath();
    if (shape === "petal") {
      context.moveTo(32, 60);
      context.bezierCurveTo(6, 44, 10, 8, 32, 5);
      context.bezierCurveTo(54, 8, 58, 44, 32, 60);
    } else {
      context.moveTo(32, 3);
      context.quadraticCurveTo(60, 30, 32, 61);
      context.quadraticCurveTo(4, 30, 32, 3);
    }
    context.clip();
    const fade = context.createRadialGradient(32, 32, 2, 32, 32, 34);
    fade.addColorStop(0, "rgba(255,255,255,1)");
    fade.addColorStop(1, "rgba(255,255,255,0.4)");
    context.fillStyle = fade;
    context.fillRect(0, 0, 64, 64);
    context.restore();
    context.strokeStyle = "rgba(150,150,150,0.5)";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(32, 58);
    context.lineTo(32, 10);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Three butterflies wandering round the crown, wings beating. */
function createButterflies(reach: number, top: number, grow: number) {
  const group = new THREE.Group();
  group.userData.keep = true;
  const wing = new THREE.Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(0.2, 0.75, 0.95, 0.85, 0.9, 0.25);
  wing.bezierCurveTo(1, -0.2, 0.6, -0.6, 0.32, -0.42);
  wing.bezierCurveTo(0.15, -0.3, 0.05, -0.1, 0, 0);
  const geometry = new THREE.ShapeGeometry(wing, 6).rotateX(-Math.PI / 2);
  const flyers = [0xff_ff_ff, 0xf8_d8_4a, 0xf2_a2_3a].map((colour, i) => {
    const body = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: colour,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const wings = [1, -1].map((side) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.set(side * 1.05 * grow, 1, 1.05 * grow);
      mesh.castShadow = true;
      body.add(mesh);
      return { mesh, side };
    });
    group.add(body);
    return { body, i, wings };
  });
  const frame = (time: number) => {
    for (const { body, i, wings } of flyers) {
      const a = time * (0.16 + i * 0.03) + i * 2.1;
      const r = reach * (1.08 + 0.16 * Math.sin(time * 0.31 + i * 1.7));
      body.position.set(
        Math.cos(a) * r,
        top * (0.34 + 0.12 * i) + Math.sin(time * 0.7 + i * 2.4) * 1.1,
        Math.sin(a) * r,
      );
      body.rotation.y = -a;
      const beat = 0.15 + 0.95 * Math.abs(Math.sin(time * 7 + i * 1.3));
      for (const { mesh, side } of wings) mesh.rotation.z = side * beat;
    }
  };
  frame(0);
  return { frame, group };
}

/** The scene: calm light and one soft shadow, its own weather, a quick soft turn. */
export const seasons: SceneDefinition = {
  id: "seasons",
  limits: { maxW: 1, maxH: 1 },
  angled: SEASON_VIEW,
  sun: { azimuth: -50, elevation: 40, color: 0xff_f0_e0, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.6 },
  ground: 0xf7_f4_ee,
  snow: 0,
  hero: {
    calm: true,
    spin: 13,
    turnBlur: 16,
    turnSeconds: 1,
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.6, skyFaced: 0.36 },
    bloom: { strength: 0, radius: 0.2, threshold: 9 },
    snowfall: 0,
  },
  build: buildSeasons,
};

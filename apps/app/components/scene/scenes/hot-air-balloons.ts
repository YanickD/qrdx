import * as THREE from "three";
import {
  discPoints,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  type PixelThing,
  pixelPart,
  pixelScene,
} from "./pixel-kit";

/**
 * Hot-air balloons: three balloons seen from above as patterned rounds
 * over a valley, drawn with the code's own modules. One is striped red
 * and yellow from its crown, one is ringed blue and white, one striped
 * violet and orange under a ring; under them the valley is a patchwork of
 * fields: meadow, wheat, lavender and ploughed earth, with bales, sheep
 * and trees. At an angle the three float over the fields, round above and
 * rounding in to the mouth below, each with its basket hanging under it
 * and on its rope, and a small balloon with its basket stands in each
 * finder eye (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    meadow: 0xd2_ee_a2,
    mint: 0xbe_ee_d2,
    wheatDark: 0x72_56_06,
    wheatLight: 0xff_e8_92,
    lavenderDark: 0x4c_2c_86,
    lavenderLight: 0xe0_d2_f8,
    clayDark: 0x66_38_1c,
    clayLight: 0xf8_d2_b6,
    earth: 0x9a_7a_4a,
    redDark: 0x98_18_14,
    redLight: 0xff_aa_9e,
    red: 0xe0_2a_22,
    yellowDark: 0x7e_5e_04,
    yellowLight: 0xff_ea_6e,
    yellow: 0xff_c8_1e,
    blueDark: 0x18_44_96,
    blueLight: 0xae_d6_fa,
    blue: 0x2e_7a_e0,
    whiteDark: 0x4e_52_72,
    whiteLight: 0xff_ff_ff,
    white: 0xf6_f4_ee,
    violetDark: 0x5a_1e_86,
    violetLight: 0xe6_c6_fa,
    violet: 0x9a_4a_d8,
    orangeDark: 0x8a_3e_06,
    orangeLight: 0xff_d0_9a,
    orange: 0xff_8a_1e,
    rope: 0x6a_5a_4a,
    dome0: 0x5c_10_0c,
    dome1: 0x10_26_62,
    dome2: 0x36_12_5a,
    skirt0: 0xff_c8_1e,
    skirt1: 0xf6_f4_ee,
    skirt2: 0xff_8a_1e,
    basket: 0x8a_5a_2a,
    basketRim: 0x5a_36_14,
    bale: 0xf2_c0_3a,
    sheep: 0xff_ff_ff,
    tree: 0x2a_6a_22,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  meadow: palette([0x10_3e_2e, 0x16_62_42, 0x2e_82_4a], 0x0e_36_28, 0xb0_cc_bc),
  sky: palette([0x16_20_52, 0x24_3a_7e, 0x32_56_92], 0x12_1a_46, 0xb4_c0_d8),
  dawn: palette([0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e], 0x52_10_2a, 0xe4_c0_cc),
  harvest: palette(
    [0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18],
    0x50_20_08,
    0xe0_c8_a8,
  ),
  dusk: palette([0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e], 0x40_1a_52, 0xc8_bc_dc),
  lake: palette([0x10_3a_4a, 0x12_62_6e, 0x1a_80_72], 0x0e_32_40, 0xa8_cc_cc),
};

const BALE = new THREE.CylinderGeometry(0.26, 0.26, 0.4, 8).rotateZ(
  Math.PI / 2,
);
const SHEEP = new THREE.IcosahedronGeometry(0.26, 0);
const TREE = new THREE.ConeGeometry(0.3, 0.9, 6);
const EYE_DOME = new THREE.SphereGeometry(
  1.3,
  12,
  6,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);
const EYE_SKIRT = new THREE.CylinderGeometry(1.16, 0.32, 1.5, 12);
const EYE_BASKET = new THREE.BoxGeometry(0.6, 0.5, 0.6);
const EYE_ROPE = new THREE.CylinderGeometry(0.035, 0.035, 0.5, 4);
const BASKET = new THREE.BoxGeometry(0.9, 0.7, 0.9);
const BASKET_RIM = new THREE.BoxGeometry(0.96, 0.14, 0.96);
const BASKET_LINE = new THREE.CylinderGeometry(0.03, 0.03, 1, 4);

/**
 * A small balloon with its basket, filling the eye's middle: a deep dome
 * above (all that shows from above) and a bright skirt below it.
 */
function eyeBalloon(m: PixelMaterials, index: number): THREE.Object3D {
  const group = new THREE.Group();
  const rope = m.rope as THREE.Material;
  group.add(
    pixelPart(EYE_BASKET, m.basket as THREE.Material, [0, 0.25, 0]),
    pixelPart(
      EYE_SKIRT,
      m[`skirt${index % 3}`] as THREE.Material,
      [0, 1.75, 0],
    ),
    pixelPart(EYE_DOME, m[`dome${index % 3}`] as THREE.Material, [0, 2.5, 0]),
  );
  for (const [x, z] of [
    [0.24, 0.24],
    [-0.24, 0.24],
    [0.24, -0.24],
    [-0.24, -0.24],
  ] as const) {
    group.add(pixelPart(EYE_ROPE, rope, [x, 0.75, z]));
  }
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** A convex outline cut to the inside of another convex outline. */
function clip(
  subject: [number, number][],
  bounds: [number, number][],
): [number, number][] {
  let points = subject;
  for (const [i, a] of bounds.entries()) {
    const b = bounds[(i + 1) % bounds.length] as [number, number];
    const side = (p: [number, number]) =>
      (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const next: [number, number][] = [];
    for (const [j, p] of points.entries()) {
      const q = points[(j + 1) % points.length] as [number, number];
      const sp = side(p);
      const sq = side(q);
      if (sp >= 0) next.push(p);
      if (sp >= 0 !== sq >= 0) {
        const f = sp / (sp - sq);
        next.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      }
    }
    points = next;
    if (points.length < 3) return [];
  }
  return points;
}

const FIELDS = ["meadow", "wheat", "lavender", "clay", "mint"] as const;
const TILT = 0.42;

/** A balloon: where it floats, how wide, how high, and its two colours. */
interface Balloon {
  alt: number;
  colours: [string, string];
  pattern: "rings" | "stripes";
  reach: number;
  x: number;
  z: number;
}

/** The valley for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const balloons: Balloon[] = [
    {
      x: -half * 0.26,
      z: -half * 0.24,
      reach: half * 0.3,
      alt: size * 0.27,
      colours: ["red", "yellow"],
      pattern: "stripes",
    },
    {
      x: half * 0.36,
      z: half * 0.02,
      reach: half * 0.22,
      alt: size * 0.36,
      colours: ["blue", "white"],
      pattern: "rings",
    },
    {
      x: -half * 0.12,
      z: half * 0.42,
      reach: half * 0.2,
      alt: size * 0.24,
      colours: ["violet", "orange"],
      pattern: "stripes",
    },
  ];
  const across = half * 0.37;
  const along = half * 0.3;
  /** The field a point lies in: its row and place, and what grows there. */
  const field = (dx: number, dz: number) => {
    const p = dx * Math.cos(TILT) + dz * Math.sin(TILT);
    const q = -dx * Math.sin(TILT) + dz * Math.cos(TILT);
    const j = Math.floor(q / along + 0.5);
    const i = Math.floor(p / across + (j % 2 === 0 ? 0.5 : 0));
    return {
      i,
      j,
      kind: FIELDS[(((i * 2 + j * 3) % 5) + 5) % 5] as (typeof FIELDS)[number],
    };
  };
  return {
    half,
    k: (size / 29) ** 0.8,
    round: half * 0.72,
    balloons: balloons.map((b) => ({
      ...b,
      // The module its basket hangs under
      cx: Math.round(b.x),
      cz: Math.round(b.z),
    })),
    across,
    along,
    field,
  };
}

const GORES = 6;

/** Which of a balloon's two colours a point of it shows (0 or 1). */
function colourAt(b: Balloon, r: number, theta: number): number {
  if (b.pattern === "rings") return Math.floor((r / b.reach) * 3.999) % 2;
  if (b.colours[0] === "violet" && r > b.reach * 0.55 && r < b.reach * 0.78) {
    return 1 - (Math.floor(((theta + Math.PI) / (Math.PI * 2)) * GORES) % 2);
  }
  return Math.floor(((theta + Math.PI) / (Math.PI * 2)) * GORES) % 2;
}

/** How high a balloon's skin is, above and below, this far from its middle. */
function envelope(b: Balloon, d: number) {
  const out = Math.min(1, d / b.reach);
  const round = Math.sqrt(1 - out * out);
  return {
    top: b.alt + b.reach * round,
    // A ball's lower half, drawn out to the mouth in the middle
    from: b.alt - b.reach * (0.8 * round + 0.35 * (1 - out) ** 1.6),
  };
}

/**
 * A balloon's basket, hung under its middle module: built down from the
 * module's top (where a thing stands), so nothing of it shows from above.
 */
const basket =
  (index: number) => (m: PixelMaterials, _rand: () => number, size: number) => {
    const l = layout(size);
    const b = l.balloons[index] as (typeof l.balloons)[number];
    const { top, from } = envelope(b, Math.hypot(b.cx - b.x, b.cz - b.z));
    const s = l.k;
    const drop = 1.5 * s;
    const group = new THREE.Group();
    const body = pixelPart(BASKET, m.basket as THREE.Material, [
      0,
      from - top - drop - 0.35,
      0,
    ]);
    const rim = pixelPart(BASKET_RIM, m.basketRim as THREE.Material, [
      0,
      from - top - drop + 0.02,
      0,
    ]);
    group.add(body, rim);
    for (const [x, z] of [
      [0.4, 0.4],
      [-0.4, 0.4],
      [0.4, -0.4],
      [-0.4, -0.4],
    ] as const) {
      const line = pixelPart(BASKET_LINE, m.rope as THREE.Material, [
        x,
        from - top - drop / 2,
        z,
      ]);
      line.scale.set(1, drop, 1);
      group.add(line);
    }
    return group;
  };

export const hotAirBalloonsSubject: PixelSubject = {
  id: "hot-air-balloons",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: discPoints(0.22, 8).map(([x, y]) => [x, y * 1.2]),
  slots: {
    meadow: "pale",
    mint: "pale",
    wheatDark: "bright",
    wheatLight: "pale",
    lavenderDark: "bright",
    lavenderLight: "pale",
    clayDark: "bright",
    clayLight: "pale",
    earth: "free",
    redDark: "bright",
    redLight: "pale",
    red: "free",
    yellowDark: "bright",
    yellowLight: "pale",
    yellow: "free",
    blueDark: "bright",
    blueLight: "pale",
    blue: "free",
    whiteDark: "bright",
    whiteLight: "pale",
    white: "free",
    violetDark: "bright",
    violetLight: "pale",
    violet: "free",
    orangeDark: "bright",
    orangeLight: "pale",
    orange: "free",
    rope: "free",
    dome0: "base",
    dome1: "base",
    dome2: "base",
    skirt0: "free",
    skirt1: "free",
    skirt2: "free",
    basket: "free",
    basketRim: "free",
    bale: "light",
    sheep: "light",
    tree: "dark",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      for (const [i, b] of l.balloons.entries()) {
        const d = Math.hypot(dx - b.x, dz - b.z);
        if (d > b.reach) continue;
        // A balloon: round above, rounding in to its mouth below, with
        // its basket under the middle module and its rope to the ground
        const { top, from } = envelope(b, d);
        const colour = colourAt(b, d, Math.atan2(dz - b.z, dx - b.x));
        const middle = dx === b.cx && dz === b.cz;
        return {
          h: top,
          from,
          inside: true,
          peak: 0.08,
          stem: middle ? { slot: "rope", w: 0.1 } : undefined,
          t: 0.5,
          v: colour === 0 ? 0.75 : 0.95,
          wall: b.colours[colour] as string,
          zone: middle ? `mouth${i}` : "balloon",
        };
      }
      if (r <= l.round) {
        const { kind } = l.field(dx, dz);
        return {
          h: (0.2 + 0.1 * FIELDS.indexOf(kind)) * l.k,
          t: 0.6,
          v: 0.85,
          zone: kind,
        };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "hills" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const valley = discPoints(l.round, 36);
    const fields: PixelInlay[] = [];
    const gap = Math.max(0.12, size * 0.005);
    for (let j = -4; j <= 4; j++) {
      for (let i = -4; i <= 4; i++) {
        const p0 = (i - (j % 2 === 0 ? 0.5 : 0)) * l.across + gap;
        const p1 = p0 + l.across - 2 * gap;
        const q0 = (j - 0.5) * l.along + gap;
        const q1 = q0 + l.along - 2 * gap;
        // Back from the fields' own slant to the code's, and y away from you
        const corner = (p: number, q: number): [number, number] => [
          p * Math.cos(TILT) - q * Math.sin(TILT),
          -(p * Math.sin(TILT) + q * Math.cos(TILT)),
        ];
        const outline = clip(
          [corner(p0, q1), corner(p1, q1), corner(p1, q0), corner(p0, q0)],
          valley,
        );
        if (outline.length < 3) continue;
        const kind = FIELDS[(((i * 2 + j * 3) % 5) + 5) % 5] as string;
        const plain = kind === "meadow" || kind === "mint";
        fields.push({
          at: [0, 0],
          dark: plain ? undefined : `${kind}Dark`,
          light: plain ? kind : `${kind}Light`,
          outline,
        });
      }
    }
    const balloons = l.balloons.flatMap((b): PixelInlay[] => {
      const [first, second] = b.colours;
      const tones = (name: string) => ({
        dark: `${name}Dark`,
        light: `${name}Light`,
      });
      const reach = b.reach + 0.4;
      if (b.pattern === "rings") {
        return [1, 0.75, 0.5, 0.25].map((share, ring) => ({
          at: [b.x, b.z],
          ...tones(ring % 2 === 0 ? second : first),
          outline: discPoints(reach * share, 32),
        }));
      }
      const gores = Array.from({ length: GORES }, (_, i): PixelInlay => {
        const outline: [number, number][] = [[0, 0]];
        for (let s = 0; s <= 4; s++) {
          const a = -Math.PI + ((i + s / 4) / GORES) * Math.PI * 2;
          outline.push([Math.cos(a) * reach, -Math.sin(a) * reach]);
        }
        return {
          at: [b.x, b.z],
          ...tones(i % 2 === 0 ? first : second),
          outline,
        };
      });
      const crown: PixelInlay = {
        at: [b.x, b.z],
        ...tones(second),
        outline: discPoints(b.reach * 0.2, 12),
      };
      if (first !== "violet") return [...gores, crown];
      // The ring: the same gores, their colours changed over
      const ring = Array.from({ length: GORES }, (_, i): PixelInlay => {
        const outline: [number, number][] = [];
        const inner: [number, number][] = [];
        for (let s = 0; s <= 4; s++) {
          const a = -Math.PI + ((i + s / 4) / GORES) * Math.PI * 2;
          outline.push([
            Math.cos(a) * b.reach * 0.78,
            -Math.sin(a) * b.reach * 0.78,
          ]);
          inner.unshift([
            Math.cos(a) * b.reach * 0.55,
            -Math.sin(a) * b.reach * 0.55,
          ]);
        }
        return {
          at: [b.x, b.z],
          ...tones(i % 2 === 0 ? second : first),
          outline: [...outline, ...inner],
        };
      });
      return [...gores, ...ring, crown];
    });
    return [...fields, ...balloons];
  },
  eyePiece: eyeBalloon,
  things: [
    // A basket under each balloon, whichever tone its middle module is
    ...[0, 1, 2].flatMap((i) =>
      (["dark", "light"] as const).map(
        (on): PixelThing => ({
          on,
          where: "inside",
          zone: `mouth${i}`,
          share: 1,
          make: basket(i),
        }),
      ),
    ),
    {
      on: "light",
      where: "outside",
      zone: "wheat",
      share: 1,
      make: single(BALE, "bale", 0.26),
    },
    {
      on: "light",
      where: "outside",
      zone: "meadow",
      share: 0.8,
      make: single(SHEEP, "sheep", 0.22),
    },
    {
      on: "dark",
      where: "outside",
      zone: "meadow",
      share: 0.8,
      make: single(TREE, "tree", 0.45),
    },
    {
      on: "dark",
      where: "outside",
      zone: "mint",
      share: 0.8,
      make: single(TREE, "tree", 0.45),
    },
  ],
};

export const hotAirBalloons = pixelScene(hotAirBalloonsSubject);

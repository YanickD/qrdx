import {
  buildIsland,
  type EyeSlot,
  eachModule,
  type IslandTheme,
  islandProps,
  islandScene,
  type Kit,
  LIT,
  lamp,
  MARGIN,
  type Part,
  type Slot,
  type SlotTable,
} from "./island-kit";
import type { SceneDefinition } from "./types";

/**
 * A giant pizza floating over the clouds. Its top is the code: the dark
 * modules are sauce with toppings on them (pepperoni, olive rings, basil
 * leaves, sausage, a few whole tomatoes), the light modules are pale
 * melted cheese with mozzarella, mushroom slices, onion rings, dough balls,
 * pizza boxes and now and then a tiny cook with a peel. The three finder
 * eyes are brick ovens, each a dark dome over its 3×3 core with a glowing
 * mouth, on a hearth whose corner pillars carry little flames; the timing
 * rows are firewood and flour sacks, the small alignment squares basil
 * wreaths round a jar of olives. Round the code the pizza runs on freely
 * to a puffed, blistered crust; under it hangs dough and crust in strata,
 * and melted cheese drips off the edge in strings. The colour is the
 * sauce's: tomato, pesto or a dark truffle cream.
 */

export const PIZZA_IDS = ["tomato", "basil", "truffle"] as const;

const theme: IslandTheme = {
  base: "tomato",
  crystals: false,
  depth: 0.8,
  flow: { kind: "drip", count: 70 },
  hill: { bumps: 0.7, height: 1.8, noise: 0.5 },
  palettes: {
    tomato: {
      // The code: sauce on the dark modules, melted cheese on the light
      lawn: [0x5a_1a_12, 0x60_1c_12, 0x52_16_0f],
      lawnSide: 0x9a_2c_18,
      path: [0xf7_e9_bf, 0xf9_ed_c8, 0xf4_e4_b4],
      pathSide: 0xe8_c9_8a,
      quiet: [0xf8_ec_c8, 0xfa_f0_d2],
      moat: 0xf6_f0_de,
      moatSide: 0xe2_cf_9e,
      court: 0xf2_e8_cc,
      // The crust round it and the dough under it
      rim: 0xd8_96_4a,
      rimSide: 0xc0_7a_34,
      bank: 0xe2_a8_60,
      bankLow: 0xc9_8a_44,
      soil: 0xb8_74_2e,
      earth: 0xe8_c5_8a,
      sand: 0xf0_d6_a0,
      sandLow: 0xe0_bd_82,
      rock: 0xcf_9e_62,
      deep: 0xa8_72_3e,
      tip: 0x6e_46_24,
      drip: 0xf8_dc_80,
      dripLow: 0xf2_c4_58,
      // Toppings on the sauce (dark tops)
      pep: [0x5e_14_10, 0x66_16_12, 0x58_12_0e],
      pepSide: 0xa8_30_1e,
      pepSpot: 0x40_0e_0a,
      olive: 0x22_1c_20,
      oliveSide: 0x3a_32_38,
      basil: [0x1f_4a_24, 0x23_50_26, 0x1c_44_20],
      basilSide: 0x2f_6a_2c,
      sausage: 0x3e_24_16,
      sausageSide: 0x6a_42_2a,
      tomato: 0x6e_16_0e,
      tomatoSide: 0xc0_34_1e,
      stem: 0x1c_3a_1a,
      // On the cheese (pale tops)
      mozz: [0xfb_f8_f0, 0xfa_f6_ec],
      mozzSide: 0xef_e6_d4,
      mushroom: [0xf0_e4_cc, 0xee_e0_c6],
      mushroomSide: 0x9a_7a_5a,
      onion: [0xf8_f0_f8, 0xf6_ee_f4],
      onionSide: 0xd8_b4_d6,
      dough: [0xf6_e6_c6, 0xf4_e2_c0],
      doughSide: 0xe2_c8_9a,
      board: 0xee_dc_b8,
      boardSide: 0xb8_8a_58,
      box: [0xf6_f2_e8, 0xf3_ee_e2],
      boxSide: 0xdc_d2_be,
      sack: [0xf4_ef_e4, 0xf2_ec_de],
      sackSide: 0xd8_cc_b2,
      sackTie: 0xf0_e8_d4,
      jacket: 0xfa_f8_f2,
      jacketSide: 0xe6_e2_d8,
      skin: [0xe8_b8_90, 0xc8_8c_60, 0x9a_64_40, 0xf0_c8_a4],
      trousers: 0x3a_3a_44,
      peel: 0xf0_dc_b0,
      peelSide: 0xc8_a0_68,
      // The ovens (dark brick tops, warm brick sides)
      brickTop: 0x4a_22_1a,
      brick: 0x8e_44_2c,
      brickLow: 0x6a_30_20,
      soot: 0x2a_1e_1c,
      sootSide: 0x4a_36_30,
      logTop: 0x3a_24_18,
      logEnd: 0xc8_9a_64,
      logSide: 0x6a_44_2a,
      jar: 0x24_30_2a,
      jarSide: 0x4a_62_54,
      window: 0xff_a0_40,
      flame: 0xff_b0_40,
      // Round the code: the pizza runs on in bright colours
      sauceBright: [0xc8_34_1c, 0xd0_3c_20, 0xbc_30_1a],
      cheeseBright: [0xfb_e7_b0, 0xf8_de_9c, 0xfc_ec_c0],
      pepBright: [0xb0_2a_1a, 0xa8_26_18],
      basilBright: [0x3a_8a_30, 0x46_9a_38],
      tomatoBright: 0xe0_4a_2a,
      oliveBright: 0x2a_24_2a,
      crust: [0xe0_a0_50, 0xd8_94_44, 0xe6_aa_5c],
      crustSide: 0xb8_72_30,
      char: 0x6a_3a_1c,
      // Basil on the floating crust bits, mozzarella blossom
      pineTop: [0x1f_4a_24, 0x23_50_26],
      pineSide: 0x3a_8a_30,
      pineLow: 0x2f_6a_2c,
      bloomTop: [0xfb_f8_f0],
      bloomSide: 0xef_e6_d4,
      bloomLow: 0xe2_d4_b4,
      balloon: [
        0xe2_48_3d, 0xfb_f4_e4, 0x3a_8a_30, 0xf6_c3_44, 0xc8_34_1c, 0xf8_dc_80,
        0x2f_6a_2c, 0xfb_e7_b0,
      ],
    },
    // Pesto under the cheese
    basil: {
      lawn: [0x1e_3a_1a, 0x22_40_1c, 0x1a_34_16],
      lawnSide: 0x3a_6a_2a,
      pep: [0x52_14_10, 0x5a_16_12, 0x4c_12_0e],
      basil: [0x14_32_18, 0x18_38_1a, 0x12_2e_14],
      basilSide: 0x2a_5a_26,
      sauceBright: [0x4a_8a_2a, 0x52_94_30, 0x44_80_26],
      basilBright: [0x2a_6a_22, 0x34_76_28],
      tomatoBright: 0xe6_5a_32,
      balloon: [
        0x4a_8a_2a, 0xfb_f4_e4, 0xe2_48_3d, 0xf6_c3_44, 0x2f_6a_2c, 0xf8_dc_80,
        0x8a_c0_5a, 0xfb_e7_b0,
      ],
    },
    // A dark truffle cream, mushrooms on the cheese
    truffle: {
      lawn: [0x2a_20_18, 0x30_24_1a, 0x26_1c_14],
      lawnSide: 0x5a_44_30,
      pep: [0x3a_2a_20, 0x42_30_24, 0x36_26_1c],
      pepSide: 0x6a_50_3a,
      pepSpot: 0x22_18_12,
      tomato: 0x2e_22_1a,
      tomatoSide: 0x5a_44_32,
      sauceBright: [0xf0_e0_c0, 0xec_da_b6, 0xf4_e6_ca],
      pepBright: [0x3a_2a_20, 0x4a_36_28],
      tomatoBright: 0x8a_6a_4a,
      balloon: [
        0x6a_4a_32, 0xfb_f4_e4, 0x3a_2a_20, 0xe6_d2_aa, 0x9a_7a_5a, 0xf8_dc_80,
        0x2a_20_18, 0xfb_e7_b0,
      ],
    },
  },
  rim: 3,
  shape: "round",
  vines: false,
};

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

/** A flat leaf as a few thin boxes, along x or z. */
function leafAt(
  k: Kit,
  x: number,
  z: number,
  y: number,
  length: number,
  alongX: boolean,
  top: number,
  side: number,
) {
  const steps = [
    [1, 0.22],
    [0.74, 0.36],
    [0.42, 0.44],
  ] as const;
  for (const [i, [l, w]] of steps.entries()) {
    const a = (length * l) / 2;
    const b = (length * w) / 2;
    const h = y + 0.03 + i * 0.012;
    if (alongX) k.leaf.box(x - a, y, z - b, x + a, h, z + b, { top, side });
    else k.leaf.box(x - b, y, z - a, x + b, h, z + a, { top, side });
  }
}

/** A disc (an eight-sided prism). */
function disc(
  k: Kit,
  x: number,
  z: number,
  y0: number,
  y1: number,
  r: number,
  top: number,
  side: number,
) {
  k.solid.prism(x, z, y0, y1, r, 8, top, side);
}

// ---------------------------------------------------------------- on the sauce

const pepperoni: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const top = k.p("pep");
    const side = k.p("pepSide");
    const cx = x + k.R(-0.04, 0.04);
    const cz = z + k.R(-0.04, 0.04);
    disc(k, cx, cz, m.g, m.g + 0.06, 0.4, top, side);
    disc(k, cx, cz, m.g + 0.06, m.g + 0.1, 0.32, top, side);
    const spot = k.p("pepSpot");
    for (let i = 0; i < 3; i++) {
      k.solid.cbox(
        cx + k.R(-0.15, 0.15),
        cz + k.R(-0.15, 0.15),
        0.07,
        0.07,
        m.g + 0.1,
        m.g + 0.11,
        {
          top: spot,
        },
      );
    }
  });

/** An olive ring: eight dark pieces round a hole. */
function oliveRing(k: Kit, x: number, z: number, g: number, r = 0.2) {
  const top = k.p("olive");
  const side = k.p("oliveSide");
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.solid.cbox(
      x + Math.cos(a) * r,
      z + Math.sin(a) * r,
      0.13,
      0.13,
      g,
      g + 0.13,
      { top, side },
    );
  }
}

const olives: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    if (k.rand() > 0.5) oliveRing(k, x, z, m.g, 0.22);
    else {
      oliveRing(k, m.x0 + 0.3, m.z0 + 0.3, m.g, 0.14);
      oliveRing(k, m.x1 - 0.3, m.z1 - 0.3, m.g, 0.14);
    }
  });

const basil: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const alongX = k.rand() > 0.5;
    leafAt(k, x, z, m.g, 0.84, alongX, k.p("basil"), k.p("basilSide"));
    if (k.rand() > 0.4) {
      leafAt(
        k,
        x + (alongX ? 0 : 0.16),
        z + (alongX ? 0.16 : 0),
        m.g + 0.05,
        0.5,
        !alongX,
        k.p("basil"),
        k.p("basilSide"),
      );
    }
  });

const sausage: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const top = k.p("sausage");
    const side = k.p("sausageSide");
    for (let i = 0; i < 6; i++) {
      const w = k.R(0.12, 0.2);
      k.solid.cbox(
        k.R(m.x0 + 0.16, m.x1 - 0.16),
        k.R(m.z0 + 0.16, m.z1 - 0.16),
        w,
        w * k.R(0.8, 1.2),
        m.g,
        m.g + k.R(0.08, 0.16),
        {
          top,
          side,
        },
      );
    }
  });

/** A sauce module with nothing on it but its sauce, a little blistered. */
const sauce: Part = (k, s) =>
  eachModule(k, s, (m) => {
    if (k.rand() > 0.5) return;
    const [x, z] = centre(m);
    k.solid.cbox(
      x + k.R(-0.15, 0.15),
      z + k.R(-0.15, 0.15),
      0.3,
      0.26,
      m.g,
      m.g + 0.05,
      {
        top: k.p("lawn"),
        side: k.p("lawnSide"),
      },
    );
  });

/** A whole tomato, stepped round, its stem on top. */
const tomato: Part = (k, s) => {
  const [x, z] = centre(s);
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) * 0.46 - MARGIN;
  const top = k.p("tomato");
  const side = k.p("tomatoSide");
  const tiers = [
    [0, 0.2, 0.78],
    [0.2, 0.5, 1],
    [0.5, 0.8, 0.96],
    [0.8, 1, 0.78],
    [1, 1.12, 0.5],
  ] as const;
  const tall = r * 1.2;
  for (const [a, b, w] of tiers)
    disc(k, x, z, s.g + a * tall, s.g + b * tall, w * r, top, side);
  const stem = k.p("stem");
  k.solid.cbox(x, z, 0.08, 0.08, s.g + 1.12 * tall, s.g + 1.12 * tall + 0.16, {
    top: stem,
  });
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    k.solid.cbox(
      x + dx * 0.12,
      z + dz * 0.12,
      dx ? 0.2 : 0.06,
      dz ? 0.2 : 0.06,
      s.g + 1.12 * tall,
      s.g + 1.12 * tall + 0.03,
      {
        top: stem,
      },
    );
  }
};

/** A pepperoni stack and basil on a bigger patch of sauce. */
const toppingMix: Part = (k, s) =>
  eachModule(k, s, (m) =>
    k.weighted<Part>([
      [pepperoni, 3],
      [olives, 2],
      [basil, 2],
      [sausage, 1.5],
    ])(k, m),
  );

// ---------------------------------------------------------------- on the cheese

/** Little cheese bubbles on a pale module. */
function bubbles(k: Kit, m: Slot, n = 3) {
  const top = k.p("path");
  const side = k.p("pathSide");
  for (let i = 0; i < n; i++) {
    const w = k.R(0.14, 0.26);
    k.solid.cbox(
      k.R(m.x0 + 0.2, m.x1 - 0.2),
      k.R(m.z0 + 0.2, m.z1 - 0.2),
      w,
      w,
      m.g,
      m.g + k.R(0.03, 0.07),
      { top, side },
    );
  }
}

const cheese: Part = (k, s) => eachModule(k, s, (m) => bubbles(k, m));

const mozzarella: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const n = k.rand() > 0.5 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const r = n === 1 ? 0.3 : 0.18;
      const x = n === 1 ? (m.x0 + m.x1) / 2 : i ? m.x1 - 0.28 : m.x0 + 0.28;
      const z = n === 1 ? (m.z0 + m.z1) / 2 : i ? m.z0 + 0.3 : m.z1 - 0.3;
      const top = k.p("mozz");
      const side = k.p("mozzSide");
      disc(k, x, z, m.g, m.g + r * 0.5, r, top, side);
      disc(k, x, z, m.g + r * 0.5, m.g + r * 0.85, r * 0.78, top, side);
    }
  });

const mushrooms: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const top = k.p("mushroom");
    const side = k.p("mushroomSide");
    // A slice: the cap's half round and its stem
    const flip = k.rand() > 0.5 ? 1 : -1;
    k.solid.cbox(x, z - 0.08 * flip, 0.62, 0.24, m.g, m.g + 0.07, {
      top,
      side,
    });
    k.solid.cbox(x, z - 0.2 * flip, 0.42, 0.14, m.g, m.g + 0.07, { top, side });
    k.solid.cbox(x, z + 0.14 * flip, 0.2, 0.26, m.g, m.g + 0.07, { top, side });
  });

const onions: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const top = k.p("onion");
    const side = k.p("onionSide");
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.solid.cbox(
        x + Math.cos(a) * 0.3,
        z + Math.sin(a) * 0.3,
        0.1,
        0.1,
        m.g,
        m.g + 0.05,
        { top, side },
      );
    }
  });

/** Dough balls on a floured board. */
const doughBalls: Part = (k, s) => {
  k.solid.box(s.x0 + 0.1, s.g, s.z0 + 0.1, s.x1 - 0.1, s.g + 0.08, s.z1 - 0.1, {
    top: k.p("board"),
    side: k.p("boardSide"),
  });
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    const top = k.p("dough");
    const side = k.p("doughSide");
    disc(k, x, z, m.g + 0.08, m.g + 0.22, 0.3, top, side);
    disc(k, x, z, m.g + 0.22, m.g + 0.3, 0.22, top, side);
  });
};

/** A stack of plain pizza boxes. */
const boxes: Part = (k, s) => {
  const [x, z] = centre(s);
  const w = Math.min(0.84, s.x1 - s.x0 - 0.16);
  const d = Math.min(0.84, s.z1 - s.z0 - 0.16);
  const n = 1 + Math.floor(k.rand() * 4);
  const top = k.p("box");
  const side = k.p("boxSide");
  for (let i = 0; i < n; i++) {
    const t = k.R(-0.03, 0.03);
    k.solid.cbox(x + t, z - t, w, d, s.g + i * 0.13, s.g + i * 0.13 + 0.12, {
      top,
      side,
    });
  }
};

/** A tiny cook in white with a peel: hat and shoulders white from above. */
const cook: Part = (k, s) => {
  const [x, z] = centre(s);
  const g = s.g;
  const jacket = k.p("jacket");
  const jacketSide = k.p("jacketSide");
  const alongX = k.rand() > 0.5;
  k.solid.cbox(x, z, 0.1, 0.1, g, g + 0.22, { top: k.p("trousers") });
  k.solid.cbox(
    x,
    z,
    alongX ? 0.18 : 0.26,
    alongX ? 0.26 : 0.18,
    g + 0.2,
    g + 0.5,
    { top: jacket, side: jacketSide },
  );
  k.solid.cbox(x, z, 0.14, 0.14, g + 0.5, g + 0.64, {
    top: jacket,
    side: k.p("skin"),
  });
  k.solid.cbox(x, z, 0.16, 0.16, g + 0.64, g + 0.8, {
    top: jacket,
    side: jacketSide,
  });
  // The peel, held out to one side, its blade pale
  const peel = { top: k.p("peel"), side: k.p("peelSide") };
  if (alongX) {
    k.solid.box(
      x + 0.09,
      g + 0.36,
      z - 0.03,
      x + 0.3,
      g + 0.39,
      z + 0.03,
      peel,
    );
    k.solid.box(
      x + 0.22,
      g + 0.34,
      z - 0.14,
      x + 0.42,
      g + 0.38,
      z + 0.14,
      peel,
    );
  } else {
    k.solid.box(
      x - 0.03,
      g + 0.36,
      z + 0.09,
      x + 0.03,
      g + 0.39,
      z + 0.3,
      peel,
    );
    k.solid.box(
      x - 0.14,
      g + 0.34,
      z + 0.22,
      x + 0.14,
      g + 0.38,
      z + 0.42,
      peel,
    );
  }
};

/** A pale cheese wheel with a wedge cut out. */
const cheeseWheel: Part = (k, s) => {
  const [x, z] = centre(s);
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - 0.12;
  disc(
    k,
    x,
    z,
    s.g,
    s.g + 0.5,
    r,
    k.p("cheeseBright", { pick: 2 }),
    k.p("pathSide"),
  );
  disc(
    k,
    x,
    z,
    s.g + 0.5,
    s.g + 0.56,
    r * 0.92,
    k.p("cheeseBright", { pick: 2 }),
    k.p("pathSide"),
  );
};

// ---------------------------------------------------------------- the ovens, timing and alignment

/** A brick oven for a finder eye: a hearth wall round it, flames on its pillars, a dark dome over the core. */
const oven = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const x1 = x0 + 7;
  const z1 = z0 + 7;
  const tall = index === 0 ? 1.2 : 1;
  const i = 0.07;
  const wall = {
    top: k.p("brickTop"),
    side: k.p("brick"),
    low: k.p("brickLow"),
  };
  const WH = 0.9 * tall;
  // The hearth wall on the ring, with a coping course
  const ring = (ax0: number, az0: number, ax1: number, az1: number) => {
    k.solid.box(ax0, g, az0, ax1, g + WH, az1, wall);
    k.solid.box(ax0, g + WH, az0, ax1, g + WH + 0.12, az1, {
      top: k.p("soot"),
      side: k.p("sootSide"),
    });
  };
  ring(x0 + i, z0 + i, x1 - i, z0 + 1 - i);
  ring(x0 + i, z1 - 1 + i, x1 - i, z1 - i);
  ring(x0 + i, z0 + 1 - i, x0 + 1 - i, z1 - 1 + i);
  ring(x1 - 1 + i, z0 + 1 - i, x1 - i, z1 - 1 + i);
  // Corner pillars with a flame each
  const PH = 1.9 * tall;
  for (const [tx, tz] of [
    [x0, z0],
    [x1 - 1, z0],
    [x0, z1 - 1],
    [x1 - 1, z1 - 1],
  ] as const) {
    k.solid.box(tx + i, g, tz + i, tx + 1 - i, g + PH, tz + 1 - i, wall);
    k.solid.box(
      tx + 0.12,
      g + PH,
      tz + 0.12,
      tx + 0.88,
      g + PH + 0.14,
      tz + 0.88,
      { top: k.p("soot"), side: k.p("sootSide") },
    );
    flame(k, tx + 0.5, tz + 0.5, g + PH + 0.14, 0.5, 0.3);
  }
  // The oven on the core: a plinth, a round dome of brick (a squat
  // half-ball in tiers), its flue rising from the front over the mouth
  const cx = x0 + 3.5;
  const cz = z0 + 3.5;
  const PL = 1 * tall;
  k.solid.box(x0 + 2 + i, g, z0 + 2 + i, x0 + 5 - i, g + PL, z0 + 5 - i, wall);
  const top = k.p("brickTop");
  const side = k.p("brick");
  const R = 1.5;
  const H = 1.9 * tall;
  const tiers = 9;
  for (let t = 0; t < tiers; t++) {
    const a = t / tiers;
    const b = (t + 1) / tiers;
    const r = R * Math.sqrt(1 - a * a * 0.92);
    k.solid.prism(
      cx,
      cz,
      g + PL + a * H,
      g + PL + b * H,
      Math.max(0.2, r),
      12,
      top,
      side,
    );
  }
  // The flue: on the dome's front shoulder, over the mouth
  const front = index === 1 ? ([0, 0.78] as const) : ([0.78, 0] as const);
  const fx = cx + front[0];
  const fz = cz + front[1];
  const soot = { top: k.p("soot"), side: k.p("sootSide") };
  k.solid.box(
    fx - 0.2,
    g + PL + H * 0.5,
    fz - 0.2,
    fx + 0.2,
    g + PL + H + 1.3 * tall,
    fz + 0.2,
    soot,
  );
  k.solid.box(
    fx - 0.27,
    g + PL + H + 1.3 * tall,
    fz - 0.27,
    fx + 0.27,
    g + PL + H + 1.42 * tall,
    fz + 0.27,
    soot,
  );
  // The glowing mouth on the face towards the camera, under an arch
  const mouth = {
    top: k.p("windowTop"),
    side: k.p("window", { lit: LIT.keep }),
  };
  const arch = { top: k.p("soot"), side: k.p("soot") };
  if (index === 1) {
    k.glow.box(
      cx - 0.5,
      g + 0.12,
      z0 + 5 - i,
      cx + 0.5,
      g + PL + 0.5,
      z0 + 5 - i + 0.02,
      mouth,
    );
    k.solid.box(
      cx - 0.62,
      g + PL + 0.5,
      z0 + 5 - i,
      cx + 0.62,
      g + PL + 0.62,
      z0 + 5 - i + 0.02,
      arch,
    );
  } else {
    k.glow.box(
      x0 + 5 - i,
      g + 0.12,
      cz - 0.5,
      x0 + 5 - i + 0.02,
      g + PL + 0.5,
      cz + 0.5,
      mouth,
    );
    k.solid.box(
      x0 + 5 - i,
      g + PL + 0.5,
      cz - 0.62,
      x0 + 5 - i + 0.02,
      g + PL + 0.62,
      cz + 0.62,
      arch,
    );
  }
};

/** A flame: two crossed upright planes of glow (nothing of it seen from straight above). */
function flame(k: Kit, x: number, z: number, y: number, h: number, w: number) {
  const id = k.p("flame", { lit: [2.4, 3, 4] });
  const tip = k.p("window", { lit: [1.6, 2, 3] });
  const ids = [id, tip, tip, id] as const;
  const a = w / 2;
  k.glow.quad(
    [
      [x - a, y, z],
      [x - a * 0.2, y + h, z],
      [x + a * 0.2, y + h, z],
      [x + a, y, z],
    ],
    [0, 0, 1],
    ids,
  );
  k.glow.quad(
    [
      [x + a, y, z],
      [x + a * 0.2, y + h, z],
      [x - a * 0.2, y + h, z],
      [x - a, y, z],
    ],
    [0, 0, -1],
    ids,
  );
  k.glow.quad(
    [
      [x, y, z - a],
      [x, y + h, z - a * 0.2],
      [x, y + h, z + a * 0.2],
      [x, y, z + a],
    ],
    [1, 0, 0],
    ids,
  );
  k.glow.quad(
    [
      [x, y, z + a],
      [x, y + h, z + a * 0.2],
      [x, y + h, z - a * 0.2],
      [x, y, z - a],
    ],
    [-1, 0, 0],
    ids,
  );
}

/** The timing rows: stacked firewood on the dark modules, flour sacks on the light. */
const woodAndFlour = (
  k: Kit,
  r: number,
  c: number,
  g: number,
  dark: boolean,
) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const alongX = r === 6;
  if (dark) {
    const logs = [
      [0.12, 0.38, 0],
      [0.38, 0.62, 0],
      [0.62, 0.88, 0],
      [0.25, 0.5, 1],
      [0.5, 0.75, 1],
      [0.38, 0.62, 2],
    ] as const;
    const o = { top: k.p("logTop"), side: k.p("logSide"), sx: k.p("logEnd") };
    for (const [a, b, row] of logs) {
      const y0 = g + row * 0.24;
      if (alongX)
        k.solid.box(x0 + 0.1, y0, z0 + a, x0 + 0.9, y0 + 0.24, z0 + b, {
          ...o,
          sx: k.p("logEnd"),
        });
      else
        k.solid.box(x0 + a, y0, z0 + 0.1, x0 + b, y0 + 0.24, z0 + 0.9, {
          top: o.top,
          side: k.p("logEnd"),
          sx: o.side,
        });
    }
    return;
  }
  const top = k.p("sack");
  const side = k.p("sackSide");
  k.solid.box(x0 + 0.2, g, z0 + 0.2, x0 + 0.8, g + 0.42, z0 + 0.8, {
    top,
    side,
  });
  k.solid.box(x0 + 0.3, g + 0.42, z0 + 0.3, x0 + 0.7, g + 0.5, z0 + 0.7, {
    top,
    side,
  });
  k.solid.box(x0 + 0.42, g + 0.5, z0 + 0.42, x0 + 0.58, g + 0.6, z0 + 0.58, {
    top: k.p("sackTie"),
    side: k.p("sackTie"),
  });
};

/** An alignment square: a basil wreath, mozzarella pearls inside, a jar of olives in the middle. */
const basilWreath = (k: Kit, ar: number, ac: number, g: number) => {
  for (let r = ar - 2; r <= ar + 2; r++) {
    for (let c = ac - 2; c <= ac + 2; c++) {
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      const ringModule = Math.abs(r - ar) === 2 || Math.abs(c - ac) === 2;
      if (ringModule) {
        const alongX = Math.abs(r - ar) === 2;
        leafAt(
          k,
          x0 + 0.5,
          z0 + 0.5,
          g,
          0.88,
          alongX,
          k.p("basil"),
          k.p("basilSide"),
        );
        leafAt(
          k,
          x0 + 0.5,
          z0 + 0.5,
          g + 0.04,
          0.6,
          !alongX,
          k.p("basil"),
          k.p("basilSide"),
        );
      } else if (r === ar && c === ac) {
        const top = k.p("jar");
        const side = k.p("jarSide");
        disc(k, x0 + 0.5, z0 + 0.5, g, g + 0.7, 0.42, top, side);
        disc(
          k,
          x0 + 0.5,
          z0 + 0.5,
          g + 0.7,
          g + 0.82,
          0.3,
          k.p("olive"),
          k.p("oliveSide"),
        );
      } else {
        const top = k.p("mozz");
        const side = k.p("mozzSide");
        disc(k, x0 + 0.5, z0 + 0.5, g, g + 0.14, 0.2, top, side);
        disc(k, x0 + 0.5, z0 + 0.5, g + 0.14, g + 0.22, 0.14, top, side);
      }
    }
  }
};

/** The quiet zone: cheese with a pearl, a mushroom slice or a box now and then. */
const quietCheese = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const m: Slot = {
    r,
    c,
    h: 1,
    w: 1,
    area: 1,
    dark: false,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
  const h = k.hash(r * 31 + 7, c * 17 + 3);
  if (h > 0.95) mozzarella(k, m);
  else if (h > 0.92) mushrooms(k, m);
  else if (h > 0.905) boxes(k, m);
  else if (h > 0.89) cook(k, m);
  else if (h > 0.6) bubbles(k, m, 2);
};

/**
 * Round the code the pizza runs on to its crust: free of the code's
 * colours, bright sauce and cheese with toppings, then the crust puffing
 * up at the edge.
 */
const pizzaRim = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  let edge = 4;
  for (let d = 1; d <= 3 && edge === 4; d++) {
    for (const [dr, dc] of [
      [d, 0],
      [-d, 0],
      [0, d],
      [0, -d],
      [d, d],
      [-d, -d],
      [d, -d],
      [-d, d],
    ] as const) {
      if (!k.inIsland(r + dr, c + dc)) {
        edge = d;
        break;
      }
    }
  }
  if (edge <= 2) {
    // The crust: puffed up at the edge, a little charred
    const h = (edge === 1 ? 0.75 : 0.42) + 0.25 * k.hash(r * 5 + 1, c * 3 + 2);
    const top = k.hash(r * 11, c * 7) > 0.85 ? k.p("char") : k.p("crust");
    k.solid.box(x0, g, z0, x0 + 1, g + h, z0 + 1, {
      top,
      side: k.p("crustSide"),
    });
    if (k.hash(r * 3, c * 13) > 0.8) {
      k.solid.cbox(x0 + 0.5, z0 + 0.5, 0.4, 0.4, g + h, g + h + 0.1, {
        top: k.p("char"),
        side: k.p("crustSide"),
      });
    }
    return;
  }
  // The pizza, free of the code: sauce or cheese, toppings on it
  // Sauce and cheese in patches, not a checkerboard
  const cheesy =
    Math.sin(c * 0.55 + Math.sin(r * 0.4) * 1.6) *
      Math.cos(r * 0.47 - c * 0.18) +
      (k.hash(r * 17 + 3, c * 19 + 5) - 0.5) * 0.5 >
    0;
  const base = cheesy ? k.p("cheeseBright") : k.p("sauceBright");
  k.solid.box(x0, g, z0, x0 + 1, g + 0.05, z0 + 1, { top: base, side: base });
  const h = k.hash(r * 23 + 1, c * 29 + 7);
  const y = g + 0.05;
  if (h > 0.7) {
    disc(
      k,
      x0 + 0.5,
      z0 + 0.5,
      y,
      y + 0.08,
      0.4,
      k.p("pepBright"),
      k.p("pepBright"),
    );
  } else if (h > 0.55) {
    leafAt(
      k,
      x0 + 0.5,
      z0 + 0.5,
      y,
      0.8,
      h > 0.62,
      k.p("basilBright"),
      k.p("basilBright"),
    );
  } else if (h > 0.45) {
    oliveRing(k, x0 + 0.5, z0 + 0.5, y, 0.2);
  } else if (h > 0.38) {
    disc(
      k,
      x0 + 0.5,
      z0 + 0.5,
      y,
      y + 0.06,
      0.36,
      k.p("tomatoBright"),
      k.p("tomatoBright"),
    );
  }
};

/** Sauce under the toppings: what the dark rectangles carry. */
const dark: SlotTable = {
  1: {
    back: [
      [pepperoni, 4],
      [olives, 2],
      [basil, 2.5],
      [sausage, 1],
      [sauce, 1],
    ],
    middle: [
      [pepperoni, 4],
      [olives, 2],
      [basil, 2],
      [sausage, 1.5],
      [sauce, 1],
    ],
    front: [
      [pepperoni, 4],
      [olives, 2.5],
      [basil, 1.5],
      [sausage, 1.5],
      [sauce, 1],
    ],
  },
  2: {
    back: [
      [toppingMix, 3],
      [pepperoni, 2],
      [basil, 1],
    ],
    middle: [
      [toppingMix, 3],
      [pepperoni, 2],
      [olives, 1],
    ],
    front: [
      [toppingMix, 3],
      [pepperoni, 2],
      [sausage, 1],
    ],
  },
  3: {
    back: [
      [toppingMix, 3],
      [pepperoni, 1],
    ],
    middle: [
      [toppingMix, 3],
      [olives, 1],
    ],
    front: [
      [toppingMix, 3],
      [pepperoni, 1],
    ],
  },
  4: {
    back: [
      [tomato, 3],
      [toppingMix, 2],
    ],
    middle: [
      [tomato, 2],
      [toppingMix, 3],
    ],
    front: [
      [tomato, 2],
      [toppingMix, 3],
    ],
  },
};

/** Cheese with pale things on it: what the light rectangles carry. */
const light: SlotTable = {
  1: {
    back: [
      [cheese, 5],
      [mozzarella, 2],
      [mushrooms, 2],
      [onions, 1],
      [lamp, 0.3],
    ],
    middle: [
      [cheese, 5],
      [mozzarella, 2],
      [mushrooms, 1.5],
      [onions, 1.5],
      [cook, 0.5],
    ],
    front: [
      [cheese, 4],
      [mozzarella, 1.5],
      [boxes, 1.5],
      [cook, 1],
      [lamp, 0.5],
    ],
  },
  2: {
    back: [
      [cheese, 2],
      [mozzarella, 2],
      [mushrooms, 2],
      [doughBalls, 1],
    ],
    middle: [
      [cheese, 2],
      [doughBalls, 2],
      [boxes, 1],
      [onions, 1],
    ],
    front: [
      [doughBalls, 2],
      [boxes, 2],
      [cheese, 1],
      [cook, 1],
    ],
  },
  3: {
    back: [
      [doughBalls, 2],
      [mozzarella, 2],
      [cheese, 1],
    ],
    middle: [
      [doughBalls, 2],
      [boxes, 1],
      [cheese, 1],
    ],
    front: [
      [doughBalls, 2],
      [boxes, 2],
      [cheese, 1],
    ],
  },
  4: {
    back: [
      [cheeseWheel, 2],
      [doughBalls, 2],
      [mozzarella, 1],
    ],
    middle: [
      [cheeseWheel, 2],
      [doughBalls, 2],
      [boxes, 1],
    ],
    front: [
      [boxes, 2],
      [cheeseWheel, 2],
      [doughBalls, 1],
    ],
  },
};

export const pizza: SceneDefinition = islandScene("pizza", (context) =>
  buildIsland(context, {
    theme,
    dark,
    light,
    eye: oven,
    timing: woodAndFlour,
    align: basilWreath,
    quiet: quietCheese,
    apron: pizzaRim,
    lightGround: (k, s) =>
      eachModule(k, s, (m) => (k.rand() > 0.5 ? bubbles(k, m, 2) : undefined)),
    props: (k) =>
      islandProps(k, { balloons: 4, birds: 7, rocks: 5, lanterns: 30 }),
  }),
);

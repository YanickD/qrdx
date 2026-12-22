import * as THREE from "three";
import {
  buildIsland,
  type EyeSlot,
  eachModule,
  type IslandTheme,
  islandScene,
  type Kit,
  LIT,
  MARGIN,
  type Part,
  type Slot,
  type SlotTable,
} from "./island-kit";
import {
  ball,
  type Counter,
  counterSetting,
  rod,
  turned,
  turnToView,
} from "./island-settings";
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
  flow: null,
  foot: 1.1,
  // A pizza's top: the cheese bulges a little round the ovens, otherwise calm
  hill: { bumps: 0.45, height: 0.8, noise: 0.25 },
  setting: "counter",
  // The backdrop picks the kitchen's wall and its worktop
  backdrops: {
    paper: {
      tile: [0xf4_f0_e8, 0xee_ea_e0, 0xf8_f4_ee, 0xe8_e2_d6],
      grout: 0xc8_c0_b0,
      worktop: [0xe6_e0_d6, 0xde_d8_cc, 0xea_e4_da],
      worktopSide: 0xb8_b0_a2,
    },
    mist: {
      tile: [0xc8_d2_d8, 0xbc_c8_d0, 0xd2_da_de, 0xb0_be_c8],
      grout: 0x8a_96_a0,
      worktop: [0x9a_a0_a4, 0x92_98_9c, 0xa2_a8_ac],
      worktopSide: 0x6a_70_74,
    },
    blush: {
      tile: [0xd8_8a_6a, 0xcc_7c_5e, 0xe0_98_78, 0xc0_70_54],
      grout: 0xe8_d6_c4,
      worktop: [0xc8_96_62, 0xbe_8c_5a, 0xd0_9e_6a],
      worktopSide: 0x8a_5e_38,
    },
    sage: {
      tile: [0x6a_9a_7a, 0x5e_8e_6e, 0x78_a6_86, 0x52_82_64],
      grout: 0xe6_e2_d4,
      worktop: [0xd8_d0_c0, 0xd0_c8_b6, 0xe0_d8_c8],
      worktopSide: 0x9a_92_80,
    },
    dusk: {
      tile: [0xa0_4a_36, 0x94_42_30, 0xac_54_3e, 0x86_3a_2a],
      grout: 0x6a_5a_50,
      worktop: [0x6a_44_2c, 0x62_3e_28, 0x72_4a_30],
      worktopSide: 0x3e_26_18,
    },
    night: {
      tile: [0x4a_2a_24, 0x42_26_20, 0x52_30_28, 0x3a_22_1c],
      grout: 0x24_1a_16,
      worktop: [0x3a_36_34, 0x34_30_2e, 0x40_3c_3a],
      worktopSide: 0x1e_1c_1a,
    },
  },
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
      // The crust's side down to the board: golden, browned at its foot
      soil: 0xd8_9a_52,
      earth: 0xa8_66_2a,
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
      // The kitchen round the board (real size)
      woodBoard: 0xc8_92_5a,
      woodBoardSide: 0x9a_6a_3c,
      woodBoardGrain: 0xae_7a_46,
      worktop: [0xc8_96_62, 0xbe_8c_5a, 0xd0_9e_6a],
      worktopSide: 0x8a_5e_38,
      flour: [0xfb_f8_f2, 0xf6_f2_ea],
      tile: [0xd8_8a_6a, 0xcc_7c_5e, 0xe0_98_78, 0xc0_70_54],
      grout: 0xe8_d6_c4,
      shelf: 0x8a_5a_36,
      shelfSide: 0x6a_42_26,
      shelfJar: 0xe8_ee_e4,
      shelfJarIn: [0xc8_3a_22, 0xe8_c0_5a, 0x6a_8a_3a, 0xd8_a0_3a],
      plate: 0xf4_f0_e6,
      lampShade: 0x3a_3a_3c,
      lampInside: 0xff_d8_9a,
      bulb: 0xff_e6_b8,
      cord: 0x22_20_20,
      // The oven, the fire
      ovenBrick: [0xa8_56_3a, 0x9a_4c_32, 0xb4_62_44, 0x8e_44_2c],
      ovenTop: 0x8a_44_2c,
      ovenMouth: 0x1a_10_0c,
      ovenFloor: 0x3a_22_18,
      ember: 0xff_6a_20,
      fire: [0xff_9a_30, 0xff_c8_50, 0xff_7a_20],
      wood: 0x6a_44_2a,
      woodEnd: 0xc8_9a_64,
      // Real tomatoes, basil, cheese, dough, a rolling pin, oil, boxes
      tomatoReal: 0xd8_3a_22,
      tomatoRealLow: 0xa8_2a_18,
      calyx: 0x3a_7a_2a,
      pot: 0xc0_6a_40,
      potSide: 0xa8_5a_34,
      potSoil: 0x3a_28_1c,
      basilLeaf: [0x3a_8a_30, 0x46_9a_38, 0x2f_7a_2a],
      basilLeafSide: 0x2a_6a_24,
      cheeseBlock: 0xf4_dc_8a,
      cheeseBlockSide: 0xec_d0_76,
      rind: 0xd8_b0_5a,
      doughReal: 0xf2_e2_c4,
      doughRealLow: 0xe0_cc_a8,
      pin: 0xd8_b0_7a,
      pinEnd: 0xb8_8a_52,
      oil: 0x8a_8a_2a,
      oilLow: 0x6a_6a_1a,
      oilCap: 0x2a_2a_2a,
      pizzaBox: 0xe8_dc_c4,
      pizzaBoxSide: 0xd8_c8_a8,
      pizzaBoxEdge: 0xc4_b0_8a,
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
    const h = y + 0.05 + i * 0.02;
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

/** A pepperoni slice standing proud of the sauce, its edge curled a little. */
function pepperoniAt(k: Kit, x: number, z: number, g: number, r: number) {
  const top = k.p("pep");
  const side = k.p("pepSide");
  const h = 0.16 + r * 0.22;
  disc(k, x, z, g, g + h, r, top, side);
  disc(k, x, z, g + h, g + h + 0.06, r * 0.94, top, side);
  disc(k, x, z, g + h + 0.06, g + h + 0.08, r * 0.62, top, side);
  const spot = k.p("pepSpot");
  const spots = Math.round(2 + r * 3);
  for (let i = 0; i < spots; i++) {
    const a = k.rand() * Math.PI * 2;
    const d = k.R(0.1, 0.55) * r;
    k.solid.cbox(
      x + Math.cos(a) * d,
      z + Math.sin(a) * d,
      0.07 + r * 0.06,
      0.07 + r * 0.06,
      g + h + 0.08,
      g + h + 0.095,
      { top: spot },
    );
  }
}

const pepperoni: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const [x, z] = centre(m);
    pepperoniAt(k, x + k.R(-0.03, 0.03), z + k.R(-0.03, 0.03), m.g, 0.4);
  });

/** One big slice over a joined patch of sauce (2×2 and up). */
const bigPepperoni: Part = (k, s) => {
  const [x, z] = centre(s);
  const r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2 - MARGIN - 0.06;
  pepperoniAt(k, x, z, s.g, r);
};

/** An olive ring standing on its end: eight dark pieces round a hole. */
function oliveRing(k: Kit, x: number, z: number, g: number, r = 0.2, h = 0.3) {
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
      g + h,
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
    // A sprig standing up: a stem, a big leaf and a smaller one crossing over it
    k.leaf.cbox(x, z, 0.08, 0.08, m.g, m.g + 0.22, {
      top: k.p("basil"),
      side: k.p("basilSide"),
    });
    leafAt(k, x, z, m.g + 0.12, 0.84, alongX, k.p("basil"), k.p("basilSide"));
    leafAt(
      k,
      x + (alongX ? 0 : 0.1),
      z + (alongX ? 0.1 : 0),
      m.g + 0.22,
      0.56,
      !alongX,
      k.p("basil"),
      k.p("basilSide"),
    );
  });

const sausage: Part = (k, s) =>
  eachModule(k, s, (m) => {
    const top = k.p("sausage");
    const side = k.p("sausageSide");
    for (let i = 0; i < 5; i++) {
      const w = k.R(0.16, 0.24);
      k.solid.cbox(
        k.R(m.x0 + 0.18, m.x1 - 0.18),
        k.R(m.z0 + 0.18, m.z1 - 0.18),
        w,
        w * k.R(0.8, 1.2),
        m.g,
        m.g + k.R(0.18, 0.3),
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

/** Melted cheese, calm: a bubble here and there. */
const cheese: Part = (k, s) =>
  eachModule(k, s, (m) => (k.rand() > 0.65 ? bubbles(k, m, 1) : undefined));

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
  if (h > 0.975) mozzarella(k, m);
  else if (h > 0.96) cook(k, m);
  else if (h > 0.8) bubbles(k, m, 1);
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
      [sausage, 1.5],
      [sauce, 0.5],
    ],
    middle: [
      [pepperoni, 4],
      [olives, 2],
      [basil, 2],
      [sausage, 2],
      [sauce, 0.5],
    ],
    front: [
      [pepperoni, 4],
      [olives, 2.5],
      [basil, 2],
      [sausage, 2],
      [sauce, 0.5],
    ],
  },
  2: {
    back: [
      [toppingMix, 2],
      [pepperoni, 3],
      [basil, 1],
    ],
    middle: [
      [toppingMix, 2],
      [pepperoni, 3],
      [sausage, 1],
    ],
    front: [
      [toppingMix, 2],
      [pepperoni, 3],
      [olives, 1],
    ],
  },
  3: {
    back: [
      [toppingMix, 2],
      [pepperoni, 2],
    ],
    middle: [
      [toppingMix, 2],
      [pepperoni, 2],
    ],
    front: [
      [toppingMix, 2],
      [pepperoni, 2],
    ],
  },
  4: {
    back: [
      [bigPepperoni, 5],
      [tomato, 1],
      [toppingMix, 1],
    ],
    middle: [
      [bigPepperoni, 5],
      [toppingMix, 1],
    ],
    front: [
      [bigPepperoni, 5],
      [toppingMix, 1],
    ],
  },
};

/** Melted cheese, calm, with a few pale things on it: what the light rectangles carry. */
const light: SlotTable = {
  1: {
    back: [
      [cheese, 9],
      [mozzarella, 1],
      [mushrooms, 1],
      [onions, 0.5],
    ],
    middle: [
      [cheese, 9],
      [mozzarella, 1],
      [mushrooms, 0.7],
      [cook, 0.4],
    ],
    front: [
      [cheese, 8],
      [mozzarella, 1],
      [boxes, 0.5],
      [cook, 0.8],
    ],
  },
  2: {
    back: [
      [cheese, 5],
      [mozzarella, 1],
      [doughBalls, 0.6],
    ],
    middle: [
      [cheese, 5],
      [doughBalls, 1],
      [boxes, 0.4],
    ],
    front: [
      [cheese, 4],
      [doughBalls, 1],
      [boxes, 0.8],
      [cook, 0.8],
    ],
  },
  3: {
    back: [
      [cheese, 4],
      [doughBalls, 1],
      [mozzarella, 1],
    ],
    middle: [
      [cheese, 4],
      [doughBalls, 1],
      [boxes, 0.5],
    ],
    front: [
      [cheese, 3],
      [doughBalls, 1],
      [boxes, 1],
    ],
  },
  4: {
    back: [
      [cheese, 3],
      [cheeseWheel, 1.5],
      [doughBalls, 1],
    ],
    middle: [
      [cheese, 3],
      [cheeseWheel, 1.5],
      [doughBalls, 1],
    ],
    front: [
      [cheese, 3],
      [boxes, 1],
      [cheeseWheel, 1],
    ],
  },
};

// ---------------------------------------------------------------- the kitchen round it (real size)

/**
 * A wood-fired oven at the back of the counter: a brick dome on its
 * plinth, a facade with an arched mouth, the fire inside flickering (with
 * motion; still with reduced motion).
 */
function woodOven(k: Kit, room: Counter) {
  const { frame, u, counter } = room;
  const { solid } = frame;
  const { p } = k;
  // The oven stands on the counter behind the board, its mouth to the view
  const ox = -2 * u;
  const fz = -44 * u;
  const floor = counter + 3 * u;
  const brick = (i: number) => p("ovenBrick", { pick: i % 4 });
  // The dome, in courses of brick, behind the facade
  const R = 26 * u;
  const H = 36 * u;
  const dz = fz - 4 * u - R;
  const tiers = 18;
  for (let t = 0; t < tiers; t++) {
    const a = t / tiers;
    const b = (t + 1) / tiers;
    const r = R * Math.sqrt(1 - a * a * 0.97);
    solid.prism(
      ox,
      dz,
      floor + a * H,
      floor + b * H,
      Math.max(2 * u, r),
      24,
      brick(t + 1),
      brick(t),
    );
  }
  // The hearth: a low slab under the dome, a ledge in front of the mouth
  solid.box(ox - 30 * u, counter, dz - R, ox + 30 * u, floor, fz + 4 * u, {
    top: p("ovenTop"),
    side: brick(0),
  });
  // The facade and its arched mouth
  const mw = 12 * u;
  const mh = 14 * u;
  const tall = 30 * u;
  const face = (x0: number, y0: number, x1: number, y1: number, i: number) =>
    solid.box(ox + x0, floor + y0, fz - 4 * u, ox + x1, floor + y1, fz, {
      top: p("ovenTop"),
      side: brick(i),
    });
  face(-28 * u, 0, -mw, tall, 1);
  face(mw, 0, 28 * u, tall, 2);
  face(-mw, mh + 4 * u, mw, tall, 3);
  // The arch: steps closing the mouth's top corners
  const steps = [
    [0.55, 4],
    [0.78, 2.6],
    [0.92, 1.3],
  ] as const;
  for (const [i, [w, h]] of steps.entries()) {
    const inner = mw * w;
    face(-mw, mh + 4 * u - h * u, -inner, mh + 4 * u, i);
    face(inner, mh + 4 * u - h * u, mw, mh + 4 * u, i + 1);
  }
  // Inside: dark, the floor glowing, logs, the fire
  solid.quad(
    [
      [ox - mw, floor, fz - 3.6 * u],
      [ox + mw, floor, fz - 3.6 * u],
      [ox + mw, floor + mh + 4 * u, fz - 3.6 * u],
      [ox - mw, floor + mh + 4 * u, fz - 3.6 * u],
    ],
    [0, 0, 1],
    [p("ovenMouth"), p("ovenMouth"), p("ovenMouth"), p("ovenMouth")],
  );
  const holder = turnToView(new THREE.Group());
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const fire = k.geoOf({ holder, untracked: true, material });
  const ember = p("ember", { lit: [1.4, 1.8, 2.6] });
  fire.box(
    ox - mw + 0.5 * u,
    floor,
    fz - 3.5 * u,
    ox + mw - 0.5 * u,
    floor + 1.2 * u,
    fz - 2.2 * u,
    {
      top: ember,
      side: ember,
    },
  );
  // The glow spilling out over the ledge
  const spill = p("ovenFloor", { lit: [1.6, 2, 3] });
  fire.box(
    ox - mw + 1 * u,
    floor,
    fz - 0.5 * u,
    ox + mw - 1 * u,
    floor + 0.05 * u,
    fz + 3.6 * u,
    {
      top: spill,
      side: spill,
    },
  );
  for (const [x, y, z] of [
    [-6, 1.5, -3],
    [2, 1.4, -2.9],
    [-1, 3.6, -3],
  ] as const) {
    rod(
      solid,
      ox + (x - 4) * u,
      ox + (x + 5) * u,
      floor + y * u,
      fz + z * u,
      1.3 * u,
      p("wood"),
      p("woodEnd"),
      8,
    );
  }
  // Flames: upright tongues across the mouth, unlit by the scene's light
  for (let i = 0; i < 9; i++) {
    const x = ox + (-9 + i * 2.25 + k.R(-0.5, 0.5)) * u;
    const h = k.R(5, 11) * u * (1 - Math.abs(i - 4) / 7);
    const w = k.R(2, 3) * u;
    const z = fz - k.R(2.4, 3.2) * u;
    const base = p("fire", { pick: i % 3, lit: [2, 2.4, 3.4] });
    const tip = p("fire", { pick: 1, lit: [2.4, 3, 4.2] });
    fire.quad(
      [
        [x - w / 2, floor + 1 * u, z],
        [x + w / 2, floor + 1 * u, z],
        [x + w * 0.12, floor + 1 * u + h, z],
        [x - w * 0.12, floor + 1 * u + h, z],
      ],
      [0, 0, 1],
      [base, base, tip, tip],
    );
  }
  // The fire flickers (with motion): its glow rises and falls a little
  k.mover({
    object: holder,
    update: (time) => {
      const f =
        0.86 +
        0.09 * Math.sin(time * 9.3) +
        0.06 * Math.sin(time * 14.7 + 1.3) +
        0.04 * Math.sin(time * 23.1 + 0.4);
      material.color.setScalar(k.motion ? f : 0.9);
    },
  });
}

/** Real things on the counter round the board: tomatoes, basil, cheese, dough, a rolling pin, oil, boxes. */
function onTheCounter(k: Kit, room: Counter) {
  const { frame, u, counter } = room;
  const { solid } = frame;
  const { p } = k;
  // Whole tomatoes, to the left at the back
  for (const [x, z, r] of [
    [-40, -26, 5.6],
    [-33, -33, 5.2],
    [-46, -34, 5.4],
  ] as const) {
    ball(
      solid,
      x * u,
      counter + r * 0.88 * u,
      z * u,
      r * u,
      {
        top: p("tomatoReal"),
        side: p("tomatoReal"),
        low: p("tomatoRealLow"),
      },
      { squash: 0.88 },
    );
    const y = counter + r * 1.76 * u;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      solid.cbox(
        x * u + dx * 0.9 * u,
        z * u + dz * 0.9 * u,
        (dx ? 2.2 : 0.7) * u,
        (dz ? 2.2 : 0.7) * u,
        y - 0.2 * u,
        y + 0.3 * u,
        {
          top: p("calyx"),
        },
      );
    }
    solid.cbox(x * u, z * u, 0.6 * u, 0.6 * u, y, y + 1.4 * u, {
      top: p("calyx"),
    });
  }
  // A pot of basil, to the right at the back
  {
    const x = 40 * u;
    const z = -34 * u;
    const rim = turned(
      solid,
      x,
      z,
      counter,
      [
        [7.2 * u, 2 * u],
        [7.8 * u, 4 * u],
        [8.4 * u, 4 * u],
        [9 * u, 2.4 * u],
        [9.8 * u, 2 * u],
      ],
      p("pot"),
      p("potSide"),
      18,
    );
    solid.prism(
      x,
      z,
      rim - 1 * u,
      rim - 0.6 * u,
      8.6 * u,
      18,
      p("potSoil"),
      p("potSoil"),
    );
    for (let i = 0; i < 46; i++) {
      const a = k.rand() * Math.PI * 2;
      const up = k.rand();
      const d = (1 - up * 0.7) * k.R(2, 10) * u;
      const y = rim + up * 16 * u;
      const lx = x + Math.cos(a) * d;
      const lz = z + Math.sin(a) * d;
      const w = k.R(2.4, 4.2) * u;
      const along = k.rand() > 0.5;
      solid.cbox(
        lx,
        lz,
        along ? w : w * 0.6,
        along ? w * 0.6 : w,
        y,
        y + 0.7 * u,
        {
          top: p("basilLeaf"),
          side: p("basilLeafSide"),
        },
      );
    }
    solid.cbox(x, z, 1 * u, 1 * u, rim - 1 * u, rim + 13 * u, {
      top: p("basilLeafSide"),
    });
  }
  // A block of cheese, right of the oven's mouth
  solid.box(12 * u, counter, -39 * u, 24 * u, counter + 8 * u, -32 * u, {
    top: p("cheeseBlock"),
    side: p("cheeseBlockSide"),
    sx: p("rind"),
  });
  // Dough balls, floured, to the left at the front
  for (const [x, z, r] of [
    [-31, -13, 5.4],
    [-38, -4, 5],
    [-43, -14, 5.2],
  ] as const) {
    ball(
      solid,
      x * u,
      counter + r * 0.62 * u,
      z * u,
      r * u,
      {
        top: p("doughReal"),
        side: p("doughReal"),
        low: p("doughRealLow"),
      },
      { squash: 0.62 },
    );
  }
  // A rolling pin, to the right behind the board's handle
  rod(
    solid,
    31 * u,
    55 * u,
    counter + 3 * u,
    -15 * u,
    3 * u,
    p("pin"),
    p("pinEnd"),
    12,
  );
  rod(
    solid,
    25 * u,
    31 * u,
    counter + 3 * u,
    -15 * u,
    1.3 * u,
    p("pin"),
    p("pinEnd"),
    8,
  );
  rod(
    solid,
    55 * u,
    61 * u,
    counter + 3 * u,
    -15 * u,
    1.3 * u,
    p("pin"),
    p("pinEnd"),
    8,
  );
  // A bottle of olive oil, no label, at the back on the left
  turned(
    solid,
    -50 * u,
    -44 * u,
    counter,
    [
      [5 * u, 20 * u],
      [4.2 * u, 1.6 * u],
      [3 * u, 1.6 * u],
      [1.8 * u, 1.8 * u],
      [1.4 * u, 7 * u],
    ],
    p("oil"),
    p("oil"),
    16,
  );
  turned(
    solid,
    -50 * u,
    -44 * u,
    counter + 32 * u,
    [[1.8 * u, 2.4 * u]],
    p("oilCap"),
    p("oilCap"),
    12,
  );
  // A stack of plain pizza boxes, at the back on the right
  let y = counter;
  for (let i = 0; i < 6; i++) {
    const dx = k.R(-1.2, 1.2) * u;
    const dz = k.R(-1.2, 1.2) * u;
    const x0 = 46 * u + dx;
    const z0 = -92 * u + dz;
    solid.box(x0, y, z0, x0 + 44 * u, y + 2.2 * u, z0 + 44 * u, {
      top: p("pizzaBox"),
      side: p("pizzaBoxSide"),
    });
    solid.box(
      x0 + 0.3 * u,
      y + 2.2 * u,
      z0 + 0.3 * u,
      x0 + 43.7 * u,
      y + 2.6 * u,
      z0 + 43.7 * u,
      {
        top: p("pizzaBox"),
        side: p("pizzaBoxEdge"),
      },
    );
    solid.box(x0, y + 2.6 * u, z0, x0 + 44 * u, y + 4.8 * u, z0 + 44 * u, {
      top: p("pizzaBox"),
      side: p("pizzaBoxSide"),
    });
    y += 4.8 * u;
  }
}

/** The kitchen: the board, the counter and its wall, the oven, the real things on the counter. */
function kitchen(k: Kit) {
  // The island's round edge (island-kit.ts), the noise at its widest
  const radius = k.HALF * Math.SQRT2 + theme.rim * 0.55 + 0.9;
  const room = counterSetting(k, { radius });
  woodOven(k, room);
  onTheCounter(k, room);
}

export const pizza: SceneDefinition = islandScene(
  "pizza",
  (context) =>
    buildIsland(context, {
      theme,
      dark,
      light,
      eye: oven,
      timing: woodAndFlour,
      align: basilWreath,
      quiet: quietCheese,
      apron: pizzaRim,
      lightGround: () => undefined,
      props: kitchen,
    }),
  2.2,
  "counter",
);

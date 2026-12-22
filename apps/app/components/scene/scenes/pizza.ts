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
import { quadToward } from "./island-settings";
import { leaf, pizzaKitchen } from "./pizza-kitchen";
import type { SceneDefinition } from "./types";

/**
 * A pizza on its board on a pizzeria's counter, a wood-fired oven glowing
 * behind it (pizza-kitchen.ts). Its top is the code: the dark
 * modules are sauce with toppings on them (pepperoni, olive rings, basil
 * leaves, sausage, a few whole tomatoes), the light modules are pale
 * melted cheese with mozzarella, mushroom slices, onion rings, dough balls,
 * pizza boxes and now and then a tiny cook with a peel. The three finder
 * eyes are brick ovens, each a dark dome over its 3×3 core with a glowing
 * mouth, on a hearth whose corner pillars carry little flames; the timing
 * rows are firewood and flour sacks, the small alignment squares basil
 * wreaths round a jar of olives. Round the code the pizza runs on freely
 * to a puffed crust, golden to browned and charred in spots, steam rising
 * off it. The colour is the sauce's: tomato, pesto or a dark truffle
 * cream; the backdrop picks the counter, the board and the wall.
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
  // The backdrop picks the kitchen: its wall, its counter and the board,
  // each a different tone so the pizza stands out as the brightest, warmest thing
  backdrops: {
    // White tiles, a dark slate counter, a pale ash board
    paper: {
      tile: [0xf6_f4_f0, 0xee_ec_e6, 0xfa_f8_f4, 0xe6_e2_da],
      grout: 0xc4_c0_b8,
      worktop: [0x4a_4e_54, 0x44_48_4e, 0x50_54_5a],
      worktopSide: 0x2a_2c_30,
      worktopGrain: 0x5a_5e_64,
      woodBoard: 0xec_e2_d2,
      woodBoardSide: 0xc8_b8_a0,
      woodBoardGrain: 0xdc_ce_b8,
    },
    // Blue-grey tiles, grey stone, an oak board
    mist: {
      tile: [0xc8_d2_d8, 0xbc_c8_d0, 0xd2_da_de, 0xb0_be_c8],
      grout: 0x8a_96_a0,
      worktop: [0x8e_94_98, 0x86_8c_90, 0x96_9c_a0],
      worktopSide: 0x5e_64_68,
      worktopGrain: 0x7a_80_84,
      woodBoard: 0xc8_9a_62,
      woodBoardSide: 0x9a_6e_40,
      woodBoardGrain: 0xb0_82_4e,
    },
    // Rose and cream tiles, pale veined marble, a dark walnut board
    blush: {
      tile: [0xf2_d8_c8, 0xea_c8_b4, 0xf6_e4_d8, 0xe2_bc_a8],
      grout: 0xf6_ee_e4,
      worktop: [0xec_ea_e8, 0xe4_e2_e0, 0xf0_ee_ec],
      worktopSide: 0xb8_b4_b0,
      worktopGrain: 0xc0_bc_bc,
      woodBoard: 0x6a_42_2a,
      woodBoardSide: 0x4a_2e_1c,
      woodBoardGrain: 0x58_36_22,
    },
    // Green tiles, pale limestone, a walnut board
    sage: {
      tile: [0x6a_9a_7a, 0x5e_8e_6e, 0x78_a6_86, 0x52_82_64],
      grout: 0xe6_e2_d4,
      worktop: [0xe8_e4_d8, 0xe0_dc_d0, 0xec_e8_de],
      worktopSide: 0xa8_a2_94,
      worktopGrain: 0xcc_c6_b8,
      woodBoard: 0x6e_46_2c,
      woodBoardSide: 0x4e_30_1c,
      woodBoardGrain: 0x5a_38_22,
    },
    // Red brick, a dark walnut counter, a pale ash board
    dusk: {
      tile: [0xa0_4a_36, 0x94_42_30, 0xac_54_3e, 0x86_3a_2a],
      grout: 0x6a_5a_50,
      worktop: [0x4a_30_20, 0x44_2c_1c, 0x52_36_24],
      worktopSide: 0x2a_1a_10,
      worktopGrain: 0x3a_24_16,
      woodBoard: 0xec_e2_d2,
      woodBoardSide: 0xc8_b8_a0,
      woodBoardGrain: 0xdc_ce_b8,
    },
    // Dark brick, slate, an oak board
    night: {
      tile: [0x4a_2a_24, 0x42_26_20, 0x52_30_28, 0x3a_22_1c],
      grout: 0x24_1a_16,
      worktop: [0x3a_3e_44, 0x34_38_3e, 0x40_44_4a],
      worktopSide: 0x1e_20_24,
      worktopGrain: 0x4a_4e_54,
      woodBoard: 0xc8_9a_62,
      woodBoardSide: 0x9a_6e_40,
      woodBoardGrain: 0xb0_82_4e,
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
      // Fresh basil, as bright a green as a dark top may be
      basil: [0x1e_5a_1e, 0x20_5e_20, 0x1c_56_1c],
      basilSide: 0x2f_7a_2c,
      basilTip: 0x26_62_22,
      sausage: 0x3e_24_16,
      sausageSide: 0x6a_42_2a,
      tomato: 0x6e_16_0e,
      tomatoSide: 0xc0_34_1e,
      stem: 0x1c_3a_1a,
      // On the cheese (pale tops)
      // Bubbles of cheese toasted golden, still pale enough to read as light
      toast: [0xf3_dc_aa, 0xf0_d4_9c],
      toastHigh: 0xee_d2_9c,
      toastSide: 0xd8_a8_60,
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
      // The crust: pale gold at its lip, browned to its foot, charred in spots
      crustLip: 0xf2_c8_7c,
      crustGold: 0xe2_a2_4e,
      crustBrown: 0xc0_78_32,
      crustFoot: 0x8a_50_22,
      char: 0x5a_30_16,
      // Where the kit plants trees: basil, mozzarella blossom
      pineTop: [0x1f_4a_24, 0x23_50_26],
      pineSide: 0x3a_8a_30,
      pineLow: 0x2f_6a_2c,
      bloomTop: [0xfb_f8_f0],
      bloomSide: 0xef_e6_d4,
      bloomLow: 0xe2_d4_b4,
      // The kitchen round the board (real size); the backdrop picks the
      // counter, the board and the wall (the golden hour's own look here)
      woodBoard: 0x6a_42_2a,
      woodBoardSide: 0x4a_2e_1c,
      woodBoardGrain: 0x58_36_22,
      worktop: [0xec_ea_e8, 0xe4_e2_e0, 0xf0_ee_ec],
      worktopSide: 0xb8_b4_b0,
      worktopGrain: 0xc0_bc_bc,
      flour: [0xfb_f8_f2, 0xf6_f2_ea],
      tile: [0xf2_d8_c8, 0xea_c8_b4, 0xf6_e4_d8, 0xe2_bc_a8],
      grout: 0xf6_ee_e4,
      shelf: 0x8a_5a_36,
      shelfSide: 0x6a_42_26,
      shelfJar: 0xe8_ee_e4,
      shelfJarIn: [0xc8_3a_22, 0xe8_c0_5a, 0x6a_8a_3a, 0xd8_a0_3a],
      plate: 0xf4_f0_e6,
      windowFrame: 0xf2_ee_e6,
      windowPane: 0xff_f2_da,
      // The oven: a brick dome, a plaster face, a brick arch, the fire
      ovenBrick: [0xb0_5a_3c, 0xa2_4e_34, 0xbc_66_46, 0x94_46_2e],
      ovenMortar: 0xd8_c8_b0,
      ovenFace: 0xf0_e6_d6,
      ovenArch: 0xa0_4c_32,
      ovenLedge: 0xd0_c4_b0,
      ovenSoot: 0x2a_1e_1a,
      ovenMouth: 0x14_0c_0a,
      ovenFloor: 0x6a_2a_10,
      ember: [0xff_5a_1a, 0xff_7a_28, 0xe8_3a_10],
      fire: [0xe8_4a_14, 0xff_7a_20, 0xff_a8_34, 0xff_dc_6a],
      wood: 0x5a_3a_24,
      woodEnd: 0xc0_92_5e,
      // On the counter
      tomatoReal: 0xd8_2e_1c,
      tomatoRealLow: 0x9a_1e_12,
      tomatoSheen: 0xff_d2_c4,
      calyx: 0x3a_7a_2a,
      crateWood: 0xd0_aa_74,
      crateWoodSide: 0xa8_80_50,
      cheeseCut: 0xf4_dc_8a,
      cheeseFleck: 0xfa_ee_bc,
      rind: 0xb8_88_3a,
      slate: 0x3a_3e_44,
      bowl: 0xf4_f0_e6,
      bowlSide: 0x3a_6a_9a,
      oliveGreen: 0x6a_7a_2a,
      oliveBlack: 0x2a_22_2a,
      burlap: 0xc8_b0_86,
      burlapSide: 0xb0_98_6e,
      steel: 0xd8_dc_e0,
      steelSide: 0x9a_a0_a8,
      handle: 0x8a_5a_36,
      chilli: [0xb0_2a_16, 0xd8_4a_22, 0x8a_1e_10],
      lid: 0xc8_cc_d0,
      glassSheen: 0xf8_fa_fc,
      pot: 0xc0_6a_40,
      potSide: 0xa8_5a_34,
      potSoil: 0x3a_28_1c,
      basilLeaf: [0x3a_8a_30, 0x46_9a_38, 0x2f_7a_2a],
      basilLeafTip: 0x5a_aa_44,
      basilStem: 0x4a_7a_2a,
      doughReal: 0xf2_e2_c4,
      doughRealLow: 0xe0_cc_a8,
      garlic: 0xf4_ee_e2,
      garlicSide: 0xd8_c8_b4,
      pin: 0xd8_b0_7a,
      pinEnd: 0xb8_8a_52,
      oil: 0x9a_96_2a,
      oilLow: 0x6a_6a_1a,
      oilCap: 0x2a_2a_2a,
      pizzaBox: 0xec_e2_cc,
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

/**
 * A sprig of basil lying on the pizza: three or four pointed leaves round
 * a stem's end, each with its midrib, tilted up a little. `size` is how far
 * across (a module's is 1); it stays inside its own square.
 */
function basilSprig(
  k: Kit,
  x: number,
  z: number,
  y: number,
  size: number,
  keys: { leaf: string; side: string; tip: string } = {
    leaf: "basil",
    side: "basilSide",
    tip: "basilTip",
  },
) {
  const n = size > 1.5 ? 4 : 3;
  const a0 = k.rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2 + k.R(-0.25, 0.25);
    const length = size * k.R(0.37, 0.41);
    leaf(
      k.solid,
      [
        x + Math.cos(a) * 0.02 * size,
        y + i * 0.012,
        z + Math.sin(a) * 0.02 * size,
      ],
      a,
      length,
      length * 0.62,
      k.R(0.1, 0.26),
      k.p(keys.leaf),
      k.p(keys.tip),
    );
  }
  k.solid.cbox(x, z, 0.08 * size, 0.08 * size, y - 0.06, y + 0.05, {
    top: k.p(keys.leaf),
    side: k.p(keys.side),
  });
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
    basilSprig(k, x, z, m.g + 0.06, 1);
  });

/** One big sprig over a joined patch of sauce (2×2 and up). */
const bigBasil: Part = (k, s) => {
  const [x, z] = centre(s);
  const size = Math.min(s.x1 - s.x0, s.z1 - s.z0) - 0.1;
  basilSprig(k, x, z, s.g + 0.06, size);
};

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

/** A bubble of cheese, toasted golden on top, browned round its sides. */
function blister(k: Kit, x: number, z: number, y: number, r: number) {
  const top = k.p("toast");
  const side = k.p("toastSide");
  k.solid.prism(x, z, y, y + r * 0.35, r, 8, top, side);
  k.solid.prism(x, z, y + r * 0.35, y + r * 0.6, r * 0.72, 8, top, side);
  k.solid.prism(
    x,
    z,
    y + r * 0.6,
    y + r * 0.7,
    r * 0.4,
    8,
    k.p("toastHigh"),
    side,
  );
}

/** Little toasted bubbles on a pale module. */
function bubbles(k: Kit, m: Slot, n = 3) {
  for (let i = 0; i < n; i++) {
    blister(
      k,
      k.R(m.x0 + 0.24, m.x1 - 0.24),
      k.R(m.z0 + 0.24, m.z1 - 0.24),
      m.g,
      k.R(0.11, 0.18),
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
        basilSprig(k, x0 + 0.5, z0 + 0.5, g + 0.06, 1);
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

/** The crust's inside: just past the code and quiet zone's corners. */
const crustInside = (k: Kit) => k.HALF * Math.SQRT2 + 0.15;

/**
 * Round the code the pizza runs on to its crust (`crustRing`): free of the
 * code's colours, bright sauce and cheese with toppings on them, the
 * toppings clear of the crust.
 */
const pizzaRim = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const corners = [
    Math.hypot(x0, z0),
    Math.hypot(x0 + 1, z0),
    Math.hypot(x0, z0 + 1),
    Math.hypot(x0 + 1, z0 + 1),
  ];
  const inside = crustInside(k);
  // Under the crust: nothing to draw
  if (Math.min(...corners) >= inside) return;
  // Sauce and cheese in patches, not a checkerboard
  const cheesy =
    Math.sin(c * 0.55 + Math.sin(r * 0.4) * 1.6) *
      Math.cos(r * 0.47 - c * 0.18) +
      (k.hash(r * 17 + 3, c * 19 + 5) - 0.5) * 0.5 >
    0;
  const base = cheesy ? k.p("cheeseBright") : k.p("sauceBright");
  k.solid.box(x0, g, z0, x0 + 1, g + 0.05, z0 + 1, { top: base, side: base });
  if (Math.max(...corners) > inside - 0.35) return;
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
    basilSprig(k, x0 + 0.5, z0 + 0.5, y + 0.02, 1, {
      leaf: "basilBright",
      side: "basilBright",
      tip: "basilBright",
    });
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
  } else if (cheesy && h > 0.26) {
    blister(k, x0 + 0.5, z0 + 0.5, y, 0.16);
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
      [bigBasil, 1.5],
      [tomato, 1],
      [toppingMix, 1],
    ],
    middle: [
      [bigPepperoni, 5],
      [bigBasil, 1.5],
      [toppingMix, 1],
    ],
    front: [
      [bigPepperoni, 5],
      [bigBasil, 1.5],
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

// ---------------------------------------------------------------- the crust, the steam, the kitchen

/** Where the crust runs, for the steam. */
interface Crust {
  /** Its top's height at an angle round the pizza */
  heightAt: (a: number) => number;
  inside: number;
  outside: number;
}

/**
 * The crust: a puffed ring round the pizza, past the code's corners and
 * over the island's own edge down to the board. Pale gold at its lip,
 * golden over its top, browned to its foot, charred in soft spots and
 * blistered here and there.
 */
function crustRing(k: Kit): Crust {
  const { p, R } = k;
  const inside = crustInside(k);
  // Past every corner of the island's cells
  let far = inside + 1;
  for (let r = -k.Q - 12; r < k.N + k.Q + 12; r++) {
    for (let c = -k.Q - 12; c < k.N + k.Q + 12; c++) {
      if (!k.inIsland(r, c)) continue;
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      far = Math.max(
        far,
        Math.hypot(x0, z0),
        Math.hypot(x0 + 1, z0),
        Math.hypot(x0, z0 + 1),
        Math.hypot(x0 + 1, z0 + 1),
      );
    }
  }
  const outside = Math.max(far + 0.3, inside + 2.4);
  const width = outside - inside;
  const foot = -k.foot;
  const segments = 160;
  // The cheese's height under the crust, highest across its width, smoothed round
  const raw = Array.from({ length: segments }, (_, i) => {
    const a = (i / segments) * Math.PI * 2;
    let top = 0;
    for (let d = inside - 0.6; d <= outside; d += 0.5) {
      top = Math.max(top, k.groundAt(Math.cos(a) * d, Math.sin(a) * d));
    }
    return top;
  });
  const around = (list: number[], i: number) =>
    list[((i % segments) + segments) % segments] as number;
  const highest = raw.map((_, i) => {
    let v = 0;
    for (let d = -6; d <= 6; d++) v = Math.max(v, around(raw, i + d));
    return v;
  });
  const base = highest.map((_, i) => {
    let v = 0;
    for (let d = -4; d <= 4; d++) v += around(highest, i + d);
    return v / 9;
  });
  // Its puff, its wobble and its charred spots, round the ring
  const phase = [R(0, 6.3), R(0, 6.3), R(0, 6.3)];
  const puff = (a: number) =>
    1.15 +
    0.16 * Math.sin(a * 3 + (phase[0] as number)) +
    0.1 * Math.sin(a * 7 + (phase[1] as number)) +
    0.06 * Math.sin(a * 13 + (phase[2] as number));
  const charred = Array.from({ length: segments }, () => k.rand() < 0.14);
  const lip = p("crustLip");
  const gold = p("crustGold");
  const brown = p("crustBrown");
  const footPaint = p("crustFoot");
  const char = p("char");
  const lipGold = k.pmix(lip, gold, 0.5);
  const goldBrown = k.pmix(gold, brown, 0.5);
  const charBrown = k.pmix(char, brown, 0.5);
  const brownFoot = k.pmix(brown, footPaint, 0.5);
  // The profile, from the inside out: [how far across, how high, the paint]
  // (-1: down into the pizza, -2: down to the board)
  const profiles = charred.map(
    (spot) =>
      [
        [0, -1, lip],
        [0, 0.12, lip],
        [0.12, 0.55, lipGold],
        [0.3, 0.92, gold],
        [0.5, 1, spot ? char : gold],
        [0.7, 0.9, spot ? charBrown : goldBrown],
        [0.86, 0.62, brown],
        [0.97, 0.25, brownFoot],
        [1, -2, footPaint],
      ] as const,
  );
  const point = (i: number, j: number): [number, number, number] => {
    const at = ((i % segments) + segments) % segments;
    const a = (i / segments) * Math.PI * 2;
    const [f, h] = (profiles[at] as (typeof profiles)[number])[j] as readonly [
      number,
      number,
      number,
    ];
    const d = inside + f * width;
    const y =
      h === -1 ? -0.02 : h === -2 ? foot : around(base, i) + h * puff(a);
    return [Math.cos(a) * d, y, Math.sin(a) * d];
  };
  const paintOf = (i: number, j: number) =>
    (
      (profiles[i % segments] as (typeof profiles)[number])[
        j
      ] as readonly number[]
    )[2] as number;
  const rows = (profiles[0] as (typeof profiles)[number]).length;
  for (let i = 0; i < segments; i++) {
    const a = ((i + 0.5) / segments) * Math.PI * 2;
    for (let j = 0; j + 1 < rows; j++) {
      const a0 = point(i, j);
      const b0 = point(i, j + 1);
      const a1 = point(i + 1, j);
      const b1 = point(i + 1, j + 1);
      // Outward: the profile's segment turned a quarter, up and away from its inside
      const dr = Math.hypot(b0[0], b0[2]) - Math.hypot(a0[0], a0[2]);
      const dy = b0[1] - a0[1];
      const toward: readonly [number, number, number] = [
        Math.cos(a) * -dy,
        dr,
        Math.sin(a) * -dy,
      ];
      quadToward(k.solid, [a0, b0, b1, a1], toward, [
        paintOf(i, j),
        paintOf(i, j + 1),
        paintOf(i + 1, j + 1),
        paintOf(i + 1, j),
      ]);
    }
  }
  const heightAt = (a: number) => {
    const i = Math.round((a / (Math.PI * 2)) * segments);
    return around(base, i) + puff(a);
  };
  // Blisters on its top, a few charred
  for (let n = 0; n < 34; n++) {
    const a = R(0, Math.PI * 2);
    const d = inside + R(0.32, 0.62) * width;
    const r = R(0.22, 0.42);
    const y = heightAt(a) * 0.98 - r * 0.2;
    const top = k.rand() < 0.35 ? char : gold;
    k.solid.prism(
      Math.cos(a) * d,
      Math.sin(a) * d,
      y,
      y + r * 0.45,
      r,
      8,
      top,
      brown,
    );
    k.solid.prism(
      Math.cos(a) * d,
      Math.sin(a) * d,
      y + r * 0.45,
      y + r * 0.7,
      r * 0.6,
      8,
      top,
      gold,
    );
  }
  return { heightAt, inside, outside };
}

/** A see-through white that fades out towards its edges, so a puff has no outline. */
function softPuffs() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xff_ff_ff,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `varying float vFacing;\n${shader.vertexShader}`.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
      vec3 facingNormal = normal;
      #ifdef USE_INSTANCING
        facingNormal = mat3( instanceMatrix ) * facingNormal;
      #endif
      vFacing = abs( normalize( normalMatrix * facingNormal ).z );`,
      );
    shader.fragmentShader =
      `varying float vFacing;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n  diffuseColor.a *= vFacing * vFacing;",
      );
  };
  return material;
}

/**
 * Steam rising off the hot crust in soft puffs, drifting out and away: only
 * where the crust is well clear of the code, so no puff ever crosses it.
 */
function steam(k: Kit, crust: Crust) {
  const columns = [-170, -150, -110, -85, -20, 100].map((deg) => {
    const a = (deg * Math.PI) / 180;
    const d = (crust.inside + crust.outside) / 2;
    return { a, d, y: crust.heightAt(a) };
  });
  const each = 8;
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const material = softPuffs();
  const count = columns.length * each;
  const puffs = new THREE.InstancedMesh(geometry, material, count);
  puffs.userData.offCode = true;
  puffs.frustumCulled = false;
  // Steam isn't solid: the shading's depth pass (an override material) leaves it out
  puffs.onBeforeRender = (_renderer, scene) => {
    if (scene.overrideMaterial) puffs.count = 0;
  };
  puffs.onAfterRender = () => {
    puffs.count = count;
  };
  const LOOK = {
    day: [0xff_ff_ff, 0.16],
    golden: [0xff_f4_e8, 0.18],
    night: [0x9a_a2_b8, 0.1],
  } as const;
  k.onLight((id) => {
    material.color.setHex(LOOK[id][0]);
    material.opacity = LOOK[id][1];
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const half = k.HALF;
  k.mover({
    object: puffs,
    update: (time) => {
      for (const [i, col] of columns.entries()) {
        for (let j = 0; j < each; j++) {
          const t = (((time * 0.16 + j / each + i * 0.37) % 1) + 1) % 1;
          const out = col.d + t * 1.2;
          const sway = Math.sin(time * 0.8 + i * 2 + t * 5) * 0.35 * t;
          const x = Math.cos(col.a) * out - Math.sin(col.a) * sway;
          const z = Math.sin(col.a) * out + Math.cos(col.a) * sway;
          const s = (0.3 + 0.9 * t) * Math.sin(Math.PI * t) ** 0.5 + 0.01;
          // Never over the code and its quiet zone
          const clear = Math.max(Math.abs(x), Math.abs(z)) - s;
          const r = clear > half + 0.3 ? s : 0.01;
          at.set(x, col.y + 0.2 + t * 5.5, z);
          scale.set(r, r * 1.3, r);
          puffs.setMatrixAt(i * each + j, m.compose(at, q, scale));
        }
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
  });
}

/** The kitchen (pizza-kitchen.ts), the crust and its steam. */
function kitchen(k: Kit) {
  // The island's round edge (island-kit.ts), the noise at its widest
  const radius = k.HALF * Math.SQRT2 + theme.rim * 0.55 + 0.9;
  pizzaKitchen(k, radius);
  steam(k, crustRing(k));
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

import type { BackdropId, LightId } from "./catalog";

/**
 * The sky round a sky island (stage.ts, island mode): its light and its
 * colours, as data. Golden is the light the owner approved on the sky-island
 * prototype (a low warm sun, a peach horizon); Day is the same island at
 * mid-morning; Night is the prototype's night (lit windows, lanterns, stars).
 *
 * Every pair is an angled value and a faced one: as the camera rises to face
 * the code, the sun climbs overhead and whitens, the sky light grows and the
 * camera's exposure opens (as a phone's does when it looks at a code). None
 * of it changes which squares read dark or light (measured, see the island
 * lane's report); colours are sRGB hex numbers.
 */
export interface IslandLight {
  /** Bloom at an angle (none faced) */
  bloom: { radius: number; strength: number; threshold: number };
  /** The cloud sea under the island */
  cloud: { colour: number; emissive: number; emissiveIntensity: number };
  exposure: readonly [number, number];
  /** A cool light from the side away from the sun */
  fill: { colour: number; intensity: number };
  /** Haze far off, past the island */
  fog: number;
  hemisphere: {
    ground: number;
    intensity: readonly [number, number];
    sky: number;
  };
  /** 1 for stars in the sky */
  night: number;
  sky: IslandSkyColours;
  sun: {
    /** Degrees round from the camera's side at an angle (0 faced) */
    azimuth: number;
    colour: readonly [number, number];
    /** Degrees over the horizon at an angle (89.4 faced) */
    elevation: number;
    intensity: readonly [number, number];
  };
}

/** The sky sphere's gradient: overhead, half way, the horizon, below it, and the sun's glow. */
export interface IslandSkyColours {
  below: number;
  horizon: number;
  mid: number;
  sun: number;
  top: number;
}

export const ISLAND_LIGHTS: Record<LightId, IslandLight> = {
  // Mid-morning: a high clear sun, a blue sky paling to cream
  day: {
    sky: {
      top: 0x3a_7c_dc,
      mid: 0x92_c2_f2,
      horizon: 0xf6_ee_e2,
      below: 0xe2_ea_f6,
      sun: 0xff_f6_e0,
    },
    hemisphere: { sky: 0xb4_d0_ff, ground: 0xee_e0_d6, intensity: [1.3, 1.5] },
    sun: {
      azimuth: -18,
      colour: [0xff_ea_cc, 0xff_f8_f0],
      elevation: 40,
      intensity: [3.1, 2.8],
    },
    fill: { colour: 0xa8_c0_ff, intensity: 0.5 },
    exposure: [0.92, 1],
    bloom: { strength: 0.35, radius: 0.6, threshold: 2.2 },
    cloud: { colour: 0xff_ff_ff, emissive: 0xee_f2_fc, emissiveIntensity: 0.3 },
    fog: 0xe2_ea_f6,
    night: 0,
  },
  // The prototype's light: golden hour
  golden: {
    sky: {
      top: 0x3f_7f_d8,
      mid: 0x8f_bc_f0,
      horizon: 0xfd_e6_d0,
      below: 0xdf_e6_f6,
      sun: 0xff_f0_c8,
    },
    hemisphere: { sky: 0xac_cb_ff, ground: 0xe9_d6_cf, intensity: [1.15, 1.5] },
    sun: {
      azimuth: -18,
      colour: [0xff_c9_8f, 0xff_f6_ea],
      elevation: 24,
      intensity: [3.4, 2.8],
    },
    fill: { colour: 0xa8_c0_ff, intensity: 0.55 },
    exposure: [0.9, 1],
    bloom: { strength: 0.5, radius: 0.6, threshold: 2.2 },
    cloud: {
      colour: 0xff_ff_ff,
      emissive: 0xe9_ee_fc,
      emissiveIntensity: 0.28,
    },
    fog: 0xdd_e4_f4,
    night: 0,
  },
  // The prototype's night: moonlight, lit windows, stars
  night: {
    sky: {
      top: 0x0b_10_30,
      mid: 0x2a_2f_63,
      horizon: 0x6b_5b_8e,
      below: 0x3c_3d_6b,
      sun: 0x9f_b3_ff,
    },
    hemisphere: { sky: 0x5a_6b_b0, ground: 0x2a_24_40, intensity: [0.55, 0.8] },
    sun: {
      azimuth: -18,
      colour: [0xa9_b8_ff, 0xdf_e6_ff],
      elevation: 40,
      intensity: [0.9, 1.6],
    },
    fill: { colour: 0x6b_5c_cf, intensity: 0.35 },
    exposure: [1, 2.6],
    // A little more glow than the prototype's 0.9: it carries the warmth the
    // eyes' lamps gave (the lamps are gone, see island-kit.ts); none faced
    bloom: { strength: 1.1, radius: 0.6, threshold: 1.4 },
    cloud: { colour: 0x8d_8f_c0, emissive: 0x1a_1d_40, emissiveIntensity: 0.6 },
    fog: 0x6b_5b_8e,
    night: 1,
  },
};

/**
 * The backdrops as skies. A light's own backdrop (LIGHT_BACKDROPS) leaves
 * its sky as it is; any other tints it this far towards the backdrop's.
 */
export const ISLAND_BACKDROP_MIX = 0.6;

export const ISLAND_BACKDROP_SKIES: Record<
  BackdropId,
  IslandSkyColours & { stars: number }
> = {
  paper: {
    top: 0x6a_92_d0,
    mid: 0xb8_cc_e6,
    horizon: 0xfa_f2_e4,
    below: 0xec_e6_dc,
    sun: 0xff_f4_dc,
    stars: 0,
  },
  mist: {
    top: 0x5e_84_a8,
    mid: 0xa6_bc_cc,
    horizon: 0xe8_ee_f2,
    below: 0xd8_e0_e8,
    sun: 0xf4_f8_ff,
    stars: 0,
  },
  blush: {
    top: 0x6a_7c_c8,
    mid: 0xc8_b4_dc,
    horizon: 0xfc_dc_cc,
    below: 0xf0_dc_e0,
    sun: 0xff_e8_c8,
    stars: 0,
  },
  sage: {
    top: 0x4e_8c_9a,
    mid: 0xa4_c8_bc,
    horizon: 0xee_f2_e0,
    below: 0xdc_e6_d8,
    sun: 0xf8_ff_e4,
    stars: 0,
  },
  dusk: {
    top: 0x2a_2c_5e,
    mid: 0x6c_5e_9a,
    horizon: 0xe8_a8_a0,
    below: 0x8a_7c_a8,
    sun: 0xff_c8_a0,
    stars: 0.4,
  },
  night: {
    top: 0x08_0c_24,
    mid: 0x1c_26_52,
    horizon: 0x4a_4e_86,
    below: 0x2a_30_5a,
    sun: 0x9f_b3_ff,
    stars: 1,
  },
};

/** How a sky island's view moves from the angle (0) to facing the code (1). */
export const ISLAND_VIEW = {
  /** The camera's pitch over the horizon, degrees */
  pitch: [20, 90],
  /** Round from the code's free corner, degrees */
  yaw: [38, 0],
  /** The field of view, eased in log space, degrees */
  fov: [38, 0.6],
  /** The lens shift: the island sits this share of the frame lower at an angle */
  shift: 0.15,
  /** The share of the frame the island's top (code and quiet zone) spans */
  fit: [0.84, 0.62],
  /** The island's top plus a little of its rim, in spans of the top */
  span: [1.12, 1],
  /**
   * How much wider than tall the island looks (turned 38°, with its rim):
   * a frame narrower than this backs the camera off so the island's
   * corners stay in it (a square card, a phone held upright)
   */
  wide: [1.45, 1],
  /** Where the view aims, in spans of the top under it */
  targetY: -0.12,
  /** The focus blur's band round the island, as a share of the frame */
  focusBand: 0.2,
} as const;

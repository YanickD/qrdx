import type { LightId } from "./catalog";

/**
 * The three lights, shared by every scene (colours as hex numbers). At an
 * angle each sets the mood; as the scene faces you it eases to `faced`, a
 * top light bright enough to read the code that keeps the mood's tint.
 */
export interface LightPreset {
  backdrop: { bottom: number; top: number };
  bloom: { radius: number; strength: number; threshold: number };
  environment: number;
  exposure: number;
  /** How soft the sun's shadows are (the shadow map's blur radius) */
  shadowSoftness: number;
  faced: {
    environment: number;
    sky: number;
    skyColor: number;
    sun: number;
    sunColor: number;
  };
  sky: { color: number; ground: number; intensity: number };
  sun: { azimuth: number; color: number; elevation: number; intensity: number };
}

export const LIGHT_PRESETS: Record<LightId, LightPreset> = {
  // A warm winter day: a cream sky, a soft sun, plenty of bounce light
  day: {
    backdrop: { top: 0xee_e2_d0, bottom: 0xfb_f5_ec },
    sun: { azimuth: -50, color: 0xff_e8_cc, elevation: 40, intensity: 1.95 },
    sky: { color: 0xd6_e0_f2, ground: 0xff_ee_da, intensity: 0.78 },
    environment: 0.5,
    exposure: 1,
    shadowSoftness: 7,
    bloom: { strength: 0.35, radius: 0.2, threshold: 2.2 },
    faced: {
      sun: 1.02,
      sunColor: 0xff_ff_ff,
      sky: 0.36,
      skyColor: 0xff_ff_ff,
      environment: 0.3,
    },
  },
  golden: {
    backdrop: { top: 0xef_e4_d8, bottom: 0xfa_f4_ee },
    sun: { azimuth: -58, color: 0xff_cf_9a, elevation: 19, intensity: 2.2 },
    sky: { color: 0xbe_cf_ec, ground: 0xff_e6_cc, intensity: 0.42 },
    environment: 0.28,
    exposure: 1,
    shadowSoftness: 4,
    bloom: { strength: 0.75, radius: 0.2, threshold: 2 },
    faced: {
      sun: 1.02,
      sunColor: 0xff_f6_ea,
      sky: 0.36,
      skyColor: 0xff_fa_f2,
      environment: 0.3,
    },
  },
  night: {
    backdrop: { top: 0x18_20_32, bottom: 0x2b_35_4e },
    sun: { azimuth: 40, color: 0xb0_c4_ff, elevation: 40, intensity: 0.72 },
    sky: { color: 0x46_5a_8c, ground: 0x22_28_38, intensity: 0.48 },
    environment: 0.12,
    exposure: 1,
    shadowSoftness: 4,
    bloom: { strength: 1, radius: 0.32, threshold: 1.5 },
    // Moonlight from straight above: cool, and bright enough to read
    faced: {
      sun: 0.98,
      sunColor: 0xdd_e6_ff,
      sky: 0.4,
      skyColor: 0xc9_d6_ff,
      environment: 0.22,
    },
  },
};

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
  day: {
    backdrop: { top: 0xee_eb_e6, bottom: 0xfa_f8_f5 },
    sun: { azimuth: -50, color: 0xff_f4_e6, elevation: 46, intensity: 2.3 },
    sky: { color: 0xdc_e6_f6, ground: 0xff_f4_e8, intensity: 0.55 },
    environment: 0.42,
    exposure: 1,
    bloom: { strength: 0.35, radius: 0.2, threshold: 2.2 },
    faced: { sun: 1.02, sunColor: 0xff_ff_ff, sky: 0.36, skyColor: 0xff_ff_ff, environment: 0.3 },
  },
  golden: {
    backdrop: { top: 0xef_e4_d8, bottom: 0xfa_f4_ee },
    sun: { azimuth: -58, color: 0xff_cf_9a, elevation: 19, intensity: 2.2 },
    sky: { color: 0xbe_cf_ec, ground: 0xff_e6_cc, intensity: 0.42 },
    environment: 0.28,
    exposure: 1,
    bloom: { strength: 0.75, radius: 0.2, threshold: 2 },
    faced: { sun: 1.02, sunColor: 0xff_f6_ea, sky: 0.36, skyColor: 0xff_fa_f2, environment: 0.3 },
  },
  night: {
    backdrop: { top: 0x18_20_32, bottom: 0x2b_35_4e },
    sun: { azimuth: 40, color: 0xa8_be_ff, elevation: 40, intensity: 0.55 },
    sky: { color: 0x3a_4c_78, ground: 0x1c_22_31, intensity: 0.34 },
    environment: 0.07,
    exposure: 1,
    bloom: { strength: 1, radius: 0.32, threshold: 1.5 },
    // Moonlight from straight above: cool, and bright enough to read
    faced: { sun: 0.98, sunColor: 0xdd_e6_ff, sky: 0.4, skyColor: 0xc9_d6_ff, environment: 0.22 },
  },
};

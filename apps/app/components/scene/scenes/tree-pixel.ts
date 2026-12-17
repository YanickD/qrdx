import { buildPixelTree, PIXEL_ANGLED } from "./pixel-kit";
import type { SceneDefinition } from "./types";

/**
 * Pixel tree: a fir drawn in stacked pixels. Every module of the code is
 * one square pixel that stands on its own module at the height the tree
 * has there, so from above the pixels are the code and a picture of the
 * tree's crown (rings of boughs, a garland, a star, a present in each
 * finder eye), and at an angle they are the tree. Nothing moves but the
 * camera (see pixel-kit.ts).
 */
export const treePixel: SceneDefinition = {
  id: "tree-pixel",
  limits: { maxW: 1, maxH: 1 },
  angled: PIXEL_ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_f0_e0, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.6 },
  ground: 0xf7_f4_ee,
  snow: 0,
  hero: {
    calm: true,
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.6, skyFaced: 0.36 },
    bloom: { strength: 0, radius: 0.2, threshold: 9 },
    snowfall: 0,
  },
  build: (context) => buildPixelTree(context, "pixel"),
};

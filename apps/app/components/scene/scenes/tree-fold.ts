import { buildPixelTree, PIXEL_ANGLED } from "./pixel-kit";
import type { SceneDefinition } from "./types";

/**
 * Leaf tree: the same picture as the pixel tree, softer. Every module of
 * the crown is a pixel at the tree's height there with a leaf hinged at its
 * own middle: facing you the leaf lies flat inside its square; at an angle
 * it is lifted, larger and tipped outwards, so the pixels read as boughs.
 * No leaf ever leaves the square it stands over (see pixel-kit.ts).
 */
export const treeFold: SceneDefinition = {
  id: "tree-fold",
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
  build: (context) => buildPixelTree(context, "fold"),
};

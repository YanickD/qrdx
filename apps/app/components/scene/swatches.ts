import type { HeroId } from "./catalog";

/**
 * Three display colours per palette for the editor's swatches (a dark top,
 * a light floor, an accent), and a frame colour for the no-WebGL fallback.
 * The scenes' own palettes live in scenes/village.ts and scenes/cake.ts.
 */
export const SWATCHES: Record<HeroId, Record<string, [string, string, string]>> = {
  village: {
    mixed: ["#3a485e", "#f3efe7", "#b02a30"],
    slate: ["#34425e", "#f3efe7", "#2c4a6e"],
    terracotta: ["#5e2b22", "#f1e2c4", "#9c3a1f"],
    forest: ["#1f3a2c", "#f3efe7", "#a82a2a"],
    midnight: ["#1c2540", "#e6ecf4", "#2f3f7a"],
    heather: ["#3a2440", "#f1e0ea", "#7c2f6a"],
  },
  cake: {
    mixed: ["#3b2418", "#f7d6de", "#c0566a"],
    chocolate: ["#3b2418", "#f3e6d2", "#9a6a2a"],
    berry: ["#5a1424", "#f7d0da", "#b82a4a"],
    blueberry: ["#1f2550", "#dfdcf4", "#3a4a9a"],
    pistachio: ["#1f3a22", "#dceed6", "#4a7a3a"],
    noir: ["#1e1b1c", "#f3eee2", "#b08a3a"],
  },
};

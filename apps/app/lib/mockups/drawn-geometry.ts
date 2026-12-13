// Written by scripts/mockups/drawn-scenes.ts (the drawn scenes' print faces,
// in their pictures' pixels): run it again rather than editing this by hand.

import type { PrintArea } from "./placement";

export const DRAWN_GEOMETRY = {
  "table-tent-drawing": {
    width: 1536,
    height: 1024,
    area: {
      corners: [
        [531.2, 72.3],
        [862.7, 156.2],
        [810.3, 611.5],
        [478.8, 527.6],
      ],
      widthMm: 105,
      heightMm: 130,
    },
  },
  "poster-drawing": {
    width: 1536,
    height: 1024,
    area: {
      corners: [
        [674, 142.7],
        [953, 213.2],
        [953, 654.4],
        [674, 584],
      ],
      widthMm: 420,
      heightMm: 594,
    },
  },
  "business-card-drawing": {
    width: 1536,
    height: 1024,
    area: {
      corners: [
        [475.3, 137.7],
        [954.9, 250.3],
        [917.6, 596.8],
        [438, 484.1],
      ],
      widthMm: 85,
      heightMm: 55,
    },
  },
} as const satisfies Record<
  string,
  { width: number; height: number; area: PrintArea }
>;

// The scenes "See it on…" puts a code into: each a photograph of a real thing
// with one flat blank area where a code is printed, the area's corners in the
// photo's own pixels, its real size, and the code's printed width and place
// on it. Names and alt texts are the `mockups.subjects` strings in
// messages/en.json, keyed by `subject`.
//
// The photos were made once by scripts/mockups/photo-scenes.ts (the art image
// model; no text, brands or faces). Their corners were refined from rough
// ones by scripts/mockups/corners.ts, and they're saved as
// public/images/mockups/photo/<id>.webp (cwebp -q 84 -m 6 -sharp_yuv) with a
// 384 px <id>-thumb.webp (-q 74).

import type { CodeSpot, PrintArea } from "./placement";

export const MOCKUP_SUBJECTS = ["tableTent", "poster", "businessCard"] as const;
export type MockupSubject = (typeof MOCKUP_SUBJECTS)[number];

export interface MockupScene {
  /** Unique; names the files. */
  id: string;
  subject: MockupSubject;
  /** The photo without a code, full size (what the download is made from). */
  src: string;
  /** A small copy for the scene strip. */
  thumb: string;
  /** The photo's size in pixels: the corners are in these. */
  width: number;
  height: number;
  area: PrintArea;
  code: CodeSpot;
}

/** Every photo is made at this size (photo-scenes.ts --size 1536x1024). */
export const SCENE_WIDTH = 1536;
export const SCENE_HEIGHT = 1024;

const photo = (
  id: string,
  subject: MockupSubject,
  area: PrintArea,
  code: CodeSpot,
): MockupScene => ({
  id,
  subject,
  src: `/images/mockups/photo/${id}.webp`,
  thumb: `/images/mockups/photo/${id}-thumb.webp`,
  width: SCENE_WIDTH,
  height: SCENE_HEIGHT,
  area,
  code,
});

export const MOCKUP_SCENES: readonly MockupScene[] = [
  photo(
    "table-tent",
    "tableTent",
    {
      corners: [
        [449.8, 214.5],
        [954.5, 207.1],
        [1025.1, 816.1],
        [507.6, 871.9],
      ],
      widthMm: 105,
      heightMm: 130,
    },
    { widthMm: 62 },
  ),
  photo(
    "poster",
    "poster",
    {
      // A2, the paper inside the frame.
      corners: [
        [358.5, 102.8],
        [728.7, 133.9],
        [728.8, 654.6],
        [358.2, 670.5],
      ],
      widthMm: 420,
      heightMm: 594,
    },
    { widthMm: 170 },
  ),
  photo(
    "business-card",
    "businessCard",
    {
      // 85 × 55 mm; the corners are where its edges meet past the rounding.
      corners: [
        [244.3, 352.5],
        [1230.1, 285.2],
        [1329.8, 740.7],
        [266.8, 828.1],
      ],
      widthMm: 85,
      heightMm: 55,
    },
    { widthMm: 24, center: [66, 27.5] },
  ),
];

export function sceneById(id: string): MockupScene | undefined {
  return MOCKUP_SCENES.find((scene) => scene.id === id);
}

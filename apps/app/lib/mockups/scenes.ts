// The scenes "See it on…" puts a code into: each one a picture of a real
// thing with one blank area where a code is printed, the area's corners in
// the picture's own pixels, its real size, and the code's printed width and
// place on it. Names and alt texts are the `mockups.subjects` strings in
// messages/en.json, keyed by `subject`.
//
// Photographs: made once by scripts/mockups/photo-scenes.ts (the art image
// model, no text, brands or faces), corners refined from rough ones by
// scripts/mockups/corners.ts, saved as public/images/mockups/photo/<id>.webp
// (cwebp -q 84 -m 6 -sharp_yuv) and <id>-thumb.webp (384 px, -q 74).
// Drawings: written by scripts/mockups/drawn-scenes.ts, which also writes
// their corners (./drawn-geometry.ts).

import { DRAWN_GEOMETRY } from "./drawn-geometry";
import type { CodeSpot, PrintArea } from "./placement";

export const MOCKUP_SUBJECTS = ["tableTent", "poster", "businessCard"] as const;
export type MockupSubject = (typeof MOCKUP_SUBJECTS)[number];

export type MockupKind = "photo" | "drawing";

export interface MockupScene {
  /** Unique; names the files. */
  id: string;
  subject: MockupSubject;
  kind: MockupKind;
  /** The picture without a code, full size (what the download is made from). */
  src: string;
  /** A small copy for the scene strip. */
  thumb: string;
  /** The picture's size in pixels: the corners are in these. */
  width: number;
  height: number;
  area: PrintArea;
  code: CodeSpot;
}

const photo = (
  id: string,
  subject: MockupSubject,
  area: PrintArea,
  code: CodeSpot,
): MockupScene => ({
  id,
  subject,
  kind: "photo",
  src: `/images/mockups/photo/${id}.webp`,
  thumb: `/images/mockups/photo/${id}-thumb.webp`,
  width: 1536,
  height: 1024,
  area,
  code,
});

const drawing = (
  id: keyof typeof DRAWN_GEOMETRY,
  subject: MockupSubject,
  code: CodeSpot,
): MockupScene => {
  const geometry = DRAWN_GEOMETRY[id];
  return {
    id,
    subject,
    kind: "drawing",
    src: `/images/mockups/drawn/${id}.svg`,
    thumb: `/images/mockups/drawn/${id}.svg`,
    width: geometry.width,
    height: geometry.height,
    area: geometry.area,
    code,
  };
};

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
  drawing("table-tent-drawing", "tableTent", { widthMm: 62 }),
  drawing("poster-drawing", "poster", { widthMm: 170 }),
  drawing("business-card-drawing", "businessCard", {
    widthMm: 24,
    center: [66, 27.5],
  }),
];

export function sceneById(id: string): MockupScene | undefined {
  return MOCKUP_SCENES.find((scene) => scene.id === id);
}

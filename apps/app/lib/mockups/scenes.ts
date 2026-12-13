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

export const MOCKUP_SUBJECTS = [
  "tableTent",
  "menu",
  "poster",
  "flyer",
  "businessCard",
  "productLabel",
  "shippingBox",
  "tee",
  "toteBag",
  "laptopSticker",
  "shopWindow",
  "sidewalkSign",
  "eventTicket",
  "weddingInvitation",
  "nameBadge",
  "coaster",
  "wifiCard",
  "postcard",
] as const;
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
    "menu",
    "menu",
    {
      // A4, portrait.
      corners: [
        [454, 98.4],
        [1159.9, 97.3],
        [1297.3, 934.1],
        [370.5, 934.2],
      ],
      widthMm: 210,
      heightMm: 297,
    },
    { widthMm: 40, center: [105, 245] },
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
    "flyer",
    "flyer",
    {
      // A5; the pin is near the top edge, so the code sits lower.
      corners: [
        [425.1, 76.1],
        [1024.5, 88.6],
        [1032.3, 924],
        [432, 957.9],
      ],
      widthMm: 148,
      heightMm: 210,
    },
    { widthMm: 60, center: [74, 125] },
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
  photo(
    "product-label",
    "productLabel",
    {
      // A square label on the box's front.
      corners: [
        [508.4, 262.1],
        [1030.1, 266.3],
        [1028.5, 788.5],
        [512.2, 778.2],
      ],
      widthMm: 80,
      heightMm: 80,
    },
    { widthMm: 56 },
  ),
  photo(
    "shipping-box",
    "shippingBox",
    {
      // A 4 × 6 in shipping label, long side across.
      corners: [
        [667.2, 229.5],
        [1049.9, 315.7],
        [980.5, 560.4],
        [576.7, 463.4],
      ],
      widthMm: 152,
      heightMm: 102,
    },
    { widthMm: 64 },
  ),
  photo(
    "tee",
    "tee",
    {
      // The chest print, seen from straight above.
      corners: [
        [627, 267.9],
        [935.9, 271.1],
        [934.8, 592.6],
        [626.8, 590.9],
      ],
      widthMm: 250,
      heightMm: 260,
    },
    { widthMm: 200 },
  ),
  photo(
    "tote-bag",
    "toteBag",
    {
      // The print on the front, seen straight on.
      corners: [
        [624.6, 499.5],
        [945.9, 499.8],
        [946.8, 835.3],
        [623.4, 835.9],
      ],
      widthMm: 240,
      heightMm: 250,
    },
    { widthMm: 190 },
  ),
  photo(
    "laptop-sticker",
    "laptopSticker",
    {
      // A 60 mm square sticker; the corners are where its edges meet past the rounding.
      corners: [
        [668.4, 381.1],
        [886.5, 421.9],
        [843.6, 620],
        [620.3, 573.9],
      ],
      widthMm: 60,
      heightMm: 60,
    },
    { widthMm: 50 },
  ),
  photo(
    "shop-window",
    "shopWindow",
    {
      // A vinyl decal on the glass.
      corners: [
        [647.9, 223.4],
        [1074.3, 175.2],
        [1076.4, 776.3],
        [648.9, 734.7],
      ],
      widthMm: 500,
      heightMm: 600,
    },
    { widthMm: 400 },
  ),
  photo(
    "sidewalk-sign",
    "sidewalkSign",
    {
      // The poster panel in the frame.
      corners: [
        [424.5, 174.3],
        [770.9, 174.4],
        [740, 776.8],
        [376.9, 756.7],
      ],
      widthMm: 500,
      heightMm: 830,
    },
    { widthMm: 300, center: [250, 400] },
  ),
  photo(
    "event-ticket",
    "eventTicket",
    {
      // The code goes on the stub, right of the perforation (about 166 mm in).
      corners: [
        [210.2, 390.8],
        [1244.6, 289.2],
        [1344.7, 659],
        [244.8, 749.7],
      ],
      widthMm: 210,
      heightMm: 74,
    },
    { widthMm: 34, center: [188, 37] },
  ),
  photo(
    "wedding-invitation",
    "weddingInvitation",
    {
      // A 7 × 5 in card, long side across.
      corners: [
        [405.3, 316],
        [1187.7, 230.6],
        [1282.8, 755.3],
        [457.8, 846.8],
      ],
      widthMm: 178,
      heightMm: 127,
    },
    { widthMm: 32, center: [89, 100] },
  ),
  photo(
    "name-badge",
    "nameBadge",
    {
      // The card inside the sleeve.
      corners: [
        [409.8, 400.2],
        [1081.3, 282],
        [1207, 707.8],
        [477, 849.6],
      ],
      widthMm: 100,
      heightMm: 70,
    },
    { widthMm: 40, center: [72, 38] },
  ),
  photo(
    "coaster",
    "coaster",
    {
      // Its top face; the corners are where its edges meet past the rounding.
      corners: [
        [315.4, 425.8],
        [833.8, 402.5],
        [908.9, 741.8],
        [279.3, 784.9],
      ],
      widthMm: 95,
      heightMm: 95,
    },
    { widthMm: 64 },
  ),
  photo(
    "wifi-card",
    "wifiCard",
    {
      // A7; the holder covers the bottom 7 mm in the middle, so the code sits higher.
      corners: [
        [713.3, 388.4],
        [1181.5, 388.3],
        [1183.4, 737],
        [713.8, 747.4],
      ],
      widthMm: 105,
      heightMm: 74,
    },
    { widthMm: 46, center: [52.5, 34] },
  ),
  photo(
    "postcard",
    "postcard",
    {
      // The right half, where the address side has room.
      corners: [
        [328.2, 314.2],
        [1236.3, 268.4],
        [1317.7, 830.4],
        [319.4, 881.5],
      ],
      widthMm: 148,
      heightMm: 105,
    },
    { widthMm: 44, center: [116, 52.5] },
  ),
];

export function sceneById(id: string): MockupScene | undefined {
  return MOCKUP_SCENES.find((scene) => scene.id === id);
}

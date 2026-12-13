/**
 * Writes the drawn "See it on…" scenes: isometric drawings in the house's
 * figure style (the anatomy kit, ./iso-kit.ts, light palette), each a real
 * thing on a bench plinth with one blank face where the code is printed.
 * Every scene is 1536 × 1024 like the photographs, so the view treats both the
 * same. The print face's corners come straight from the geometry (an
 * isometric view keeps planes parallel, so the face is an exact
 * parallelogram) and go to lib/mockups/drawn-geometry.ts with the face's real
 * size; the drawings go to public/images/mockups/drawn/<id>.svg.
 *
 * The SVGs carry their own styles with the kit's colour variables written out
 * as colours, so they draw the same in an <img>, on a canvas and in librsvg.
 *
 * Run from apps/app: bun x tsx scripts/mockups/drawn-scenes.ts
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as k from "./iso-kit";

const WIDTH = 1536;
const HEIGHT = 1024;
/** Lines are drawn in the picture's own units (no non-scaling strokes). */
const LINE = 1.25;

type P3 = k.Point3;
type Quad = [k.Flat, k.Flat, k.Flat, k.Flat];

interface DrawnScene {
  id: string;
  body: string[];
  /** The print face's corners, as the surface reads: top left, top right, bottom right, bottom left. */
  face: [P3, P3, P3, P3];
  widthMm: number;
  heightMm: number;
  projection: k.Projection;
  label: string;
}

const S = k.solidSvg;
const L = k.lineSvg;
const dots = (points: k.Flat[], tone: k.Tone = "mid", size = 1.5) =>
  k.dotsSvg(points, { size, tone });
const path = (points: P3[], P: k.Projection, closed = true) =>
  k.pathOf(
    points.map((point) => k.iso(point, P)),
    closed,
  );
/** A flat face anywhere (tilted panels), filled with one of the kit's tones. */
const face = (
  points: P3[],
  P: k.Projection,
  fill: "top" | "lit" | 0 | 1 | 2 | 3,
  tone: k.LineTone = "hi",
) => {
  const d = path(points, P);
  const fillClass =
    fill === "top"
      ? 'class="iso-top"'
      : fill === "lit"
        ? 'class="mk-lit"'
        : `class="iso-shade" data-shade="${fill}"`;
  return `<path ${fillClass} d="${d}"/>${L(d, { tone })}`;
};

/** The bench every scene stands on: plate on feet, groove, screws, a ruler strip and a label plate. */
function plinth(
  plan: k.Plan,
  P: k.Projection,
  { height = 18, foot = 7 }: { height?: number; foot?: number } = {},
) {
  const z0 = -height - foot;
  const out = [`<path class="iso-halo" d="${k.haloOf(plan, z0, height, P)}"/>`];
  const feet = k
    .corners(plan, 30)
    .sort(
      (a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P),
    );
  for (const [x, y] of feet) {
    out.push(S(k.cylinder(x, y, 11, z0, 2.4, P, 32), { tone: "lo" }));
    out.push(
      S(k.cylinder(x, y, 8.4, z0 + 2.4, foot - 2.4, P, 32), { tone: "mid" }),
    );
  }
  out.push(S(k.slabOf(plan, -height, height, P, 8, 2.2), { tone: "mid" }));
  out.push(L(k.sideSeam(plan, -height + 5, P), { tone: "faint" }));
  out.push(L(k.planOutline(k.insetPlan(plan, 8), 0, P), { tone: "lo" }));
  const screws = k.corners(plan, 16);
  out.push(
    L(screws.map(([x, y]) => k.ring(x, y, 3.4, 0, P, 20)).join(""), {
      tone: "lo",
    }),
  );
  out.push(
    dots(
      screws.map(([x, y]) => k.iso([x, y, 0], P)),
      "mid",
      1.1,
    ),
  );
  // A ruler strip along the front edge, ticks every 5 with a major every 5th.
  const strip = {
    x: plan.x + 40,
    y: plan.y + plan.d - 22,
    w: plan.w - 80,
    d: 10,
    r: 1.5,
  };
  out.push(S(k.slabOf(strip, 0, 0.8, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(
    strip.x + 5,
    strip.x + strip.w - 5,
    5,
    5,
    strip.y + 1,
    0.8,
    [3, 5.5],
    P,
  );
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  return out.join("");
}

/** A small engraved label plate with three rule lines (stand-ins for text). */
function labelPlate(x: number, y: number, P: k.Projection) {
  const plate = { x, y, w: 46, d: 18, r: 1.5 };
  const out = [S(k.slabOf(plate, 0, 1.4, P, 3, 0.4), { tone: "mid" })];
  for (const [i, w] of [30, 22, 26].entries()) {
    out.push(
      L(
        k.lineOnTop([x + 6, y + 5 + i * 4], [x + 6 + w, y + 5 + i * 4], 1.4, P),
        {
          tone: i === 0 ? "mid" : "lo",
          free: true,
        },
      ),
    );
  }
  out.push(
    dots(
      [k.iso([x + 3, y + 9, 1.4], P), k.iso([x + 43, y + 9, 1.4], P)],
      "mid",
      0.9,
    ),
  );
  return out.join("");
}

// ── Business card in a card stand ──────────────────────────────────────────

function businessCard(): DrawnScene {
  const plan = { x: -200, y: -130, w: 400, d: 250, r: 12 };
  // 85 × 55 mm at 2.2 units a millimetre, standing on its long edge in a
  // stand, leaning back 12 degrees.
  const cw = 187;
  const chh = 121;
  const lean = (12 * Math.PI) / 180;
  const cx0 = -120;
  const cx1 = cx0 + cw;
  const standY = 10;
  const slotZ = 14;
  const topY = standY - chh * Math.sin(lean);
  const topZ = slotZ + chh * Math.cos(lean);
  const P = k.fitProjection(
    [
      ...k.boxCorners(plan, -25, 0),
      [cx0, topY, topZ + 4],
      [cx1, topY, topZ + 4],
      [150, -80, 120],
    ],
    WIDTH,
    HEIGHT,
    { pad: 70, azimuth: 60, elevation: 24 },
  );
  const body = [
    plinth(plan, P),
    labelPlate(plan.x + plan.w - 90, plan.y + plan.d - 52, P),
  ];

  // A pen pot with three pens, back right.
  const pot: k.Plane = [130, -70];
  body.push(
    `<path class="iso-halo" d="${k.haloOf({ x: pot[0] - 30, y: pot[1] - 30, w: 60, d: 60, r: 30 }, 0, 4, P)}" style="filter:blur(8px)"/>`,
  );
  body.push(
    S(k.cylinder(pot[0], pot[1], 30, 0, 5, P, 48, 0.8), { tone: "mid" }),
  );
  body.push(
    S(k.cylinder(pot[0], pot[1], 27, 5, 76, P, 48, 0.8), { tone: "mid" }),
  );
  body.push(L(k.knurl(pot[0], pot[1], 27, 12, 24, 40, P), { tone: "faint" }));
  body.push(
    L(
      k.sideArc(pot[0], pot[1], 27, 24, P, 32) +
        k.sideArc(pot[0], pot[1], 27, 12, P, 32),
      { tone: "lo" },
    ),
  );
  body.push(L(k.ring(pot[0], pot[1], 23, 81, P, 40), { tone: "lo" }));
  const pens: [number, number, number][] = [
    [-8, -7, 128],
    [9, -3, 118],
    [-2, 10, 110],
  ];
  const [vx, vy] = k.towardViewer(P);
  for (const [dx, dy, top] of pens.sort(
    (a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P),
  )) {
    const [x, y] = [pot[0] + dx, pot[1] + dy];
    body.push(
      S(k.cylinder(x, y, 3.8, 81, top - 81 - 13, P, 20), {
        tone: "mid",
        crease: "none",
      }),
    );
    body.push(
      S(k.cylinder(x, y, 4.2, top - 13, 11, P, 20, 0.4), { tone: "mid" }),
    );
    body.push(S(k.cylinder(x, y, 2, top - 2, 2, P, 16), { tone: "mid" }));
    // The cap's clip, a thin bar down the side facing the viewer.
    const cx = x + vx * 4.5;
    const cy = y + vy * 4.5;
    body.push(
      L(k.segment([cx, cy, top - 4], [cx, cy, top - 22], P), { tone: "mid" }),
    );
    body.push(dots([k.iso([cx, cy, top - 22], P)], "mid", 1));
  }

  // Spare cards lying in a stack, back left: one seam a card.
  const stack = { x: -175, y: -110, w: 121, d: 187, r: 6 };
  body.push(
    `<path class="iso-halo" d="${k.haloOf(stack, 0, 10, P)}" style="filter:blur(8px)"/>`,
  );
  body.push(S(k.slabOf(stack, 0, 10, P, 8, 0.6), { tone: "mid" }));
  body.push(
    L([1.7, 3.4, 5.1, 6.8, 8.5].map((z) => k.sideSeam(stack, z, P)).join(""), {
      tone: "faint",
    }),
  );

  // The stand: a heavy block with a slot the card sits in.
  const stand = { x: cx0 - 18, y: standY - 22, w: cw + 36, d: 44, r: 4 };
  body.push(`<path class="iso-halo" d="${k.haloOf(stand, 0, slotZ, P)}"/>`);
  body.push(S(k.slabOf(stand, 0, slotZ, P, 6, 1.2), { tone: "mid" }));
  body.push(L(k.sideSeam(stand, 4, P, 6), { tone: "faint" }));
  body.push(
    dots(
      [
        k.iso([stand.x + 8, standY + 14, slotZ], P),
        k.iso([stand.x + stand.w - 8, standY + 14, slotZ], P),
      ],
      "mid",
      1.1,
    ),
  );
  // The slot, a dark groove across the top behind the card.
  body.push(
    face(
      [
        [cx0 - 6, standY - 3, slotZ],
        [cx1 + 6, standY - 3, slotZ],
        [cx1 + 6, standY + 3, slotZ],
        [cx0 - 6, standY + 3, slotZ],
      ],
      P,
      0,
      "lo",
    ),
  );

  // The card: the lit part.
  const faceCorners: [P3, P3, P3, P3] = [
    [cx0, topY, topZ],
    [cx1, topY, topZ],
    [cx1, standY, slotZ],
    [cx0, standY, slotZ],
  ];
  // Its thickness shows along the top and the open end.
  body.push(
    face(
      [
        [cx0, topY, topZ],
        [cx1, topY, topZ],
        [cx1, topY - 1.6, topZ - 0.4],
        [cx0, topY - 1.6, topZ - 0.4],
      ],
      P,
      "top",
      "hi",
    ),
  );
  body.push(
    face(
      [
        [cx1, topY, topZ],
        [cx1, standY, slotZ],
        [cx1, standY - 1.6, slotZ],
        [cx1, topY - 1.6, topZ - 0.4],
      ],
      P,
      2,
      "hi",
    ),
  );
  body.push(face(faceCorners, P, "lit", "lit"));
  // The stand's front lip, in front of the card's foot.
  body.push(
    S(
      k.slabOf(
        { x: cx0 - 10, y: standY + 3, w: cw + 20, d: 6, r: 1.5 },
        slotZ,
        5,
        P,
        3,
        0.4,
      ),
      { tone: "mid" },
    ),
  );

  return {
    id: "business-card-drawing",
    body,
    face: faceCorners,
    widthMm: 85,
    heightMm: 55,
    projection: P,
    label:
      "A drawing of a business card standing in a card stand, beside a stack of cards and a pen pot",
  };
}

// ── Table tent on a café table ─────────────────────────────────────────────

function tableTent(): DrawnScene {
  const R = 200;
  const topZ = 0;
  const topH = 16;
  const baseZ = -70;
  // 105 × 130 mm panels at 1.6 units a millimetre.
  const w = 168;
  const x0 = -120;
  const x1 = x0 + w;
  const yRidge = 0;
  const spread = 46;
  const height = Math.sqrt(208 ** 2 - spread ** 2);
  const yFront = yRidge + spread;
  const yBack = yRidge - spread;
  const zRidge = topZ + height;
  const P = k.fitProjection(
    [
      [-R, -R, baseZ],
      [R, R, baseZ],
      [R, -R, topZ],
      [-R, R, topZ],
      [x0, yRidge, zRidge + 6],
      [x1, yRidge, zRidge + 6],
    ],
    WIDTH,
    HEIGHT,
    { pad: 60, azimuth: 60, elevation: 26 },
  );
  const body: string[] = [];
  // Base, column and top.
  body.push(
    `<path class="iso-halo" d="${k.haloOf({ x: -110, y: -110, w: 220, d: 220, r: 110 }, baseZ, 4, P)}"/>`,
  );
  body.push(S(k.cylinder(0, 0, 110, baseZ, 8, P, 72, 1.2), { tone: "mid" }));
  body.push(L(k.sideArc(0, 0, 110, baseZ + 3, P, 64), { tone: "faint" }));
  body.push(S(k.cylinder(0, 0, 64, baseZ + 8, 6, P, 64, 1), { tone: "mid" }));
  body.push(
    dots(
      [0, 1, 2, 3].map((i) => {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        return k.iso([Math.cos(a) * 92, Math.sin(a) * 92, baseZ + 8], P);
      }),
      "mid",
      1.2,
    ),
  );
  body.push(
    S(k.cylinder(0, 0, 18, baseZ + 14, -topH - baseZ - 14 - 10, P, 40), {
      tone: "mid",
      crease: "none",
    }),
  );
  body.push(
    S(k.cylinder(0, 0, 44, -topH - 10, 10, P, 48, 0.8), { tone: "mid" }),
  );
  body.push(S(k.cylinder(0, 0, R, -topH, topH, P, 120, 2), { tone: "mid" }));
  body.push(L(k.sideArc(0, 0, R, -topH + 5, P, 96), { tone: "faint" }));
  body.push(L(k.ring(0, 0, R - 10, topZ, P, 120), { tone: "lo" }));
  // Grain: long chords that run edge to edge of the inner ring.
  const grain: string[] = [];
  for (const [y, from, to] of [
    [-140, -0.9, 0.85],
    [-80, -0.95, 0.7],
    [-15, -0.8, 0.95],
    [55, -0.97, 0.9],
    [120, -0.85, 0.8],
  ]) {
    const half = Math.sqrt((R - 10) ** 2 - y ** 2);
    grain.push(k.lineOnTop([half * from, y], [half * to, y], topZ, P));
  }
  body.push(L(grain.join(""), { tone: "faint", free: true }));

  // Cup and saucer, right.
  const cup: k.Plane = [112, -60];
  body.push(
    `<path class="iso-halo" d="${k.haloOf({ x: cup[0] - 42, y: cup[1] - 42, w: 84, d: 84, r: 42 }, topZ, 3, P)}" style="filter:blur(8px)"/>`,
  );
  body.push(
    S(k.cylinder(cup[0], cup[1], 42, topZ, 4, P, 64, 1), { tone: "mid" }),
  );
  body.push(L(k.ring(cup[0], cup[1], 30, topZ + 4, P, 56), { tone: "faint" }));
  const handle: P3 = [cup[0] + 31, cup[1] - 6, topZ + 22];
  body.push(L(k.sideRing(handle, 9, "x", P, 28), { tone: "mid" }));
  body.push(L(k.sideRing(handle, 5.5, "x", P, 28), { tone: "lo" }));
  body.push(
    S(k.cylinder(cup[0], cup[1], 18, topZ + 4, 4, P, 48), { tone: "mid" }),
  );
  body.push(
    S(k.cylinder(cup[0], cup[1], 25, topZ + 8, 30, P, 56, 1), { tone: "mid" }),
  );
  body.push(
    L(k.sideArc(cup[0], cup[1], 25, topZ + 33, P, 40), { tone: "faint" }),
  );
  body.push(
    `<path class="iso-shade" data-shade="0" d="${k.ring(cup[0], cup[1], 21.5, topZ + 35, P, 56)}"/>`,
  );
  body.push(L(k.ring(cup[0], cup[1], 21.5, topZ + 35, P, 56), { tone: "lo" }));
  // A spoon on the saucer.
  body.push(
    S(
      k.slabOf(
        { x: cup[0] - 40, y: cup[1] + 18, w: 24, d: 3.5, r: 1.7 },
        topZ + 4,
        1.2,
        P,
        3,
      ),
      { tone: "mid" },
    ),
  );
  body.push(
    S(
      k.slabOf(
        { x: cup[0] - 50, y: cup[1] + 15.5, w: 12, d: 8.5, r: 4.2 },
        topZ + 4,
        1.6,
        P,
        6,
      ),
      { tone: "mid" },
    ),
  );

  // The table tent: an A-frame of card. The back panel's inside shows
  // through the open end; the front panel is the lit part.
  body.push(
    `<path class="iso-halo" d="${k.haloOf({ x: x0 - 4, y: yBack, w: w + 8, d: spread * 2, r: 4 }, topZ, 2, P)}" style="filter:blur(10px)"/>`,
  );
  body.push(
    face(
      [
        [x0, yRidge, zRidge],
        [x1, yRidge, zRidge],
        [x1, yBack, topZ],
        [x0, yBack, topZ],
      ],
      P,
      1,
      "mid",
    ),
  );
  const faceCorners: [P3, P3, P3, P3] = [
    [x0, yRidge, zRidge],
    [x1, yRidge, zRidge],
    [x1, yFront, topZ],
    [x0, yFront, topZ],
  ];
  body.push(face(faceCorners, P, "lit", "lit"));
  // The fold along the ridge.
  body.push(
    L(
      k.segment(
        [x0, yRidge - 0.8, zRidge + 0.6],
        [x1, yRidge - 0.8, zRidge + 0.6],
        P,
      ),
      { tone: "hi" },
    ),
  );

  return {
    id: "table-tent-drawing",
    body,
    face: faceCorners,
    widthMm: 105,
    heightMm: 130,
    projection: P,
    label:
      "A drawing of a folded table tent card on a round café table beside a cup and saucer",
  };
}

// ── Poster on a wall section ───────────────────────────────────────────────

function poster(): DrawnScene {
  const floor = { x: -210, y: -60, w: 420, d: 200, r: 8 };
  const wallFront = -38;
  const wallTop = 430;
  // A2 at 0.5 units a millimetre, 8 units of frame around it.
  const pw = 210;
  const ph = 297;
  const fx0 = -120;
  const fz0 = 104;
  const P = k.fitProjection(
    [...k.boxCorners(floor, -22, 0), [-210, -60, wallTop], [210, -60, wallTop]],
    WIDTH,
    HEIGHT,
    { pad: 56, azimuth: 56, elevation: 22 },
  );
  const body = [plinth(floor, P, { height: 16, foot: 6 })];

  // Floor tiles: lines edge to edge inside the groove.
  const inner = k.insetPlan(floor, 8);
  const tiles: string[] = [];
  for (let x = inner.x + 50; x < inner.x + inner.w; x += 50) {
    tiles.push(k.lineOnTop([x, wallFront + 4], [x, inner.y + inner.d], 0, P));
  }
  for (let y = wallFront + 54; y < inner.y + inner.d; y += 50) {
    tiles.push(k.lineOnTop([inner.x, y], [inner.x + inner.w, y], 0, P));
  }
  body.push(L(tiles.join(""), { tone: "faint" }));

  // The wall, cut as a section, with a skirting board.
  const wall = { x: -202, y: -60, w: 404, d: 22, r: 0 };
  body.push(S(k.slabOf(wall, 0, wallTop, P, 2, 0.8), { tone: "mid" }));
  body.push(
    L(k.planOutline(k.insetPlan(wall, 3), wallTop, P, 2), { tone: "faint" }),
  );
  body.push(
    S(
      k.slabOf({ x: -202, y: wallFront, w: 404, d: 4, r: 0 }, 0, 16, P, 2, 0.4),
      { tone: "mid" },
    ),
  );
  body.push(
    L(k.segment([-202, wallFront + 4, 12], [202, wallFront + 4, 12], P), {
      tone: "faint",
    }),
  );
  // A light switch plate beside the poster.
  const sw = { x: 140, y: wallFront, w: 22, d: 2, r: 1 };
  body.push(S(k.slabOf(sw, 150, 34, P, 3, 0.4), { tone: "mid" }));
  body.push(
    S(k.slabOf({ x: 147, y: wallFront + 2, w: 8, d: 3, r: 1 }, 160, 14, P, 3), {
      tone: "mid",
    }),
  );
  body.push(
    dots(
      [
        k.iso([151, wallFront + 2, 154], P),
        k.iso([151, wallFront + 2, 180], P),
      ],
      "mid",
      0.9,
    ),
  );

  // The frame and the paper, a little inside the frame's face, lit.
  const frame = { x: fx0 - 8, y: wallFront, w: pw + 16, d: 5, r: 0 };
  body.push(
    `<path class="iso-halo" d="${k.pathOf(
      [
        [fx0 - 8, wallFront, fz0 - 14],
        [fx0 + pw + 8, wallFront, fz0 - 14],
        [fx0 + pw + 8, wallFront, fz0 + ph + 4],
        [fx0 - 8, wallFront, fz0 + ph + 4],
      ].map((p) => k.iso(p as P3, P)),
      true,
    )}" style="filter:blur(9px);opacity:.22"/>`,
  );
  body.push(S(k.slabOf(frame, fz0 - 8, ph + 16, P, 2, 0.5), { tone: "hi" }));
  const paperY = wallFront + 5;
  const faceCorners: [P3, P3, P3, P3] = [
    [fx0, paperY, fz0 + ph],
    [fx0 + pw, paperY, fz0 + ph],
    [fx0 + pw, paperY, fz0],
    [fx0, paperY, fz0],
  ];
  body.push(face(faceCorners, P, "lit", "lit"));
  // A picture light above it: a wall plate, an arm and a bar.
  const lampX = fx0 + pw / 2;
  const lampZ = fz0 + ph + 20;
  body.push(
    S(
      k.slabOf(
        { x: lampX - 10, y: wallFront, w: 20, d: 3, r: 1 },
        lampZ,
        14,
        P,
        3,
        0.4,
      ),
      { tone: "mid" },
    ),
  );
  body.push(
    S(
      k.slabOf(
        { x: lampX - 2.5, y: wallFront + 3, w: 5, d: 26, r: 1.5 },
        lampZ + 6,
        4,
        P,
        3,
      ),
      { tone: "mid" },
    ),
  );
  body.push(
    S(
      k.slabOf(
        { x: lampX - 62, y: wallFront + 26, w: 124, d: 10, r: 4 },
        lampZ,
        9,
        P,
        6,
        0.6,
      ),
      { tone: "mid" },
    ),
  );
  body.push(
    dots(
      [
        k.iso([lampX - 6, wallFront + 3, lampZ + 5], P),
        k.iso([lampX + 6, wallFront + 3, lampZ + 5], P),
      ],
      "mid",
      1,
    ),
  );

  // A low bench in front of the wall, under the poster.
  const seat = { x: -170, y: 30, w: 280, d: 52, r: 3 };
  const seatZ = 52;
  body.push(
    `<path class="iso-halo" d="${k.haloOf(seat, 0, 2, P)}" style="filter:blur(12px);opacity:.25"/>`,
  );
  for (const lx of [seat.x + 18, seat.x + seat.w - 28]) {
    body.push(
      S(
        k.slabOf(
          { x: lx, y: seat.y + 6, w: 10, d: 40, r: 1 },
          0,
          seatZ,
          P,
          2,
          0.4,
        ),
        { tone: "mid" },
      ),
    );
  }
  body.push(
    S(
      k.slabOf(
        { x: seat.x + 28, y: seat.y + 23, w: seat.w - 56, d: 6, r: 1 },
        16,
        7,
        P,
        2,
        0.4,
      ),
      { tone: "mid" },
    ),
  );
  body.push(S(k.slabOf(seat, seatZ, 11, P, 4, 1), { tone: "mid" }));
  body.push(
    L(
      [seat.y + 18, seat.y + 35]
        .map((y) =>
          k.lineOnTop([seat.x + 2, y], [seat.x + seat.w - 2, y], seatZ + 11, P),
        )
        .join(""),
      { tone: "faint" },
    ),
  );
  body.push(
    dots(
      [seat.x + 23, seat.x + seat.w - 23].flatMap((x) => [
        k.iso([x, seat.y + 9, seatZ + 11], P),
        k.iso([x, seat.y + 43, seatZ + 11], P),
      ]),
      "mid",
      1,
    ),
  );

  // A tall vase at the right.
  const vase: k.Plane = [160, 70];
  body.push(
    `<path class="iso-halo" d="${k.haloOf({ x: vase[0] - 26, y: vase[1] - 26, w: 52, d: 52, r: 26 }, 0, 2, P)}" style="filter:blur(8px)"/>`,
  );
  body.push(S(k.cylinder(vase[0], vase[1], 22, 0, 4, P, 40), { tone: "mid" }));
  body.push(
    S(k.cylinder(vase[0], vase[1], 26, 4, 96, P, 48, 1), { tone: "mid" }),
  );
  body.push(
    L([20, 84].map((z) => k.sideArc(vase[0], vase[1], 26, z, P, 32)).join(""), {
      tone: "faint",
    }),
  );
  body.push(
    `<path class="iso-shade" data-shade="0" d="${k.ring(vase[0], vase[1], 21, 100, P, 48)}"/>`,
  );
  body.push(L(k.ring(vase[0], vase[1], 21, 100, P, 48), { tone: "lo" }));

  return {
    id: "poster-drawing",
    body,
    face: faceCorners,
    widthMm: 420,
    heightMm: 594,
    projection: P,
    label:
      "A drawing of a framed poster on a wall above a low bench, with a picture light and a vase",
  };
}

// ── Styles: the kit's light palette, written out ───────────────────────────

function lightStyles() {
  const css = k.ISO_CSS;
  const vars = new Map<string, string>();
  const take = (block: string) => {
    for (const [, name, value] of block.matchAll(/--([\w-]+):([^;}]+)/g)) {
      vars.set(name, value.trim());
    }
  };
  take(css.match(/\.iso\{([^}]*)\}/)?.[1] ?? "");
  take(css.match(/\.iso\[data-theme="light"\]\{([^}]*)\}/)?.[1] ?? "");
  vars.set("anatomy-weight", `${LINE}px`);
  const rules = css
    .replace(/\.iso\{[^}]*\}/, "")
    .replace(/\.iso\[data-theme="light"\]\{[^}]*\}/, "")
    // Lines scale with the picture.
    .replace(
      /\.iso-svg path,\.iso-svg circle\{vector-effect:non-scaling-stroke\}/,
      "",
    )
    .replace(/var\(--([\w-]+)\)/g, (_, name: string) => {
      const value = vars.get(name);
      if (!value) throw new Error(`no value for --${name}`);
      return value;
    })
    .replace(/filter:blur\(9px\)/, "filter:blur(14px)")
    .replace(/translateY\(3px\)/, "translateY(5px)");
  // Only the drawing's parts: no card, legend, plate or animation rules.
  const kept = rules
    .split("\n")
    .filter((line) =>
      /^\.(iso-(fill|shade|top|solid|halo|line|dots)|tb-)/.test(line),
    )
    .join("");
  return `${kept}.mk-lit{fill:#ffffff;stroke:none}.iso-dots circle{fill:${vars.get("anatomy-dot")}}`;
}

function render(scene: DrawnScene) {
  const style = lightStyles();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${scene.label}"><style>${style}</style><rect width="${WIDTH}" height="${HEIGHT}" fill="#fbfbfa"/>${scene.body.join("")}</svg>\n`;
}

const round = (n: number) => Math.round(n * 10) / 10;

const scenes = [tableTent(), poster(), businessCard()];
const outDir = join(import.meta.dirname, "../../public/images/mockups/drawn");
mkdirSync(outDir, { recursive: true });
const geometry: string[] = [];
for (const scene of scenes) {
  const file = join(outDir, `${scene.id}.svg`);
  writeFileSync(file, render(scene));
  const corners = scene.face.map((point) =>
    k.iso(point, scene.projection).map(round),
  ) as Quad;
  geometry.push(
    `  "${scene.id}": {\n    width: ${WIDTH},\n    height: ${HEIGHT},\n    area: {\n      corners: ${JSON.stringify(corners).replace(/\],\[/g, "], [")},\n      widthMm: ${scene.widthMm},\n      heightMm: ${scene.heightMm},\n    },\n  },`,
  );
  console.log(`${file}: corners ${JSON.stringify(corners)}`);
}
writeFileSync(
  join(import.meta.dirname, "../../lib/mockups/drawn-geometry.ts"),
  `// Written by scripts/mockups/drawn-scenes.ts (the drawn scenes' print faces,\n// in their pictures' pixels): run it again rather than editing this by hand.\n\nimport type { PrintArea } from "./placement";\n\nexport const DRAWN_GEOMETRY = {\n${geometry.join("\n")}\n} as const satisfies Record<\n  string,\n  { width: number; height: number; area: PrintArea }\n>;\n`,
);

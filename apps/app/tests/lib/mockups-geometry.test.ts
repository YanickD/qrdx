// "See it on…" geometry (lib/mockups): the square-to-quad map the code is
// warped by, where a code lands on a scene's area, the printed size and scan
// distance a scene implies (in the Print-ready tab's units), and how many
// modules an AI art image is across.
import { getQRModuleCount } from "qrdx";
import { describe, expect, it } from "vitest";
import { controlProps } from "@/lib/ai/art-image";
import { PAINT_MARGIN_MODULES, PICTURE_REGION } from "@/lib/ai/art-picture";
import {
  ART_CODE_QUIET_MODULES,
  ART_PAINT_MARGIN_MODULES,
  ART_PICTURE_SHARE,
  artMockupCode,
  artModulesAcross,
} from "@/lib/mockups/codes";
import {
  invert,
  isConvexQuad,
  multiply,
  type Point,
  project,
  type Quad,
  quadBounds,
  rectToQuad,
  scaleQuad,
  squareToQuad,
} from "@/lib/mockups/homography";
import { placeCode, printedSize, sizeReadout } from "@/lib/mockups/placement";
import { MIN_MODULE_MM, scanDistanceForModule } from "@/lib/print-size";

const near = (a: Point, b: Point, digits = 6) => {
  expect(a[0]).toBeCloseTo(b[0], digits);
  expect(a[1]).toBeCloseTo(b[1], digits);
};

// A card seen in perspective: no two edges parallel.
const CARD: Quad = [
  [244.3, 352.5],
  [1230.1, 285.2],
  [1329.8, 740.7],
  [266.8, 828.1],
];

describe("squareToQuad", () => {
  it("sends the unit square's corners to the quad's, in order", () => {
    const m = squareToQuad(CARD);
    near(project(m, [0, 0]), CARD[0]);
    near(project(m, [1, 0]), CARD[1]);
    near(project(m, [1, 1]), CARD[2]);
    near(project(m, [0, 1]), CARD[3]);
  });

  it("keeps straight lines straight (the midpoint of an edge stays on it)", () => {
    const m = squareToQuad(CARD);
    const [x, y] = project(m, [0.5, 0]);
    const [ax, ay] = CARD[0];
    const [bx, by] = CARD[1];
    expect((bx - ax) * (y - ay) - (by - ay) * (x - ax)).toBeCloseTo(0, 6);
  });

  it("takes the affine path for a parallelogram", () => {
    const quad: Quad = [
      [10, 20],
      [110, 40],
      [130, 140],
      [30, 120],
    ];
    const m = squareToQuad(quad);
    expect(m[6]).toBeCloseTo(0, 12);
    expect(m[7]).toBeCloseTo(0, 12);
    near(project(m, [0.5, 0.5]), [70, 80]);
  });

  it("refuses corners that don't make a four-sided shape", () => {
    expect(() =>
      squareToQuad([
        [0, 0],
        [10, 0],
        [20, 0],
        [30, 0],
      ]),
    ).toThrow(RangeError);
  });

  it("is undone by its inverse", () => {
    const m = squareToQuad(CARD);
    const back = invert(m);
    near(project(back, project(m, [0.3, 0.7])), [0.3, 0.7]);
    const identity = multiply(back, m);
    near(project(identity, [0.25, 0.9]), [0.25, 0.9]);
  });

  it("maps a picture's pixels with rectToQuad", () => {
    const m = rectToQuad(1024, 512, CARD);
    near(project(m, [1024, 512]), CARD[2]);
    expect(() => rectToQuad(0, 10, CARD)).toThrow(RangeError);
  });
});

describe("quad helpers", () => {
  it("scales corners", () => {
    expect(scaleQuad(CARD, 2)[2]).toEqual([2659.6, 1481.4]);
  });

  it("bounds a quad inside the picture", () => {
    expect(quadBounds(CARD, 1300, 800)).toEqual({
      x0: 244,
      y0: 285,
      x1: 1300,
      y1: 800,
    });
  });

  it("tells convex quads from bow ties", () => {
    expect(isConvexQuad(CARD)).toBe(true);
    expect(isConvexQuad([CARD[0], CARD[2], CARD[1], CARD[3]])).toBe(false);
  });
});

describe("placeCode", () => {
  // An area 200 × 100 mm drawn 1 px per mm: placements read back in mm.
  const AREA = {
    corners: [
      [0, 0],
      [200, 0],
      [200, 100],
      [0, 100],
    ] as Quad,
    widthMm: 200,
    heightMm: 100,
  };

  it("centres the code at its printed width", () => {
    const placed = placeCode(AREA, { widthMm: 40 });
    expect(placed.widthMm).toBe(40);
    expect(placed.heightMm).toBe(40);
    near(placed.quad[0], [80, 30]);
    near(placed.quad[2], [120, 70]);
  });

  it("puts it at its centre and keeps it inside the area", () => {
    near(
      placeCode(AREA, { widthMm: 40, center: [150, 50] }).quad[0],
      [130, 30],
    );
    // Asked for past the corner: pushed back in.
    const clamped = placeCode(AREA, { widthMm: 40, center: [199, 1] });
    near(clamped.quad[1], [200, 0]);
  });

  it("shrinks a code that doesn't fit, keeping a frame's aspect", () => {
    const placed = placeCode(AREA, { widthMm: 150 }, 1.25);
    expect(placed.heightMm).toBeCloseTo(100);
    expect(placed.widthMm).toBeCloseTo(80);
  });

  it("follows the area's perspective", () => {
    const area = { corners: CARD, widthMm: 85, heightMm: 55 };
    const whole = placeCode(
      area,
      { widthMm: 85, center: [42.5, 27.5] },
      55 / 85,
    );
    near(whole.quad[0], CARD[0]);
    near(whole.quad[2], CARD[2]);
    expect(isConvexQuad(placeCode(area, { widthMm: 24 }).quad)).toBe(true);
  });

  it("refuses sizes that aren't positive", () => {
    expect(() => placeCode(AREA, { widthMm: 0 })).toThrow(RangeError);
    expect(() => placeCode(AREA, { widthMm: 10 }, 0)).toThrow(RangeError);
  });
});

describe("printedSize", () => {
  it("divides the width into modules and gives the scan distance", () => {
    const size = printedSize(62, 31);
    expect(size.moduleMm).toBe(2);
    expect(size.tooDense).toBe(false);
    expect(size.scanMm).toBe(scanDistanceForModule(2));
  });

  it("warns under the smallest module that prints, with no distance", () => {
    expect(printedSize(MIN_MODULE_MM * 41, 41).tooDense).toBe(false);
    const dense = printedSize(10, 41);
    expect(dense.tooDense).toBe(true);
    expect(dense.scanMm).toBeNull();
  });

  it("refuses sizes that aren't positive", () => {
    expect(() => printedSize(0, 21)).toThrow(RangeError);
    expect(() => printedSize(20, 0)).toThrow(RangeError);
  });
});

describe("sizeReadout", () => {
  it("reads cm, then m from a metre (the Print-ready tab's rounding)", () => {
    expect(sizeReadout(62, 474, "mm")).toEqual({
      width: 6.2,
      widthUnit: "cm",
      distance: 47,
      distanceUnit: "cm",
    });
    expect(sizeReadout(170, 1299, "mm")).toMatchObject({
      width: 17,
      distance: 1.3,
      distanceUnit: "m",
    });
  });

  it("reads inches, then feet from 24 in", () => {
    expect(sizeReadout(62, 474, "in")).toEqual({
      width: 2.4,
      widthUnit: "in",
      distance: 19,
      distanceUnit: "in",
    });
    expect(sizeReadout(170, 1299, "in")).toMatchObject({
      width: 6.7,
      distance: 4.3,
      distanceUnit: "ft",
    });
  });

  it("has no distance for a code too dense to scan", () => {
    expect(sizeReadout(10, null, "in")).toMatchObject({
      distance: null,
      distanceUnit: null,
    });
  });
});

describe("artModulesAcross", () => {
  it("matches the server's control code and picture geometry", () => {
    const control = controlProps("https://qrdx.dev/menu");
    expect(control.level).toBe("H");
    expect(control.margin).toBe(ART_CODE_QUIET_MODULES);
    expect(PICTURE_REGION.size).toBe(ART_PICTURE_SHARE);
    expect(PAINT_MARGIN_MODULES).toBe(ART_PAINT_MARGIN_MODULES);
  });

  it("counts the quiet zone in code mode and the picture around it in scene and photo modes", () => {
    const text = "https://qrdx.dev/menu";
    const symbol = getQRModuleCount({ value: text, level: "H", margin: 0 });
    expect(artModulesAcross(text, "code")).toBe(symbol + 12);
    expect(artModulesAcross(text, "scene")).toBeCloseTo((symbol + 4) / 0.64);
    expect(artModulesAcross(text, "photo")).toBe(
      artModulesAcross(text, "scene"),
    );
  });

  it("leaves the size out when the run didn't say its mode", () => {
    expect(artMockupCode("data:image/png;base64,", { text: "x" })).toEqual({
      source: "data:image/png;base64,",
      modulesAcross: undefined,
    });
  });
});

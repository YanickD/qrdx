/** biome-ignore-all lint/style/noMagicNumbers: projection geometry and shades */
// The code as an isometric 3D picture: each dark module a raised block on a
// base plate (or each light module, with the dark ones as pockets), in three
// tones of the code's own colours.
//
// It starts from the code's own SVG (toSVGString with part markers), so the
// body pattern, eye styles, colours and logo the engine draws all carry over.
// The tops of the blocks are the code's shapes mapped onto the raised plane
// (an affine map keeps curves exact). The side faces are the edges of those
// shapes whose outside faces the viewer, swept down to the plate, each in
// one of two shades: facing left or facing right. The logo lies flat on the
// plate. Everything is painted back to front (painter's order): the plate's
// sides, the plate, the logo, the blocks' sides from the farthest to the
// nearest, then every top. Every block has the same height, so no side face
// can cover a top, and a top can only cover the sides behind it.
//
// Scanning: the tops carry the code, and a decoder reads the picture as the
// code seen at an angle. The side faces hang into the light gaps in front of
// each block, so their shades are mixed most of the way toward the plate's
// colour (`ISOMETRIC_SIDE_MIX`), and the views and heights on offer are the
// ones zbar, jsQR and ZXing read (see `ISOMETRIC_VIEWS`).
import type { CornerEyePattern, QRProps } from "../types";
import { EYE_POSITIONS } from "../types/constants";
import { DEFAULT_BGCOLOR } from "./constants";
import { withQRSize } from "./download";
import { eyeShapeOf } from "./eye-shapes";
import { QR_PART_ATTRIBUTE } from "./part-markers";
import { getQRModuleCount } from "./print";
import { toSVGString } from "./svg";
import { getSolidColor } from "./utils/color";
import { fmt } from "./utils/fmt";
import { oklchToRgb, rgbToOklch } from "./utils/oklab";
import { toHex6 } from "./utils/paint";
import { parseColor, type RGBAColor } from "./utils/parse-color";
import { flattenSegments, type Point } from "./utils/polygon-clip";
import {
  applyMatrix,
  IDENTITY,
  type Matrix,
  multiply,
  parseSvgMarkup,
  parseTransform,
  type Segment,
  type SvgNode,
} from "./utils/svg-geometry";
import { type PaintState, SvgPainter } from "./utils/svg-painter";

// ── Options ────────────────────────────────────────────────────────────────

/**
 * Camera angles the picture can be drawn from: `azimuth` turns the code
 * about its centre (0 faces an edge toward the viewer, 45 a corner) and
 * `elevation` is how far above the plate the viewer looks from (90 would be
 * straight down). "front" (the default) faces the code's bottom edge from
 * 45 degrees up; "corner" looks at a corner from 52 degrees up. With the eye
 * frames redrawn where needed (`isometricRedrawsEyes`), every body pattern
 * and eye frame read in zbar and ZXing in both views (376 renders, 600 and
 * 1200 px); jsQR reads the front view and misses most corner views. True
 * isometric (a corner from 35.3 degrees up) isn't offered: zbar misses many
 * codes drawn at that angle, even with low blocks.
 */
export const ISOMETRIC_VIEWS = {
  front: { azimuth: 0, elevation: 45 },
  corner: { azimuth: 45, elevation: 52 },
} as const satisfies Record<string, { azimuth: number; elevation: number }>;

export type IsometricView = keyof typeof ISOMETRIC_VIEWS;

/**
 * Eye frames the 3D picture draws as they are: zbar read codes with these
 * at the corner view (circle and square bodies, 600 and 1200 px wide) and
 * missed most of the others there, the round, gear and pointed frames among
 * them (jsQR and ZXing read most of those), and missed gear eyes at some
 * sizes at the front view too. The picture draws every other frame as
 * `ISOMETRIC_EYE_FALLBACK`; the flat code is unchanged.
 */
export const ISOMETRIC_CORNER_EYES: readonly CornerEyePattern[] = [
  "square",
  "rounded",
  "diya",
  "extra-rounded",
  "cushion",
];

/** What the 3D picture draws an eye frame outside `ISOMETRIC_CORNER_EYES` as: a rounded square. */
export const ISOMETRIC_EYE_FALLBACK: CornerEyePattern = "rounded";

/** Whether the 3D picture draws any of the code's eye frames as `ISOMETRIC_EYE_FALLBACK`. */
export function isometricRedrawsEyes(props: QRProps): boolean {
  return EYE_POSITIONS.some(
    (position) =>
      !ISOMETRIC_CORNER_EYES.includes(eyeShapeOf(props, position).outer)
  );
}

/** The props with the eye frames the picture redraws set to the fallback. */
function withReadableEyes(props: QRProps): QRProps {
  if (!isometricRedrawsEyes(props)) {
    return props;
  }
  const eyeShapes: NonNullable<QRProps["eyeShapes"]> = {};
  for (const position of EYE_POSITIONS) {
    const { outer, inner } = eyeShapeOf(props, position);
    eyeShapes[position] = {
      outer: ISOMETRIC_CORNER_EYES.includes(outer)
        ? outer
        : ISOMETRIC_EYE_FALLBACK,
      inner,
    };
  }
  return { ...props, eyeShapes };
}

/** Which modules become raised blocks. */
export type IsometricRaise = "dark" | "light";

export interface IsometricOptions {
  /** Width of the picture in pixels; its height follows (default 1024). */
  size?: number;
  /** How high each block rises, in modules (default `ISOMETRIC_DEFAULTS.height`). */
  height?: number;
  /**
   * "dark" (default): the dark modules rise. "light": the light modules
   * and the quiet zone rise, and the dark modules are pockets in them.
   */
  raise?: IsometricRaise;
  /** The camera angle (default "front", see `ISOMETRIC_VIEWS`). */
  view?: IsometricView;
  /** Draws the code's background as a plate with sides (default true). */
  plate?: boolean;
  /** How thick the plate is, in modules (default 1). */
  plateDepth?: number;
  /** A colour behind the whole picture; without one it is transparent. */
  background?: string;
  /** Space around the drawing, in modules (default 1). */
  padding?: number;
}

/** What an option left out draws with. */
export const ISOMETRIC_DEFAULTS = {
  size: 1024,
  height: 0.35,
  raise: "dark",
  view: "front",
  plate: true,
  plateDepth: 1,
  padding: 1,
} as const satisfies Required<Omit<IsometricOptions, "background">>;

/**
 * Highest and lowest block heights the picture accepts, in modules. Above
 * half a module, the front view of a dot code with a logo stops reading.
 */
export const ISOMETRIC_HEIGHT_LIMITS = { min: 0.05, max: 0.5 } as const;

/**
 * How far each side face's colour is mixed from its block's colour toward
 * the colour of what it stands on (OKLab), for the faces that face left and
 * right. The faces hang over the light gaps between dark modules, so they
 * stay much nearer the gaps' colour than the tops.
 */
export const ISOMETRIC_SIDE_MIX = { left: 0.7, right: 0.85 } as const;

/**
 * The same for the walls inside the pockets when the light modules rise:
 * they sit inside the dark modules, so they lean further to the dark colour
 * (zbar missed a coloured code with a half-module height at 0.7 and 0.85).
 */
export const ISOMETRIC_POCKET_MIX = { left: 0.85, right: 0.93 } as const;

// ── Geometry helpers ───────────────────────────────────────────────────────

/** Units the code is laid out in per module (the source SVG's pixels). */
const UNIT = 16;
/** Longest piece a side face is cut into for ordering, in modules. */
const MAX_PIECE = 0.5;
/** Depth band the side faces are batched in, in modules. */
const DEPTH_BAND = 0.125;
/** How far past its top edge a side face reaches under the top, in modules. */
const TUCK = 0.02;
/** Offset used to tell an edge's inside from its outside, in modules. */
const PROBE = 0.03;

type Box = [number, number, number, number];

interface Shape {
  segments: Segment[];
  polygons: Point[][];
  fill: string;
  evenOdd: boolean;
  alpha: number;
  /** User space of the element to the code's layout (for paint servers) */
  matrix: Matrix;
  boxes: Box[];
}

interface LogoNode {
  node: SvgNode;
  matrix: Matrix;
}

const isUrl = (fill: string) => /^url\(/.test(fill.trim());

function mapSegment(segment: Segment, matrix: Matrix): Segment {
  if (segment.op === "Z") {
    return segment;
  }
  if (segment.op === "C") {
    const [x1, y1] = applyMatrix(matrix, segment.x1, segment.y1);
    const [x2, y2] = applyMatrix(matrix, segment.x2, segment.y2);
    const [x, y] = applyMatrix(matrix, segment.x, segment.y);
    return { op: "C", x1, y1, x2, y2, x, y };
  }
  const [x, y] = applyMatrix(matrix, segment.x, segment.y);
  return { op: segment.op, x, y };
}

function pathData(segments: Segment[]): string {
  let d = "";
  for (const segment of segments) {
    if (segment.op === "Z") {
      d += "Z";
    } else if (segment.op === "C") {
      d += `C${fmt(segment.x1)} ${fmt(segment.y1)} ${fmt(segment.x2)} ${fmt(segment.y2)} ${fmt(segment.x)} ${fmt(segment.y)}`;
    } else {
      d += `${segment.op}${fmt(segment.x)} ${fmt(segment.y)}`;
    }
  }
  return d;
}

function polygonBox(points: Point[]): Box {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

/** Winding number of `polygons` around (x, y), or the crossing count's parity. */
function shapeContains(shape: Shape, x: number, y: number): boolean {
  let winding = 0;
  let crossings = 0;
  for (let p = 0; p < shape.polygons.length; p++) {
    const box = shape.boxes[p] as Box;
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) {
      continue;
    }
    const points = shape.polygons[p] as Point[];
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i] as Point;
      const [xj, yj] = points[j] as Point;
      if (yj <= y) {
        if (yi > y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) > 0) {
          winding++;
          crossings++;
        }
      } else if (yi <= y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) < 0) {
        winding--;
        crossings++;
      }
    }
  }
  return shape.evenOdd ? crossings % 2 === 1 : winding !== 0;
}

/** The union of some shapes, with a grid of buckets for point tests. */
class ShapeUnion {
  private readonly cells = new Map<number, number[]>();
  private readonly shapes: Shape[];
  private readonly cell: number;

  constructor(shapes: Shape[], cell: number) {
    this.shapes = shapes;
    this.cell = cell;
    shapes.forEach((shape, index) => {
      for (const box of shape.boxes) {
        for (let gx = Math.floor(box[0] / cell); gx <= box[2] / cell; gx++) {
          for (let gy = Math.floor(box[1] / cell); gy <= box[3] / cell; gy++) {
            const key = gx * 100_003 + gy;
            const list = this.cells.get(key);
            if (!list) {
              this.cells.set(key, [index]);
            } else if (list.at(-1) !== index) {
              list.push(index);
            }
          }
        }
      }
    });
  }

  contains(x: number, y: number): boolean {
    const key = Math.floor(x / this.cell) * 100_003 + Math.floor(y / this.cell);
    for (const index of this.cells.get(key) ?? []) {
      if (shapeContains(this.shapes[index] as Shape, x, y)) {
        return true;
      }
    }
    return false;
  }
}

// ── Reading the code's own SVG ─────────────────────────────────────────────

/** Collects the filled shapes of a part-marked code, by part. */
class PartCollector extends SvgPainter {
  private part: string | null = null;
  readonly plate: Shape[] = [];
  readonly ink: Shape[] = [];
  readonly logos: LogoNode[] = [];
  /** Stroked shapes, which the picture leaves out */
  strokes = 0;

  override walk(node: SvgNode, parent: PaintState, isRoot = false) {
    const marked = node.attrs[QR_PART_ATTRIBUTE];
    if (marked === "logo") {
      this.logos.push({ node, matrix: parent.matrix });
      return;
    }
    const previous = this.part;
    if (marked) {
      this.part = marked;
    }
    try {
      super.walk(node, parent, isRoot);
    } finally {
      this.part = previous;
    }
  }

  paint(segments: Segment[], _node: SvgNode, state: PaintState): void {
    if (state.stroke && state.stroke !== "none") {
      this.strokes++;
    }
    const fill = state.fill?.trim();
    const alpha = (state.fillOpacity ?? 1) * (state.opacity ?? 1);
    if (!fill || fill === "none" || alpha <= 0 || segments.length === 0) {
      return;
    }
    if (!isUrl(fill)) {
      const color = parseColor(fill);
      if (!color || color.a <= 0) {
        return;
      }
    }
    const mapped = segments.map((segment) => mapSegment(segment, state.matrix));
    const polygons = flattenSegments(mapped, 0.05 * UNIT);
    if (polygons.length === 0) {
      return;
    }
    const shape: Shape = {
      segments: mapped,
      polygons,
      fill,
      evenOdd: state.fillRule === "evenodd",
      alpha: Math.min(alpha, 1),
      matrix: state.matrix,
      boxes: polygons.map(polygonBox),
    };
    if (this.part === "background") {
      this.plate.push(shape);
    } else {
      this.ink.push(shape);
    }
  }

  text(): void {
    // A code without its frame has no text
  }

  image(): void {
    // Images outside the logo (none in a code without art) are left out
  }
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
const escapeXml = (value: string) =>
  value.replace(/[&<>"]/g, (character) => ESCAPES[character] ?? character);

/** An element of the parsed tree back as markup. */
function serialize(node: SvgNode, attrs: Record<string, string> = {}): string {
  const all = { ...node.attrs, ...attrs };
  const written = Object.entries(all)
    .map(([name, value]) => ` ${name}="${escapeXml(value)}"`)
    .join("");
  const inner =
    escapeXml(node.text) +
    node.children.map((child) => serialize(child)).join("");
  return `<${node.name}${written}>${inner}</${node.name}>`;
}

function collectIds(node: SvgNode, into: Map<string, SvgNode>) {
  if (node.attrs.id) {
    into.set(node.attrs.id, node);
  }
  for (const child of node.children) {
    collectIds(child, into);
  }
  return into;
}

function collectDefs(node: SvgNode, into: SvgNode[]) {
  if (node.name === "defs") {
    into.push(...node.children);
    return into;
  }
  for (const child of node.children) {
    collectDefs(child, into);
  }
  return into;
}

// ── Colour ─────────────────────────────────────────────────────────────────

/** `from` mixed `share` of the way toward `to`, in OKLab. */
function mixOk(from: RGBAColor, to: RGBAColor, share: number): RGBAColor {
  const a = rgbToOklch(from);
  const b = rgbToOklch(to);
  const a1 = a.c * Math.cos(a.h);
  const b1 = a.c * Math.sin(a.h);
  const a2 = b.c * Math.cos(b.h);
  const b2 = b.c * Math.sin(b.h);
  const A = a1 + (a2 - a1) * share;
  const B = b1 + (b2 - b1) * share;
  const mixed = oklchToRgb({
    l: a.l + (b.l - a.l) * share,
    c: Math.hypot(A, B),
    h: Math.atan2(B, A),
  });
  return { ...mixed, a: from.a };
}

/** `color` darker (or lighter, for dark colours) by `step` of OKLab lightness. */
function shiftLightness(color: RGBAColor, step: number): RGBAColor {
  const lch = rgbToOklch(color);
  const l = lch.l > 0.5 ? lch.l - step : lch.l + step;
  return {
    ...oklchToRgb({ ...lch, l: Math.min(Math.max(l, 0), 1) }),
    a: color.a,
  };
}

const WHITE: RGBAColor = { r: 255, g: 255, b: 255, a: 1 };

/** How much darker (lighter, on a dark plate) the plate's sides are than its top. */
const PLATE_SIDE_STEP = { left: 0.06, right: 0.13 } as const;

// ── Projection ─────────────────────────────────────────────────────────────

interface Camera {
  /** Ground direction toward the viewer (unit) */
  toward: Point;
  ca: number;
  sa: number;
  se: number;
  ce: number;
}

function camera(view: IsometricView): Camera {
  const { azimuth, elevation } = ISOMETRIC_VIEWS[view];
  const a = (azimuth * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  const sa = Math.sin(a);
  const ca = Math.cos(a);
  return { toward: [sa, ca], ca, sa, se: Math.sin(e), ce: Math.cos(e) };
}

/** The layout plane at height `z` (layout units) mapped to the picture. */
function planeMatrix(cam: Camera, z: number): Matrix {
  return [cam.ca, cam.sa * cam.se, -cam.sa, cam.ca * cam.se, 0, -z * cam.ce];
}

const depthOf = (cam: Camera, [x, y]: Point) =>
  x * cam.toward[0] + y * cam.toward[1];

const matrixKey = (m: Matrix) => m.map((value) => fmt(value, 5)).join(",");

const matrixAttr = (m: Matrix) =>
  `matrix(${m.map((value) => fmt(value, 6)).join(" ")})`;

// ── Side faces ─────────────────────────────────────────────────────────────

interface Piece {
  a: Point;
  b: Point;
  depth: number;
  group: string;
}

interface WallGroup {
  /** Index of the shape whose paint the face takes */
  shape: number;
  side: "left" | "right";
  bottom: number;
  top: number;
  /** The colour of what the face stands over, which its shade leans to */
  stand: RGBAColor;
  /** How far the shade leans, by side */
  mix: { left: number; right: number };
}

/**
 * The visible side faces of `shapes`' edges, cut into short pieces. An edge
 * bounds the solid where exactly one side of it is inside `solid`; `inward`
 * says the solid is the shapes' inside (raised blocks) or their outside
 * (pockets).
 */
function sideFaces(
  shapes: Shape[],
  union: ShapeUnion,
  cam: Camera,
  options: {
    inward: boolean;
    groupOf: (shape: number, side: "left" | "right") => string;
  }
): Piece[] {
  const pieces: Piece[] = [];
  const probe = PROBE * UNIT;
  shapes.forEach((shape, index) => {
    for (const points of shape.polygons) {
      for (let i = 0; i < points.length; i++) {
        const p0 = points[i] as Point;
        const p1 = points[(i + 1) % points.length] as Point;
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        const length = Math.hypot(dx, dy);
        if (length < 1e-6) {
          continue;
        }
        const nx = dy / length;
        const ny = -dx / length;
        const mx = (p0[0] + p1[0]) / 2;
        const my = (p0[1] + p1[1]) / 2;
        const plus = union.contains(mx + nx * probe, my + ny * probe);
        const minus = union.contains(mx - nx * probe, my - ny * probe);
        if (plus === minus) {
          continue;
        }
        // The normal pointing out of the shapes, then out of the solid
        let ox = plus ? -nx : nx;
        let oy = plus ? -ny : ny;
        if (!options.inward) {
          ox = -ox;
          oy = -oy;
        }
        if (ox * cam.toward[0] + oy * cam.toward[1] <= 1e-9) {
          continue;
        }
        const side = ox * cam.ca - oy * cam.sa < 0 ? "left" : "right";
        const group = options.groupOf(index, side);
        const count = Math.max(1, Math.ceil(length / (MAX_PIECE * UNIT)));
        for (let k = 0; k < count; k++) {
          const a: Point = [p0[0] + (dx * k) / count, p0[1] + (dy * k) / count];
          const b: Point = [
            p0[0] + (dx * (k + 1)) / count,
            p0[1] + (dy * (k + 1)) / count,
          ];
          pieces.push({
            a,
            b,
            depth: depthOf(cam, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]),
            group,
          });
        }
      }
    }
  });
  return pieces;
}

// ── The picture ────────────────────────────────────────────────────────────

/** Design props the picture draws without (a frame and the 2D looks). */
function sourceProps(props: QRProps): QRProps {
  const {
    frame: _frame,
    halo: _halo,
    shadow: _shadow,
    finish: _finish,
    art: _art,
    backdrop: _backdrop,
    isOGContext: _og,
    frameLabelMarkers: _labels,
    // Not drawing props: the same ones the SVG export drops
    hideLogo: _hideLogo,
    url: _url,
    logo: _logo,
    scale: _scale,
    ...rest
  } = props as QRProps & {
    frameLabelMarkers?: boolean;
    hideLogo?: unknown;
    url?: unknown;
    logo?: unknown;
    scale?: unknown;
  };
  return rest;
}

/**
 * The code as an isometric 3D picture (SVG markup): every dark module a
 * raised block on the code's background as a plate, in the code's own
 * colours, with its eye styles, body pattern and logo. Synchronous and
 * DOM-free like `toSVGString`; a logo is drawn from `imageSettings.src` as
 * given, so pass a data URL (or use `getQRAsIsometricSVG`, which embeds
 * it first in a browser). A frame, halo, shadow and module finish are left
 * out: the picture is the code itself, and its blocks are its finish.
 */
export function toIsometricSVGString(
  props: QRProps,
  options: IsometricOptions = {}
): string {
  const size = options.size ?? ISOMETRIC_DEFAULTS.size;
  if (!(Number.isFinite(size) && size >= 16 && size <= 10_000)) {
    throw new RangeError("Isometric size must be between 16 and 10,000 px");
  }
  const height = options.height ?? ISOMETRIC_DEFAULTS.height;
  if (
    !(
      Number.isFinite(height) &&
      height >= ISOMETRIC_HEIGHT_LIMITS.min &&
      height <= ISOMETRIC_HEIGHT_LIMITS.max
    )
  ) {
    throw new RangeError(
      `Block height must be between ${ISOMETRIC_HEIGHT_LIMITS.min} and ${ISOMETRIC_HEIGHT_LIMITS.max} modules`
    );
  }
  const raise = options.raise ?? ISOMETRIC_DEFAULTS.raise;
  const view = options.view ?? ISOMETRIC_DEFAULTS.view;
  if (!(view in ISOMETRIC_VIEWS)) {
    throw new RangeError(`Unknown isometric view "${view}"`);
  }
  const withPlate = options.plate ?? ISOMETRIC_DEFAULTS.plate;
  const plateDepth = Math.min(
    Math.max(options.plateDepth ?? ISOMETRIC_DEFAULTS.plateDepth, 0),
    8
  );
  const padding = Math.max(options.padding ?? ISOMETRIC_DEFAULTS.padding, 0);

  // Lay the code out at UNIT per module, with its markers
  const base = sourceProps(withReadableEyes(props));
  const modules = getQRModuleCount(base);
  const layout = withQRSize(base, modules * UNIT);
  const markup = toSVGString({ ...layout, partMarkers: true });
  const root = parseSvgMarkup(markup);
  if (!root) {
    throw new Error("Could not read the code's SVG");
  }
  const ids = collectIds(root, new Map());
  const collector = new PartCollector(new Map());
  collector.walk(
    root,
    {
      matrix: IDENTITY,
      viewport: [modules * UNIT, modules * UNIT],
      fill: "#000000",
      fillRule: "nonzero",
      stroke: "none",
      strokeWidth: 1,
      fontSize: 16,
      fontWeight: "normal",
      textAnchor: "start",
    },
    true
  );
  const { ink, plate, logos } = collector;

  const cam = camera(view);
  const h = height * UNIT;
  const t = withPlate ? plateDepth * UNIT : 0;
  const ground = planeMatrix(cam, 0);
  const raised = planeMatrix(cam, h);

  const bgColor = getSolidColor(props.bgColor, DEFAULT_BGCOLOR);
  const groundColor = (() => {
    const parsed = parseColor(bgColor);
    return parsed && parsed.a > 0 ? { ...parsed, a: 1 } : WHITE;
  })();
  const inkColor = (() => {
    const parsed = parseColor(getSolidColor(props.fgColor, "#000000"));
    return parsed ? { ...parsed, a: 1 } : { r: 0, g: 0, b: 0, a: 1 };
  })();

  // ── Paint servers, re-placed for the picture ──
  const defs: string[] = collectDefs(root, []).map((node) => serialize(node));
  const paints = new Map<string, string>();
  let nextId = 0;
  const firstStop = (node: SvgNode): RGBAColor | null => {
    const stop = node.children.find((child) => child.name === "stop");
    const color = stop
      ? (stop.attrs["stop-color"] ??
        /stop-color\s*:\s*([^;]+)/.exec(stop.attrs.style ?? "")?.[1])
      : undefined;
    return color ? parseColor(color.trim()) : null;
  };
  /**
   * A fill for faces drawn in the picture's space, for a shape painted with
   * `fill` in the user space `matrix` and seen through `plane`; `shade`
   * recolours it (every gradient stop, or a solid colour). A pattern can't
   * be recoloured, so `overlay` returns a see-through colour to lay over it.
   */
  const placePaint = (
    fill: string,
    matrix: Matrix,
    plane: Matrix,
    shade?: { toward: RGBAColor; share: number }
  ): { fill: string; overlay?: { color: string; alpha: number } } => {
    const recolor = (color: RGBAColor) =>
      shade ? mixOk(color, shade.toward, shade.share) : color;
    const reference = /^url\(\s*#([^)\s]+)\s*\)/.exec(fill);
    if (!reference) {
      const color = parseColor(fill);
      if (!color) {
        return { fill };
      }
      return { fill: shade ? toHex6(recolor(color)) : fill };
    }
    const node = ids.get(reference[1] as string);
    if (!node) {
      return { fill: toHex6(recolor(inkColor)) };
    }
    const userSpace = (unitsAttr: string) =>
      (node.attrs[unitsAttr] ?? "objectBoundingBox") === "userSpaceOnUse";
    const gradient =
      node.name === "linearGradient" || node.name === "radialGradient";
    const placeable = gradient
      ? userSpace("gradientUnits")
      : node.name === "pattern" &&
        userSpace("patternUnits") &&
        (node.attrs.patternContentUnits ?? "userSpaceOnUse") ===
          "userSpaceOnUse" &&
        !node.attrs.viewBox;
    if (!placeable) {
      // A paint laid over each shape's own box: its first colour
      const color = (gradient ? firstStop(node) : null) ?? inkColor;
      return { fill: toHex6(recolor(color)) };
    }
    const key = `${reference[1]}|${matrixKey(matrix)}|${matrixKey(plane)}|${shade ? `${toHex6(shade.toward)}${shade.share}` : ""}`;
    let id = paints.get(key);
    if (!id) {
      id = `qrdx-iso-${nextId++}`;
      paints.set(key, id);
      const transformName = gradient ? "gradientTransform" : "patternTransform";
      const placed = multiply(
        plane,
        multiply(matrix, parseTransform(node.attrs[transformName]))
      );
      const clone: SvgNode = {
        ...node,
        attrs: { ...node.attrs, id, [transformName]: matrixAttr(placed) },
        children:
          gradient && shade
            ? node.children.map((child) => {
                if (child.name !== "stop") {
                  return child;
                }
                const color = firstStop({ ...node, children: [child] });
                return color
                  ? {
                      ...child,
                      attrs: {
                        ...child.attrs,
                        "stop-color": toHex6(recolor(color)),
                        ...(child.attrs.style && {
                          style: child.attrs.style.replace(
                            /stop-color\s*:\s*[^;]+;?/,
                            ""
                          ),
                        }),
                      },
                    }
                  : child;
              })
            : node.children,
      };
      defs.push(serialize(clone));
    }
    return shade && !gradient
      ? {
          fill: `url(#${id})`,
          overlay: { color: toHex6(shade.toward), alpha: shade.share },
        }
      : { fill: `url(#${id})` };
  };

  const out: string[] = [];
  const pathOf = (segments: Segment[], plane: Matrix) =>
    pathData(segments.map((segment) => mapSegment(segment, plane)));
  const quad = (piece: Piece, top: number, bottom: number) => {
    const a = applyMatrix(planeMatrix(cam, top), piece.a[0], piece.a[1]);
    const b = applyMatrix(planeMatrix(cam, top), piece.b[0], piece.b[1]);
    const c = applyMatrix(planeMatrix(cam, bottom), piece.b[0], piece.b[1]);
    const d = applyMatrix(planeMatrix(cam, bottom), piece.a[0], piece.a[1]);
    return `M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}L${fmt(c[0])} ${fmt(c[1])}L${fmt(d[0])} ${fmt(d[1])}Z`;
  };
  const alphaAttr = (alpha: number) =>
    alpha < 1 ? ` fill-opacity="${fmt(alpha, 4)}"` : "";
  const painted = (
    d: string,
    paint: { fill: string; overlay?: { color: string; alpha: number } },
    alpha: number,
    extra = ""
  ) => {
    out.push(
      `<path d="${d}" fill="${escapeXml(paint.fill)}"${alphaAttr(alpha)}${extra}/>`
    );
    if (paint.overlay) {
      out.push(
        `<path d="${d}" fill="${paint.overlay.color}" fill-opacity="${fmt(paint.overlay.alpha * alpha, 4)}"${extra}/>`
      );
    }
  };

  /** Side faces, a backing of each group first, then back to front. */
  const drawSides = (
    pieces: Piece[],
    groups: Map<string, WallGroup>,
    shapes: Shape[],
    tuck: boolean
  ) => {
    const paintOf = (group: WallGroup) => {
      const shape = shapes[group.shape] as Shape;
      const mid = (group.top + group.bottom) / 2;
      return placePaint(shape.fill, shape.matrix, planeMatrix(cam, mid), {
        toward: group.stand,
        share: group.mix[group.side],
      });
    };
    const byGroup = new Map<string, Piece[]>();
    for (const piece of pieces) {
      const list = byGroup.get(piece.group);
      if (list) {
        list.push(piece);
      } else {
        byGroup.set(piece.group, [piece]);
      }
    }
    const top = (group: WallGroup) => group.top + (tuck ? TUCK * UNIT : 0);
    // The backing hides the hairline seams between pieces drawn apart
    for (const [key, list] of byGroup) {
      const group = groups.get(key) as WallGroup;
      const shape = shapes[group.shape] as Shape;
      painted(
        list.map((piece) => quad(piece, top(group), group.bottom)).join(""),
        paintOf(group),
        shape.alpha
      );
    }
    const band = DEPTH_BAND * UNIT;
    const sorted = [...pieces].sort(
      (p, q) =>
        Math.floor(p.depth / band) - Math.floor(q.depth / band) ||
        (p.group < q.group ? -1 : p.group > q.group ? 1 : 0)
    );
    let start = 0;
    while (start < sorted.length) {
      const first = sorted[start] as Piece;
      const bandIndex = Math.floor(first.depth / band);
      let end = start;
      let d = "";
      while (
        end < sorted.length &&
        (sorted[end] as Piece).group === first.group &&
        Math.floor((sorted[end] as Piece).depth / band) === bandIndex
      ) {
        const group = groups.get(first.group) as WallGroup;
        d += quad(sorted[end] as Piece, top(group), group.bottom);
        end++;
      }
      const group = groups.get(first.group) as WallGroup;
      painted(d, paintOf(group), (shapes[group.shape] as Shape).alpha);
      start = end;
    }
  };

  const plateUnion = new ShapeUnion(plate, UNIT);
  const inkUnion = new ShapeUnion(ink, UNIT);

  // ── The plate's sides ──
  // A convex plate's sides never cover each other: one path per shade.
  if (t > 0 && plate.length > 0) {
    const bands: { bottom: number; top: number; color: RGBAColor }[] =
      raise === "dark"
        ? [{ bottom: -t, top: 0, color: groundColor }]
        : [
            { bottom: -t, top: 0, color: inkColor },
            { bottom: 0, top: h, color: groundColor },
          ];
    for (const band of bands) {
      const sides = { left: "", right: "" };
      const pieces = sideFaces(plate, plateUnion, cam, {
        inward: true,
        groupOf: (_shape, side) => side,
      });
      for (const piece of pieces) {
        sides[piece.group as "left" | "right"] += quad(
          piece,
          band.top,
          band.bottom
        );
      }
      for (const side of ["left", "right"] as const) {
        if (sides[side]) {
          out.push(
            `<path d="${sides[side]}" fill="${toHex6(
              shiftLightness(band.color, PLATE_SIDE_STEP[side])
            )}"/>`
          );
        }
      }
    }
  }

  if (raise === "dark") {
    // ── The plate, the logo on it, the blocks' sides, the tops ──
    for (const shape of plate) {
      painted(
        pathOf(shape.segments, ground),
        placePaint(shape.fill, shape.matrix, ground),
        shape.alpha,
        shape.evenOdd ? ` fill-rule="evenodd"` : ""
      );
    }
    for (const logo of logos) {
      out.push(
        `<g transform="${matrixAttr(multiply(ground, logo.matrix))}">${serialize(logo.node)}</g>`
      );
    }
    const groups = new Map<string, WallGroup>();
    const pieces = sideFaces(ink, inkUnion, cam, {
      inward: true,
      groupOf: (shape, side) => {
        const s = ink[shape] as Shape;
        const key = `${side}|${isUrl(s.fill) ? `${s.fill}|${matrixKey(s.matrix)}` : s.fill}|${s.alpha}`;
        if (!groups.has(key)) {
          groups.set(key, {
            shape,
            side,
            bottom: 0,
            top: h,
            stand: groundColor,
            mix: ISOMETRIC_SIDE_MIX,
          });
        }
        return key;
      },
    });
    drawSides(pieces, groups, ink, true);
    drawTops(ink, raised);
  } else {
    // ── The raised surface, each pocket's floor and sides seen through its
    // opening, the logo ──
    const groups = new Map<string, WallGroup>();
    const pieces = sideFaces(ink, inkUnion, cam, {
      inward: false,
      groupOf: (_shape, side) => {
        const key = `pocket|${side}`;
        if (!groups.has(key)) {
          groups.set(key, {
            shape: 0,
            side,
            bottom: 0,
            top: h,
            stand: inkColor,
            mix: ISOMETRIC_POCKET_MIX,
          });
        }
        return key;
      },
    });
    if (plate.length > 0) {
      for (const shape of plate) {
        painted(
          pathOf(shape.segments, raised),
          placePaint(shape.fill, shape.matrix, raised),
          shape.alpha,
          shape.evenOdd ? ` fill-rule="evenodd"` : ""
        );
      }
      // The pockets are drawn clipped to their openings rather than the
      // surface masked around them: a masked edge comes out a little darker
      // than a filled one, which zbar reads as wider dark modules. The
      // openings go in one path: separate paths leave a faint seam where two
      // openings meet.
      const clipId = `qrdx-iso-clip-${nextId++}`;
      const joined = ink
        .filter((shape) => !shape.evenOdd)
        .map((shape) => pathOf(shape.segments, raised))
        .join("");
      const openings = [
        joined ? `<path d="${joined}"/>` : "",
        ...ink
          .filter((shape) => shape.evenOdd)
          .map(
            (shape) =>
              `<path d="${pathOf(shape.segments, raised)}" clip-rule="evenodd"/>`
          ),
      ].join("");
      defs.push(`<clipPath id="${clipId}">${openings}</clipPath>`);
      out.push(`<g clip-path="url(#${clipId})">`);
      // A backing in the dark colour first: where a side meets its floor,
      // two filled edges would let the surface show through as a light line
      drawTops(ink, raised);
      drawTops(ink, ground);
      // The pocket sides belong to the raised surface: the plate's paint
      drawSides(pieces, groups, plate, true);
      out.push("</g>");
    } else {
      drawTops(ink, ground);
    }
    for (const logo of logos) {
      out.push(
        `<g transform="${matrixAttr(multiply(raised, logo.matrix))}">${serialize(logo.node)}</g>`
      );
    }
  }

  /** Tops (or floors) in document order, a path per run of one paint. */
  function drawTops(shapes: Shape[], plane: Matrix) {
    let start = 0;
    while (start < shapes.length) {
      const first = shapes[start] as Shape;
      let end = start;
      let d = "";
      while (end < shapes.length) {
        const shape = shapes[end] as Shape;
        if (
          shape.fill !== first.fill ||
          shape.alpha !== first.alpha ||
          shape.evenOdd !== first.evenOdd ||
          (isUrl(shape.fill) &&
            matrixKey(shape.matrix) !== matrixKey(first.matrix))
        ) {
          break;
        }
        d += pathOf(shape.segments, plane);
        end++;
      }
      painted(
        d,
        placePaint(first.fill, first.matrix, plane),
        first.alpha,
        first.evenOdd ? ` fill-rule="evenodd"` : ""
      );
      start = end;
    }
  }

  // ── The picture's box ──
  const corners: Point[] = [];
  const reach = (shapes: Shape[], levels: number[]) => {
    for (const shape of shapes) {
      for (const box of shape.boxes) {
        for (const level of levels) {
          const plane = planeMatrix(cam, level);
          for (const [x, y] of [
            [box[0], box[1]],
            [box[2], box[1]],
            [box[2], box[3]],
            [box[0], box[3]],
          ] as Point[]) {
            corners.push(applyMatrix(plane, x, y));
          }
        }
      }
    }
  };
  reach(plate, raise === "dark" ? [-t, 0] : [-t, h]);
  reach(ink, raise === "dark" ? [0, h] : [0]);
  const [x0, y0, x1, y1] = polygonBox(corners.length > 0 ? corners : [[0, 0]]);
  const pad = padding * UNIT;
  const vx = x0 - pad;
  const vy = y0 - pad;
  const vw = Math.max(x1 - x0 + 2 * pad, 1);
  const vh = Math.max(y1 - y0 + 2 * pad, 1);
  const pictureHeight = (size * vh) / vw;
  const backdrop = options.background
    ? `<rect fill="${escapeXml(options.background)}" height="${fmt(vh)}" width="${fmt(vw)}" x="${fmt(vx)}" y="${fmt(vy)}"/>`
    : "";

  return `<svg height="${fmt(pictureHeight, 2)}" viewBox="${fmt(vx)} ${fmt(vy)} ${fmt(vw)} ${fmt(vh)}" width="${fmt(size, 2)}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${defs.length > 0 ? `<defs>${defs.join("")}</defs>` : ""}${backdrop}${out.join("")}</svg>`;
}

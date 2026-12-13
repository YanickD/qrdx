/** biome-ignore-all lint/style/noMagicNumbers: millimetres and file layouts */
// The code as a model for 3D printing: a base plate that holds the code and
// its quiet zone, with the dark modules raised on it (or the light modules
// and the quiet zone, with the dark ones left as pockets). Made from the
// module grid, so the modules are square and the finder eyes are squares:
// a printer draws square modules cleanly at any nozzle size, and the body
// pattern's dots and the eye styles don't carry over. A logo isn't printed;
// the modules it covers stay clear, as on screen.
//
// Every mesh is closed: each edge is shared by exactly two triangles, one
// each way round, and every triangle is wound counter-clockwise seen from
// outside. Raised modules that touch side by side merge into one solid.
// Modules that touch only at a corner would share a single edge between
// four faces, which repair tools flag, so their corners are cut back by
// `PRINT_3D_CORNER_GAP` of a module there (a few hundredths of a
// millimetre, far below what a printer draws).
//
// - `getQRAsSTL`: one solid, the plate and the raised modules fused, for a
//   one-material print or a filament change at the plate's top layer.
// - `getQRAs3MF`: the plate and the modules as two objects in the
//   code's two colours, for printers with more than one filament.
import type { QRProps } from "../types";
import { DEFAULT_BGCOLOR, DEFAULT_FGCOLOR, DEFAULT_LEVEL } from "./constants";
import { capImageSettings } from "./logo-budget";
import { encodeSymbol } from "./symbol";
import { excavateModules, getImageSettings, resolveErrorLevel } from "./utils";
import { getSolidColor } from "./utils/color";
import { toHex6 } from "./utils/paint";
import { parseColor } from "./utils/parse-color";
import { withoutWithdrawnProps } from "./withdrawn-props";

// ── Options ────────────────────────────────────────────────────────────────

/**
 * Smallest module a 3D print is made with by default, in millimetres:
 * about two and a half line widths of a common 0.4 mm nozzle, so each light
 * gap between two dark modules prints as a clean line of its own.
 */
export const PRINT_3D_MIN_MODULE_MM = 1;

/**
 * Fewest modules of quiet zone a print gets on each side, whatever the
 * design's margin: a decoder needs a light border to find the code.
 */
export const PRINT_3D_MIN_QUIET_ZONE = 2;

/** Share of a module cut off the corners of modules that touch only at a corner. */
export const PRINT_3D_CORNER_GAP = 0.02;

/** Which modules rise from the plate. */
export type Print3DRaise = "dark" | "light";

export interface Print3DOptions {
  /**
   * Width of the plate in millimetres, quiet zone included (default:
   * `getPrint3DDefaultWidth`, the smallest width at
   * `PRINT_3D_MIN_MODULE_MM` per module).
   */
  widthMm?: number;
  /** How far the raised modules rise above the plate, in mm (default 1). */
  moduleHeightMm?: number;
  /** Thickness of the plate, in mm (default 2). */
  baseMm?: number;
  /**
   * "dark" (default): the dark modules rise. "light": the light modules
   * and the quiet zone rise, and the dark modules are pockets in them.
   */
  raise?: Print3DRaise;
}

export const PRINT_3D_DEFAULTS = {
  moduleHeightMm: 1,
  baseMm: 2,
  raise: "dark",
} as const satisfies Required<Omit<Print3DOptions, "widthMm">>;

/** Sizes a print accepts, in millimetres. */
export const PRINT_3D_LIMITS = {
  widthMm: { min: 10, max: 1000 },
  moduleHeightMm: { min: 0.2, max: 20 },
  baseMm: { min: 0.4, max: 20 },
} as const;

/** One closed mesh: triangles over shared vertices, in millimetres. */
export interface QRMesh {
  /** What the part is ("plate", "modules" or "code") */
  name: string;
  /** Its colour, #RRGGBB */
  color: string;
  /** x, y, z of each vertex; z up, the code read from above */
  positions: Float32Array;
  /** Three vertex indices per triangle, counter-clockwise seen from outside */
  triangles: Uint32Array;
}

export interface QR3DModel {
  /** Width (and depth) of the plate, mm */
  widthMm: number;
  /** Width of one module, mm */
  moduleMm: number;
  /** Modules across the plate, quiet zone included */
  moduleCount: number;
  /** Modules of quiet zone on each side */
  quietZone: number;
  baseMm: number;
  moduleHeightMm: number;
  raise: Print3DRaise;
  /** The plate alone (the 3MF's first object) */
  plate: QRMesh;
  /** The raised modules alone, sitting on the plate's top (the 3MF's second) */
  modules: QRMesh;
  /** The plate and the raised modules as one solid (the STL) */
  solid: QRMesh;
}

// ── The module grid ────────────────────────────────────────────────────────

/**
 * The modules a print is made of, quiet zone included: the symbol the
 * design draws (its level, its logo's excavation), with at least
 * `PRINT_3D_MIN_QUIET_ZONE` modules of margin. `true` is a dark module.
 */
export function getPrint3DGrid(props: QRProps): {
  modules: boolean[][];
  quietZone: number;
} {
  const {
    value,
    size = 1024,
    level = DEFAULT_LEVEL,
    margin = 0,
    autoLevel,
    exactLevel,
  } = withoutWithdrawnProps(props);
  const quietZone = Math.max(Math.round(margin), PRINT_3D_MIN_QUIET_ZONE);
  // Laid out as a square code: a circle or heart code prints square
  const imageSettings = capImageSettings(
    { value, size, margin: quietZone, level, autoLevel, exactLevel },
    props.imageSettings
  );
  const effective = resolveErrorLevel({
    value,
    size,
    level,
    margin: quietZone,
    imageSettings,
    autoLevel,
    exactLevel,
  });
  let cells = encodeSymbol(value, effective, exactLevel).getModules();
  const placed = getImageSettings(cells, size, quietZone, imageSettings);
  if (placed?.excavation) {
    cells = excavateModules(cells, placed.excavation);
  }
  const count = cells.length + 2 * quietZone;
  const modules = Array.from({ length: count }, (_, row) =>
    Array.from({ length: count }, (_, column) => {
      const r = row - quietZone;
      const c = column - quietZone;
      return Boolean(cells[r]?.[c]);
    })
  );
  return { modules, quietZone };
}

/**
 * The default plate width for `props`, in millimetres: every module at
 * `PRINT_3D_MIN_MODULE_MM`, rounded up to a whole millimetre.
 */
export function getPrint3DDefaultWidth(props: QRProps): number {
  const { modules } = getPrint3DGrid(props);
  return Math.max(
    Math.ceil(modules.length * PRINT_3D_MIN_MODULE_MM),
    PRINT_3D_LIMITS.widthMm.min
  );
}

// ── Meshes ─────────────────────────────────────────────────────────────────

type Point2 = [number, number];

class MeshBuilder {
  private readonly positions: number[] = [];
  private readonly triangles: number[] = [];
  private readonly index = new Map<string, number>();

  vertex(x: number, y: number, z: number): number {
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
    let at = this.index.get(key);
    if (at === undefined) {
      at = this.positions.length / 3;
      this.positions.push(x, y, z);
      this.index.set(key, at);
    }
    return at;
  }

  triangle(a: number, b: number, c: number) {
    if (a !== b && b !== c && a !== c) {
      this.triangles.push(a, b, c);
    }
  }

  /** A convex polygon (counter-clockwise from above) at height z, facing up or down. */
  polygon(points: Point2[], z: number, up: boolean) {
    const ids = points.map(([x, y]) => this.vertex(x, y, z));
    if (ids.length === 4) {
      const [a, b, c, d] = ids as [number, number, number, number];
      if (up) {
        this.triangle(a, b, c);
        this.triangle(a, c, d);
      } else {
        this.triangle(a, c, b);
        this.triangle(a, d, c);
      }
      return;
    }
    // A fan from the middle: no triangle is ever flat, even with points on the edges
    let cx = 0;
    let cy = 0;
    for (const [x, y] of points) {
      cx += x;
      cy += y;
    }
    const centre = this.vertex(cx / points.length, cy / points.length, z);
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i] as number;
      const b = ids[(i + 1) % ids.length] as number;
      if (up) {
        this.triangle(centre, a, b);
      } else {
        this.triangle(centre, b, a);
      }
    }
  }

  /** A wall under the edge u → v (outside on its right, seen from above), from z0 up to z1. */
  wall(u: Point2, v: Point2, z0: number, z1: number) {
    const a = this.vertex(u[0], u[1], z0);
    const b = this.vertex(v[0], v[1], z0);
    const c = this.vertex(v[0], v[1], z1);
    const d = this.vertex(u[0], u[1], z1);
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  build(name: string, color: string): QRMesh {
    return {
      name,
      color,
      positions: Float32Array.from(this.positions),
      triangles: Uint32Array.from(this.triangles),
    };
  }
}

type Interval = [number, number] | null;

/**
 * A grid of raised cells as a closed mesh. `levels(raised)` gives the
 * height range a cell fills (null: no solid there); `cut` is the range
 * filled where a raised corner is cut back (null: nothing).
 */
function gridMesh(
  raised: boolean[][],
  moduleMm: number,
  options: {
    levels: (raised: boolean) => Interval;
    cut: Interval;
    bands: number[];
  }
): MeshBuilder {
  const mesh = new MeshBuilder();
  const n = raised.length;
  const at = (c: number, r: number) =>
    c >= 0 && r >= 0 && c < n && r < n ? Boolean(raised[r]?.[c]) : null;
  const saddle = (i: number, j: number) => {
    if (i <= 0 || j <= 0 || i >= n || j >= n) {
      return false;
    }
    const nw = at(i - 1, j - 1);
    const ne = at(i, j - 1);
    const sw = at(i - 1, j);
    const se = at(i, j);
    return nw === se && ne === sw && nw !== ne;
  };
  // Grid point (i, j) to millimetres: x across, y up (the code's top row last)
  const point = (i: number, j: number): Point2 => [
    i * moduleMm,
    (n - j) * moduleMm,
  ];
  const gap = PRINT_3D_CORNER_GAP;
  const toward = (from: Point2, to: Point2): Point2 => [
    from[0] + (to[0] - from[0]) * gap,
    from[1] + (to[1] - from[1]) * gap,
  ];
  const cutRange = options.cut;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const isRaised = Boolean(raised[r]?.[c]);
      const range = options.levels(isRaised);
      if (!range) {
        continue;
      }
      // Corners counter-clockwise from above: SW, SE, NE, NW
      const corners: [number, number][] = [
        [c, r + 1],
        [c + 1, r + 1],
        [c + 1, r],
        [c, r],
      ];
      // The cell's outline, with its cut corners and the points where a
      // neighbour's cut corner meets its edges
      const outline: Point2[] = [];
      for (let k = 0; k < 4; k++) {
        const [i, j] = corners[k] as [number, number];
        const here = point(i, j);
        const before = point(...(corners[(k + 3) % 4] as [number, number]));
        const after = point(...(corners[(k + 1) % 4] as [number, number]));
        if (!saddle(i, j)) {
          outline.push(here);
        } else if (isRaised) {
          outline.push(toward(here, before), toward(here, after));
        } else if (cutRange) {
          outline.push(toward(here, before), here, toward(here, after));
        } else {
          outline.push(here);
        }
      }
      mesh.polygon(outline, range[1], true);
      mesh.polygon(outline, range[0], false);
      const neighbours: [number, number][] = [
        [c, r + 1],
        [c + 1, r],
        [c, r - 1],
        [c - 1, r],
      ];
      for (let m = 0; m < outline.length; m++) {
        const u = outline[m] as Point2;
        const v = outline[(m + 1) % outline.length] as Point2;
        // Along a side of the cell (S, E, N, W), or across a cut corner
        const edgeSide = edgeSideOf(u, v, c, r, n, moduleMm);
        let across: Interval;
        if (edgeSide < 0) {
          across = cutRange;
        } else {
          const [nc, nr] = neighbours[edgeSide] as [number, number];
          const neighbour = at(nc, nr);
          across = neighbour === null ? null : options.levels(neighbour);
        }
        for (const [z0, z1] of exposed(range, across, options.bands)) {
          mesh.wall(u, v, z0, z1);
        }
      }
    }
  }
  return mesh;
}

/** Which side of cell (c, r) the edge u → v lies on: S 0, E 1, N 2, W 3, or -1 (a cut corner). */
function edgeSideOf(
  u: Point2,
  v: Point2,
  c: number,
  r: number,
  n: number,
  moduleMm: number
): number {
  const near = (a: number, b: number) => Math.abs(a - b) < moduleMm * 1e-6;
  const south = (n - r - 1) * moduleMm;
  const east = (c + 1) * moduleMm;
  const north = (n - r) * moduleMm;
  if (near(u[1], south) && near(v[1], south)) {
    return 0;
  }
  if (near(u[0], east) && near(v[0], east)) {
    return 1;
  }
  if (near(u[1], north) && near(v[1], north)) {
    return 2;
  }
  const west = c * moduleMm;
  return near(u[0], west) && near(v[0], west) ? 3 : -1;
}

/** The parts of `range` not filled by `across`, cut at every level in `bands`. */
function exposed(
  range: [number, number],
  across: Interval,
  bands: number[]
): [number, number][] {
  const parts: [number, number][] = [];
  const [lo, hi] = range;
  const pieces: [number, number][] = across
    ? [
        [lo, Math.min(hi, across[0])],
        [Math.max(lo, across[1]), hi],
      ]
    : [[lo, hi]];
  for (const [a, b] of pieces) {
    if (b - a <= 1e-9) {
      continue;
    }
    const cuts = [a, ...bands.filter((z) => z > a + 1e-9 && z < b - 1e-9), b];
    for (let k = 0; k + 1 < cuts.length; k++) {
      parts.push([cuts[k] as number, cuts[k + 1] as number]);
    }
  }
  return parts;
}

/** A box from z0 to z1 over [0, width]². */
function boxMesh(
  width: number,
  z0: number,
  z1: number,
  name: string,
  color: string
): QRMesh {
  const mesh = new MeshBuilder();
  const square: Point2[] = [
    [0, 0],
    [width, 0],
    [width, width],
    [0, width],
  ];
  mesh.polygon(square, z1, true);
  mesh.polygon(square, z0, false);
  for (let k = 0; k < 4; k++) {
    mesh.wall(square[k] as Point2, square[(k + 1) % 4] as Point2, z0, z1);
  }
  return mesh.build(name, color);
}

function solidColor(value: QRProps["fgColor"], fallback: string): string {
  const parsed = parseColor(getSolidColor(value, fallback));
  return parsed && parsed.a > 0
    ? toHex6({ ...parsed, a: 1 })
    : toHex6(parseColor(fallback) ?? { r: 255, g: 255, b: 255, a: 1 });
}

function checkRange(
  name: string,
  value: number,
  limits: { min: number; max: number }
) {
  if (!(Number.isFinite(value) && value >= limits.min && value <= limits.max)) {
    throw new RangeError(
      `${name} must be between ${limits.min} and ${limits.max} mm`
    );
  }
}

/**
 * The code as meshes for 3D printing, in millimetres (see the file's
 * header): the plate, the raised modules, and both fused into one solid.
 * The plate takes the background colour and the modules the dots' colour
 * (the light modules rising swap them); gradients print as their first
 * colour. Throws a RangeError for sizes outside `PRINT_3D_LIMITS`.
 */
export function getQR3DModel(
  props: QRProps,
  options: Print3DOptions = {}
): QR3DModel {
  const { modules: grid, quietZone } = getPrint3DGrid(props);
  const count = grid.length;
  const widthMm = options.widthMm ?? getPrint3DDefaultWidth(props);
  const moduleHeightMm =
    options.moduleHeightMm ?? PRINT_3D_DEFAULTS.moduleHeightMm;
  const baseMm = options.baseMm ?? PRINT_3D_DEFAULTS.baseMm;
  const raise = options.raise ?? PRINT_3D_DEFAULTS.raise;
  checkRange("Width", widthMm, PRINT_3D_LIMITS.widthMm);
  checkRange("Module height", moduleHeightMm, PRINT_3D_LIMITS.moduleHeightMm);
  checkRange("Base thickness", baseMm, PRINT_3D_LIMITS.baseMm);
  if (raise !== "dark" && raise !== "light") {
    throw new RangeError('raise must be "dark" or "light"');
  }
  const moduleMm = widthMm / count;
  const raised = grid.map((row) =>
    row.map((dark) => (raise === "dark" ? dark : !dark))
  );
  const ink = solidColor(props.fgColor, DEFAULT_FGCOLOR);
  const paper = solidColor(props.bgColor, DEFAULT_BGCOLOR);
  const plateColor = raise === "dark" ? paper : ink;
  const raisedColor = raise === "dark" ? ink : paper;
  const top = baseMm + moduleHeightMm;

  const modules = gridMesh(raised, moduleMm, {
    levels: (up) => (up ? [baseMm, top] : null),
    cut: null,
    bands: [],
  }).build("modules", raisedColor);
  const solid = gridMesh(raised, moduleMm, {
    levels: (up) => [0, up ? top : baseMm],
    cut: [0, baseMm],
    bands: [baseMm],
  });
  // The fused solid's cut corners leave small triangles of plate: their
  // tops at the plate's top and their bottoms on the bed
  addCutFloors(solid, raised, moduleMm, 0, baseMm);
  return {
    widthMm,
    moduleMm,
    moduleCount: count,
    quietZone,
    baseMm,
    moduleHeightMm,
    raise,
    plate: boxMesh(widthMm, 0, baseMm, "plate", plateColor),
    modules,
    solid: solid.build("code", raisedColor),
  };
}

/** The plate under the fused solid's cut-back raised corners: a top at z1 and a bottom at z0. */
function addCutFloors(
  mesh: MeshBuilder,
  raised: boolean[][],
  moduleMm: number,
  z0: number,
  z1: number
) {
  const n = raised.length;
  const at = (c: number, r: number) => Boolean(raised[r]?.[c]);
  const point = (i: number, j: number): Point2 => [
    i * moduleMm,
    (n - j) * moduleMm,
  ];
  const gap = PRINT_3D_CORNER_GAP;
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) {
      const nw = at(i - 1, j - 1);
      const ne = at(i, j - 1);
      const sw = at(i - 1, j);
      const se = at(i, j);
      if (!(nw === se && ne === sw && nw !== ne)) {
        continue;
      }
      const here = point(i, j);
      // Each raised cell's corner at (i, j): its neighbours along its two edges
      const cells: [number, number][] = nw
        ? [
            [i - 1, j - 1],
            [i, j],
          ]
        : [
            [i, j - 1],
            [i - 1, j],
          ];
      for (const [c, r] of cells) {
        const corners: [number, number][] = [
          [c, r + 1],
          [c + 1, r + 1],
          [c + 1, r],
          [c, r],
        ];
        const k = corners.findIndex(([ci, cj]) => ci === i && cj === j);
        const before = point(...(corners[(k + 3) % 4] as [number, number]));
        const after = point(...(corners[(k + 1) % 4] as [number, number]));
        const a = [
          here[0] + (before[0] - here[0]) * gap,
          here[1] + (before[1] - here[1]) * gap,
        ] as Point2;
        const b = [
          here[0] + (after[0] - here[0]) * gap,
          here[1] + (after[1] - here[1]) * gap,
        ] as Point2;
        mesh.triangle(
          mesh.vertex(a[0], a[1], z1),
          mesh.vertex(here[0], here[1], z1),
          mesh.vertex(b[0], b[1], z1)
        );
        mesh.triangle(
          mesh.vertex(a[0], a[1], z0),
          mesh.vertex(b[0], b[1], z0),
          mesh.vertex(here[0], here[1], z0)
        );
      }
    }
  }
}

// ── Files ──────────────────────────────────────────────────────────────────

/** A mesh as a binary STL file (millimetres). */
export function meshToSTL(mesh: QRMesh, header = "QRdx 3D print"): Uint8Array {
  const count = mesh.triangles.length / 3;
  const bytes = new Uint8Array(84 + count * 50);
  const view = new DataView(bytes.buffer);
  const label = new TextEncoder().encode(header.slice(0, 80));
  bytes.set(label.subarray(0, 80), 0);
  view.setUint32(80, count, true);
  const p = mesh.positions;
  let offset = 84;
  for (let t = 0; t < count; t++) {
    const ia = (mesh.triangles[t * 3] as number) * 3;
    const ib = (mesh.triangles[t * 3 + 1] as number) * 3;
    const ic = (mesh.triangles[t * 3 + 2] as number) * 3;
    const ax = p[ia] as number;
    const ay = p[ia + 1] as number;
    const az = p[ia + 2] as number;
    const bx = p[ib] as number;
    const by = p[ib + 1] as number;
    const bz = p[ib + 2] as number;
    const cx = p[ic] as number;
    const cy = p[ic + 1] as number;
    const cz = p[ic + 2] as number;
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    for (const value of [nx, ny, nz, ax, ay, az, bx, by, bz, cx, cy, cz]) {
      view.setFloat32(offset, value, true);
      offset += 4;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return bytes;
}

/**
 * The code as a binary STL for 3D printing: the plate and the raised
 * modules as one solid (see `getQR3DModel`), in millimetres.
 */
export function getQRAsSTL(
  props: QRProps,
  options: Print3DOptions = {}
): Uint8Array {
  return meshToSTL(getQR3DModel(props, options).solid);
}

const coordinate = (value: number) => {
  const rounded = Math.round(value * 10_000) / 10_000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

function meshXml(mesh: QRMesh): string {
  const vertices: string[] = [];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    vertices.push(
      `<vertex x="${coordinate(mesh.positions[i] as number)}" y="${coordinate(mesh.positions[i + 1] as number)}" z="${coordinate(mesh.positions[i + 2] as number)}"/>`
    );
  }
  const triangles: string[] = [];
  for (let i = 0; i < mesh.triangles.length; i += 3) {
    triangles.push(
      `<triangle v1="${mesh.triangles[i]}" v2="${mesh.triangles[i + 1]}" v3="${mesh.triangles[i + 2]}"/>`
    );
  }
  return `<mesh><vertices>${vertices.join("")}</vertices><triangles>${triangles.join("")}</triangles></mesh>`;
}

/** The 3MF model document for a model (its plate and modules as two parts). */
export function model3MFXml(model: QR3DModel): string {
  const color = (hex: string) => `${hex.toUpperCase()}FF`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    '<metadata name="Application">QRdx</metadata>',
    "<resources>",
    `<basematerials id="1"><base name="Plate" displaycolor="${color(model.plate.color)}"/><base name="Modules" displaycolor="${color(model.modules.color)}"/></basematerials>`,
    `<object id="2" type="model" name="Plate" pid="1" pindex="0">${meshXml(model.plate)}</object>`,
    `<object id="3" type="model" name="Modules" pid="1" pindex="1">${meshXml(model.modules)}</object>`,
    '<object id="4" type="model" name="QR code"><components><component objectid="2"/><component objectid="3"/></components></object>',
    "</resources>",
    '<build><item objectid="4"/></build>',
    "</model>",
  ].join("");
}

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';

const RELATIONSHIPS =
  '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';

/**
 * The code as a 3MF file for 3D printing: the plate and the raised modules
 * as two objects of one model, each in its colour (see `getQR3DModel`), so a
 * printer with two filaments prints them in two colours. The zip is written
 * with fflate, loaded when this is called.
 */
export async function getQRAs3MF(
  props: QRProps,
  options: Print3DOptions = {}
): Promise<Uint8Array> {
  const model = getQR3DModel(props, options);
  const { strToU8, zipSync } = await import("fflate");
  return zipSync(
    {
      // Flat paths: no folder entries, which some package readers refuse
      "[Content_Types].xml": strToU8(CONTENT_TYPES),
      "_rels/.rels": strToU8(RELATIONSHIPS),
      "3D/3dmodel.model": strToU8(model3MFXml(model)),
    },
    { level: 6 }
  );
}

/** MIME types and extensions of the 3D print files. */
export const PRINT_3D_FORMATS = {
  stl: { mimeType: "model/stl", extension: "stl" },
  "3mf": { mimeType: "model/3mf", extension: "3mf" },
} as const;

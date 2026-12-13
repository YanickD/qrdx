// Where a code goes in a scene, and how big it would be printed. Pure: the
// scene catalogue (./scenes.ts) gives each scene's blank area and the code's
// printed width, and these turn them into the code's corners in the scene's
// pixels and into the module size behind the "too dense" warning.

import {
  fromMillimeters,
  MIN_MODULE_MM,
  scanDistanceForModule,
} from "@/lib/print-size";
import { type Point, project, type Quad, squareToQuad } from "./homography";

/** The blank area a code is printed on, as one scene shows it. */
export interface PrintArea {
  /** Its corners in the scene picture's pixels (top left, top right, bottom right, bottom left). */
  corners: Quad;
  /** Its real width (top edge) in millimetres. */
  widthMm: number;
  /** Its real height (left edge) in millimetres. */
  heightMm: number;
}

/** Where the code sits in its area, in millimetres. */
export interface CodeSpot {
  /** The code picture's printed width, quiet zone included. */
  widthMm: number;
  /** The code's centre, from the area's top left; the area's centre when unset. */
  center?: Point;
}

export interface Placement {
  /** The code picture's corners in the scene's pixels. */
  quad: Quad;
  /** Printed size of the code picture, after fitting it in the area. */
  widthMm: number;
  heightMm: number;
}

/**
 * The code picture's corners in a scene. `aspect` is the picture's height
 * over its width (1 for a plain code, more under a frame's label). The code
 * keeps its printed width unless the area is too small for it, and it always
 * stays inside the area.
 */
export function placeCode(
  area: PrintArea,
  spot: CodeSpot,
  aspect = 1,
): Placement {
  if (!(aspect > 0)) throw new RangeError("aspect must be positive");
  if (!(area.widthMm > 0 && area.heightMm > 0 && spot.widthMm > 0)) {
    throw new RangeError("sizes must be positive");
  }
  const widthMm = Math.min(spot.widthMm, area.widthMm, area.heightMm / aspect);
  const heightMm = widthMm * aspect;
  const [cx, cy] = spot.center ?? [area.widthMm / 2, area.heightMm / 2];
  const left = clamp(cx - widthMm / 2, 0, area.widthMm - widthMm);
  const top = clamp(cy - heightMm / 2, 0, area.heightMm - heightMm);
  const map = squareToQuad(area.corners);
  const at = (x: number, y: number) =>
    project(map, [x / area.widthMm, y / area.heightMm]);
  return {
    quad: [
      at(left, top),
      at(left + widthMm, top),
      at(left + widthMm, top + heightMm),
      at(left, top + heightMm),
    ],
    widthMm,
    heightMm,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export interface PrintedSize {
  /** One module's printed size. */
  moduleMm: number;
  /** Modules this small don't print reliably (lib/print-size MIN_MODULE_MM). */
  tooDense: boolean;
  /** About how far it scans from, in centimetres; null when too dense. */
  scanCm: number | null;
}

/**
 * What printing a code `widthMm` wide means, for a code `modulesAcross`
 * modules wide (quiet zone included, as the picture is drawn).
 */
export function printedSize(
  widthMm: number,
  modulesAcross: number,
): PrintedSize {
  if (!(widthMm > 0) || !(modulesAcross > 0)) {
    throw new RangeError("sizes must be positive");
  }
  const moduleMm = widthMm / modulesAcross;
  // The same hair of tolerance the Print-ready tab gives a rounded width.
  const tooDense = moduleMm < MIN_MODULE_MM - 1e-9;
  return {
    moduleMm,
    tooDense,
    scanCm: tooDense
      ? null
      : fromMillimeters(scanDistanceForModule(moduleMm), "cm"),
  };
}

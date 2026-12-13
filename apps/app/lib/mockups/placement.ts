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
  /** About how far it scans from, in millimetres; null when too dense. */
  scanMm: number | null;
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
    scanMm: tooDense ? null : scanDistanceForModule(moduleMm),
  };
}

/** The Print-ready tab's units: millimetres (shown as cm here) or inches. */
export type SizeUnit = "mm" | "in";

export interface SizeReadout {
  /** The printed width, to one decimal. */
  width: number;
  widthUnit: "cm" | "in";
  /** The scan distance, rounded the way the Print-ready tab rounds it. */
  distance: number | null;
  distanceUnit: "cm" | "m" | "in" | "ft" | null;
}

/**
 * A printed width and scan distance in the Print-ready tab's unit: cm and
 * cm or m (from 1 m), or inches and inches or feet (from 24 in), rounded as
 * that tab's "Scans from up to about" line rounds them.
 */
export function sizeReadout(
  widthMm: number,
  scanMm: number | null,
  unit: SizeUnit,
): SizeReadout {
  const tenth = (value: number) => Math.round(value * 10) / 10;
  if (unit === "in") {
    const inches = scanMm === null ? null : fromMillimeters(scanMm, "in");
    const feet = inches !== null && inches >= 24;
    return {
      width: tenth(fromMillimeters(widthMm, "in")),
      widthUnit: "in",
      distance:
        inches === null ? null : feet ? tenth(inches / 12) : Math.round(inches),
      distanceUnit: inches === null ? null : feet ? "ft" : "in",
    };
  }
  const metres = scanMm !== null && scanMm >= 1000;
  return {
    width: tenth(fromMillimeters(widthMm, "cm")),
    widthUnit: "cm",
    distance:
      scanMm === null
        ? null
        : metres
          ? tenth(fromMillimeters(scanMm, "m"))
          : Math.round(fromMillimeters(scanMm, "cm")),
    distanceUnit: scanMm === null ? null : metres ? "m" : "cm",
  };
}

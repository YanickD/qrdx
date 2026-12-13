// The 3D print's sizes and defaults, apart from the mesh code (print-3d.ts)
// and free of imports, so copy that quotes them (the docs, through the
// app's product facts) can read them without loading the engine.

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

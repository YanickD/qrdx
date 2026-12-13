// The print-size copy of an AI art image, from the delivered image (1024 px):
// 1. Find the code's grid in it again (lib/ai/art-blend.ts locateGrid, on
//    the module map rebuilt from the text: ./module-map.ts).
// 2. Resample it to the print size with Lanczos-3 (./lanczos.ts).
// 3. Re-run the least blend at the strength the delivered image was made
//    with, on the big image's own pixels (nothing for an image delivered as
//    drawn, nothing for an Image QR redraw, which is already all code).
// 4. Draw the fixed patterns crisp at the new size (./crisp.ts).
// 5. The print gate (printGate below). Only if it fails, the strength climbs
//    toward the run's own cap (its QR visibility), as the least blend would.
// Pure pixel math: it runs in the browser (the art is never sent back to
// the server: ./print-pack.worker.ts) and in tests on fake images.
//
// What scripts/ai/art-print-eval.ts found on real art (13 Dec 2026), which
// set this order: jsQR, the delivery gate's decoder, finds no code at all in
// a 3072 px copy, not even in an exact 3× nearest-neighbour enlargement of
// an image it reads at 1024 px (its binarizer averages 40 px, under one
// 68 px module, so the art inside each module reads as noise). Only forcing
// every data module (strength 0.7 and up, which visibly changes 11 to 26%
// of the pixels) gets it to read one. So the gate reads the copy at the size
// the art was delivered and checked at, which is also about the size a
// phone's camera sees it; zbarimg reads the full size in the eval.

// The worker's QR library: the React-free "qrdx/core".
import {
  type DecodedImage,
  getQRSymbol,
  PIXEL_SCAN_SIZES,
  scanQRPixels,
} from "qrdx/core";
import type {
  AIArtVariant,
  ArtMode,
} from "@/components/sections/ai-art/config";
import {
  correctArt,
  leastBlendBounds,
  locateGrid,
  type ModuleGrid,
  type PixelScan,
  type QRModuleMap,
} from "@/lib/ai/art-blend-core";
import { crispFixedPatterns } from "./crisp";
import { resizeLanczos } from "./lanczos";
import {
  artModuleMap,
  artSymbolProps,
  blendStyleFor,
  expectedArtGrid,
} from "./module-map";

/** Print resolution the PNG and PDF declare, dots per inch. */
export const ART_PRINT_DPI = 300;

/**
 * Code widths the gate reads through the camera model: the least blend's
 * (art-blend.ts LEAST_BLEND_SCAN_SIZES, the delivery gate's plus a smaller
 * one), from qrdx/core here.
 */
export const PRINT_GATE_SIZES: readonly number[] = [200, ...PIXEL_SCAN_SIZES];

/** The delivery gate's decode (scanQRPixels), on any RGBA pixels. */
export const scanArtPixels: PixelScan = async (pixels, text, sizes) => {
  // A clamped view of the same bytes: scanQRPixels copies anything else.
  const data = new Uint8ClampedArray(
    pixels.data.buffer,
    pixels.data.byteOffset,
    pixels.data.byteLength,
  );
  const image = { width: pixels.width, height: pixels.height, data };
  return (await scanQRPixels(image, text, { sizes })).passed;
};

/**
 * The print gate: the print copy, shrunk back to the size the art was
 * delivered at (`side`), decodes to `text` as it is and through the
 * phone-camera model at the least blend's sizes (the delivery gate's and a
 * smaller one). `scan` is the decode (tests pass a fake).
 */
export async function printGate(
  print: DecodedImage,
  text: string,
  side: number,
  scan: PixelScan = scanArtPixels,
): Promise<boolean> {
  const shrunk =
    print.width === side ? print : resizeLanczos(print, side, side);
  return scan(shrunk, text, PRINT_GATE_SIZES);
}

/**
 * Strengths tried after the delivered one, as shares of the way from it to
 * the run's cap. Only when the gate fails at the delivered strength.
 */
const CLIMB = [0.15, 0.4, 1];

export interface PrintArtInput {
  /** The delivered image, as RGBA pixels */
  pixels: DecodedImage;
  /** Exactly what the code encodes */
  text: string;
  /** How the code sits in the art; code mode when unknown */
  mode?: ArtMode;
  blend: AIArtVariant["blend"];
  blendStrength: number;
  /** The run's QR visibility: the strength may climb only to its cap */
  visibility: number;
  /** Side of the print copy, px */
  size: number;
  scan?: PixelScan;
  /** Called before each step, so a caller can report progress or yield */
  onStep?: (step: PrintArtStep) => void | Promise<void>;
}

export type PrintArtStep = "locate" | "resample" | "correct" | "check";

export interface PrintArt {
  pixels: DecodedImage;
  /**
   * The blend strength re-run at print size (0: none), or null when the
   * code's grid wasn't found and the copy is only resampled
   */
  strength: number | null;
  /** The code's grid in the print copy, when found */
  grid: ModuleGrid | null;
  map: QRModuleMap;
  /** Gate runs */
  tries: number;
}

const scaled = (grid: ModuleGrid, k: number): ModuleGrid => ({
  left: grid.left * k,
  top: grid.top * k,
  pitch: grid.pitch * k,
  fit: grid.fit,
});

/** The strengths to try, from the delivered one up to the run's cap. */
export function printStrengths(
  blend: AIArtVariant["blend"],
  blendStrength: number,
  visibility: number,
): number[] {
  // An Image QR redraw is all code already: strengthening it would fill its
  // halftone dots, so it starts from the resampled image.
  const from = blend === "least" ? Math.min(Math.max(blendStrength, 0), 1) : 0;
  const cap = Math.max(from, leastBlendBounds(visibility).cap);
  // The delivered image already carries its blend: first try it resampled
  // with its patterns crisp, then the blend re-run at the new size.
  return [0, from, ...CLIMB.map((t) => from + (cap - from) * t)]
    .map((s) => Math.round(s * 1000) / 1000)
    .filter((s, i, all) => all.indexOf(s) === i);
}

/**
 * The print copy of `pixels` at `size` px, or null when no strength the
 * run's visibility allows passes the gate (the caller offers the delivered
 * image instead).
 */
export async function makePrintArt({
  pixels,
  text,
  mode = "code",
  blend,
  blendStrength,
  visibility,
  size,
  scan = scanArtPixels,
  onStep,
}: PrintArtInput): Promise<PrintArt | null> {
  const map = artModuleMap(getQRSymbol(artSymbolProps(text)));
  const style = blendStyleFor(mode);
  await onStep?.("locate");
  const found = locateGrid(
    pixels,
    map,
    expectedArtGrid(map.size, mode, pixels.width),
    { wide: style.wideSearch },
  );
  await onStep?.("resample");
  const big = resizeLanczos(pixels, size, size);
  let tries = 0;
  const passes = async (candidate: DecodedImage) => {
    tries++;
    await onStep?.("check");
    return printGate(candidate, text, pixels.width, scan);
  };

  // The code isn't where its map says (the model didn't draw this one, or
  // an Image QR redraw fits worse): resampled only, if that scans.
  if (found.fit < style.minFit) {
    return (await passes(big))
      ? { pixels: big, strength: null, grid: null, map, tries }
      : null;
  }

  const grid = scaled(found, size / pixels.width);
  for (const strength of printStrengths(blend, blendStrength, visibility)) {
    await onStep?.("correct");
    const blended =
      strength > 0 ? correctArt(big, map, grid, strength, style) : big;
    const candidate = crispFixedPatterns(blended, map, grid);
    if (await passes(candidate)) {
      return { pixels: candidate, strength, grid, map, tries };
    }
  }
  return null;
}

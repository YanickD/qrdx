// The print pack's facts, file names and zip. Pure: the worker
// (./print-pack.worker.ts) makes the files, the dialog writes the README's
// words (they're translated), this puts them together.

import { zipSync } from "fflate";
import {
  MIN_MODULE_MM,
  mmToInches,
  scanDistanceForModule,
} from "@/lib/print-size";

/**
 * Print resolution the PNG and PDF declare, dots per inch. Here, not in
 * ./print-art.ts, so the page can read it without loading qrdx/core.
 */
export const ART_PRINT_DPI = 300;
/** Side of the web copy, px. */
export const ART_WEB_SIZE = 1600;
/** JPEG quality of the web copy, 0–1. */
export const ART_WEB_QUALITY = 0.9;

export interface PrintFacts {
  /** The print's side at the declared resolution */
  widthMm: number;
  widthIn: number;
  /** One module of the code at that size */
  moduleMm: number;
  /**
   * About how far a phone reads it from at that size, in mm
   * (lib/print-size scanDistanceForModule); null when the modules are under
   * MIN_MODULE_MM
   */
  scanDistanceMm: number | null;
}

/** What `size` px at `dpi` prints as, for a code `pitch` px per module. */
export function printFacts(
  size: number,
  dpi: number,
  pitch: number,
): PrintFacts {
  const widthMm = (size / dpi) * 25.4;
  const moduleMm = (pitch / size) * widthMm;
  return {
    widthMm,
    widthIn: mmToInches(widthMm),
    moduleMm,
    scanDistanceMm:
      moduleMm >= MIN_MODULE_MM ? scanDistanceForModule(moduleMm) : null,
  };
}

export interface PrintPackNames {
  zip: string;
  png: string;
  pdf: string;
  jpg: string;
  svg: string;
  readme: string;
}

/** Readable file names without spaces; the zip's carries the seed. */
export function printPackNames(
  seed: number,
  size: number,
  widthCm: number,
): PrintPackNames {
  const cm = Math.round(widthCm);
  return {
    zip: `qrdx-ai-art-${seed}-print-pack.zip`,
    png: `ai-art-print-${size}px-300dpi.png`,
    pdf: `ai-art-print-${cm}cm.pdf`,
    jpg: `ai-art-web-${ART_WEB_SIZE}px.jpg`,
    svg: "plain-qr-code.svg",
    readme: "README.txt",
  };
}

export interface PrintPackFiles {
  png: Uint8Array;
  pdf: Uint8Array;
  jpg: Uint8Array;
  svg: string;
  readme: string;
}

const encoder = new TextEncoder();

/**
 * The zip. The images and the PDF are stored as they are (they're
 * compressed already); the text files are deflated. Dated `date` so the
 * archive doesn't depend on the clock (tests pass a fixed one).
 */
export function buildPrintPackZip(
  files: PrintPackFiles,
  names: PrintPackNames,
  date = new Date(),
): Uint8Array {
  const stored = { level: 0 as const, mtime: date };
  const text = { level: 9 as const, mtime: date };
  return zipSync({
    [names.readme]: [encoder.encode(files.readme), text],
    [names.png]: [files.png, stored],
    [names.pdf]: [files.pdf, stored],
    [names.jpg]: [files.jpg, stored],
    [names.svg]: [encoder.encode(files.svg), text],
  });
}

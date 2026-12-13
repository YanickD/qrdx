// The print PNG, or the whole print pack's files, from a delivered AI art
// image: the same steps in the worker (./print-pack.worker.ts) and, where a
// worker can't run, on the page (./client.ts). Browser APIs only for
// decoding and the JPEG (./image-io.ts); everything else is the pure
// modules next to this one.

// The worker's QR library: the React-free "qrdx/core".
import { toSVGString } from "qrdx/core";
import type {
  AIArtVariant,
  ArtMode,
} from "@/components/sections/ai-art/config";
import { encodePng } from "@/lib/ai/art-blend-core";
import { dataUrlBytes, decodeImage, encodeJpeg } from "./image-io";
import { resizeLanczos } from "./lanczos";
import { CODE_QUIET_ZONE_MODULES, plainCodeProps } from "./module-map";
import {
  ART_PRINT_DPI,
  ART_WEB_QUALITY,
  ART_WEB_SIZE,
  type PrintFacts,
  printFacts,
} from "./pack";
import { pngToPdf } from "./pdf";
import { withPngDpi } from "./png";
import { makePrintArt, type PrintArtStep, printGate } from "./print-art";

export interface PrintRequest {
  /** The print PNG only, or every file of the pack */
  kind: "png" | "pack";
  /** The delivered image, as a data: URL */
  imageUrl: string;
  text: string;
  mode?: ArtMode;
  blend: AIArtVariant["blend"];
  blendStrength: number;
  visibility: number;
  /** Side of the print copy, px */
  size: number;
}

export type PrintStep = PrintArtStep | "encode" | "pack";

export interface PrintFiles {
  /** The print copy, 300 dpi in its pHYs */
  png: Uint8Array;
  /** The pack's other files (kind "pack") */
  pdf?: Uint8Array;
  jpg?: Uint8Array;
  svg?: string;
  facts: PrintFacts;
  /** The blend strength re-run at print size; null when only resampled */
  strength: number | null;
}

/**
 * The files for `request`, each one checked to scan (the PDF holds the
 * PNG's own pixels). Null when the print copy doesn't pass the gate.
 * Throws when an image can't be read or written.
 */
export async function makePrintFiles(
  request: PrintRequest,
  onStep?: (step: PrintStep) => void | Promise<void>,
): Promise<PrintFiles | null> {
  const delivered = await decodeImage(dataUrlBytes(request.imageUrl));
  const print = await makePrintArt({
    pixels: delivered,
    text: request.text,
    mode: request.mode,
    blend: request.blend,
    blendStrength: request.blendStrength,
    visibility: request.visibility,
    size: request.size,
    onStep,
  });
  if (!print) return null;
  await onStep?.("encode");
  const png = withPngDpi(encodePng(print.pixels), ART_PRINT_DPI);
  // Without a grid (only resampled), the module size code mode draws.
  const pitch =
    print.grid?.pitch ??
    request.size / (print.map.size + 2 * CODE_QUIET_ZONE_MODULES);
  const facts = printFacts(request.size, ART_PRINT_DPI, pitch);
  const files: PrintFiles = { png, facts, strength: print.strength };
  if (request.kind === "png") return files;

  await onStep?.("pack");
  files.pdf = pngToPdf(png, {
    widthMm: facts.widthMm,
    title: "QRdx AI art, print size",
  });
  // The web copy, from the print copy, checked again as a JPEG.
  const web = resizeLanczos(print.pixels, ART_WEB_SIZE, ART_WEB_SIZE);
  const jpg = await encodeJpeg(web, ART_WEB_QUALITY);
  if (
    !(await printGate(await decodeImage(jpg), request.text, delivered.width))
  ) {
    return null;
  }
  files.jpg = jpg;
  files.svg = toSVGString(plainCodeProps(request.text, 1024, 4));
  return files;
}

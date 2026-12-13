// The print PNG, or the whole print pack's files, from a delivered AI art
// image: the same steps in the worker (./print-pack.worker.ts) and, where a
// worker can't run, on the page (./client.ts). Browser APIs only for
// decoding and the JPEG (createImageBitmap, OffscreenCanvas or a canvas);
// everything else is the pure modules next to this one.

import { type DecodedImage, toSVGString } from "qrdx";
import type {
  AIArtVariant,
  ArtMode,
} from "@/components/sections/ai-art/config";
import { encodePng } from "@/lib/ai/art-blend";
import { resizeLanczos } from "./lanczos";
import { CODE_QUIET_ZONE_MODULES, plainCodeProps } from "./module-map";
import {
  ART_WEB_QUALITY,
  ART_WEB_SIZE,
  type PrintFacts,
  printFacts,
} from "./pack";
import { pngToPdf } from "./pdf";
import { withPngDpi } from "./png";
import {
  ART_PRINT_DPI,
  makePrintArt,
  type PrintArtStep,
  printGate,
} from "./print-art";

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

/** A data: URL's bytes, without fetch (the CSP keeps data: out of connect-src). */
function dataUrlBytes(url: string): Uint8Array {
  const binary = atob(url.slice(url.indexOf(",") + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

type Canvas2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** A canvas of `width` × `height`: offscreen where the browser has it. */
function canvas(width: number, height: number) {
  if (typeof OffscreenCanvas !== "undefined") {
    const surface = new OffscreenCanvas(width, height);
    const context = surface.getContext("2d");
    if (!context) throw new Error("Could not get a canvas context");
    return {
      context: context as Canvas2D,
      toBlob: (type: string, quality?: number) =>
        surface.convertToBlob({ type, quality }),
    };
  }
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  const context = surface.getContext("2d");
  if (!context) throw new Error("Could not get a canvas context");
  return {
    context: context as Canvas2D,
    toBlob: (type: string, quality?: number) =>
      new Promise<Blob>((resolve, reject) =>
        surface.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("No image"))),
          type,
          quality,
        ),
      ),
  };
}

/** An image file's RGBA pixels, as drawn (no colour conversion). */
export async function decodeImage(bytes: Uint8Array): Promise<DecodedImage> {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const { width, height } = bitmap;
  const { context } = canvas(width, height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = context.getImageData(0, 0, width, height);
  return {
    width,
    height,
    data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
  };
}

/** `pixels` as a JPEG of `quality` (0–1). */
async function encodeJpeg(
  pixels: DecodedImage,
  quality: number,
): Promise<Uint8Array> {
  const { context, toBlob } = canvas(pixels.width, pixels.height);
  const clamped = new Uint8ClampedArray(
    pixels.data.buffer,
    pixels.data.byteOffset,
    pixels.data.byteLength,
  );
  context.putImageData(new ImageData(clamped, pixels.width, pixels.height), 0, 0);
  const blob = await toBlob("image/jpeg", quality);
  return new Uint8Array(await blob.arrayBuffer());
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
  if (!(await printGate(await decodeImage(jpg), request.text, delivered.width))) {
    return null;
  }
  files.jpg = jpg;
  files.svg = toSVGString(plainCodeProps(request.text, 1024, 4));
  return files;
}

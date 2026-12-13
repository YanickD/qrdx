// Reading and writing images in the browser, on the page or in a worker:
// createImageBitmap, and an OffscreenCanvas where there is one (a canvas
// element otherwise).

import type { DecodedImage } from "qrdx/core";

/** A data: URL's bytes, without fetch (the CSP keeps data: out of connect-src). */
export function dataUrlBytes(url: string): Uint8Array {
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
export async function encodeJpeg(
  pixels: DecodedImage,
  quality: number,
): Promise<Uint8Array> {
  const { context, toBlob } = canvas(pixels.width, pixels.height);
  // The pixels' own buffer, never a shared one (ImageData takes no other).
  const clamped = new Uint8ClampedArray(
    pixels.data.buffer as ArrayBuffer,
    pixels.data.byteOffset,
    pixels.data.byteLength,
  );
  context.putImageData(
    new ImageData(clamped, pixels.width, pixels.height),
    0,
    0,
  );
  const blob = await toBlob("image/jpeg", quality);
  return new Uint8Array(await blob.arrayBuffer());
}

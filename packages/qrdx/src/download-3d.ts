// The 3D outputs in a browser: the isometric picture as SVG markup or a PNG
// (drawn on a canvas, like the other image formats) and the 3D print files
// as downloads. The drawing itself is DOM-free (isometric.ts, print-3d.ts);
// only the logo loading, the canvas and the download link need a page.
import type { QRProps } from "../types";
import { downloadFile } from "./download";
import { withEmbeddedLogo } from "./export";
import {
  ISOMETRIC_DEFAULTS,
  type IsometricOptions,
  toIsometricSVGString,
} from "./isometric";
import {
  getQRAs3MF,
  getQRAsSTL,
  PRINT_3D_FORMATS,
  type Print3DOptions,
} from "./print-3d";
import { blobToDataUrl } from "./webp";

/** The formats the isometric picture downloads as. */
export type IsometricFormat = "svg" | "png";

/** The formats a 3D print downloads as. */
export type Print3DFormat = keyof typeof PRINT_3D_FORMATS;

/**
 * The isometric picture as SVG markup with its logo embedded (loaded and
 * turned into a data URL first, as the SVG download does), so the file
 * stands alone. See `toIsometricSVGString` for the options.
 */
export async function getQRAsIsometricSVG(
  props: QRProps,
  options: IsometricOptions = {}
): Promise<string> {
  return toIsometricSVGString(await withEmbeddedLogo(props), options);
}

/**
 * The isometric picture as a PNG, `options.size` pixels wide (its height
 * follows the picture), with a transparent background unless
 * `options.background` is set. Browser only.
 */
export async function getQRAsIsometricPNG(
  props: QRProps,
  options: IsometricOptions = {}
): Promise<Blob> {
  const svg = await getQRAsIsometricSVG(props, options);
  const width = Math.round(options.size ?? ISOMETRIC_DEFAULTS.size);
  // The picture's height follows its viewBox (x y width height)
  const [, , boxWidth = 0, boxHeight = 0] =
    svg
      .match(/viewBox="([^"]+)"/)?.[1]
      ?.split(" ")
      .map(Number) ?? [];
  const height =
    boxWidth > 0 && boxHeight > 0
      ? Math.max(Math.round((width * boxHeight) / boxWidth), 1)
      : width;
  const image = new Image();
  const bytes = new TextEncoder().encode(svg);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
    ""
  );
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () =>
      reject(new Error("The 3D picture could not be drawn on a canvas"));
    image.src = `data:image/svg+xml;base64,${btoa(binary)}`;
  });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not get a canvas to draw the 3D picture on");
  }
  context.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  canvas.remove();
  if (!blob) {
    throw new Error("The canvas could not make a PNG of the 3D picture");
  }
  return blob;
}

/** Downloads the isometric picture as SVG or PNG (browser only). */
export async function downloadQRAsIsometric(
  props: QRProps,
  options: IsometricOptions & {
    format?: IsometricFormat;
    filename?: string;
  } = {}
): Promise<void> {
  const { format = "png", filename, ...drawing } = options;
  const name = filename ?? `qr-code-3d.${format}`;
  if (format === "svg") {
    const svg = await getQRAsIsometricSVG(props, drawing);
    downloadFile(`data:image/svg+xml,${encodeURIComponent(svg)}`, name);
    return;
  }
  downloadFile(
    await blobToDataUrl(await getQRAsIsometricPNG(props, drawing)),
    name
  );
}

/** The 3D print file as bytes: STL (one fused solid) or 3MF (two colours). */
export async function getQRAs3DPrint(
  props: QRProps,
  format: Print3DFormat,
  options: Print3DOptions = {}
): Promise<Uint8Array> {
  return format === "3mf"
    ? await getQRAs3MF(props, options)
    : getQRAsSTL(props, options);
}

/**
 * Downloads the code as a 3D print file (browser only): "stl" (default) or
 * "3mf". Throws a RangeError for sizes outside `PRINT_3D_LIMITS`.
 */
export async function downloadQRAs3DPrint(
  props: QRProps,
  options: Print3DOptions & { format?: Print3DFormat; filename?: string } = {}
): Promise<void> {
  const { format = "stl", filename, ...print } = options;
  const bytes = await getQRAs3DPrint(props, format, print);
  const { mimeType, extension } = PRINT_3D_FORMATS[format];
  // A copy into a plain ArrayBuffer: Blob takes no view of a shared one
  const blob = new Blob([bytes.slice().buffer], { type: mimeType });
  downloadFile(await blobToDataUrl(blob), filename ?? `qr-code.${extension}`);
}

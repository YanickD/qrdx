// "See it on…" in the browser: the scene picture drawn on a canvas at the
// size asked for, the code composited onto it (./composite.ts), and the
// result as a canvas (the view) or a PNG (the download). Browser only.

import { compositeCode, type Pixels } from "./composite";
import { type Quad, quadBounds, scaleQuad } from "./homography";
import { type Placement, placeCode } from "./placement";
import type { MockupScene } from "./scenes";

/** The download's width in pixels (its height follows the scene). */
export const MOCKUP_DOWNLOAD_WIDTH = 2000;

/** What a code picture can be: a URL (data:, blob: or a path) or a drawn canvas. */
export type CodeSource = string | HTMLCanvasElement | HTMLImageElement;

const pictures = new Map<string, Promise<HTMLImageElement>>();

/**
 * Whether a picture comes from another origin (the assets host, for AI art
 * and ready-made designs). Its pixels can only be read back from a canvas
 * when it's asked for with CORS, so those get `crossOrigin`; data:, blob:
 * and same-origin paths don't need it.
 */
export function needsCors(src: string, pageOrigin: string): boolean {
  if (!/^(https?:)?\/\//i.test(src)) return false;
  try {
    return new URL(src, pageOrigin).origin !== pageOrigin;
  } catch {
    return false;
  }
}

/** A picture, loaded once per URL. */
export function loadPicture(src: string): Promise<HTMLImageElement> {
  const known = pictures.get(src);
  if (known) return known;
  const loading = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    if (needsCors(src, window.location.origin)) image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => {
      pictures.delete(src);
      reject(new Error(`Couldn't load ${src.slice(0, 60)}`));
    };
    image.src = src;
  });
  pictures.set(src, loading);
  return loading;
}

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser can't draw on a canvas");
  return ctx;
}

/** The code picture as pixels, at most `maxSide` on its longer side. */
export async function codePixels(
  source: CodeSource,
  maxSide = 1024,
): Promise<Pixels> {
  const image = typeof source === "string" ? await loadPicture(source) : source;
  const width =
    image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const height =
    image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  if (!(width > 0 && height > 0)) throw new Error("The code picture is empty");
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = canvasOf(width * scale, height * scale);
  const ctx = context(canvas);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: data.width, height: data.height, data: data.data };
}

export interface RenderedMockup {
  canvas: HTMLCanvasElement;
  placement: Placement;
}

/**
 * The scene at `width` pixels wide with the code on it. Only the pixels
 * under the code are read back and composited.
 */
export async function renderMockup(
  scene: MockupScene,
  code: Pixels,
  width: number,
  src = scene.src,
): Promise<RenderedMockup> {
  const picture = await loadPicture(src);
  const height = (width * scene.height) / scene.width;
  const canvas = canvasOf(width, height);
  const ctx = context(canvas);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const placement = placeCode(scene.area, scene.code, code.height / code.width);
  const quad = scaleQuad(placement.quad, canvas.width / scene.width);
  const box = quadBounds(quad, canvas.width, canvas.height);
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  if (w > 0 && h > 0) {
    const region = ctx.getImageData(box.x0, box.y0, w, h);
    const local = quad.map(([x, y]) => [
      x - box.x0,
      y - box.y0,
    ]) as unknown as Quad;
    compositeCode({ width: w, height: h, data: region.data }, code, local);
    ctx.putImageData(region, box.x0, box.y0);
  }
  return { canvas, placement };
}

/** A canvas as a PNG file. */
export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No PNG"))),
      "image/png",
    );
  });
}

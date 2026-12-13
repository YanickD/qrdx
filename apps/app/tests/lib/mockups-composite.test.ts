// "See it on…" compositing (lib/mockups/composite.ts): the code laid on the
// scene like ink (a multiply), only inside its corners, and a real code
// composited into a scene photo at download size still scans.
import { join } from "node:path";
import { scanQRPixels } from "qrdx";
import { getQRAsPNG } from "qrdx/node";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  compositeCode,
  INK_STRENGTH,
  type Pixels,
} from "@/lib/mockups/composite";
import type { Quad } from "@/lib/mockups/homography";
import { scaleQuad } from "@/lib/mockups/homography";
import { placeCode } from "@/lib/mockups/placement";
import { sceneById } from "@/lib/mockups/scenes";

const PUBLIC = join(import.meta.dirname, "../../public");

const solid = (width: number, height: number, rgb: number): Pixels => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4).map((_, i) =>
    i % 4 === 3 ? 255 : rgb,
  ),
});

const at = (pixels: Pixels, x: number, y: number) =>
  pixels.data[(y * pixels.width + x) * 4];

const MIDDLE: Quad = [
  [10, 10],
  [30, 10],
  [30, 30],
  [10, 30],
];

describe("compositeCode", () => {
  it("darkens the surface under dark modules by the ink strength", () => {
    const scene = solid(40, 40, 200);
    compositeCode(scene, solid(8, 8, 0), MIDDLE);
    expect(at(scene, 20, 20)).toBe(Math.round(200 * (1 - INK_STRENGTH)));
  });

  it("leaves the surface as it is under light modules and outside the code", () => {
    const scene = solid(40, 40, 180);
    compositeCode(scene, solid(8, 8, 255), MIDDLE);
    expect(at(scene, 20, 20)).toBe(180);
    const dark = solid(40, 40, 180);
    compositeCode(dark, solid(8, 8, 0), MIDDLE);
    expect(at(dark, 5, 5)).toBe(180);
    expect(at(dark, 35, 20)).toBe(180);
  });
});

async function raw(input: Buffer | string, width?: number): Promise<Pixels> {
  const { data, info } = await sharp(input)
    .resize(width ? { width } : undefined)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data) };
}

describe("a plain code in a scene photo, at download size", () => {
  const TEXT = "https://qrdx.dev/menu";

  it.each([["table-tent"], ["poster"]])("%s scans", async (id) => {
    const scene = sceneById(id);
    if (!scene) throw new Error(`no scene ${id}`);
    const code = await raw(
      Buffer.from(
        await getQRAsPNG(
          { value: TEXT, level: "M", margin: 2 },
          { size: 1024 },
        ),
      ),
    );
    const picture = await raw(join(PUBLIC, scene.src), 2000);
    const { quad } = placeCode(scene.area, scene.code);
    compositeCode(picture, code, scaleQuad(quad, picture.width / scene.width));
    const scan = await scanQRPixels(picture, TEXT, { sizes: [] });
    expect(scan.data).toBe(TEXT);
    expect(scan.passed).toBe(true);
  });
});

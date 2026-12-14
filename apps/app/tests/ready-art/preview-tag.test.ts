// The Preview tag (lib/ready-art/preview-tag.ts): over the top-right finder,
// a code no longer decodes; the clean code still does. Run on the art
// pipeline's own control image for a short link, and on the page's plain
// code geometry.
import { decodePNGPixels, scanQRPixels } from "qrdx";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { type ControlImage, renderControlImage } from "@/lib/ai/art-image";
import {
  modulesAtLevelH,
  PREVIEW_TAG_MODULES,
  previewTagBox,
  previewTagOverlay,
} from "@/lib/ready-art/preview-tag";

const LINK = "https://qrdx.dev/q/Ab3dE9x";

let control: ControlImage;
let size: number;

beforeAll(async () => {
  control = await renderControlImage(LINK);
  size = (await sharp(control.png).metadata()).width as number;
});

async function scan(png: Uint8Array) {
  const pixels = await decodePNGPixels(png);
  if (!pixels) throw new Error("unreadable PNG");
  return scanQRPixels(pixels, LINK, { sizes: [] });
}

const tagged = (scale = 1) =>
  sharp(control.png)
    .composite([
      {
        input: Buffer.from(
          previewTagOverlay(
            previewTagBox(control.grid, control.modules, size, scale),
            size,
          ),
        ),
      },
    ])
    .png()
    .toBuffer();

describe("the Preview tag", () => {
  it("leaves the clean code readable", async () => {
    expect((await scan(control.png)).data).toBe(LINK);
  });

  it("stops jsQR finding the code at all", async () => {
    expect((await scan(new Uint8Array(await tagged()))).data).toBeNull();
  });

  it("is what stops it: the same tag in the data area leaves the code readable", async () => {
    const box = previewTagBox(control.grid, control.modules, size);
    const middle = {
      ...box,
      x: Math.round(
        control.grid.left +
          (control.modules / 2) * control.grid.pitch -
          box.side / 2,
      ),
      y: Math.round(
        control.grid.top +
          (control.modules / 2) * control.grid.pitch -
          box.side / 2,
      ),
    };
    const png = await sharp(control.png)
      .composite([{ input: Buffer.from(previewTagOverlay(middle, size)) }])
      .png()
      .toBuffer();
    expect((await scan(new Uint8Array(png))).data).toBe(LINK);
  });

  it("stops it at a phone-sized view too", async () => {
    const small = await sharp(await tagged())
      .resize(256, 256)
      .png()
      .toBuffer();
    expect((await scan(new Uint8Array(small))).data).toBeNull();
  });

  it("sits centred on the top-right finder and covers its middle", () => {
    const grid = { left: 100, top: 100, pitch: 10 };
    const box = previewTagBox(grid, 33, 1024);
    expect(box.side).toBe(PREVIEW_TAG_MODULES * 10);
    // The finder's centre: modules 29.5 across, 3.5 down.
    expect(box.x + box.side / 2).toBe(100 + 29.5 * 10);
    expect(box.y + box.side / 2).toBe(100 + 3.5 * 10);
    // Its 3 × 3 middle (modules 28-30, 2-4) is inside the box.
    expect(box.x).toBeLessThanOrEqual(100 + 28 * 10);
    expect(box.x + box.side).toBeGreaterThanOrEqual(100 + 31 * 10);
  });

  it("stays inside the picture", () => {
    const box = previewTagBox({ left: 0, top: -50, pitch: 20 }, 33, 700, 1.8);
    expect(box.x + box.side).toBeLessThanOrEqual(700);
    expect(box.y).toBeGreaterThanOrEqual(0);
  });

  it("knows a short link's code size, as the pipeline draws it", () => {
    expect(modulesAtLevelH(LINK)).toBe(control.modules);
    expect(modulesAtLevelH("x".repeat(500))).toBeNull();
  });
});

// The 3D picture (src/isometric.ts): its options, the eye frames it redraws,
// and that what it draws still reads (rendered by resvg, read by ZXing in
// both views and by jsQR at the front view, which it reads at every size).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Resvg } from "@resvg/resvg-js";
import jsQR from "jsqr";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import {
  ISOMETRIC_CORNER_EYES,
  ISOMETRIC_DEFAULTS,
  ISOMETRIC_HEIGHT_LIMITS,
  ISOMETRIC_VIEWS,
  isometricRedrawsEyes,
  toIsometricSVGString,
} from "../src/isometric";
import { getQRAsIsometricPNG } from "../src/node";
import type { QRProps } from "../types";

const require = createRequire(import.meta.url);

beforeAll(async () => {
  const wasm = readFileSync(
    require.resolve("zxing-wasm/reader/zxing_reader.wasm")
  );
  await prepareZXingModule({
    overrides: {
      wasmBinary: wasm.buffer.slice(
        wasm.byteOffset,
        wasm.byteOffset + wasm.byteLength
      ) as ArrayBuffer,
    },
    fireImmediately: true,
  });
});

const VALUE = "https://qrdx.dev/q/Ab3dE9x";
const LOGO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#155dfc"/></svg>'
)}`;

const DESIGNS: Record<string, QRProps> = {
  plain: {
    value: VALUE,
    margin: 4,
    bodyPattern: "square",
    cornerEyePattern: "square",
    cornerEyeDotPattern: "square",
  },
  // The playground's default look: circle dots and gear eyes
  "playground default": {
    value: VALUE,
    margin: 2,
    level: "Q",
    bodyPattern: "circle",
    cornerEyePattern: "gear",
    cornerEyeDotPattern: "circle",
  },
  "dots with a logo": {
    value: VALUE,
    margin: 4,
    size: 512,
    level: "H",
    bodyPattern: "circle",
    cornerEyePattern: "rounded",
    cornerEyeDotPattern: "circle",
    fgColor: "#111111",
    imageSettings: { src: LOGO, width: 120, height: 120, excavate: true },
  },
  "coloured gradient": {
    value: VALUE,
    margin: 4,
    bodyPattern: "rounded",
    cornerEyePattern: "rounded",
    cornerEyeDotPattern: "circle",
    fgColor: {
      type: "linear",
      rotation: 45,
      stops: [
        { color: "#155dfc", offset: 0 },
        { color: "#0b2a6b", offset: 1 },
      ],
    },
    eyeColor: "#0b2a6b",
    bgColor: "#f4f7ff",
  },
};

function render(svg: string, width: number) {
  const image = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    background: "#ffffff",
  }).render();
  return {
    data: new Uint8ClampedArray(image.pixels),
    width: image.width,
    height: image.height,
  };
}

async function zxing(image: ReturnType<typeof render>) {
  const [result] = await readBarcodes(image, {
    formats: ["QRCode"],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  return result?.text ?? null;
}

describe("toIsometricSVGString options", () => {
  it("offers the front and corner views, front by default", () => {
    expect(Object.keys(ISOMETRIC_VIEWS)).toEqual(["front", "corner"]);
    expect(ISOMETRIC_DEFAULTS.view).toBe("front");
  });

  it("refuses heights outside the limits and unknown views", () => {
    const props = DESIGNS.plain as QRProps;
    expect(() =>
      toIsometricSVGString(props, { height: ISOMETRIC_HEIGHT_LIMITS.max + 0.1 })
    ).toThrow(RangeError);
    expect(() =>
      toIsometricSVGString(props, { height: ISOMETRIC_HEIGHT_LIMITS.min / 2 })
    ).toThrow(RangeError);
    expect(() =>
      toIsometricSVGString(props, { view: "isometric" as never })
    ).toThrow(RangeError);
  });

  it("is as wide as asked, with its height following the picture", () => {
    const svg = toIsometricSVGString(DESIGNS.plain as QRProps, { size: 640 });
    expect(svg).toMatch(/^<svg [^>]*width="640"/);
    expect(svg).toMatch(/viewBox="[-\d.]+ [-\d.]+ [\d.]+ [\d.]+"/);
  });

  it("draws the light modules raised with the dark ones as pockets", () => {
    const dark = toIsometricSVGString(DESIGNS.plain as QRProps);
    const light = toIsometricSVGString(DESIGNS.plain as QRProps, {
      raise: "light",
    });
    expect(light).not.toBe(dark);
    expect(light).toContain("<clipPath");
  });
});

describe("eye frames in the 3D picture", () => {
  it("redraws the frames zbar misses, and only those", () => {
    const of = (cornerEyePattern: QRProps["cornerEyePattern"]) =>
      isometricRedrawsEyes({ value: VALUE, cornerEyePattern });
    for (const frame of ISOMETRIC_CORNER_EYES) {
      expect(of(frame)).toBe(false);
    }
    expect(of("gear")).toBe(true);
    expect(of("circle")).toBe(true);
    // One eye's own frame is enough
    expect(
      isometricRedrawsEyes({
        value: VALUE,
        cornerEyePattern: "square",
        eyeShapes: { topRight: { outer: "leaf" } },
      })
    ).toBe(true);
  });

  it("draws a gear eye as a rounded square", () => {
    const gear = DESIGNS["playground default"] as QRProps;
    expect(toIsometricSVGString(gear)).toBe(
      toIsometricSVGString({ ...gear, cornerEyePattern: "rounded" })
    );
  });
});

describe("the 3D picture reads", () => {
  for (const [name, props] of Object.entries(DESIGNS)) {
    for (const view of Object.keys(ISOMETRIC_VIEWS)) {
      for (const raise of ["dark", "light"] as const) {
        it(`${name}, ${view} view, ${raise} modules raised (ZXing)`, async () => {
          const svg = toIsometricSVGString(props, {
            view: view as keyof typeof ISOMETRIC_VIEWS,
            raise,
          });
          expect(await zxing(render(svg, 900))).toBe(VALUE);
        });
      }
    }
    it(`${name}, front view (jsQR)`, () => {
      const image = render(toIsometricSVGString(props), 900);
      const result = jsQR(image.data, image.width, image.height);
      expect(result?.data).toBe(VALUE);
    });
  }
});

describe("getQRAsIsometricPNG (Node)", () => {
  it("returns a PNG as wide as asked that reads", async () => {
    const png = await getQRAsIsometricPNG(DESIGNS.plain as QRProps, {
      size: 600,
    });
    expect([...png.subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
    const width = new DataView(png.buffer, png.byteOffset).getUint32(16);
    expect(width).toBe(600);
    const { data, info } = await sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const text = await zxing({
      data: new Uint8ClampedArray(data),
      width: info.width,
      height: info.height,
    });
    expect(text).toBe(VALUE);
  });
});

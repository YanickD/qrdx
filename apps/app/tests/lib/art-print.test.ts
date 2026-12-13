// The AI art print copy and print pack (lib/art-print) on fake images: the
// Lanczos resampler, the module map and grid against the server's own
// control image and scene geometry, the crisp finders, the strength ladder
// and the gate, the PNG's resolution, the PDF, the pack's facts, names and
// zip, the plain-code view and the README. Pure pixel math and bytes: no
// browser, no network, no database.
import { unzipSync } from "fflate";
import { createTranslator } from "next-intl";
import { type DecodedImage, decodePNGPixels, getQRSymbol } from "qrdx";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { printPackReadme } from "@/components/editor/art/ai-art-download-print";
import {
  encodePng,
  LEAST_BLEND_SCAN_SIZES,
  leastBlendBounds,
  moduleKinds,
} from "@/lib/ai/art-blend";
import {
  type ControlImage,
  controlGrid,
  controlProps,
  renderControlImage,
} from "@/lib/ai/art-image";
import { paintGeometry } from "@/lib/ai/art-picture";
import {
  CRISP_DARK_MAX,
  CRISP_LIGHT_MIN,
  crispColor,
  crispFixedPatterns,
  fixedPatterns,
} from "@/lib/art-print/crisp";
import { lanczos3, resizeLanczos } from "@/lib/art-print/lanczos";
import {
  artModuleMap,
  artSymbolProps,
  expectedArtGrid,
  plainCodeProps,
} from "@/lib/art-print/module-map";
import {
  ART_PRINT_DPI,
  buildPrintPackZip,
  printFacts,
  printPackNames,
} from "@/lib/art-print/pack";
import { pngToPdf } from "@/lib/art-print/pdf";
import { plainCodeLayout, plainCodePath } from "@/lib/art-print/plain-view";
import { pngChunks, pngDpi, pngRows, withPngDpi } from "@/lib/art-print/png";
import {
  makePrintArt,
  PRINT_GATE_SIZES,
  printGate,
  printStrengths,
} from "@/lib/art-print/print-art";
import en from "@/messages/en.json";
import { paintedArt, texturedArt } from "../support/ai-art-images";

const TEXT = "https://qrdx.dev/q/Ab3dE9x";

let control: ControlImage;
let textured: DecodedImage;

const pixelsOf = async (png: Uint8Array) => {
  const pixels = await decodePNGPixels(png);
  if (!pixels) throw new Error("unreadable PNG");
  return pixels;
};

/** A flat RGB image, opaque. */
function flat(width: number, height: number, rgb: [number, number, number]) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data.set([...rgb, 255], i);
  }
  return { width, height, data };
}

/** Deterministic noise, no code in it. */
function noise(size: number): DecodedImage {
  const data = new Uint8Array(size * size * 4);
  let s = 7;
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      data[i + c] = s & 0xff;
    }
    data[i + 3] = 255;
  }
  return { width: size, height: size, data };
}

beforeAll(async () => {
  control = await renderControlImage(TEXT);
  textured = await pixelsOf(await texturedArt(control.png));
});

describe("Lanczos-3", () => {
  it("is 1 at 0, 0 at the other integers and outside ±3", () => {
    expect(lanczos3(0)).toBe(1);
    for (const x of [1, 2, -1, -2])
      expect(Math.abs(lanczos3(x))).toBeLessThan(1e-12);
    expect(lanczos3(3)).toBe(0);
    expect(lanczos3(-3.5)).toBe(0);
  });

  it("keeps a flat image flat, up and down, and makes it opaque", () => {
    for (const [w, h] of [
      [48, 48],
      [7, 13],
    ] as const) {
      const out = resizeLanczos(flat(16, 16, [40, 120, 200]), w, h);
      expect([out.width, out.height]).toEqual([w, h]);
      for (let i = 0; i < out.data.length; i += 4) {
        expect([...out.data.subarray(i, i + 4)]).toEqual([40, 120, 200, 255]);
      }
    }
  });

  it("keeps an edge where it was, within 0–255", () => {
    // Black left half, white right half, upscaled 4×.
    const src = flat(8, 1, [0, 0, 0]);
    for (let x = 4; x < 8; x++) src.data.set([255, 255, 255, 255], x * 4);
    const out = resizeLanczos(src, 32, 4);
    const row = Array.from({ length: 32 }, (_, x) => out.data[x * 4] as number);
    expect(row[0]).toBe(0);
    expect(row[31]).toBe(255);
    expect(row[14] as number).toBeLessThan(128);
    expect(row[17] as number).toBeGreaterThan(128);
    expect(row.every((v) => v >= 0 && v <= 255)).toBe(true);
  });

  it("shrinks as sharp's lanczos3 does, on a textured image", async () => {
    // sharp applies the kernel itself only when shrinking (enlarging, it
    // interpolates its own way), so the reference is a reduction.
    const ours = resizeLanczos(textured, 256, 256);
    const theirs = await sharp(Buffer.from(encodePng(textured)))
      .resize(256, 256, { kernel: "lanczos3" })
      .removeAlpha()
      .raw()
      .toBuffer();
    let sum = 0;
    for (let p = 0, q = 0; p < ours.data.length; p += 4, q += 3) {
      for (let c = 0; c < 3; c++) {
        sum += Math.abs(
          (ours.data[p + c] as number) - (theirs[q + c] as number),
        );
      }
    }
    // Measured 1.98 on this image (0.79 on a smoother one).
    expect(sum / ((ours.data.length / 4) * 3)).toBeLessThan(3);
  });
});

describe("the module map and grid, rebuilt in the browser", () => {
  it("is the server control image's module map", () => {
    const map = artModuleMap(getQRSymbol(artSymbolProps(TEXT)));
    expect(map.size).toBe(control.modules);
    expect([...map.dark]).toEqual([...control.map.dark]);
    expect([...map.kinds]).toEqual([...control.map.kinds]);
  });

  it("draws the plain code as the control does", () => {
    const { size, margin, ...plain } = plainCodeProps(TEXT, 512);
    const { size: _s, margin: controlMargin, ...server } = controlProps(TEXT);
    expect(plain).toEqual(server);
    expect(margin).toBe(controlMargin);
    expect(size).toBe(512);
  });

  it("puts code mode where the control has its modules", () => {
    const grid = expectedArtGrid(control.modules, "code");
    const server = controlGrid(control);
    expect(grid.left).toBeCloseTo(server.left, 9);
    expect(grid.top).toBeCloseTo(server.top, 9);
    expect(grid.pitch).toBeCloseTo(server.pitch, 9);
  });

  it("puts scene and photo modes where art-picture.ts paints the code", () => {
    for (const mode of ["scene", "photo"] as const) {
      const grid = expectedArtGrid(control.modules, mode);
      const server = paintGeometry(control.modules).grid;
      expect(grid.left).toBeCloseTo(server.left, 9);
      expect(grid.top).toBeCloseTo(server.top, 9);
      expect(grid.pitch).toBeCloseTo(server.pitch, 9);
    }
  });

  it("scales with the image's side", () => {
    const at1024 = expectedArtGrid(control.modules, "scene");
    const at2048 = expectedArtGrid(control.modules, "scene", 2048);
    expect(at2048.left).toBeCloseTo(at1024.left * 2, 9);
    expect(at2048.pitch).toBeCloseTo(at1024.pitch * 2, 9);
  });
});

describe("the finders and alignment patterns drawn crisp", () => {
  it("finds 3 finders and each alignment pattern, for every version", () => {
    for (const [version, alignments] of [
      [1, 0],
      [2, 1],
      [7, 6],
      [14, 13],
      [40, 46],
    ] as const) {
      const size = version * 4 + 17;
      const map = {
        size,
        dark: new Uint8Array(size * size),
        kinds: moduleKinds(version),
      };
      expect(fixedPatterns(map), `v${version}`).toHaveLength(3 + alignments);
    }
  });

  it("numbers a finder's rings from its separator to its core", () => {
    const [topLeft, topRight] = fixedPatterns(control.map);
    const ring = (p: NonNullable<typeof topLeft>, x: number, y: number) =>
      p.ring[y * p.side + x];
    // Top left: the finder at (0, 0), the separator on row and column 7.
    expect([0, 1, 2, 3].map((d) => ring(topLeft as never, d, d))).toEqual([
      1, 2, 3, 3,
    ]);
    expect(ring(topLeft as never, 3, 3)).toBe(3);
    expect(ring(topLeft as never, 7, 0)).toBe(0);
    // Top right: its separator is on column 0 of its box.
    expect(ring(topRight as never, 0, 3)).toBe(0);
    expect(ring(topRight as never, 1, 1)).toBe(1);
  });

  it("keeps a band's colour on the right side of dark and light", () => {
    const l = (rgb: number[]) =>
      0.2126 * (rgb[0] as number) +
      0.7152 * (rgb[1] as number) +
      0.0722 * (rgb[2] as number);
    expect(l(crispColor([120, 110, 90], true))).toBeLessThanOrEqual(
      CRISP_DARK_MAX + 1e-9,
    );
    expect(l(crispColor([120, 110, 90], false))).toBeGreaterThanOrEqual(
      CRISP_LIGHT_MIN - 1e-9,
    );
    expect(crispColor([20, 22, 25], true)).toEqual([20, 22, 25]);
    expect(crispColor([240, 238, 230], false)).toEqual([240, 238, 230]);
  });

  it("paints each ring in one colour with no seams, and leaves the data alone", () => {
    const grid = controlGrid(control);
    // Speckled art on the control grid: every module textured.
    const out = crispFixedPatterns(textured, control.map, grid);
    const { pitch, left, top } = grid;
    const px = (x: number, y: number) =>
      (Math.round(y) * out.width + Math.round(x)) * 4;
    // The top-left finder's dark ring, sampled away from its edges.
    const ring: number[] = [];
    for (let m = 0; m < 7; m++) {
      for (const f of [0.3, 0.5, 0.7]) {
        ring.push(
          out.data[px(left + (m + f) * pitch, top + 0.5 * pitch)] as number,
        );
        ring.push(
          out.data[px(left + 0.5 * pitch, top + (m + f) * pitch)] as number,
        );
      }
    }
    expect(new Set(ring).size).toBe(1);
    expect(ring[0] as number).toBeLessThanOrEqual(CRISP_DARK_MAX + 1);
    // A data module's middle is untouched.
    const data = control.map.kinds.findIndex(
      (k, i) => k === 0 && i > control.modules * 9,
    );
    const mx = data % control.modules;
    const my = Math.floor(data / control.modules);
    const i = px(left + (mx + 0.5) * pitch, top + (my + 0.5) * pitch);
    expect([...out.data.subarray(i, i + 3)]).toEqual([
      ...textured.data.subarray(i, i + 3),
    ]);
  });
});

describe("the print copy", () => {
  it("tries the delivered image first, then the blend, then up to the cap", () => {
    expect(printStrengths("none", 0, 50)).toEqual([0, 0.15, 0.4, 1]);
    expect(printStrengths("least", 0.35, 50)).toEqual([
      0, 0.35, 0.448, 0.61, 1,
    ]);
    // An Image QR redraw is never strengthened from its own strength.
    expect(printStrengths("image-qr", 1, 50)).toEqual([0, 0.15, 0.4, 1]);
    // Low visibility caps it lower (leastBlendBounds).
    const cap = leastBlendBounds(0).cap;
    expect(printStrengths("none", 0, 0).at(-1)).toBe(cap);
  });

  it("reads the gate at the least blend's camera sizes", () => {
    expect(PRINT_GATE_SIZES).toEqual(LEAST_BLEND_SCAN_SIZES);
  });

  it("checks the print copy shrunk back to the delivered size", async () => {
    const seen: number[] = [];
    const passed = await printGate(
      flat(64, 64, [255, 255, 255]),
      TEXT,
      32,
      async (p) => {
        seen.push(p.width, p.height);
        return true;
      },
    );
    expect(passed).toBe(true);
    expect(seen).toEqual([32, 32]);
  });

  it("makes the copy at the print size on the art's own grid", async () => {
    let tries = 0;
    const print = await makePrintArt({
      pixels: textured,
      text: TEXT,
      blend: "none",
      blendStrength: 0,
      visibility: 50,
      size: 2048,
      scan: async (p) => {
        tries++;
        expect(p.width).toBe(textured.width);
        return true;
      },
    });
    expect(print).not.toBeNull();
    expect(print?.pixels.width).toBe(2048);
    expect(print?.strength).toBe(0);
    expect(tries).toBe(1);
    const server = controlGrid(control);
    expect(print?.grid?.pitch as number).toBeCloseTo(server.pitch * 2, 0);
    expect(
      Math.abs((print?.grid?.left as number) - server.left * 2),
    ).toBeLessThan(server.pitch);
  });

  it("re-runs the blend only when the gate fails, then gives up at the cap", async () => {
    let calls = 0;
    const second = await makePrintArt({
      pixels: textured,
      text: TEXT,
      blend: "least",
      blendStrength: 0.35,
      visibility: 50,
      size: 1536,
      scan: async () => ++calls > 1,
    });
    expect(second?.strength).toBe(0.35);
    expect(second?.tries).toBe(2);

    const never = await makePrintArt({
      pixels: textured,
      text: TEXT,
      blend: "least",
      blendStrength: 0.35,
      visibility: 50,
      size: 1536,
      scan: async () => false,
    });
    expect(never).toBeNull();
  });

  it("only resamples an image whose code isn't where its map says", async () => {
    const print = await makePrintArt({
      pixels: noise(256),
      text: TEXT,
      blend: "none",
      blendStrength: 0,
      visibility: 50,
      size: 512,
      scan: async () => true,
    });
    expect(print?.strength).toBeNull();
    expect(print?.grid).toBeNull();
    expect(print?.pixels.width).toBe(512);
  });

  it("passes the real gate on fake art that scans as delivered", async () => {
    const delivered = await pixelsOf(
      await paintedArt(control.png, { keep: 0.9 }),
    );
    expect(await printGate(delivered, TEXT, delivered.width)).toBe(true);
    const print = await makePrintArt({
      pixels: delivered,
      text: TEXT,
      blend: "none",
      blendStrength: 0,
      visibility: 50,
      size: 2048,
    });
    expect(print).not.toBeNull();
  }, 30_000);
});

describe("the PNG's resolution and rows", () => {
  it("declares 300 dpi without touching the pixels, replacing any earlier one", async () => {
    const small = resizeLanczos(textured, 64, 64);
    const png = encodePng(small);
    expect(pngDpi(png)).toBeNull();
    const at300 = withPngDpi(png, ART_PRINT_DPI);
    expect(pngDpi(at300)).toBe(300);
    const back = await pixelsOf(at300);
    expect([...back.data]).toEqual([...small.data]);
    const at150 = withPngDpi(at300, 150);
    expect(pngDpi(at150)).toBe(150);
    expect(pngChunks(at150).filter((c) => c.type === "pHYs")).toHaveLength(1);
  });

  it("gives the rows of an RGB PNG and refuses others", async () => {
    const png = encodePng(resizeLanczos(textured, 40, 30));
    const rows = pngRows(png);
    expect([rows.width, rows.height]).toEqual([40, 30]);
    const idats = pngChunks(png).filter((c) => c.type === "IDAT");
    expect(rows.idat.length).toBe(idats.reduce((s, c) => s + c.length, 0));
    const rgba = new Uint8Array(
      await sharp({
        create: {
          width: 4,
          height: 4,
          channels: 4,
          background: { r: 1, g: 2, b: 3, alpha: 0.5 },
        },
      })
        .png()
        .toBuffer(),
    );
    expect(() => pngRows(rgba)).toThrow(/RGB/);
    expect(() => pngChunks(new Uint8Array([1, 2, 3]))).toThrow(/Not a PNG/);
  });
});

describe("the PDF", () => {
  const png = () => withPngDpi(encodePng(resizeLanczos(textured, 48, 48)), 300);
  const latin1 = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

  it("is one page of the print size, with a cross-reference table that points at its objects", () => {
    const pdf = pngToPdf(png(), {
      widthMm: (3072 / 300) * 25.4,
      title: "Art (print) \\ size",
    });
    const text = latin1(pdf);
    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text).toContain("/MediaBox [0 0 737.28 737.28]");
    expect(text).toContain("/Title (Art \\(print\\) \\\\ size)");
    const startxref = Number(text.match(/startxref\n(\d+)\n%%EOF\n$/)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe("xref");
    const offsets = [
      ...text.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm),
    ].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(6);
    offsets.forEach((offset, i) => {
      const head = `${i + 1} 0 obj\n`;
      expect(text.slice(offset, offset + head.length)).toBe(head);
    });
  });

  it("carries the PNG's own rows as its image", () => {
    const source = png();
    const pdf = pngToPdf(source, { widthMm: 100, title: "t" });
    const text = latin1(pdf);
    const head = text.indexOf("/Subtype /Image");
    const length = Number(text.slice(head).match(/\/Length (\d+)/)?.[1]);
    const start = text.indexOf("stream\n", head) + "stream\n".length;
    const { idat } = pngRows(source);
    expect(length).toBe(idat.length);
    expect([...pdf.subarray(start, start + length)]).toEqual([...idat]);
    expect(text).toContain(
      "/Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns 48",
    );
  });
});

describe("the pack", () => {
  it("says what 3072 px at 300 dpi prints as, and how far it scans", () => {
    const pitch = 3072 / 41;
    const facts = printFacts(3072, 300, pitch);
    expect(facts.widthMm).toBeCloseTo(260.096, 3);
    expect(facts.widthIn).toBeCloseTo(10.24, 2);
    expect(facts.moduleMm).toBeCloseTo(260.096 / 41, 6);
    // lib/print-size: 250 × the module.
    expect(facts.scanDistanceMm as number).toBeCloseTo((260.096 / 41) * 250, 3);
    // Modules under 0.4 mm promise no distance.
    expect(printFacts(3072, 300, 3).scanDistanceMm).toBeNull();
  });

  it("names its files plainly, without spaces", () => {
    const names = printPackNames(2072663974, 3072, 26.0096);
    expect(names).toEqual({
      zip: "qrdx-ai-art-2072663974-print-pack.zip",
      png: "ai-art-print-3072px-300dpi.png",
      pdf: "ai-art-print-26cm.pdf",
      jpg: "ai-art-web-1600px.jpg",
      svg: "plain-qr-code.svg",
      readme: "README.txt",
    });
    for (const name of Object.values(names)) expect(name).not.toMatch(/\s/);
  });

  it("zips the five files, storing the images and PDF as they are", () => {
    const names = printPackNames(1, 3072, 26);
    const bytes = (n: number, seed: number) =>
      Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed) & 0xff);
    const files = {
      png: bytes(5000, 1),
      pdf: bytes(4000, 2),
      jpg: bytes(3000, 3),
      svg: "<svg/>",
      readme: "hello\n",
    };
    const zip = buildPrintPackZip(
      files,
      names,
      new Date(Date.UTC(2026, 11, 14)),
    );
    const back = unzipSync(zip);
    expect(Object.keys(back).sort()).toEqual(
      Object.values(names)
        .filter((n) => n !== names.zip)
        .sort(),
    );
    expect([...(back[names.png] as Uint8Array)]).toEqual([...files.png]);
    expect(new TextDecoder().decode(back[names.readme])).toBe("hello\n");
    // Each local header's compression method: 0 stored, 8 deflated.
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const methods: Record<string, number> = {};
    for (let at = 0; view.getUint32(at, true) === 0x04034b50; ) {
      const size = view.getUint32(at + 18, true);
      const nameLength = view.getUint16(at + 26, true);
      const extra = view.getUint16(at + 28, true);
      const name = new TextDecoder().decode(
        zip.subarray(at + 30, at + 30 + nameLength),
      );
      methods[name] = view.getUint16(at + 8, true);
      at += 30 + nameLength + extra + size;
    }
    expect(methods[names.png]).toBe(0);
    expect(methods[names.pdf]).toBe(0);
    expect(methods[names.jpg]).toBe(0);
    expect(methods[names.readme]).toBe(8);
  });

  it("writes a README that says what each file is, the size, the distance, larger prints and the link", () => {
    const t = createTranslator({
      locale: "en",
      messages: en,
      namespace: "editor.art.artPrint",
    });
    const names = printPackNames(7, 3072, 26.0096);
    const facts = printFacts(3072, 300, 3072 / 41);
    const readme = printPackReadme(
      t as never,
      { png: new Uint8Array(), facts, strength: 0 },
      names,
      TEXT,
    );
    for (const name of Object.values(names).filter((n) => n !== names.zip)) {
      expect(readme).toContain(name);
    }
    expect(readme).toContain("3072 × 3072 px at 300 dpi, 26 cm (10.2 in) wide");
    expect(readme).toContain("about 1.6 m (5 ft) away");
    expect(readme).toContain("at 52 cm wide it prints at 150 dpi");
    expect(readme).toContain(`The code opens: ${TEXT}`);
    expect(readme).not.toMatch(/\{|\}/);
  });
});

describe("the plain-code view", () => {
  it("draws each run of dark modules in a row as one rectangle", () => {
    const map = {
      size: 3,
      dark: Uint8Array.from([1, 1, 0, 0, 0, 0, 1, 0, 1]),
      kinds: new Uint8Array(9),
    };
    expect(plainCodePath(map, { left: 10, top: 20, pitch: 2 })).toBe(
      "M10 20h4v2h-4zM10 24h2v2h-2zM14 24h2v2h-2z",
    );
  });

  it("finds the code where the art has it, moved or enlarged", async () => {
    const moved = await pixelsOf(
      await texturedArt(control.png, { scale: 1.04, shift: [10, -6] }),
    );
    const at = plainCodeLayout(moved, TEXT, "code");
    const server = controlGrid(control);
    expect(at.side).toBe(1024);
    expect(at.grid.pitch / server.pitch).toBeCloseTo(1.04, 1);
    const center = at.grid.left + (control.modules * at.grid.pitch) / 2;
    expect(center).toBeCloseTo(512 + 10, -1);
  });

  it("falls back to where the server drew the code when the art has none", () => {
    const at = plainCodeLayout(noise(1024), TEXT, "scene");
    const expected = expectedArtGrid(control.modules, "scene");
    expect(at.grid).toEqual(expected);
  });
});

/**
 * Measures the AI art print copy (lib/art-print/print-art.ts) on saved,
 * delivered art images: no model, no network, no cost. For each image it
 * makes the print copy at --size px, and for comparison the same image only
 * resampled (Lanczos-3, no re-crisp); it times each step, runs the print
 * gate (printGate) on both and, when it's installed, zbarimg at full size and
 * at two phone-camera views (the image shrunk to 480 px, plain and with a
 * 1 px blur). It also measures how far this enlargement is from sharp's
 * (which uses an interpolator of its own when enlarging, not the kernel).
 *
 * The manifest lists the images (delivered PNGs from scripts/ai/art-eval.ts
 * or art-eval-picture.ts) with what the art response said about each:
 *   { "text": "...", "visibility": 50, "images": [
 *     { "file": "a.png", "mode": "code", "blend": "least", "blendStrength": 0.35 } ] }
 *
 * Usage (from apps/app, with the engine built):
 *   bun x tsx scripts/ai/art-print-eval.ts --manifest <dir>/manifest.json \
 *     [--size 3072] [--out <dir>]
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { decodePNGPixels } from "qrdx";
import sharp from "sharp";
import type {
  AIArtVariant,
  ArtMode,
} from "../../components/sections/ai-art/config";
import { encodePng } from "../../lib/ai/art-blend";
import { resizeLanczos } from "../../lib/art-print/lanczos";
import {
  makePrintArt,
  type PrintArtStep,
  printGate,
} from "../../lib/art-print/print-art";

interface Entry {
  file: string;
  mode: ArtMode;
  blend: AIArtVariant["blend"];
  blendStrength: number;
}

const { values } = parseArgs({
  options: {
    manifest: { type: "string" },
    size: { type: "string", default: "3072" },
    out: { type: "string" },
  },
});
if (!values.manifest) throw new Error("--manifest is required");
const manifestPath = resolve(values.manifest);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
  text: string;
  visibility: number;
  images: Entry[];
};
const size = Number(values.size);
const out = resolve(values.out ?? join(dirname(manifestPath), `print-${size}`));
mkdirSync(out, { recursive: true });

const hasZbar = spawnSync("zbarimg", ["--version"]).status === 0;
/** zbarimg's reading of a PNG file: true when it holds the text. */
function zbar(file: string): boolean | null {
  if (!hasZbar) return null;
  const run = spawnSync("zbarimg", ["--quiet", "--raw", file], {
    encoding: "utf8",
  });
  return run.status === 0 && run.stdout.split("\n").includes(manifest.text);
}

/** zbarimg at full size and at the two phone views, written next to `file`. */
async function zbarViews(file: string) {
  const phone = file.replace(/\.png$/, "-phone.png");
  const blurred = file.replace(/\.png$/, "-phone-blur.png");
  await sharp(file).resize(480, 480, { kernel: "mitchell" }).toFile(phone);
  await sharp(file)
    .resize(480, 480, { kernel: "mitchell" })
    .blur(1)
    .toFile(blurred);
  return { full: zbar(file), phone: zbar(phone), phoneBlur: zbar(blurred) };
}

const ms = (from: number) => Math.round(performance.now() - from);

async function main() {
  const rows: string[] = [];
  for (const entry of manifest.images) {
    const png = new Uint8Array(
      readFileSync(join(dirname(manifestPath), entry.file)),
    );
    const pixels = await decodePNGPixels(png);
    if (!pixels) throw new Error(`Unreadable PNG: ${entry.file}`);
    const name = basename(entry.file, ".png");

    // Where the time goes, step by step.
    const steps: Partial<Record<PrintArtStep, number>> = {};
    // A holder, so the step set inside onStep is seen after the await.
    const at: { last: number; step: PrintArtStep | null } = {
      last: performance.now(),
      step: null,
    };
    const started = at.last;
    const print = await makePrintArt({
      pixels,
      text: manifest.text,
      mode: entry.mode,
      blend: entry.blend,
      blendStrength: entry.blendStrength,
      visibility: manifest.visibility,
      size,
      onStep: (step) => {
        const now = performance.now();
        if (at.step) steps[at.step] = (steps[at.step] ?? 0) + (now - at.last);
        at.step = step;
        at.last = now;
      },
    });
    const endAt = performance.now();
    if (at.step) steps[at.step] = (steps[at.step] ?? 0) + (endAt - at.last);
    const totalMs = Math.round(endAt - started);

    // Resampled only, for comparison.
    const plain = resizeLanczos(pixels, size, size);
    const plainGate = await printGate(plain, manifest.text, pixels.width);
    const plainFile = join(out, `${name}-resampled.png`);
    writeFileSync(plainFile, encodePng(plain));

    // This Lanczos-3 against sharp's.
    const viaSharp = await sharp(png)
      .resize(size, size, { kernel: "lanczos3" })
      .removeAlpha()
      .raw()
      .toBuffer();
    let diff = 0;
    let maxDiff = 0;
    for (let p = 0, q = 0; p < plain.data.length; p += 4, q += 3) {
      for (let c = 0; c < 3; c++) {
        const d = Math.abs(
          (plain.data[p + c] as number) - (viaSharp[q + c] as number),
        );
        diff += d;
        if (d > maxDiff) maxDiff = d;
      }
    }
    const meanDiff = diff / ((plain.data.length / 4) * 3);

    let printCell = "not made (no strength passed the gate)";
    let views = { full: null, phone: null, phoneBlur: null } as Record<
      string,
      boolean | null
    >;
    let encodeMs = 0;
    let bytes = 0;
    if (print) {
      const encodeStart = performance.now();
      const printPng = encodePng(print.pixels);
      encodeMs = ms(encodeStart);
      bytes = printPng.length;
      const file = join(out, `${name}-print.png`);
      writeFileSync(file, printPng);
      views = await zbarViews(file);
      printCell = `strength ${print.strength ?? "none (grid not found)"}, fit ${print.grid?.fit.toFixed(3) ?? "n/a"}, ${print.tries} gate run(s)`;
    }
    const plainViews = await zbarViews(plainFile);
    const fmt = (v: boolean | null) => (v === null ? "n/a" : v ? "yes" : "NO");
    const stepText = Object.entries(steps)
      .map(([step, t]) => `${step} ${Math.round(t as number)}`)
      .join(", ");
    rows.push(
      `| ${name} | ${entry.mode}, ${entry.blend} ${entry.blendStrength} | ${printCell} | ${print ? "yes" : "NO"} | ${fmt(views.full ?? null)} / ${fmt(views.phone ?? null)} / ${fmt(views.phoneBlur ?? null)} | ${plainGate ? "yes" : "NO"} | ${fmt(plainViews.full)} / ${fmt(plainViews.phone)} / ${fmt(plainViews.phoneBlur)} | ${totalMs} ms (${stepText}) | ${encodeMs} ms, ${(bytes / 1e6).toFixed(1)} MB | ${meanDiff.toFixed(2)} / ${maxDiff} |`,
    );
    console.log(rows.at(-1));
  }

  const table = [
    `Print copy at ${size} px of ${manifest.images.length} images (${manifest.text}, visibility ${manifest.visibility}).`,
    "",
    "| image | delivered as | print copy | gate | zbar full / phone / phone+blur | resampled only: gate | resampled only: zbar | make (ms per step) | PNG encode, size | vs sharp enlarging: mean / max abs diff |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
  ].join("\n");
  writeFileSync(join(out, "results.md"), `${table}\n`);
  console.log(`\n${table}\n\n${out}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});

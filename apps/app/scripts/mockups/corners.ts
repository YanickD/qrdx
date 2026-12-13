/**
 * Finds the exact corners of a photographed scene's blank area from four
 * rough ones placed by hand once. Each edge between two rough corners is
 * sampled across its middle 80% (rounded corners stay out of it); at every
 * sample the strongest rise in brightness into the area along the edge's
 * normal (--polarity any: the strongest change either way), within --reach
 * pixels, is taken as the edge (to a fraction of a pixel); a straight
 * line is fitted through those points (twice, dropping points more than 1.5 px
 * off the first fit), and the corners are where neighbouring lines meet.
 *
 * It prints the corners (for lib/mockups/scenes.ts), how far the edge points
 * sit from each line, how plain the area is, and writes a copy of the picture
 * with the found outline drawn on it (--overlay) to check by eye.
 *
 * Usage (from apps/app):
 *   bun x tsx scripts/mockups/corners.ts <image> --rough "450,211 956,209 1024,817 503,870" \
 *     [--reach 14] [--polarity bright|any] [--overlay out.png]
 * Corners run top left, top right, bottom right, bottom left of the surface.
 */

import { parseArgs } from "node:util";
import sharp from "sharp";
import type { Point, Quad } from "../../lib/mockups/homography";

interface Gray {
  width: number;
  height: number;
  data: Float32Array;
}

function fail(message: string): never {
  console.error(`corners: ${message}`);
  process.exit(1);
}

function parseQuad(text: string): Quad {
  const points = text
    .trim()
    .split(/\s+/)
    .map((pair) => pair.split(",").map(Number) as unknown as Point);
  if (
    points.length !== 4 ||
    points.some((p) => p.length !== 2 || p.some((n) => !Number.isFinite(n)))
  ) {
    fail('--rough takes four "x,y" corners');
  }
  return points as unknown as Quad;
}

/** Brightness at a fractional pixel (bilinear). */
function at(gray: Gray, x: number, y: number): number {
  const ix = Math.min(gray.width - 2, Math.max(0, Math.floor(x)));
  const iy = Math.min(gray.height - 2, Math.max(0, Math.floor(y)));
  const tx = Math.min(1, Math.max(0, x - ix));
  const ty = Math.min(1, Math.max(0, y - iy));
  const i = iy * gray.width + ix;
  const d = gray.data;
  return (
    d[i] * (1 - tx) * (1 - ty) +
    d[i + 1] * tx * (1 - ty) +
    d[i + gray.width] * (1 - tx) * ty +
    d[i + gray.width + 1] * tx * ty
  );
}

interface Line {
  /** A point on the line and its unit direction. */
  point: Point;
  dir: Point;
}

function fitLine(points: Point[]): Line {
  const n = points.length;
  const mx = points.reduce((s, [x]) => s + x, 0) / n;
  const my = points.reduce((s, [, y]) => s + y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const [x, y] of points) {
    sxx += (x - mx) ** 2;
    sxy += (x - mx) * (y - my);
    syy += (y - my) ** 2;
  }
  // The principal axis of the scatter: total least squares.
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  return { point: [mx, my], dir: [Math.cos(angle), Math.sin(angle)] };
}

function distance(line: Line, [x, y]: Point): number {
  const [px, py] = line.point;
  const [dx, dy] = line.dir;
  return Math.abs((x - px) * dy - (y - py) * dx);
}

function intersect(a: Line, b: Line): Point {
  const [ax, ay] = a.point;
  const [adx, ady] = a.dir;
  const [bx, by] = b.point;
  const [bdx, bdy] = b.dir;
  const den = adx * bdy - ady * bdx;
  if (Math.abs(den) < 1e-9) fail("two edges are parallel");
  const t = ((bx - ax) * bdy - (by - ay) * bdx) / den;
  return [ax + adx * t, ay + ady * t];
}

/** The edge's points between rough corners a and b. */
function edgePoints(
  gray: Gray,
  a: Point,
  b: Point,
  reach: number,
  polarity: "bright" | "any",
): Point[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const normal: Point = [-dir[1], dir[0]];
  const count = Math.max(12, Math.round(length / 8));
  const found: Point[] = [];
  for (let s = 0; s < count; s++) {
    const t = 0.1 + (0.8 * s) / (count - 1);
    const cx = a[0] + (b[0] - a[0]) * t;
    const cy = a[1] + (b[1] - a[1]) * t;
    let best = 0;
    let bestAt = 0;
    const values: number[] = [];
    for (let k = -reach - 1; k <= reach + 1; k++) {
      values.push(at(gray, cx + normal[0] * k, cy + normal[1] * k));
    }
    for (let k = -reach; k <= reach; k++) {
      const i = k + reach + 1;
      // The normal points into the area (corners run clockwise on screen):
      // a blank area brighter than its surroundings gets lighter inward.
      const rise = values[i + 1] - values[i - 1];
      const change = polarity === "bright" ? rise : Math.abs(rise);
      if (change > best) {
        best = change;
        bestAt = k;
      }
    }
    if (best < 6) continue;
    // A parabola through the peak and its neighbours places it between pixels.
    const i = bestAt + reach + 1;
    const g = (j: number) => {
      if (j - 1 < 0 || j + 1 >= values.length) return 0;
      const rise = values[j + 1] - values[j - 1];
      return polarity === "bright" ? Math.max(0, rise) : Math.abs(rise);
    };
    const l = g(i - 1);
    const c = g(i);
    const r = g(i + 1);
    const den = l - 2 * c + r;
    const offset =
      den === 0 ? 0 : Math.max(-0.5, Math.min(0.5, (l - r) / (2 * den)));
    found.push([
      cx + normal[0] * (bestAt + offset),
      cy + normal[1] * (bestAt + offset),
    ]);
  }
  return found;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      rough: { type: "string" },
      reach: { type: "string", default: "14" },
      polarity: { type: "string", default: "bright" },
      overlay: { type: "string" },
    },
  });
  const file = positionals[0];
  if (!(file && values.rough))
    fail('usage: corners.ts <image> --rough "x,y x,y x,y x,y"');
  const rough = parseQuad(values.rough);
  const reach = Number(values.reach);
  const polarity = values.polarity === "any" ? "any" : "bright";
  const { data, info } = await sharp(file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const gray: Gray = {
    width: info.width,
    height: info.height,
    data: new Float32Array(info.width * info.height),
  };
  for (let i = 0; i < gray.data.length; i++) {
    const o = i * info.channels;
    gray.data[i] =
      0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2];
  }

  const lines: Line[] = [];
  const report: string[] = [];
  for (let e = 0; e < 4; e++) {
    const points = edgePoints(
      gray,
      rough[e],
      rough[(e + 1) % 4],
      reach,
      polarity,
    );
    if (points.length < 6)
      fail(`edge ${e + 1} has too few edge points (${points.length})`);
    let line = fitLine(points);
    const kept = points.filter((p) => distance(line, p) <= 1.5);
    if (kept.length >= 6) line = fitLine(kept);
    const off = kept.map((p) => distance(line, p));
    const rms = Math.sqrt(off.reduce((s, d) => s + d * d, 0) / off.length);
    report.push(
      `edge ${e + 1}: ${kept.length}/${points.length} points kept, rms ${rms.toFixed(2)} px, max ${Math.max(...off).toFixed(2)} px`,
    );
    lines.push(line);
  }
  const corners = [3, 0, 1, 2].map((prev, index) =>
    intersect(lines[prev], lines[index]),
  ) as unknown as Quad;
  const rounded = corners.map(([x, y]) => [
    Math.round(x * 10) / 10,
    Math.round(y * 10) / 10,
  ]);
  console.log(report.join("\n"));
  console.log(
    `moved from rough: ${corners.map((c, i) => Math.hypot(c[0] - rough[i][0], c[1] - rough[i][1]).toFixed(1)).join(", ")} px`,
  );

  // How plain the area is: brightness spread over its inner 80%.
  const sampleLum: number[] = [];
  for (let j = 1; j < 20; j++) {
    for (let i = 1; i < 20; i++) {
      const u = 0.1 + (0.8 * i) / 20;
      const v = 0.1 + (0.8 * j) / 20;
      const top = [
        corners[0][0] + (corners[1][0] - corners[0][0]) * u,
        corners[0][1] + (corners[1][1] - corners[0][1]) * u,
      ];
      const bottom = [
        corners[3][0] + (corners[2][0] - corners[3][0]) * u,
        corners[3][1] + (corners[2][1] - corners[3][1]) * u,
      ];
      sampleLum.push(
        at(
          gray,
          top[0] + (bottom[0] - top[0]) * v,
          top[1] + (bottom[1] - top[1]) * v,
        ),
      );
    }
  }
  const mean = sampleLum.reduce((s, n) => s + n, 0) / sampleLum.length;
  const spread = Math.sqrt(
    sampleLum.reduce((s, n) => s + (n - mean) ** 2, 0) / sampleLum.length,
  );
  console.log(
    `area brightness: mean ${mean.toFixed(1)}, spread ${spread.toFixed(1)}, min ${Math.min(...sampleLum).toFixed(1)}, max ${Math.max(...sampleLum).toFixed(1)}`,
  );
  console.log(`corners: ${JSON.stringify(rounded)}`);

  if (values.overlay) {
    const path = `${rounded.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("")}Z`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}"><path d="${path}" fill="none" stroke="#ff2d55" stroke-width="1"/>${rounded.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="none" stroke="#ff2d55"/>`).join("")}</svg>`;
    await sharp(file)
      .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
      .png()
      .toFile(values.overlay);
    console.log(`overlay: ${values.overlay}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

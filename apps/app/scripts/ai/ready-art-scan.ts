// The scan checks scripts/ai/ready-art-generate.ts keeps a design on, besides
// the pipeline's own delivery gate: zbarimg reads exactly the short link, and
// the in-browser image scan score (qrdx getImageScanScore in headless Chrome,
// through the previews' scorer, scripts/ai/art-previews-scorer.ts) is
// "Great" and decodes it too.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

const APP = resolve(import.meta.dirname, "../..");

export interface BrowserScore {
  data: string | null;
  score: number | null;
  grade: string | null;
}

/** zbarimg on a file: true when one decoded line is exactly `payload`. */
export function zbarReads(file: string, payload: string): boolean {
  const run = spawnSync("zbarimg", ["--quiet", "--raw", file], {
    encoding: "utf8",
  });
  return (
    run.status === 0 && run.stdout.split("\n").some((line) => line === payload)
  );
}

/** Scores PNG/WebP files in headless Chrome; files that fail come back without a score. */
export async function scoreInBrowser(
  files: string[],
): Promise<Map<string, BrowserScore>> {
  const scores = new Map<string, BrowserScore>();
  if (files.length === 0) return scores;
  const work = mkdtempSync(join(tmpdir(), "qrdx-ready-art-score-"));
  const bundle = spawnSync(
    "bun",
    [
      "build",
      join(APP, "scripts/ai/art-previews-scorer.ts"),
      "--target=browser",
      "--format=esm",
      "--define",
      'process.env.NODE_ENV="production"',
      "--outfile",
      join(work, "scorer.js"),
    ],
    { cwd: APP, encoding: "utf8" },
  );
  if (bundle.status !== 0) throw new Error(`bun build: ${bundle.stderr}`);
  const byUrl = new Map(
    files.map((file, i) => [`/img/${i}${extname(file)}`, file]),
  );
  const server = createServer((req, res) => {
    const url = req.url ?? "/";
    if (url === "/") {
      res.setHeader("content-type", "text/html");
      res.end(
        '<!doctype html><script type="module" src="/scorer.js"></script>',
      );
      return;
    }
    const file =
      url === "/scorer.js" ? join(work, "scorer.js") : byUrl.get(url);
    if (!(file && existsSync(file))) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const type: Record<string, string> = {
      ".js": "text/javascript",
      ".png": "image/png",
      ".webp": "image/webp",
    };
    res.setHeader(
      "content-type",
      type[extname(file)] ?? "application/octet-stream",
    );
    res.end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  // The e2e suites' CDP driver: Chrome headless and muted, always closed.
  const { launch } = (await import("../../e2e/cdp.mjs")) as {
    launch: (options?: object) => Promise<{
      goto: (url: string, options?: { wait?: number }) => Promise<void>;
      waitFor: (fn: string, options?: object) => Promise<unknown>;
      evaluate: (fn: string, ...args: unknown[]) => Promise<unknown>;
      close: () => Promise<void>;
    }>;
  };
  const browser = await launch({ width: 800, height: 600 });
  try {
    await browser.goto(`http://127.0.0.1:${port}/`, { wait: 300 });
    await browser.waitFor("() => typeof window.scorePreviews === 'function'");
    const urls = [...byUrl.keys()];
    for (let i = 0; i < urls.length; i += 20) {
      const results = (await browser.evaluate(
        "(urls) => window.scorePreviews(urls)",
        urls.slice(i, i + 20),
      )) as ({ url: string } & BrowserScore)[];
      for (const { url, data, score, grade } of results) {
        const file = byUrl.get(url);
        if (file) scores.set(file, { data, score, grade });
      }
    }
  } finally {
    await browser.close();
    server.close();
    rmSync(work, { recursive: true, force: true });
  }
  return scores;
}

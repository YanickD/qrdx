/**
 * Makes the ready-made AI art designs of the gallery (/ai/art/gallery,
 * lib/ready-art) on the app's real art pipeline (lib/ai/art-image.ts in code
 * mode, lib/ai/art-picture.ts in scene mode) through Vercel AI Gateway.
 *
 * It plans designs across the art style presets (every category in turn, a
 * spread of light and colour words), gives each one a fresh random short link
 * (<short link base>/q/<7 base62>, the shape generated slugs have) and paints
 * the art over it. A design is kept only when the delivered image passes the
 * pipeline's delivery gate (jsQR and the phone-camera model), zbarimg reads
 * exactly its link, and the in-browser image scan score is "Great" (85+) in
 * code mode or 80+ in scene mode (scripts/ai/ready-art-scan.ts). A failed
 * design gets another try with a new seed (--attempts). Kept designs
 * get their title, description, tags and use cases from a small vision model
 * (plain words about what the picture shows), and their colours from the
 * image itself.
 *
 * Everything goes to --out: <id>/full.png (the delivered image, clean: only
 * the claiming workspace gets it), <id>/display.webp (1024 px) and
 * <id>/thumb.webp (384 px) with a "Preview" tag over a finder square
 * (lib/ready-art/preview-tag.ts), checked not to decode with zbarimg or
 * jsQR, so no public picture scans before a claim, every attempt's
 * images, plan.json (what to make), results.json (every attempt with its
 * scan results and cost), manifest.json (the kept designs, every field
 * ready_art_design needs; scripts/ai/ready-art-seed.ts loads it) and
 * contact-sheet.html. A run picks up where the last one stopped; --count
 * grows the plan.
 *
 * Usage (from apps/app, with the engine built: bun run --filter qrdx build:inplace;
 * needs zbarimg: brew install zbar):
 *   AI_GATEWAY_API_KEY=... bun x tsx --conditions=react-server scripts/ai/ready-art-generate.ts \
 *     --count 12 --max-cost 3 --out ./ready-art-out [--ledger ./spend.json] \
 *     [--attempts 2] [--scene-attempts 3] [--scene 0.2] [--concurrency 3] [--presets coral-reef,lighthouse] \
 *     [--short-link-base https://qrdx.dev] [--dry-run] [--phase all|generate|score]
 *   ... --out ./ready-art-out --retag   (tags and colours the kept designs again; no AI calls)
 *
 * --phase generate makes one round of attempts without Chrome; --phase score
 * scores them in headless Chrome and keeps the ones that pass. Alternate
 * the two for long runs so Chrome only runs briefly.
 *
 * Every attempt is one or two paid image calls (scene mode makes its picture
 * first) plus one small text call for a kept design. --max-cost caps the
 * total in the ledger, which adds up every run that shares it: no new
 * attempt starts once the spend so far plus the attempts in flight could
 * pass it. A call whose cost isn't reported counts at its estimate.
 * --dry-run uses fake models that return the plain code itself and a fixed
 * title. It never touches a database: DATABASE_URL is replaced with an
 * unreachable placeholder.
 */

import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import type {
  ArtImageModel,
  ArtModelImage,
  ControlImage,
} from "../../lib/ai/art-image";
import type { PictureModel } from "../../lib/ai/art-picture";
import { scoreInBrowser, zbarReads } from "./ready-art-scan";

/** Above the US$0.023 to US$0.062 an art call was measured at. */
const ESTIMATED_ART_USD = 0.07;
/** The scene's picture is a low-quality call. */
const ESTIMATED_PICTURE_USD = 0.03;
const ESTIMATED_TEXT_USD = 0.004;
const DISPLAY_SIZE = 1024;
/** Scene mode's bar: the in-browser scan score (code mode needs "Great", 85). */
const SCENE_MIN_SCORE = 80;
const THUMB_SIZE = 384;

/**
 * Light and colour words added to a preset's scene, in turn, so the gallery
 * has a spread of colours and moods within one style. The first is the
 * preset as it is.
 */
const VARIATIONS = [
  "",
  "at golden hour, warm low sunlight",
  "at night, deep blue tones with warm lights",
  "in soft pastel colors",
  "on a misty morning, cool muted tones",
  "in rich jewel tones",
  "in bright midday light, vivid saturated colors",
  "in autumn colors, amber and rust",
] as const;

interface PlanItem {
  id: string;
  slug: string;
  link: string;
  presetId: string;
  category: string;
  mode: "code" | "scene";
  prompt: string;
  negativePrompt?: string;
  variation: string;
}

interface Attempt {
  attempt: number;
  seed: number;
  delivered: boolean;
  blend: string | null;
  blendStrength: number | null;
  zbar: boolean | null;
  score: number | null;
  grade: string | null;
  decodes: boolean | null;
  costUsd: number;
  estimatedCalls: number;
  latencyMs: number | null;
  error?: string;
}

interface ItemResult {
  id: string;
  attempts: Attempt[];
  kept: boolean;
  keptAttempt?: number;
}

interface ManifestFile {
  file: string;
  width: number;
  height: number;
  bytes: number;
  sha256: string;
}

export interface ReadyArtManifestEntry {
  id: string;
  slug: string;
  link: string;
  title: string;
  description: string;
  presetId: string;
  category: string;
  mode: "code" | "scene";
  prompt: string;
  subjectTags: string[];
  useCases: string[];
  colors: string[];
  colorNames: string[];
  scanScore: number;
  blend: string;
  files: { full: ManifestFile; display: ManifestFile; thumb: ManifestFile };
  createdAt: string;
}

interface Ledger {
  spentUsd: number;
  calls: number;
  estimatedCalls: number;
}

function fail(message: string): never {
  console.error(`ready-art-generate: ${message}`);
  process.exit(1);
}

const readJson = <T>(file: string, fallback: T): T =>
  existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : fallback;

const fromDataUrl = (url: string) =>
  Buffer.from(url.slice(url.indexOf(",") + 1), "base64");

const sha256 = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

/** A small seeded PRNG (mulberry32), so a plan is the same for one --seed. */
function prng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

async function pool<T>(
  items: T[],
  size: number,
  run: (item: T) => Promise<void>,
) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.max(1, size) }, async () => {
      for (let item = queue.shift(); item; item = queue.shift())
        await run(item);
    }),
  );
}

/** Up to five colours, the most frequent first, at least a step apart. */
async function paletteOf(file: string): Promise<string[]> {
  const sharp = (await import("sharp")).default;
  const { data } = await sharp(file)
    .resize(48, 48, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const buckets = new Map<
    number,
    { n: number; r: number; g: number; b: number }
  >();
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = [
      data[i] as number,
      data[i + 1] as number,
      data[i + 2] as number,
    ];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bucket.n++;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }
  // The code's light and dark squares are near-white and near-black (or
  // greyed) in every design: only pixels with colour count, unless the
  // picture has almost none (under 3%), when its greys are its colours.
  const total = data.length / 3;
  const chroma = ([r, g, b]: readonly [number, number, number]) =>
    (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  const colours = [...buckets.values()].map(({ n, r, g, b }) => ({
    n,
    rgb: [r / n, g / n, b / n] as const,
  }));
  const colourful = colours.filter(({ rgb }) => chroma(rgb) >= 0.12);
  const coloured = colourful.reduce((sum, { n }) => sum + n, 0);
  const ranked = (coloured / total >= 0.03 ? colourful : colours)
    .sort((a, b) => b.n - a.n)
    .map(({ rgb }) => rgb);
  const picked: (readonly [number, number, number])[] = [];
  for (const color of ranked) {
    if (
      picked.every(
        (other) =>
          Math.hypot(
            color[0] - other[0],
            color[1] - other[1],
            color[2] - other[2],
          ) > 56,
      )
    ) {
      picked.push(color);
    }
    if (picked.length === 5) break;
  }
  return picked.map(
    (color) =>
      `#${color.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`,
  );
}

async function writeWebp(
  from: string,
  to: string,
  size: number,
  quality: number,
) {
  const sharp = (await import("sharp")).default;
  const info = await sharp(from)
    .resize(size, size, { fit: "cover" })
    .webp({ quality, effort: 5 })
    .toFile(to);
  return { width: info.width, height: info.height };
}

function fileEntry(
  path: string,
  width: number,
  height: number,
  name: string,
): ManifestFile {
  const bytes = readFileSync(path);
  return {
    file: name,
    width,
    height,
    bytes: bytes.length,
    sha256: sha256(bytes),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      count: { type: "string" },
      attempts: { type: "string", default: "2" },
      scene: { type: "string", default: "0.2" },
      presets: { type: "string" },
      seed: { type: "string", default: "13122026" },
      "max-cost": { type: "string" },
      ledger: { type: "string" },
      out: { type: "string" },
      concurrency: { type: "string", default: "3" },
      "short-link-base": { type: "string", default: "https://qrdx.dev" },
      "dry-run": { type: "boolean", default: false },
      phase: { type: "string", default: "all" },
      retag: { type: "boolean", default: false },
      limit: { type: "string" },
      "scene-attempts": { type: "string", default: "3" },
    },
  });
  const phase = values.phase;
  if (!["all", "generate", "score"].includes(phase))
    fail("--phase is all, generate or score");
  if (spawnSync("zbarimg", ["--version"]).status !== 0) {
    fail("needs zbarimg (brew install zbar)");
  }
  const dryRun = values["dry-run"];
  const maxAttempts = Number(values.attempts);
  if (!(Number.isInteger(maxAttempts) && maxAttempts > 0)) {
    fail("--attempts must be a positive integer");
  }
  // Scene mode passes less often (its scores run lower): more tries, so
  // the gallery has a fair share of picture-like designs.
  const sceneAttempts = Number(values["scene-attempts"]);
  if (!(Number.isInteger(sceneAttempts) && sceneAttempts > 0)) {
    fail("--scene-attempts must be a positive integer");
  }
  const sceneShare = Number(values.scene);
  if (!(sceneShare >= 0 && sceneShare <= 1)) fail("--scene is a share, 0 to 1");
  const maxCost = values["max-cost"] ? Number(values["max-cost"]) : null;
  if (!dryRun && !values.retag) {
    if (!process.env.AI_GATEWAY_API_KEY?.trim()) {
      fail(
        "AI_GATEWAY_API_KEY is not set (each attempt is a paid call); try --dry-run",
      );
    }
    if (!(maxCost && maxCost > 0)) fail("--max-cost is required for paid runs");
  }
  const base = values["short-link-base"].replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(base))
    fail("--short-link-base is an https origin");
  process.env.DATABASE_URL = "postgres://ready-art@127.0.0.1:1/none";
  process.env.NEXT_PUBLIC_APP_URL ??= "https://qrdx.dev";
  process.env.BETTER_AUTH_SECRET ??= "ready-art-placeholder-not-a-secret";

  const [
    pipeline,
    picturePipeline,
    config,
    presets,
    shortLinks,
    shared,
    providers,
    models,
    ai,
    tag,
    engine,
  ] = await Promise.all([
    import("../../lib/ai/art-image"),
    import("../../lib/ai/art-picture"),
    import("../../components/sections/ai-art/config"),
    import("../../components/sections/ai-art/presets"),
    import("../../lib/short-links"),
    import("../../lib/ready-art/shared"),
    import("../../lib/ai/providers"),
    import("../../lib/ai/models"),
    import("ai"),
    import("../../lib/ready-art/preview-tag"),
    import("qrdx/core"),
  ]);

  const out = resolve(values.out ?? join(tmpdir(), "qrdx-ready-art"));
  mkdirSync(out, { recursive: true });
  const planFile = join(out, "plan.json");
  const resultsFile = join(out, "results.json");
  const manifestFile = join(out, "manifest.json");
  const ledgerFile = resolve(values.ledger ?? join(out, "spend.json"));
  const plan = readJson<PlanItem[]>(planFile, []);
  const results = new Map(
    readJson<ItemResult[]>(resultsFile, []).map((r) => [r.id, r]),
  );
  const manifest = new Map(
    readJson<ReadyArtManifestEntry[]>(manifestFile, []).map((m) => [m.id, m]),
  );
  const ledger = readJson<Ledger>(ledgerFile, {
    spentUsd: 0,
    calls: 0,
    estimatedCalls: 0,
  });
  const save = () => {
    writeFileSync(planFile, JSON.stringify(plan, null, 2));
    writeFileSync(resultsFile, JSON.stringify([...results.values()], null, 2));
    writeFileSync(
      manifestFile,
      JSON.stringify([...manifest.values()], null, 2),
    );
    writeFileSync(ledgerFile, JSON.stringify(ledger, null, 2));
  };

  // ── The plan: categories in turn, the presets of each in a seeded order ──
  const wanted = values.presets
    ?.split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  for (const id of wanted ?? []) {
    if (!presets.AI_ART_PRESETS.some((preset) => preset.id === id))
      fail(`Unknown preset ${id}`);
  }
  const count = values.count ? Number(values.count) : plan.length;
  if (!(Number.isInteger(count) && count > 0))
    fail("--count must be a positive integer");
  if (count > plan.length) {
    const random = prng(Number(values.seed) + plan.length);
    const byCategory = new Map<
      string,
      (typeof presets.AI_ART_PRESETS)[number][]
    >();
    for (const preset of presets.AI_ART_PRESETS) {
      if (wanted && !wanted.includes(preset.id)) continue;
      const list = byCategory.get(preset.category) ?? [];
      list.push(preset);
      byCategory.set(preset.category, list);
    }
    for (const list of byCategory.values()) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [
          list[j] as (typeof list)[number],
          list[i] as (typeof list)[number],
        ];
      }
    }
    const used = new Map<string, number>();
    for (const item of plan)
      used.set(item.presetId, (used.get(item.presetId) ?? 0) + 1);
    const categories = presets.AI_ART_CATEGORIES.map((c) => c.id).filter((id) =>
      byCategory.has(id),
    );
    const taken = new Set(plan.map((item) => item.slug));
    let turn = plan.length;
    while (plan.length < count) {
      const category = categories[turn % categories.length] as string;
      const list = byCategory.get(category) ?? [];
      // The least-used preset of the category, in its seeded order.
      const preset = [...list].sort(
        (a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0),
      )[0];
      turn++;
      if (!preset) continue;
      const round = used.get(preset.id) ?? 0;
      used.set(preset.id, round + 1);
      const variation = VARIATIONS[
        (round + plan.length) % VARIATIONS.length
      ] as string;
      let slug = shortLinks.generateSlug();
      while (taken.has(slug)) slug = shortLinks.generateSlug();
      taken.add(slug);
      plan.push({
        id: `ra_${randomBytes(9).toString("base64url")}`,
        slug,
        link: `${base}/q/${slug}`,
        presetId: preset.id,
        category: preset.category,
        mode: random() < sceneShare ? "scene" : "code",
        prompt: variation ? `${preset.prompt}, ${variation}` : preset.prompt,
        ...(preset.negativePrompt && { negativePrompt: preset.negativePrompt }),
        variation,
      });
    }
    save();
  }

  // ── Models: the gateway's, or fakes that return the plain code ──
  const fakeOf =
    (control: ControlImage): ArtImageModel =>
    async () => ({
      data: control.png,
      mediaType: "image/png",
    });
  const gatewayCost = async (
    image: ArtModelImage | undefined,
  ): Promise<number | null> => {
    const gateway = image?.providerMetadata?.gateway as
      | { cost?: unknown; generationId?: unknown }
      | undefined;
    const cost = Number(gateway?.cost);
    if (gateway?.cost != null && Number.isFinite(cost)) return cost;
    if (typeof gateway?.generationId !== "string") return null;
    try {
      return (
        await providers
          .aiGateway()
          .getGenerationInfo({ id: gateway.generationId })
      ).totalCost;
    } catch {
      return null;
    }
  };
  const charge = (entry: Attempt, cost: number | null, estimate: number) => {
    if (dryRun) return;
    entry.costUsd =
      Math.round((entry.costUsd + (cost ?? estimate)) * 1e6) / 1e6;
    if (cost === null) entry.estimatedCalls++;
    ledger.spentUsd =
      Math.round((ledger.spentUsd + (cost ?? estimate)) * 1e6) / 1e6;
    ledger.calls++;
    if (cost === null) ledger.estimatedCalls++;
  };
  const reserveOf = (item: PlanItem) =>
    item.mode === "scene"
      ? ESTIMATED_ART_USD + ESTIMATED_PICTURE_USD
      : ESTIMATED_ART_USD;

  const attemptDir = (item: PlanItem, attempt: number) =>
    join(out, item.id, `attempt-${attempt}`);
  let reserved = 0;
  let skippedForCost = 0;

  const generate = async (item: PlanItem) => {
    const record = results.get(item.id) ?? {
      id: item.id,
      attempts: [],
      kept: false,
    };
    results.set(item.id, record);
    const attempt = record.attempts.length + 1;
    const cost = reserveOf(item);
    if (
      !dryRun &&
      maxCost !== null &&
      ledger.spentUsd + reserved + cost > maxCost
    ) {
      skippedForCost++;
      return;
    }
    reserved += cost;
    const dir = attemptDir(item, attempt);
    mkdirSync(dir, { recursive: true });
    const entry: Attempt = {
      attempt,
      seed: (Number.parseInt(
        sha256(Buffer.from(`${item.id}:${attempt}`)).slice(0, 8),
        16,
      ) % config.ART_MAX_SEED) as number,
      delivered: false,
      blend: null,
      blendStrength: null,
      zbar: null,
      score: null,
      grade: null,
      decodes: null,
      costUsd: 0,
      estimatedCalls: 0,
      latencyMs: null,
    };
    const started = performance.now();
    const control = await pipeline.renderControlImage(item.link);
    let raw: ArtModelImage | undefined;
    let rawPicture: ArtModelImage | undefined;
    const paint: ArtImageModel = async (request) => {
      // Full quality in both modes: no request's minute to fit here.
      raw = await (dryRun ? fakeOf(control) : pipeline.gatewayArtModel)(
        request,
      );
      return raw;
    };
    try {
      const shared = {
        text: item.link,
        prompt: item.prompt,
        negativePrompt: item.negativePrompt,
        visibility: config.ART_QR_VISIBILITY.default,
        creativity: config.ART_CREATIVITY.default,
        seed: entry.seed,
        control,
        signal: new AbortController().signal,
        // Longer than the route's limit: a call cut short may still be billed.
        timeoutMs: 150_000,
      };
      let variant: Awaited<ReturnType<typeof pipeline.generateArtVariant>>;
      if (item.mode === "scene") {
        const pictureModel: PictureModel = async (request) => {
          rawPicture = dryRun
            ? { data: control.png, mediaType: "image/png" }
            : await picturePipeline.gatewayPictureModel(request);
          return rawPicture;
        };
        const picture = await picturePipeline.makeScenePicture({
          prompt: item.prompt,
          negativePrompt: item.negativePrompt,
          seed: entry.seed,
          signal: shared.signal,
          timeoutMs: 120_000,
          model: pictureModel,
        });
        writeFileSync(join(dir, "picture.jpg"), picture);
        variant = await picturePipeline.generatePictureVariant({
          ...shared,
          picture,
          model: paint,
        });
      } else {
        variant = await pipeline.generateArtVariant({
          ...shared,
          model: paint,
        });
      }
      entry.delivered = true;
      entry.blend = variant.blend;
      entry.blendStrength = variant.blendStrength;
      const delivered = join(dir, "delivered.png");
      writeFileSync(delivered, fromDataUrl(variant.imageUrl));
      entry.zbar = zbarReads(delivered, item.link);
    } catch (error) {
      const coded = error as { code?: string; message?: string };
      entry.error = coded.code ?? coded.message ?? String(error);
    }
    entry.latencyMs = Math.round(performance.now() - started);
    if (raw) writeFileSync(join(dir, "raw.png"), raw.data);
    if (item.mode === "scene")
      charge(
        entry,
        rawPicture ? await gatewayCost(rawPicture) : null,
        ESTIMATED_PICTURE_USD,
      );
    charge(entry, raw ? await gatewayCost(raw) : null, ESTIMATED_ART_USD);
    reserved -= cost;
    record.attempts.push(entry);
    save();
    console.log(
      `  ${item.presetId} (${item.mode}) ${item.slug} #${attempt}: ${entry.delivered ? `delivered (${entry.blend} ${entry.blendStrength}), zbar ${entry.zbar ? "reads" : "fails"}` : `not delivered (${entry.error})`}, ${((entry.latencyMs ?? 0) / 1000).toFixed(1)} s, $${entry.costUsd.toFixed(4)} · spent $${ledger.spentUsd.toFixed(2)}`,
    );
  };

  // Code mode keeps "Great" (85+); scene mode, the picture-like designs,
  // keeps 80+ (owner, 13 Dec 2026). Both also need the pipeline's gate
  // (jsQR and the phone-camera model: `delivered`) and zbarimg.
  const modeOf = new Map(plan.map((item) => [item.id, item.mode]));
  const passesFor = (id: string) => (a: Attempt) =>
    a.delivered &&
    a.zbar === true &&
    a.decodes === true &&
    (a.grade === "great" ||
      (modeOf.get(id) === "scene" && (a.score ?? 0) >= SCENE_MIN_SCORE));

  const scorePending = async () => {
    const pending: { entry: Attempt; file: string; link: string }[] = [];
    for (const item of plan) {
      for (const entry of results.get(item.id)?.attempts ?? []) {
        const file = join(attemptDir(item, entry.attempt), "delivered.png");
        if (entry.delivered && entry.grade === null && existsSync(file)) {
          pending.push({ entry, file, link: item.link });
        }
      }
    }
    const scores = await scoreInBrowser(pending.map((p) => p.file));
    for (const { entry, file, link } of pending) {
      const score = scores.get(file);
      entry.score = score?.score ?? null;
      entry.grade = score?.grade ?? null;
      entry.decodes = score ? score.data === link : false;
    }
    save();
  };

  // ── Words: a vision call on the kept image ──
  const describe = async (item: PlanItem, display: string, entry: Attempt) => {
    if (dryRun) {
      return {
        title: `Dry run: ${item.presetId}`,
        description: `A dry run of the ${item.presetId} style: the plain code itself.`,
        tags: [item.category],
        useCases: ["poster"],
      };
    }
    const sharp = (await import("sharp")).default;
    const jpeg = await sharp(display)
      .resize(512, 512)
      .jpeg({ quality: 80 })
      .toBuffer();
    const result = await ai.generateText({
      model: providers.languageModel("prompt-enhancement"),
      instructions: [
        "You write the words for one picture in a gallery of AI artworks that each carry a working QR code worked into the picture.",
        "Describe only what the picture shows. Plain, accurate words; no praise, no sales words (no stunning, beautiful, perfect, unique, eye-catching), no exclamation marks.",
        "Never mention the QR code, scanning, AI, quality or the style's name, and don't describe the code's squares, blocks, modules, grid or pixels: describe the scene they're painted with.",
        'Reply with JSON only, no fence: {"title": "...", "description": "...", "tags": ["..."], "useCases": ["..."]}',
        'title: 3 to 7 words, sentence case, no full stop (e.g. "Lighthouse on a rocky coast at dusk").',
        "description: one or two sentences, at most 30 words, for alt text: the subject, the setting, the colours and the light.",
        "tags: 3 to 6 lowercase single words or short phrases a person might search for (the subject, things in it, the mood).",
        `useCases: 2 to 4 of exactly these ids where a code like this would fit: ${shared.READY_ART_USE_CASES.join(", ")}.`,
      ].join("\n"),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `The picture's style: ${item.presetId.replaceAll("-", " ")} (${item.category}).`,
            },
            {
              type: "file",
              data: new Uint8Array(jpeg),
              mediaType: "image/jpeg",
            },
          ],
        },
      ],
      maxOutputTokens: 300,
      reasoning: "none",
      maxRetries: 1,
      providerOptions: models.textProviderOptions("prompt-enhancement"),
    });
    const gateway = result.providerMetadata?.gateway as
      | { cost?: unknown }
      | undefined;
    const cost = Number(gateway?.cost);
    charge(
      entry,
      gateway?.cost != null && Number.isFinite(cost) ? cost : null,
      ESTIMATED_TEXT_USD,
    );
    const text = result.text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    const parsed = JSON.parse(text) as {
      title?: unknown;
      description?: unknown;
      tags?: unknown;
      useCases?: unknown;
    };
    const words = (value: unknown, max: number) =>
      typeof value === "string" ? value.trim().slice(0, max) : "";
    const list = (value: unknown) =>
      Array.isArray(value)
        ? value.filter((v): v is string => typeof v === "string")
        : [];
    const title = words(parsed.title, 80).replace(/[.!]+$/, "");
    const description = words(parsed.description, 300);
    if (!(title && description))
      throw new Error(`No title or description in: ${text}`);
    return {
      title,
      description,
      tags: list(parsed.tags)
        .map((tag) => tag.toLowerCase().trim())
        .filter(Boolean)
        .slice(0, 6),
      useCases: list(parsed.useCases)
        .filter(shared.isReadyArtUseCase)
        .slice(0, 4),
    };
  };

  // ── The Preview tag: public pictures that don't scan ──
  const sharpOf = async () => (await import("sharp")).default;
  /** Which decoder still reads `file` as `link`: zbarimg, jsQR, or none. */
  const stillReads = async (
    file: string,
    link: string,
  ): Promise<string | null> => {
    if (zbarReads(file, link)) return "zbarimg";
    const sharp = await sharpOf();
    const { data, info } = await sharp(file)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const scan = await engine.scanQRPixels(
      {
        data: new Uint8ClampedArray(data),
        width: info.width,
        height: info.height,
      },
      link,
      { sizes: [] },
    );
    return scan.data === null ? null : "jsQR";
  };
  /**
   * display.webp and thumb.webp with the tag over the top-right finder,
   * checked not to decode with zbarimg or jsQR at either size (a larger tag
   * when they still do); null when even the largest leaves it readable.
   */
  const writeTagged = async (item: PlanItem, full: string, dir: string) => {
    const sharp = await sharpOf();
    const control = await pipeline.renderControlImage(item.link);
    const controlSize = (await sharp(control.png).metadata()).width ?? 1024;
    const size = (await sharp(full).metadata()).width ?? controlSize;
    const nominal =
      item.mode === "scene"
        ? picturePipeline.paintGeometry(control.modules).grid
        : control.grid;
    const k = size / controlSize;
    const grid = {
      left: nominal.left * k,
      top: nominal.top * k,
      pitch: nominal.pitch * k,
    };
    const display = join(dir, "display.webp");
    const thumb = join(dir, "thumb.webp");
    const taggedPng = join(dir, "tagged.png");
    for (const scale of [1, 1.4, 1.8]) {
      const box = tag.previewTagBox(grid, control.modules, size, scale);
      await sharp(full)
        .composite([{ input: Buffer.from(tag.previewTagOverlay(box, size)) }])
        .png()
        .toFile(taggedPng);
      const displaySize = await writeWebp(taggedPng, display, DISPLAY_SIZE, 82);
      const thumbSize = await writeWebp(taggedPng, thumb, THUMB_SIZE, 76);
      const readers = [];
      for (const file of [taggedPng, display, thumb]) {
        const reader = await stillReads(file, item.link);
        if (reader) readers.push(`${reader} (${file.split("/").at(-1)})`);
      }
      if (readers.length === 0) {
        rmSync(taggedPng, { force: true });
        return { displaySize, thumbSize, display, thumb, scale };
      }
      console.log(
        `  ${item.slug}: tag at ${scale}× still read by ${readers.join(", ")}`,
      );
    }
    rmSync(taggedPng, { force: true });
    return null;
  };

  if (values.retag) {
    // The designs already made: tagged pictures and colours again, no AI calls.
    for (const entry of manifest.values()) {
      const item = plan.find((planned) => planned.id === entry.id);
      if (!item) fail(`${entry.id} isn't in plan.json`);
      const dir = join(out, entry.id);
      const full = join(dir, "full.png");
      const tagged = await writeTagged(item, full, dir);
      if (!tagged) {
        console.log(
          `  ${entry.slug}: still decodes with the tag; left out of the manifest`,
        );
        manifest.delete(entry.id);
        continue;
      }
      entry.files.display = fileEntry(
        tagged.display,
        tagged.displaySize.width,
        tagged.displaySize.height,
        "display.webp",
      );
      entry.files.thumb = fileEntry(
        tagged.thumb,
        tagged.thumbSize.width,
        tagged.thumbSize.height,
        "thumb.webp",
      );
      entry.colors = await paletteOf(full);
      entry.colorNames = shared.colorNames(entry.colors);
      console.log(
        `  ${entry.slug}: tagged at ${tagged.scale}×, colours ${entry.colorNames.join(", ")}`,
      );
    }
    save();
    writeContactSheet(out, plan, results, manifest, ledger);
    return;
  }

  const settle = async () => {
    for (const item of plan) {
      const record = results.get(item.id);
      if (!record || manifest.has(item.id)) continue;
      const best = record.attempts
        .filter(passesFor(item.id))
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
      if (!best) continue;
      const dir = join(out, item.id);
      const full = join(dir, "full.png");
      writeFileSync(
        full,
        readFileSync(join(attemptDir(item, best.attempt), "delivered.png")),
      );
      const sharp = (await import("sharp")).default;
      const meta = await sharp(full).metadata();
      const tagged = await writeTagged(item, full, dir);
      if (!tagged) {
        console.log(
          `  ${item.slug}: still decodes with the Preview tag on; not kept`,
        );
        continue;
      }
      const { displaySize, thumbSize, display, thumb } = tagged;
      // The words are a paid call too: none that could pass --max-cost.
      if (
        !dryRun &&
        maxCost !== null &&
        ledger.spentUsd + ESTIMATED_TEXT_USD > maxCost
      ) {
        console.log(
          `  ${item.slug}: no words, --max-cost reached; kept for a later run`,
        );
        continue;
      }
      let words: Awaited<ReturnType<typeof describe>>;
      try {
        // The clean picture: the words describe the art, not the tag.
        words = await describe(item, full, best);
      } catch (error) {
        console.log(
          `  ${item.slug}: no words (${String(error)}); kept for the next run`,
        );
        save();
        continue;
      }
      const colors = await paletteOf(full);
      record.kept = true;
      record.keptAttempt = best.attempt;
      manifest.set(item.id, {
        id: item.id,
        slug: item.slug,
        link: item.link,
        title: words.title,
        description: words.description,
        presetId: item.presetId,
        category: item.category,
        mode: item.mode,
        prompt: item.prompt,
        subjectTags: words.tags,
        useCases: words.useCases,
        colors,
        colorNames: shared.colorNames(colors),
        scanScore: Math.round(best.score ?? 0),
        blend: best.blend ?? "none",
        files: {
          full: fileEntry(full, meta.width ?? 0, meta.height ?? 0, "full.png"),
          display: fileEntry(
            display,
            displaySize.width,
            displaySize.height,
            "display.webp",
          ),
          thumb: fileEntry(
            thumb,
            thumbSize.width,
            thumbSize.height,
            "thumb.webp",
          ),
        },
        createdAt: new Date().toISOString(),
      });
      save();
      console.log(`  kept ${item.slug}: ${words.title}`);
    }
  };

  const targets = plan.slice(0, count);
  console.log(
    `${dryRun ? "Dry run: " : ""}${targets.length} designs planned, ${manifest.size} kept so far → ${out}. Spent so far: $${ledger.spentUsd.toFixed(2)}${maxCost ? ` of $${maxCost}` : ""}.`,
  );
  const unscored = (item: PlanItem) =>
    (results.get(item.id)?.attempts ?? []).some(
      (a) => a.delivered && a.grade === null,
    );
  if (phase === "generate") {
    // One round, no Chrome: every design not kept yet, with tries left and
    // nothing waiting for its score. `--phase score` scores and keeps.
    const todo = targets.filter((item) => {
      const tries = results.get(item.id)?.attempts ?? [];
      return (
        !manifest.has(item.id) &&
        !tries.some(passesFor(item.id)) &&
        !unscored(item) &&
        tries.length < (item.mode === "scene" ? sceneAttempts : maxAttempts)
      );
    });
    const limit = values.limit ? Number(values.limit) : todo.length;
    console.log(
      `Generate: ${Math.min(limit, todo.length)} of ${todo.length} designs`,
    );
    await pool(todo.slice(0, limit), Number(values.concurrency), generate);
  } else if (phase === "score") {
    await scorePending();
  } else {
    for (let round = 1; round <= maxAttempts; round++) {
      const todo = targets.filter((item) => {
        const tries = results.get(item.id)?.attempts ?? [];
        return (
          !manifest.has(item.id) &&
          !tries.some(passesFor(item.id)) &&
          tries.length < round
        );
      });
      if (todo.length === 0) continue;
      console.log(`Round ${round}: ${todo.length} designs`);
      await pool(todo, Number(values.concurrency), generate);
      await scorePending();
    }
  }
  if (phase !== "generate") await settle();
  writeContactSheet(out, targets, results, manifest, ledger);

  const attempts = targets.flatMap(
    (item) => results.get(item.id)?.attempts ?? [],
  );
  console.log(
    `\nKept ${targets.filter((item) => manifest.has(item.id)).length} of ${targets.length} designs. Attempts: ${attempts.length}, delivered ${attempts.filter((a) => a.delivered).length}, zbar ${attempts.filter((a) => a.zbar).length}, Great ${attempts.filter((a) => a.grade === "great" && a.decodes).length}, kept-bar ${targets.flatMap((item) => (results.get(item.id)?.attempts ?? []).filter(passesFor(item.id))).length}.`,
  );
  if (skippedForCost)
    console.log(`${skippedForCost} attempts not made: --max-cost reached.`);
  console.log(
    `Spent $${ledger.spentUsd.toFixed(4)} in ${ledger.calls} calls (${ledger.estimatedCalls} estimated) · ${ledgerFile}`,
  );
}

/** A page with every design and attempt, to look at before seeding. */
function writeContactSheet(
  out: string,
  plan: PlanItem[],
  results: Map<string, ItemResult>,
  manifest: Map<string, ReadyArtManifestEntry>,
  ledger: Ledger,
) {
  const esc = (text: string) =>
    text.replace(
      /[&<>"]/g,
      (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[
          c
        ] as string,
    );
  const cells = plan.map((item) => {
    const kept = manifest.get(item.id);
    const tries = (results.get(item.id)?.attempts ?? [])
      .map(
        (a) =>
          `<li>#${a.attempt} ${a.delivered ? `${a.blend} ${a.blendStrength ?? ""}` : esc(a.error ?? "not delivered")} · zbar ${a.zbar ? "yes" : "no"} · score ${a.score ?? "-"} ${a.grade ?? ""}${a.decodes === false ? " (no decode)" : ""} · $${a.costUsd.toFixed(3)}</li>`,
      )
      .join("");
    const image = kept
      ? `${item.id}/display.webp`
      : (() => {
          const last = results.get(item.id)?.attempts.at(-1);
          return last?.delivered
            ? `${item.id}/attempt-${last.attempt}/delivered.png`
            : "";
        })();
    return `<figure class="${kept ? "kept" : "dropped"}">${image ? `<img src="${image}" alt="">` : '<div class="none">No image</div>'}<figcaption><b>${esc(kept?.title ?? "Not kept")}</b><br>${esc(item.presetId)} · ${item.mode} · ${esc(item.slug)}${kept ? `<br>${kept.colors.map((c) => `<i style="background:${c}"></i>`).join("")} ${esc(kept.colorNames.join(", "))}<br>${esc(kept.useCases.join(", "))}` : ""}<ul>${tries}</ul></figcaption></figure>`;
  });
  writeFileSync(
    join(out, "contact-sheet.html"),
    `<!doctype html><meta charset="utf-8"><title>Ready-made art</title><style>body{font:13px system-ui;margin:24px;background:#fff;color:#111}h1{font-size:18px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}figure{margin:0;border:1px solid #ddd;padding:8px}figure.dropped{opacity:.55}img,.none{width:100%;aspect-ratio:1;object-fit:cover;display:block;background:#eee}ul{padding-left:16px;margin:6px 0 0}i{display:inline-block;width:12px;height:12px;border:1px solid #ccc;margin-right:2px;vertical-align:middle}</style><h1>Ready-made art: ${manifest.size} kept of ${plan.length} planned · spent $${ledger.spentUsd.toFixed(2)} in ${ledger.calls} calls</h1><div class="grid">${cells.join("")}</div>`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

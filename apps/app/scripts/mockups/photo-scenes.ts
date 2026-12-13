/**
 * Makes the photographed scenes behind "See it on…" (lib/mockups/scenes.ts),
 * once, with the app's art image model through Vercel AI Gateway. Each scene
 * is a calm product photograph with one plain, flat, evenly lit blank area
 * where a code goes, and nothing written anywhere: no text, brands or faces.
 *
 * The images are raw material: after a run, pick the take to keep, find the
 * blank area's corners (scripts/mockups/corners.ts refines four rough corners
 * to the area's edges) and export it with scripts/mockups/export-photo.ts.
 *
 * Usage (from apps/app):
 *   AI_GATEWAY_API_KEY=... bun x tsx scripts/mockups/photo-scenes.ts \
 *     --ids table-tent,poster --max-cost 3 --ledger ./spend.json --out ./out \
 *     [--attempts 1] [--size 1536x1024] [--quality high] [--concurrency 3]
 *
 * Every attempt is a paid call. --max-cost caps the total in the ledger file,
 * which adds up every run that shares it: no call starts once the spend so
 * far plus the calls in flight could pass it. A call whose cost the gateway
 * doesn't report counts at ESTIMATED_COST_USD.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { createGateway, generateImage } from "ai";
import { AI_MODELS, providerOptionsFor } from "../../lib/ai/models";

/** What a call costs when the gateway doesn't say; also what one in flight reserves. */
const ESTIMATED_COST_USD = 0.25;

const RULES =
  "Photorealistic product photograph, natural soft daylight, calm neutral colours, shallow depth of field, shot with a 50 mm lens. " +
  "Nothing is written anywhere in the picture: no text, letters, numbers, logos, brands or labels. No people, no hands, no faces.";

/** One scene's picture, described for the model. */
export const PHOTO_PROMPTS: Record<string, string> = {
  "table-tent": `A folded white card table tent standing on a light oak café table, its front panel turned slightly toward the camera, seen from a little above. Behind it, softly out of focus, a ceramic coffee cup on a saucer and a bright window. The table tent's front panel is completely blank: plain matte white card, flat, evenly lit, with crisp straight edges and a clean fold at the top. ${RULES}`,
  poster: `A blank white poster in a thin black metal frame hanging on a light grey plaster wall in a quiet sunlit hallway, seen from slightly to the left at eye level, a low oak bench below it. The poster paper inside the frame is completely blank: plain matte white, flat, evenly lit, with crisp straight edges. ${RULES}`,
  "business-card": `A single blank white business card lying flat on a dark walnut desk, photographed from above at a gentle angle, the card large in the frame. A brass pen and the corner of a linen notebook rest nearby, softly out of focus. The business card is completely blank: plain matte white card stock, flat, evenly lit, with crisp straight edges and slightly rounded corners. ${RULES}`,
};

interface Ledger {
  capUsd: number | null;
  spentUsd: number;
  calls: number;
  estimatedCalls: number;
  entries: {
    id: string;
    attempt: number;
    file: string | null;
    model: string;
    size: string;
    quality: string;
    costUsd: number;
    costEstimated: boolean;
    latencyMs: number;
    error?: string;
    at: string;
  }[];
}

function fail(message: string): never {
  console.error(`photo-scenes: ${message}`);
  process.exit(1);
}

function readLedger(file: string): Ledger {
  const empty: Ledger = {
    capUsd: null,
    spentUsd: 0,
    calls: 0,
    estimatedCalls: 0,
    entries: [],
  };
  if (!existsSync(file)) return empty;
  const parsed = JSON.parse(readFileSync(file, "utf8")) as Partial<Ledger>;
  return { ...empty, ...parsed, entries: parsed.entries ?? [] };
}

async function main() {
  const { values } = parseArgs({
    options: {
      ids: { type: "string" },
      attempts: { type: "string", default: "1" },
      size: { type: "string", default: "1536x1024" },
      quality: { type: "string", default: "high" },
      "max-cost": { type: "string" },
      ledger: { type: "string" },
      out: { type: "string" },
      concurrency: { type: "string", default: "3" },
    },
  });
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  if (!apiKey)
    fail("AI_GATEWAY_API_KEY is not set (each attempt is a paid call)");
  const maxCost = Number(values["max-cost"]);
  if (!(maxCost > 0)) fail("--max-cost is required");
  if (!(values.ledger && values.out)) fail("--ledger and --out are required");
  const ids = (values.ids ?? "").split(",").filter(Boolean);
  if (ids.length === 0) fail("pass --ids");
  for (const id of ids) if (!PHOTO_PROMPTS[id]) fail(`no prompt for ${id}`);
  const attempts = Number(values.attempts);
  const size = values.size as `${number}x${number}`;
  if (!/^\d+x\d+$/.test(size)) fail("--size is WIDTHxHEIGHT");

  const out = resolve(values.out);
  mkdirSync(out, { recursive: true });
  const ledgerFile = resolve(values.ledger);
  const ledger = readLedger(ledgerFile);
  ledger.capUsd = maxCost;
  const save = () =>
    writeFileSync(ledgerFile, `${JSON.stringify(ledger, null, 2)}\n`);

  const choice = AI_MODELS.art;
  if (choice.output !== "images") fail(`${choice.model} isn't an image model`);
  const gateway = createGateway({ apiKey });

  const jobs = ids.flatMap((id) =>
    Array.from({ length: attempts }, (_, index) => ({
      id,
      attempt: index + 1,
    })),
  );
  let inFlight = 0;
  let skipped = 0;
  const run = async ({ id, attempt }: { id: string; attempt: number }) => {
    if (ledger.spentUsd + (inFlight + 1) * ESTIMATED_COST_USD > maxCost) {
      skipped++;
      console.log(`skip ${id} #${attempt}: the cap would be passed`);
      return;
    }
    inFlight++;
    const started = Date.now();
    const entry: Ledger["entries"][number] = {
      id,
      attempt,
      file: null,
      model: choice.model,
      size,
      quality: values.quality ?? "high",
      costUsd: ESTIMATED_COST_USD,
      costEstimated: true,
      latencyMs: 0,
      at: new Date().toISOString(),
    };
    try {
      const result = await generateImage({
        model: gateway.image(choice.model),
        prompt: PHOTO_PROMPTS[id],
        size,
        providerOptions: providerOptionsFor(choice, {
          quality: values.quality ?? "high",
        }),
        maxRetries: 0,
      });
      const image = result.images.at(-1) ?? result.image;
      const ext = image.mediaType.includes("jpeg")
        ? "jpg"
        : image.mediaType.includes("webp")
          ? "webp"
          : "png";
      const file = join(out, `${id}-${attempt}-${started}.${ext}`);
      writeFileSync(file, image.uint8Array);
      entry.file = file;
      const meta = result.providerMetadata?.gateway as
        | { cost?: unknown; generationId?: unknown }
        | undefined;
      let cost = Number(meta?.cost);
      if (
        !(meta?.cost != null && Number.isFinite(cost)) &&
        typeof meta?.generationId === "string"
      ) {
        try {
          cost = (await gateway.getGenerationInfo({ id: meta.generationId }))
            .totalCost;
        } catch {
          cost = Number.NaN;
        }
      }
      if (Number.isFinite(cost)) {
        entry.costUsd = cost;
        entry.costEstimated = false;
      }
      console.log(
        `${id} #${attempt}: ${file} ($${entry.costUsd}${entry.costEstimated ? " estimated" : ""})`,
      );
    } catch (error) {
      entry.error = error instanceof Error ? error.message : String(error);
      // A refused request (bad size, policy) isn't billed; anything else may be.
      const refused = /\b4\d\d\b|invalid|unsupported/i.test(entry.error);
      entry.costUsd = refused ? 0 : ESTIMATED_COST_USD;
      console.error(`${id} #${attempt} failed: ${entry.error}`);
    } finally {
      inFlight--;
      entry.latencyMs = Date.now() - started;
      ledger.entries.push(entry);
      ledger.calls++;
      if (entry.costEstimated && entry.costUsd > 0) ledger.estimatedCalls++;
      ledger.spentUsd =
        Math.round((ledger.spentUsd + entry.costUsd) * 1e6) / 1e6;
      save();
    }
  };

  const concurrency = Math.max(1, Number(values.concurrency) || 1);
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await run(job);
    }),
  );
  console.log(
    `spent so far $${ledger.spentUsd} over ${ledger.calls} calls (${ledger.estimatedCalls} estimated)${skipped ? `, ${skipped} skipped for the cap` : ""}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

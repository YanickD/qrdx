/**
 * Makes the photographed scenes behind "See it on…" (lib/mockups/scenes.ts),
 * once, with the app's art image model through Vercel AI Gateway. Each scene
 * is a calm product photograph with one plain, flat, evenly lit blank area
 * where a code goes, and nothing written anywhere: no text, brands or faces.
 *
 * The images are raw material: after a run, pick the take to keep, find the
 * blank area's corners (scripts/mockups/corners.ts refines four rough corners
 * to the area's edges) and export it to WebP as lib/mockups/scenes.ts says.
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

/** The rule every blank area shares, so its four edges can be found. */
const BLANK = `The blank area stands out clearly from what's around it, nothing covers or crosses it, and all four of its edges are in the picture. ${RULES}`;

/** One scene's picture, described for the model. */
export const PHOTO_PROMPTS: Record<string, string> = {
  "table-tent": `A folded white card table tent standing on a light oak café table, its front panel turned slightly toward the camera, seen from a little above. Behind it, softly out of focus, a ceramic coffee cup on a saucer and a bright window. The table tent's front panel is completely blank: plain matte white card, flat, evenly lit, with crisp straight edges and a clean fold at the top. ${RULES}`,
  poster: `A blank white poster in a thin black metal frame hanging on a light grey plaster wall in a quiet sunlit hallway, seen from slightly to the left at eye level, a low oak bench below it. The poster paper inside the frame is completely blank: plain matte white, flat, evenly lit, with crisp straight edges. ${RULES}`,
  "business-card": `A single blank white business card lying flat on a dark walnut desk, photographed from above at a gentle angle, the card large in the frame. A brass pen and the corner of a linen notebook rest nearby, softly out of focus. The business card is completely blank: plain matte white card stock, flat, evenly lit, with crisp straight edges and slightly rounded corners. ${RULES}`,
  menu: `A single A4 menu card lying flat on a dark slate restaurant table, seen from above at a gentle angle, the card large in the frame and fully inside it. A folded linen napkin and a fork rest beside it, softly out of focus. The menu card is completely blank: plain matte off-white card, flat, evenly lit, with crisp straight edges and square corners. ${BLANK}`,
  flyer: `An A5 paper flyer on a cork notice board, held by one wooden pushpin near its top edge, seen straight on and slightly from the left, the flyer large in the frame. The flyer is completely blank: plain matte white paper, flat against the board, evenly lit, with crisp straight edges. ${BLANK}`,
  "product-label": `A plain kraft cardboard product box standing on a pale linen surface, one front face turned toward the camera, with a square white paper label stuck flat in the middle of that face. The label is completely blank: plain matte white paper, flat, evenly lit, with crisp straight edges and square corners. ${BLANK}`,
  "shipping-box": `A closed brown corrugated shipping box on a light wooden floor, seen from above at an angle, with a white 4 by 6 inch shipping label stuck flat on its top. The label is completely blank: plain matte white paper, flat, evenly lit, with crisp straight edges and square corners. No tape with writing. ${BLANK}`,
  tee: `A heather grey cotton t-shirt laid flat and smooth on a pale wooden floor, photographed from directly above, with one square white print on the middle of the chest. The square print is completely blank: plain flat matte white, evenly lit, with crisp straight edges, the fabric around it smooth. ${BLANK}`,
  "tote-bag": `A natural cotton canvas tote bag hanging flat against a white-painted brick wall from a wooden peg, seen straight on, with one square white print on the middle of its front. The square print is completely blank: plain flat matte white, evenly lit, with crisp straight edges, the canvas around it smooth. ${BLANK}`,
  "laptop-sticker": `A closed silver aluminium laptop lying on a light oak desk, its lid seen from above at a gentle angle, with one square white sticker stuck flat near the middle of the lid. The sticker is completely blank: plain matte white vinyl, flat, evenly lit, with crisp straight edges and slightly rounded corners. No logo on the laptop. ${BLANK}`,
  "shop-window": `The glass front window of a small empty boutique, seen from the quiet street outside at eye level and slightly from the left, with one large square white decal stuck flat on the glass. The decal is completely blank: opaque matte white vinyl, flat, evenly lit, with crisp straight edges, no reflections on it. The street is empty. ${BLANK}`,
  "event-ticket": `A single paper event ticket lying flat on a dark charcoal felt table, seen from above at a gentle angle, the ticket large in the frame, with a dotted perforation line across it near its right end. The ticket is completely blank on both sides of the perforation: plain matte white card, flat, evenly lit, with crisp straight edges and square corners. ${BLANK}`,
  "wedding-invitation": `A single cream wedding invitation card lying flat on a soft sage linen tablecloth, seen from above at a gentle angle, with an open cream envelope and a sprig of eucalyptus beside it. The card is completely blank: plain matte cream card stock, flat, evenly lit, with crisp straight edges and square corners. ${BLANK}`,
  "name-badge": `A conference name badge on a lanyard lying flat on a dark navy tablecloth, seen from above at a gentle angle, the badge large in the frame: a white card in a thin clear sleeve without glare. The card is completely blank: plain matte white, flat, evenly lit, with crisp straight edges and square corners. ${BLANK}`,
  coaster: `A square white cardboard drink coaster lying flat on a dark wooden bar counter, seen from above at a gentle angle, with a short glass of water standing beside it, not on it. The coaster is completely blank: plain matte white board, flat, evenly lit, with crisp straight edges and slightly rounded corners. ${BLANK}`,
  "wifi-card": `A small white card standing upright in a slim wooden holder that grips only its bottom edge, on a light marble café counter, seen from the front and slightly from the right, a blurred espresso machine far behind. The card is completely blank: plain matte white, flat, evenly lit, with crisp straight edges and square corners. ${BLANK}`,
  postcard: `A single postcard lying flat on a light oak desk, seen from above at a gentle angle, the card large in the frame, with a small potted plant and a pencil nearby, softly out of focus. The postcard is completely blank: plain matte white card, flat, evenly lit, with crisp straight edges and square corners. ${BLANK}`,
  "sidewalk-sign": `A wooden A-frame sidewalk sign standing outside a café on an empty cobblestone street, seen from the front and slightly from the left at eye level, with a white poster panel set into its front frame. The poster panel is completely blank: plain matte white, flat, evenly lit, with crisp straight edges. The street is empty. ${BLANK}`,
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

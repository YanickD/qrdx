/**
 * Loads the designs scripts/ai/ready-art-generate.ts made into the gallery:
 * uploads each design's three images to the file store (R2, or with
 * --local-store a folder that stands in for it in development:
 * READY_ART_LOCAL_DIR) and inserts its ready_art_design row.
 *
 * A design is dropped when its id or its slug is already in ready_art_design,
 * or its slug is already a code's in the shared namespace (qr_code), in the
 * target database: a slug that was ever used must never get a design. Before
 * it writes, it saves every ready_art_design row the database has to
 * --backup (JSON). --dry-run checks and prints, and writes nothing.
 *
 * Usage (from apps/app; reads DATABASE_URL and the R2_* variables from the
 * environment, e.g. node --env-file=.env.local):
 *   bun x tsx --conditions=react-server scripts/ai/ready-art-seed.ts \
 *     --manifest ./ready-art-out/manifest.json --backup ./ready-art-backup.json \
 *     [--local-store /tmp/qrdx-ready-art-store] [--dry-run] [--host db.example.com]
 *
 * A database that isn't on this machine needs --host with its host name, so
 * a run can't reach the wrong one by accident.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import type { ReadyArtManifestEntry } from "./ready-art-generate";

function fail(message: string): never {
  console.error(`ready-art-seed: ${message}`);
  process.exit(1);
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

async function main() {
  const { values } = parseArgs({
    options: {
      manifest: { type: "string" },
      backup: { type: "string" },
      "local-store": { type: "string" },
      host: { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const dryRun = values["dry-run"];
  if (!values.manifest) fail("--manifest is required");
  if (!(values.backup || dryRun))
    fail("--backup is required (a JSON file to write)");
  const manifestFile = resolve(values.manifest);
  const root = dirname(manifestFile);
  const entries = JSON.parse(
    readFileSync(manifestFile, "utf8"),
  ) as ReadyArtManifestEntry[];

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) fail("DATABASE_URL is not set");
  const host = new URL(databaseUrl).hostname;
  if (!(LOCAL_HOSTS.has(host) || values.host === host)) {
    fail(`DATABASE_URL points at ${host}: pass --host ${host} to seed it`);
  }
  const localStore = values["local-store"]
    ? resolve(values["local-store"])
    : null;

  const [{ database: db, readyArtDesign, qrCode }, orm, storage, shortLinks] =
    await Promise.all([
      import("@repo/database"),
      import("drizzle-orm"),
      import("../../lib/storage/r2"),
      import("../../lib/short-links"),
    ]);
  if (!(localStore || storage.isStorageConfigured || dryRun)) {
    fail(
      "The file store isn't configured (R2_*): pass --local-store for a local folder",
    );
  }

  // Every file is there and matches the manifest.
  for (const entry of entries) {
    if (!shortLinks.isGeneratedSlug(entry.slug))
      fail(`${entry.id}: ${entry.slug} isn't a generated slug`);
    for (const [name, file] of Object.entries(entry.files)) {
      const path = join(root, entry.id, file.file);
      if (!existsSync(path)) fail(`${entry.id}: ${name} (${path}) is missing`);
      const sha = createHash("sha256").update(readFileSync(path)).digest("hex");
      if (sha !== file.sha256)
        fail(`${entry.id}: ${name} doesn't match its sha256`);
    }
  }

  const existing = await db.select().from(readyArtDesign);
  const slugs = entries.map((entry) => entry.slug);
  const codes = slugs.length
    ? await db
        .select({ slug: qrCode.slug })
        .from(qrCode)
        .where(
          orm.and(
            orm.eq(qrCode.slugScope, ""),
            orm.inArray(qrCode.slug, slugs),
          ),
        )
    : [];
  const usedIds = new Set(existing.map((row) => row.id));
  const usedSlugs = new Set([
    ...existing.map((row) => row.slug),
    ...codes.map((row) => row.slug),
  ]);
  const fresh = entries.filter(
    (entry) => !(usedIds.has(entry.id) || usedSlugs.has(entry.slug)),
  );
  const dropped = entries.filter((entry) => !fresh.includes(entry));
  console.log(
    `${entries.length} designs in the manifest; ${existing.length} rows in ready_art_design on ${host}; ${dropped.length} dropped (id or slug already used): ${dropped.map((entry) => entry.slug).join(", ") || "none"}; ${fresh.length} to add.`,
  );
  if (dryRun) {
    console.log("Dry run: nothing written.");
    return;
  }
  const backup = resolve(values.backup as string);
  mkdirSync(dirname(backup), { recursive: true });
  writeFileSync(backup, JSON.stringify(existing, null, 2));
  console.log(`Backup of ${existing.length} rows → ${backup}`);

  let added = 0;
  for (const entry of fresh) {
    const keys = Object.fromEntries(
      Object.entries(entry.files).map(([name, file]) => [
        name,
        `ready-art/${entry.id}/${file.sha256.slice(0, 12)}-${file.file}`,
      ]),
    ) as Record<keyof ReadyArtManifestEntry["files"], string>;
    for (const [name, file] of Object.entries(entry.files) as [
      keyof ReadyArtManifestEntry["files"],
      ReadyArtManifestEntry["files"]["full"],
    ][]) {
      const bytes = readFileSync(join(root, entry.id, file.file));
      if (localStore) {
        const path = join(localStore, keys[name]);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, bytes);
      } else {
        await storage.putObject(keys[name], new Uint8Array(bytes), {
          mime: file.file.endsWith(".png") ? "image/png" : "image/webp",
          // Keys carry the file's hash, so a key's bytes never change.
          cacheControl: "public, max-age=31536000, immutable",
        });
      }
    }
    const image = (name: keyof ReadyArtManifestEntry["files"]) => ({
      key: keys[name],
      width: entry.files[name].width,
      height: entry.files[name].height,
      bytes: entry.files[name].bytes,
    });
    const inserted = await db
      .insert(readyArtDesign)
      .values({
        id: entry.id,
        slug: entry.slug,
        status: "available",
        title: entry.title,
        description: entry.description,
        presetId: entry.presetId,
        category: entry.category,
        mode: entry.mode,
        prompt: entry.prompt,
        subjectTags: entry.subjectTags,
        useCases: entry.useCases,
        colors: entry.colors,
        colorNames: entry.colorNames,
        images: {
          full: image("full"),
          display: image("display"),
          thumb: image("thumb"),
        },
        scanScore: entry.scanScore,
        blend: entry.blend,
        createdAt: new Date(entry.createdAt),
      })
      .onConflictDoNothing()
      .returning({ id: readyArtDesign.id });
    if (inserted.length > 0) added++;
    else console.log(`  ${entry.slug}: taken while seeding, skipped`);
  }
  console.log(
    `Added ${added} designs${localStore ? ` (images in ${localStore})` : " (images in the bucket)"}.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

import "server-only";

import { readFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import type { ReadyArtImages } from "@repo/database";
import { env } from "@/env";
import { isStorageConfigured, publicUrl } from "@/lib/storage/r2";
import type { ReadyArtImageFile } from "./shared";

// Where a ready-made design's images live: the file store (R2), under
// ready-art/<design id>/, with keys the seed script (scripts/ai/
// ready-art-seed.ts) records. The page's pictures (display, thumb) use the
// bucket's public URL when it has one, else this app's image route, which
// redirects to a signed URL; the full PNG only ever goes through the route,
// to members of the workspace that claimed the design. In development
// READY_ART_LOCAL_DIR can stand in for the bucket.

export const READY_ART_KEY_PREFIX = "ready-art/";

export const isReadyArtKey = (key: string) =>
  key.startsWith(READY_ART_KEY_PREFIX) &&
  /^ready-art\/[A-Za-z0-9_-]{1,40}\/[A-Za-z0-9_.-]{1,80}$/.test(key);

/** The local stand-in for the bucket, only outside production. */
export function localStoreDir(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return env.READY_ART_LOCAL_DIR ? resolve(env.READY_ART_LOCAL_DIR) : null;
}

export const readyArtImagesServed = () =>
  isStorageConfigured || localStoreDir() !== null;

/** A design's picture URL for a page (display, thumb) or the route (full). */
export function readyArtImageUrl(
  design: { id: string; images: ReadyArtImages },
  file: ReadyArtImageFile,
): string {
  if (file !== "full" && isStorageConfigured && !localStoreDir()) {
    const url = publicUrl(design.images[file].key);
    if (url) return url;
  }
  return `/api/ready-art/${encodeURIComponent(design.id)}/${file}`;
}

/** A key's bytes from the local stand-in, or null. */
export async function readLocalImage(key: string): Promise<Uint8Array | null> {
  const dir = localStoreDir();
  if (!(dir && isReadyArtKey(key))) return null;
  const path = resolve(join(dir, key));
  if (!path.startsWith(dir + sep)) return null;
  try {
    return new Uint8Array(await readFile(path));
  } catch {
    return null;
  }
}

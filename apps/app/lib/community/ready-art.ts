import "server-only";

import { unstable_cache } from "next/cache";
import { logError } from "@/lib/log-error";
import { readyArtImagesServed } from "@/lib/ready-art/images";
import {
  listReadyArt,
  readyArtFacets,
} from "@/lib/ready-art/server";
import {
  READY_ART_QUERY_MAX,
  type ReadyArtFilters,
  type ReadyArtView,
} from "@/lib/ready-art/shared";

// The ready-made AI art designs (lib/ready-art) as the community shows them:
// the AI art tab (/community/ai-art), its row on the overview, its kind in
// the overview's strip and its matches in a community search. The same
// queries as the gallery at /ai/art/gallery (available designs only,
// newest first, the tagged pictures that don't scan); a design's card
// leads to its gallery page, where it's claimed.
//
// A deployment without the designs (no ready_art_design table yet, or no
// file store for their pictures) shows none of it: every read here is
// empty then, never an error.

/** A page of designs, as listReadyArt gives it. */
export type ReadyArtPage = Awaited<ReturnType<typeof listReadyArt>>;

const EMPTY_PAGE: ReadyArtPage = { designs: [], total: 0, page: 1, pages: 1 };

let reported = false;

/** Runs a read, or gives `fallback` when the designs can't be shown here. */
async function guarded<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  if (!readyArtImagesServed()) return fallback;
  try {
    return await read();
  } catch (error) {
    // Most likely ready_art_design isn't there yet: say so once.
    if (!reported) {
      reported = true;
      logError(error instanceof Error ? error : new Error(String(error)), {
        where: "community ready-made designs",
      });
    }
    return fallback;
  }
}

/** A page of available designs for the AI art tab's filters. */
export function communityReadyArt(
  filters: ReadyArtFilters,
): Promise<ReadyArtPage> {
  return guarded(() => listReadyArt(filters), EMPTY_PAGE);
}

export interface ReadyArtFacetCounts {
  /** Designs in each category (AI_ART_CATEGORIES ids) */
  categories: Record<string, number>;
  total: number;
}

/**
 * How many available designs there are, in all and per category, cached for
 * a minute like the community's lists (a claim takes one out within it).
 */
export const communityReadyArtFacets = unstable_cache(
  (): Promise<ReadyArtFacetCounts> =>
    guarded(
      async () => {
        const facets = await readyArtFacets();
        return {
          categories: Object.fromEntries(facets.categories),
          total: facets.total,
        };
      },
      { categories: {}, total: 0 },
    ),
  ["community-ready-art-facets"],
  { revalidate: 60 },
);

/** Whether there's any design to show (for the AI art tab). */
export const hasReadyArt = async (): Promise<boolean> =>
  (await communityReadyArtFacets()).total > 0;

/** The newest designs, for the overview's row and strip (cached for a minute). */
export const newestReadyArt = unstable_cache(
  async (limit: number): Promise<ReadyArtView[]> =>
    (await communityReadyArt({})).designs.slice(0, limit),
  ["community-ready-art-newest"],
  { revalidate: 60 },
);

/**
 * Designs matching a community search: the gallery's search, which finds
 * the words as one phrase in a design's title, description or style.
 */
export function searchReadyArt(q: string): Promise<ReadyArtPage> {
  const words = q.trim().slice(0, READY_ART_QUERY_MAX);
  return words ? communityReadyArt({ q: words }) : Promise.resolve(EMPTY_PAGE);
}

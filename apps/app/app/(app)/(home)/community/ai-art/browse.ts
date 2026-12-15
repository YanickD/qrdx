// /community/ai-art: the ready-made AI art designs (lib/community/ready-art.ts)
// as a community tab, with the gallery's categories as its filter and a
// search. Newest first only: a design has no likes, bookmarks or uses to
// rank it by. Pure: the page and the server action that loads its later
// pages (../actions.tsx) parse the same query; the tests check it.

import { AI_ART_CATEGORIES } from "@/components/sections/ai-art/preset-meta";
import { COMMUNITY_ART_HREF } from "@/lib/community/kinds";
import { parsePage } from "@/lib/paging";
import {
  READY_ART_QUERY_MAX,
  type ReadyArtFilters,
} from "@/lib/ready-art/shared";

export interface ArtQuery {
  /** One of AI_ART_CATEGORIES' ids */
  category: string | null;
  q: string | null;
}

const first = (value: unknown): unknown =>
  Array.isArray(value) ? value[0] : value;

const CATEGORY_IDS = new Set<string>(AI_ART_CATEGORIES.map(({ id }) => id));

/** The query in the page's search parameters, unknown values dropped. */
export function parseArtQuery(params: Record<string, unknown>): ArtQuery {
  const category = first(params.category);
  const q = first(params.q);
  const search =
    typeof q === "string" ? q.trim().slice(0, READY_ART_QUERY_MAX) : "";
  return {
    category:
      typeof category === "string" && CATEGORY_IDS.has(category)
        ? category
        : null,
    q: search || null,
  };
}

/** The tab's link with some of its query changed (page 1 and empty ones left out). */
export function artHref(
  query: ArtQuery,
  next: Partial<ArtQuery & { page: number }> = {},
): string {
  const category = next.category === undefined ? query.category : next.category;
  const q = next.q === undefined ? query.q : next.q;
  const page = next.page ?? 1;
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `${COMMUNITY_ART_HREF}?${search}` : COMMUNITY_ART_HREF;
}

/**
 * The canonical URL of a page of the tab: each page of the full list is its
 * own; a category or a search points at the full list's first page.
 */
export function artCanonical(query: ArtQuery, page: number): string {
  const full = !(query.category || query.q);
  return artHref({ category: null, q: null }, { page: full ? page : 1 });
}

/** What the gallery's reads take for a query and page. */
export function artFilters(query: ArtQuery, page = 1): ReadyArtFilters {
  return {
    ...(query.category && { category: query.category }),
    ...(query.q && { q: query.q }),
    ...(page > 1 && { page }),
  };
}

/** The values the list's later pages load with (the server action parses them again). */
export function artListParams(query: ArtQuery): Record<string, string> {
  return {
    ...(query.category && { category: query.category }),
    ...(query.q && { q: query.q }),
  };
}

/** The page number in a `page` search parameter. */
export const artPage = (value: unknown): number =>
  parsePage(first(value) as string | undefined);

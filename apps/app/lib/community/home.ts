import "server-only";

import { unstable_cache } from "next/cache";
import { OFFICIAL_FRAME_COUNT } from "qrdx";
import { BARCODE_FORMATS } from "@/lib/barcode/formats";
import type { ReadyArtView } from "@/lib/ready-art/shared";
import { SCENE_IDS } from "@/lib/scene-link";
import type { ThemeStyles } from "@/types/theme";
import {
  type HomeSectionId,
  periodStart,
  pickTopTier,
  type RankPeriod,
  TOP_MIN,
  TOP_SIZE,
  withoutShown,
} from "./home-sections";
import type { KindCounts } from "./kinds";
import {
  legacyThemeCards,
  listFrames,
  listItems,
  mostSavedItems,
  topMakers,
  trendingItems,
  type VisibleCount,
  visibleItemCounts,
} from "./queries";
import { communityReadyArtFacets, newestReadyArt } from "./ready-art";
import { checkScanGate, type ScanGate } from "./scan-gate";
import { COMMUNITY_TAG, communityState } from "./store";
import {
  CARD_CACHE_KEY,
  type CommunityItemCard,
  type CommunityMaker,
  type RankedCard,
} from "./types";

/** Cards in each of the overview's plain rows. */
export const ROW_SIZE = 10;

/** Cards in the overview's Collections row. */
const COLLECTIONS_ROW = 8;

const DAY_MS = 86_400_000;

export interface CommunityHome {
  /** The most saved items, over the shortest period that has enough */
  top: { period: RankPeriod; items: RankedCard[] } | null;
  /** This week's saves, uses and remixes, without Top's items */
  trending: RankedCard[];
  /** Featured by the QRdx team */
  picks: CommunityItemCard[];
  /** Members' newest items; `thisWeek` when they're all from the last 7 days */
  fresh: { thisWeek: boolean; cards: CommunityItemCard[] };
  /** QRdx's own frames */
  official: CommunityItemCard[];
  themes: CommunityItemCard[];
  /** The newest page templates */
  templates: CommunityItemCard[];
  collections: CommunityItemCard[];
  makers: CommunityMaker[];
  /** The newest ready-made AI art designs */
  art: ReadyArtView[];
  /** The "Kinds of code" strip: each kind's count and a picture's source */
  kinds: {
    counts: KindCounts;
    /** The longest lists the counts read (listItems' cap) */
    cap: number;
    /** A kit for the strip's kit picture (the overview has no kit row) */
    kit: CommunityItemCard | null;
  };
}

/** The most items a list reads (listItems' limit for collections and kits). */
export const LIST_CAP = 200;

/**
 * How many there are of each kind of code: the database's visible items
 * (frames: the engine's official frames, which always show, plus members'),
 * collections and kits as their lists show them (some can't be listed), the
 * ready-made designs, and the makers' own choices from code.
 */
export function kindCounts({
  items,
  themesLegacy,
  collections,
  kits,
  art,
}: {
  items: VisibleCount[];
  /** Themes still read from community_theme: no count */
  themesLegacy: boolean;
  collections: number;
  kits: number;
  art: number;
}): KindCounts {
  const of = (type: string, official?: boolean) =>
    items
      .filter(
        (row) =>
          row.type === type &&
          (official === undefined || row.official === official),
      )
      .reduce((sum, row) => sum + row.count, 0);
  return {
    "ai-art": art,
    scenes: SCENE_IDS.length,
    themes: themesLegacy ? null : of("theme"),
    // The official frames the database holds are the engine's (queries.ts,
    // storedOfficialFrames): counted once, from the engine.
    frames: OFFICIAL_FRAME_COUNT + of("frame", false),
    templates: of("page-template"),
    kits,
    collections,
    barcodes: BARCODE_FORMATS.length,
  };
}

/** Members' newest items, called "new this week" when enough are. */
export function freshRow(
  cards: CommunityItemCard[],
  now: Date,
): CommunityHome["fresh"] {
  const weekAgo = now.getTime() - 7 * DAY_MS;
  const thisWeek = cards.filter(
    (card) => card.publishedAt && Date.parse(card.publishedAt) >= weekAgo,
  );
  return thisWeek.length >= TOP_MIN
    ? { thisWeek: true, cards: thisWeek }
    : { thisWeek: false, cards };
}

async function loadHome(): Promise<CommunityHome> {
  const now = new Date();
  const state = await communityState();
  const [
    today,
    week,
    allTime,
    trending,
    picks,
    fresh,
    official,
    themes,
    templates,
    collections,
    makers,
    art,
    artFacets,
    counts,
    kits,
  ] = await Promise.all([
    mostSavedItems({ since: periodStart("day", now), limit: TOP_SIZE }),
    mostSavedItems({ since: periodStart("week", now), limit: TOP_SIZE }),
    mostSavedItems({ since: null, limit: TOP_SIZE }),
    // Twice a row: Top's items come out of it.
    trendingItems({ since: periodStart("week", now), limit: TOP_SIZE * 2 }),
    listItems({ featured: true, limit: 12 }),
    listItems({ official: false, sort: "newest", limit: ROW_SIZE }),
    listFrames({ official: true }),
    state.themes === "items"
      ? listItems({ type: "theme", sort: "popular", limit: ROW_SIZE })
      : legacyThemeCards(ROW_SIZE),
    listItems({ type: "page-template", sort: "newest", limit: 8 }),
    // Every listed collection: the row shows the first 8, the strip
    // counts them all (one that can't be listed isn't counted: queries.ts,
    // listable). Kits likewise.
    listItems({ type: "collection", limit: LIST_CAP }),
    topMakers(12),
    newestReadyArt(ROW_SIZE),
    communityReadyArtFacets(),
    visibleItemCounts(),
    listItems({ type: "kit", limit: LIST_CAP }),
  ]);
  const top = pickTopTier([
    { period: "day", items: today },
    { period: "week", items: week },
    { period: "all", items: allTime },
  ]);
  return {
    top,
    trending: withoutShown(
      trending,
      top?.items.map((item) => item.card) ?? [],
    ).slice(0, TOP_SIZE),
    picks,
    fresh: freshRow(fresh, now),
    official: official.slice(0, ROW_SIZE),
    themes,
    templates,
    collections: collections.slice(0, COLLECTIONS_ROW),
    makers,
    art,
    kinds: {
      counts: kindCounts({
        items: counts,
        themesLegacy: state.themes === "legacy",
        collections: collections.length,
        kits: kits.length,
        art: artFacets.total,
      }),
      cap: LIST_CAP,
      kit: kits[0] ?? null,
    },
  };
}

/** Everything the /community overview shows (cached for a minute). */
export const getCommunityHome = unstable_cache(
  loadHome,
  // home-v2: the AI art row and the kinds strip (16 Dec 2026)
  ["community-home", CARD_CACHE_KEY, "home-v2"],
  {
    revalidate: 60,
    tags: [COMMUNITY_TAG, "community-themes"],
  },
);

/** How many items each of the overview's rows has (for pickSections). */
export const homeSizes = (
  home: CommunityHome,
): Record<HomeSectionId, number> => ({
  top: home.top?.items.length ?? 0,
  trending: home.trending.length,
  picks: home.picks.length,
  fresh: home.fresh.cards.length,
  official: home.official.length,
  themes: home.themes.length,
  templates: home.templates.length,
  collections: home.collections.length,
  makers: home.makers.length,
  art: home.art.length,
});

/** Whether any collection is published (for the Collections tab). */
export const hasCollections = unstable_cache(
  async () => (await listItems({ type: "collection", limit: 1 })).length > 0,
  ["community-has-collections"],
  { revalidate: 60, tags: [COMMUNITY_TAG] },
);

/** Whether any page template is published (for the Templates tab). */
export const hasTemplates = unstable_cache(
  async () => (await listItems({ type: "page-template", limit: 1 })).length > 0,
  ["community-has-templates"],
  { revalidate: 60, tags: [COMMUNITY_TAG] },
);

/** Whether any kit is published (for the Kits tab). */
export const hasKits = unstable_cache(
  async () => (await listItems({ type: "kit", limit: 1 })).length > 0,
  ["community-has-kits"],
  { revalidate: 60, tags: [COMMUNITY_TAG] },
);

/**
 * The scan gate for an item page. Published versions never change, so the
 * result for a design is cached for good (the design is the cache key).
 */
export const itemScanGate = unstable_cache(
  async (styleJson: string): Promise<ScanGate> =>
    checkScanGate(JSON.parse(styleJson) as ThemeStyles),
  ["community-item-scan"],
  { revalidate: false },
);

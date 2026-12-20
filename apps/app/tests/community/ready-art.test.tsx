// The ready-made AI art designs in the community (lib/community/ready-art.ts,
// app/(app)/(home)/community/ai-art): the AI art tab's query and links, its
// later pages (loadCommunityReadyArtPage) giving every design once and in
// order, the reads staying empty where designs can't be shown, and the card:
// the gallery's tagged thumbnail (never the full file), a "Ready-made" tag,
// a link to the design's gallery page, and no likes or bookmarks. The
// gallery's own queries (lib/ready-art/server.ts) have their tests in
// tests/ready-art; here they're a list in memory that pages the same way.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../support/intl";

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/log-error", () => ({ logError: vi.fn() }));
vi.mock("@/lib/community/viewer", () => ({ viewerId: async () => null }));
// next/font only works inside Next's compiler (page template previews).
vi.mock("next/font/google", () => {
  const font = (options: { variable: string }) => ({
    className: "",
    variable: `font-var${options.variable}`,
    style: { fontFamily: "" },
  });
  return {
    Bricolage_Grotesque: font,
    Cormorant_Garamond: font,
    DM_Sans: font,
    Fraunces: font,
    Instrument_Serif: font,
    Space_Grotesk: font,
  };
});

const store = vi.hoisted(() => ({
  served: true,
  failing: false,
  designs: [] as import("@/lib/ready-art/shared").ReadyArtView[],
}));

vi.mock("@/lib/ready-art/images", () => ({
  readyArtImagesServed: () => store.served,
}));
// The gallery's reads over a list in memory: available designs, newest
// first, a category, a phrase search, pages of READY_ART_PAGE_SIZE.
vi.mock("@/lib/ready-art/server", async () => {
  const { READY_ART_PAGE_SIZE } = await import("@/lib/ready-art/shared");
  const matching = (filters: { category?: string; q?: string }) =>
    store.designs.filter(
      (design) =>
        (!filters.category || design.category === filters.category) &&
        (!filters.q ||
          `${design.title} ${design.description} ${design.presetId}`
            .toLowerCase()
            .includes(filters.q.toLowerCase())),
    );
  return {
    listReadyArt: async (filters: {
      category?: string;
      q?: string;
      page?: number;
    }) => {
      if (store.failing)
        throw new Error('relation "ready_art_design" does not exist');
      const all = matching(filters);
      const page = filters.page ?? 1;
      return {
        designs: all.slice(
          (page - 1) * READY_ART_PAGE_SIZE,
          page * READY_ART_PAGE_SIZE,
        ),
        total: all.length,
        page,
        pages: Math.max(1, Math.ceil(all.length / READY_ART_PAGE_SIZE)),
      };
    },
    readyArtFacets: async () => {
      if (store.failing)
        throw new Error('relation "ready_art_design" does not exist');
      const categories = new Map<string, number>();
      for (const design of store.designs) {
        categories.set(
          design.category,
          (categories.get(design.category) ?? 0) + 1,
        );
      }
      return { categories, styles: new Map(), total: store.designs.length };
    },
  };
});

import { loadCommunityReadyArtPage } from "@/app/(app)/(home)/community/actions";
import {
  artCanonical,
  artFilters,
  artHref,
  artListParams,
  parseArtQuery,
} from "@/app/(app)/(home)/community/ai-art/browse";
import {
  ART_BLOCK,
  ART_BLOCK_PHONE,
  ReadyArtBlock,
} from "@/components/community/ready-art-block";
import {
  ReadyArtCard,
  readyArtKey,
} from "@/components/community/ready-art-card";
import {
  communityReadyArt,
  communityReadyArtFacets,
  hasReadyArt,
  newestReadyArt,
  searchReadyArt,
} from "@/lib/community/ready-art";
import { READY_ART_PAGE_SIZE, type ReadyArtView } from "@/lib/ready-art/shared";

const CATEGORIES = ["nature", "animals", "food"];

function design(index: number): ReadyArtView {
  const id = `ra_${String(index).padStart(3, "0")}`;
  return {
    id,
    slug: `s${index}`,
    status: "available",
    title: index === 7 ? "Windmill above rows of tulips" : `Design ${index}`,
    description: "A picture.",
    presetId: "tulip-fields",
    category: CATEGORIES[index % CATEGORIES.length] as string,
    mode: "code",
    subjectTags: [],
    useCases: [],
    colors: [],
    colorNames: [],
    scanScore: 88,
    shortLink: `https://qrdx.dev/q/s${index}`,
    images: {
      display: { url: `/ready-art/${id}/display`, width: 1024, height: 1024 },
      thumb: { url: `/ready-art/${id}/thumb`, width: 384, height: 384 },
    },
    createdAt: new Date(
      Date.UTC(2026, 11, 13, 12, 0, 0) - index * 1000,
    ).toISOString(),
  };
}

beforeEach(() => {
  store.served = true;
  store.failing = false;
  store.designs = Array.from({ length: 60 }, (_, index) => design(index));
});

describe("the AI art tab's query", () => {
  it("reads a known category and a search, and drops the rest", () => {
    expect(parseArtQuery({})).toEqual({ category: null, q: null });
    expect(
      parseArtQuery({ category: "nature", q: "  tulips ", style: "x" }),
    ).toEqual({ category: "nature", q: "tulips" });
    expect(parseArtQuery({ category: "not-a-category" }).category).toBeNull();
    expect(parseArtQuery({ category: ["animals", "food"] }).category).toBe(
      "animals",
    );
    expect(parseArtQuery({ q: "x".repeat(200) }).q).toHaveLength(80);
  });

  it("links with page 1 and empty values left out", () => {
    const query = { category: "nature", q: null };
    expect(artHref({ category: null, q: null })).toBe("/community/ai-art");
    expect(artHref(query)).toBe("/community/ai-art?category=nature");
    expect(artHref(query, { page: 3 })).toBe(
      "/community/ai-art?category=nature&page=3",
    );
    expect(artHref(query, { category: null, q: "koi fish" })).toBe(
      "/community/ai-art?q=koi+fish",
    );
  });

  it("points a filtered view at the full list, and pages at themselves", () => {
    expect(artCanonical({ category: null, q: null }, 2)).toBe(
      "/community/ai-art?page=2",
    );
    expect(artCanonical({ category: "food", q: null }, 2)).toBe(
      "/community/ai-art",
    );
    expect(artCanonical({ category: null, q: "koi" }, 1)).toBe(
      "/community/ai-art",
    );
  });

  it("asks the gallery's reads for the same filters", () => {
    const query = { category: "food", q: "soup" };
    expect(artFilters(query)).toEqual({ category: "food", q: "soup" });
    expect(artFilters(query, 2)).toEqual({
      category: "food",
      q: "soup",
      page: 2,
    });
    expect(artListParams({ category: null, q: null })).toEqual({});
  });
});

describe("the AI art tab's pages", () => {
  /** Page 1 as the page draws it, then every page the list loads. */
  async function scrollThrough(params: Record<string, string>) {
    const query = parseArtQuery(params);
    const first = await communityReadyArt(artFilters(query));
    const keys = first.designs.map(readyArtKey);
    let next = first.page < first.pages ? 2 : null;
    while (next !== null) {
      const page = await loadCommunityReadyArtPage(params, next);
      expect(page.items.length).toBeGreaterThan(0);
      keys.push(...page.items.map((item) => item.key));
      expect(page.nextPage === null || page.nextPage === next + 1).toBe(true);
      next = page.nextPage;
    }
    return keys;
  }

  it("load every design once, a page at a time, newest first", async () => {
    const keys = await scrollThrough({});
    expect(keys).toEqual(store.designs.map(readyArtKey));
    expect(new Set(keys).size).toBe(60);
  });

  it("keep the category on every page", async () => {
    const keys = await scrollThrough({ category: "nature" });
    expect(keys).toEqual(
      store.designs
        .filter((item) => item.category === "nature")
        .map(readyArtKey),
    );
  });

  it("give nothing for page 1, a page past the end or a bad number", async () => {
    for (const page of [1, 0, -2, 1.5, 4, 99_999]) {
      expect(await loadCommunityReadyArtPage({}, page)).toEqual({
        items: [],
        nextPage: null,
      });
    }
    expect(READY_ART_PAGE_SIZE * 3).toBeGreaterThanOrEqual(60);
  });
});

describe("reads where designs can't be shown", () => {
  it("are empty without a file store for the pictures", async () => {
    store.served = false;
    expect((await communityReadyArt({})).designs).toEqual([]);
    expect(await communityReadyArtFacets()).toEqual({
      categories: {},
      total: 0,
    });
    expect(await hasReadyArt()).toBe(false);
  });

  it("are empty, not an error, before the table exists", async () => {
    store.failing = true;
    expect(await communityReadyArt({})).toEqual({
      designs: [],
      total: 0,
      page: 1,
      pages: 1,
    });
    expect(await hasReadyArt()).toBe(false);
    expect(await newestReadyArt(10)).toEqual([]);
  });

  it("count each category, and find a design by its words", async () => {
    const facets = await communityReadyArtFacets();
    expect(facets.total).toBe(60);
    expect(facets.categories).toEqual({ nature: 20, animals: 20, food: 20 });
    expect(await hasReadyArt()).toBe(true);
    expect((await newestReadyArt(10)).map((item) => item.id)).toEqual(
      store.designs.slice(0, 10).map((item) => item.id),
    );
    const found = await searchReadyArt("  tulips ");
    expect(found.designs.map((item) => item.title)).toEqual([
      "Windmill above rows of tulips",
    ]);
    expect((await searchReadyArt("   ")).total).toBe(0);
  });
});

describe("a ready-made design's card", () => {
  const html = renderIntl(<ReadyArtCard design={design(7)} />);

  it("leads to the design's gallery page, where it's claimed", () => {
    expect(html).toContain('href="/ai/art/gallery/s7"');
    expect(html).toContain(
      'aria-label="Windmill above rows of tulips, Ready-made AI art"',
    );
  });

  it("shows the gallery's tagged thumbnail, never the full file", () => {
    expect(html).toContain('src="/ready-art/ra_007/thumb"');
    expect(html).not.toContain("/full");
    expect(html).toContain('loading="lazy"');
    expect(renderIntl(<ReadyArtCard design={design(7)} eager />)).toContain(
      'loading="eager"',
    );
  });

  it("says it's ready-made, by QRdx, in its style, with no likes or bookmarks", () => {
    expect(html).toContain("data-ready-made-tag");
    expect(html).toContain(">Ready-made<");
    expect(html).toContain("QRdx");
    expect(html).toContain("Tulip fields");
    expect(html).not.toContain("data-reaction");
  });

  it("draws nothing on its stage once the design is retired", () => {
    const retired = renderIntl(
      <ReadyArtCard design={{ ...design(7), images: null }} />,
    );
    expect(retired).not.toContain("<img");
  });
});

describe("the AI art block on All", () => {
  const designs = Array.from({ length: 6 }, (_, index) => design(index));
  const block = (total: number, count = 6) =>
    renderIntl(
      <ReadyArtBlock
        designs={designs.slice(0, count)}
        divided={false}
        href="/community/ai-art"
        total={total}
      />,
    );
  const items = (html: string) => html.match(/<li[^>]*>/g) ?? [];

  it("shows six designs, the last three hidden on phones (owner, 16 Dec)", () => {
    const html = block(279);
    expect(ART_BLOCK).toBe(6);
    expect(ART_BLOCK_PHONE).toBe(3);
    const lis = items(html);
    expect(lis).toHaveLength(6);
    expect(lis.filter((li) => li.includes("max-sm:hidden"))).toHaveLength(3);
    expect(lis.slice(0, 3).some((li) => li.includes("max-sm:hidden"))).toBe(
      false,
    );
    expect(html).toContain(">Ready-made AI art<");
  });

  it("offers See all whenever a screen shows fewer than there are", () => {
    // More than six: on every screen.
    expect(block(279)).toMatch(
      /<a class="text-sm underline underline-offset-2" href="\/community\/ai-art">See all (<!-- -->)?279<\/a>/,
    );
    // Five, all shown wide: only on phones, which show three.
    const five = block(5, 5);
    expect(five).toContain("See all");
    expect(five).toContain("sm:hidden");
    // Three or fewer: never.
    expect(block(3, 3)).not.toContain("See all");
  });
});

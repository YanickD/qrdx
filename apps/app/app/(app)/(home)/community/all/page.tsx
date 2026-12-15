import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import {
  BROWSE_TOOLBAR,
  GALLERY_FRAME,
} from "@/components/community/browse-geometry";
import { BrowseLayout } from "@/components/community/browse-layout";
import {
  GALLERY_GRID,
  SidebarLink,
  SidebarSection,
} from "@/components/community/browse-sidebar";
import { CommunityContent } from "@/components/community/community-content";
import { cardKey, ItemCard } from "@/components/community/item-card";
import {
  ReadyArtCard,
  readyArtKey,
} from "@/components/community/ready-art-card";
import { readsDatabaseWhileRendering } from "@/lib/build-without-database";
import type { RankPeriod } from "@/lib/community/home-sections";
import {
  communityReadyArtFacets,
  newestReadyArt,
  searchReadyArt,
} from "@/lib/community/ready-art";
import { COMMUNITY_ART_HREF } from "@/lib/community/types";
import { createMetadata } from "@/lib/metadata";
import type { ReadyArtView } from "@/lib/ready-art/shared";
import { artHref } from "../ai-art/browse";
import {
  type AllFrom,
  type AllQuery,
  type AllSort,
  allCards,
  allHref,
  isRanking,
  parseAllQuery,
  readyArtBlockOf,
  splitAroundArt,
} from "./browse";

export const metadata: Metadata = createMetadata({
  title: "Everything | Community",
  description:
    "Every QR code frame, theme, collection and page template in the QRdx community, ranked by bookmarks or newest first. Free under CC0.",
  path: "/community/all",
});

const SORTS: { value: AllSort; label: string }[] = [
  { value: "bookmarked", label: "Most bookmarked" },
  { value: "trending", label: "Trending" },
  { value: "newest", label: "Newest" },
];

const PERIODS: { value: RankPeriod; label: string }[] = [
  { value: "day", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "all", label: "All time" },
];

const FROM: { value: AllFrom; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "community", label: "Members" },
  { value: "official", label: "QRdx" },
  { value: "picks", label: "Staff picks" },
];

const PERIOD_WORDS: Record<RankPeriod, string> = {
  day: "today",
  week: "this week",
  month: "this month",
  all: "of all time",
};

/** What the list shows, in a few words ("Most bookmarked this week"). */
function headingOf(query: AllQuery): string {
  if (query.q) return `Results for “${query.q}”`;
  const who =
    query.from === "picks"
      ? "Staff picks"
      : query.from === "official"
        ? "From QRdx"
        : query.from === "community"
          ? "From members"
          : null;
  const what =
    query.sort === "newest"
      ? "Newest"
      : query.sort === "trending"
        ? query.period === "all"
          ? "Trending, all time"
          : `Trending ${PERIOD_WORDS[query.period]}`
        : `Most bookmarked ${PERIOD_WORDS[query.period]}`;
  return who ? `${who}: ${what.toLowerCase()}` : what;
}

/** Cards whose designs are in the HTML: the first row. */
const EAGER_CARDS = 3;

/** Ready-made designs the AI art block shows before "See all": two rows. */
const ART_BLOCK = 6;

/**
 * The ready-made AI art block's designs (lib/community/ready-art.ts) and
 * how many there are in all (readyArtBlockOf says which).
 */
async function readyArtBlock(
  query: AllQuery,
): Promise<{ designs: ReadyArtView[]; total: number } | null> {
  const kind = readyArtBlockOf(query);
  if (!kind) return null;
  if (kind === "matches" && query.q) {
    const found = await searchReadyArt(query.q);
    return { designs: found.designs.slice(0, ART_BLOCK), total: found.total };
  }
  const [designs, facets] = await Promise.all([
    newestReadyArt(ART_BLOCK),
    communityReadyArtFacets(),
  ]);
  return { designs, total: facets.total };
}

export default async function CommunityAllPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await readsDatabaseWhileRendering();
  const query = parseAllQuery(await searchParams);
  const [cards, art] = await Promise.all([
    allCards(query),
    readyArtBlock(query),
  ]);
  const showArt = Boolean(art && art.designs.length > 0);
  // The list, cut after its first rows for the AI art block.
  const { head, tail } = splitAroundArt(cards, showArt);
  const ranked = isRanking(query);
  const link = (next: Partial<AllQuery>) => allHref(query, next);

  const sidebar = (
    <>
      {query.q ? (
        <SidebarLink active={false} href={link({ q: null })} strong>
          Clear the search
        </SidebarLink>
      ) : (
        SORTS.map((option) => (
          <SidebarLink
            active={option.value === query.sort}
            href={link({ sort: option.value })}
            key={option.value}
            strong
          >
            {option.label}
          </SidebarLink>
        ))
      )}
      {ranked && (
        <SidebarSection title="Period">
          {PERIODS.map((option) => (
            <SidebarLink
              active={option.value === query.period}
              href={link({ period: option.value })}
              key={option.value}
            >
              {option.label}
            </SidebarLink>
          ))}
        </SidebarSection>
      )}
      <SidebarSection title="From">
        {FROM.filter((option) => !(query.q && option.value === "picks")).map(
          (option) => (
            <SidebarLink
              active={option.value === query.from}
              href={link({ from: option.value })}
              key={option.value}
            >
              {option.label}
            </SidebarLink>
          ),
        )}
      </SidebarSection>
    </>
  );

  // The header (with the search), tabs and licence line are the shared
  // community frame (../layout.tsx); the placeholder while this loads is
  // ./loading.tsx.
  return (
    <CommunityContent className={GALLERY_FRAME}>
      <BrowseLayout
        activeFilters={
          (query.q ? 1 : 0) +
          (query.sort !== "bookmarked" ? 1 : 0) +
          (ranked && query.period !== "all" ? 1 : 0) +
          (query.from !== "all" ? 1 : 0)
        }
        sheetTitle="Everything"
        sidebar={sidebar}
        toolbar={
          <h2 className="text-lg font-semibold tracking-tight">
            {headingOf(query)}
          </h2>
        }
      >
        {head.length > 0 && (
          <ol className={GALLERY_GRID}>
            {head.map((card, index) => (
              <li key={cardKey(card)}>
                <ItemCard card={card} eager={index < EAGER_CARDS} />
              </li>
            ))}
          </ol>
        )}
        {cards.length === 0 && !(query.q && showArt) && <Empty query={query} />}
        {art && showArt && (
          <ReadyArtBlock
            designs={art.designs}
            divided={cards.length > 0}
            href={
              query.q
                ? artHref({ category: null, q: query.q })
                : COMMUNITY_ART_HREF
            }
            total={art.total}
          />
        )}
        {tail.length > 0 && (
          // The same list, carried on after the block
          <ol
            className={cn(GALLERY_GRID, "border-t border-[var(--hc-line)]")}
            start={head.length + 1}
          >
            {tail.map((card) => (
              <li key={cardKey(card)}>
                <ItemCard card={card} />
              </li>
            ))}
          </ol>
        )}
      </BrowseLayout>
    </CommunityContent>
  );
}

/**
 * Ready-made AI art on "All": a toolbar's row, as the list's own heading
 * is, with "See all" to the AI art tab (with the search, when there is
 * one), then the designs' cards.
 */
function ReadyArtBlock({
  designs,
  total,
  href,
  divided,
}: {
  designs: ReadyArtView[];
  total: number;
  href: string;
  /** Results come before it: a hairline over it */
  divided: boolean;
}) {
  return (
    <section aria-labelledby="ready-art-block">
      <div
        className={cn(
          BROWSE_TOOLBAR,
          divided && "border-t border-[var(--hc-line)]",
        )}
      >
        <h2 id="ready-art-block">Ready-made AI art</h2>
        {total > designs.length && (
          <Link className="text-sm underline underline-offset-2" href={href}>
            See all {total}
          </Link>
        )}
      </div>
      <ol className={GALLERY_GRID}>
        {designs.map((design) => (
          <li key={readyArtKey(design)}>
            <ReadyArtCard design={design} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Empty({ query }: { query: AllQuery }) {
  const [title, body, action] = query.q
    ? [
        "Nothing matches that",
        "Try fewer or shorter words, or browse everything.",
        { href: allHref(query, { q: null }), label: "Clear the search" },
      ]
    : query.sort === "newest"
      ? [
          "Nothing here yet",
          "Nothing has been published here yet.",
          { href: allHref(query, { from: "all" }), label: "Show everyone's" },
        ]
      : [
          query.period === "all"
            ? "Nothing bookmarked yet"
            : `Nothing bookmarked ${PERIOD_WORDS[query.period]} yet`,
          "Items people bookmark in this time show up here.",
          {
            href: allHref(query, { period: "all", from: "all" }),
            label: "Show all time",
          },
        ];
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <HairlineFigure className="aspect-square w-36" figure="Palette" />
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <p className="text-muted-foreground max-w-sm text-sm text-pretty">
        {body}
      </p>
      <Link className="text-sm underline underline-offset-2" href={action.href}>
        {action.label}
      </Link>
    </div>
  );
}

import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { GALLERY_FRAME } from "@/components/community/browse-geometry";
import { BrowseLayout } from "@/components/community/browse-layout";
import {
  GALLERY_GRID,
  HowToPublish,
  SidebarLink,
  SidebarSection,
} from "@/components/community/browse-sidebar";
import { CommunityContent } from "@/components/community/community-content";
import { ItemPages } from "@/components/community/item-pages";
import {
  ReadyArtCard,
  readyArtKey,
} from "@/components/community/ready-art-card";
import { InfiniteList } from "@/components/infinite/infinite-list";
import { AI_ART_CATEGORIES } from "@/components/sections/ai-art/preset-meta";
import { readsDatabaseWhileRendering } from "@/lib/build-without-database";
import {
  communityReadyArt,
  communityReadyArtFacets,
} from "@/lib/community/ready-art";
import { createMetadata } from "@/lib/metadata";
import { READY_ART_ALLOWANCE } from "@/lib/plan-allowances";
import { READY_ART_GALLERY_HREF } from "@/lib/ready-art/shared";
import { loadCommunityReadyArtPage } from "../actions";
import {
  type ArtQuery,
  artCanonical,
  artFilters,
  artHref,
  artListParams,
  artPage,
  parseArtQuery,
} from "./browse";

// /community/ai-art: the ready-made AI art designs as a community tab (the
// header, tabs and licence line are the shared frame, ../layout.tsx; the
// placeholder while this loads is ./loading.tsx). The same designs and
// pictures as /ai/art/gallery, where each card leads and a design is
// claimed. Read on each request: a claim takes a design out at once.

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const search = await searchParams;
  return createMetadata({
    title: "Ready-made AI art QR codes | Community",
    description:
      "AI art QR codes QRdx made and checked to scan, each painted over its own short link. Claim one and it becomes a dynamic code in your workspace.",
    path: artCanonical(parseArtQuery(search), artPage(search.page)),
  });
}

const categoryLabels = new Map<string, string>(
  AI_ART_CATEGORIES.map(({ id, label }) => [id, label]),
);

/** "1 design", "5 designs". */
const designs = (count: number) =>
  `${count} ${count === 1 ? "design" : "designs"}`;

/** Cards whose pictures load at once: the first row. */
const EAGER_CARDS = 3;

/** What the list shows, in a few words. */
function headingOf(query: ArtQuery): string {
  if (query.q) return `Results for “${query.q}”`;
  const category = query.category && categoryLabels.get(query.category);
  return category ? `${category}, newest first` : "Newest first";
}

export default async function CommunityAiArtPage({ searchParams }: Props) {
  await readsDatabaseWhileRendering();
  const search = await searchParams;
  const query = parseArtQuery(search);
  const requested = artPage(search.page);
  const [list, facets, t] = await Promise.all([
    communityReadyArt(artFilters(query, requested)),
    communityReadyArtFacets(),
    getTranslations("community.itemPages"),
  ]);
  const link = (next: Partial<ArtQuery & { page: number }>) =>
    artHref(query, next);

  const sidebar = (
    <>
      {query.q && (
        <SidebarLink active={false} href={link({ q: null })} strong>
          Clear the search
        </SidebarLink>
      )}
      <SidebarLink
        active={!query.category}
        count={facets.total}
        href={link({ category: null })}
        strong
      >
        All designs
      </SidebarLink>
      {facets.total > 0 && (
        <SidebarSection title="Categories">
          {AI_ART_CATEGORIES.filter(({ id }) => facets.categories[id]).map(
            ({ id, label }) => (
              <SidebarLink
                active={id === query.category}
                count={facets.categories[id]}
                // Choosing the category in use again clears it
                href={link({ category: id === query.category ? null : id })}
                key={id}
              >
                {label}
              </SidebarLink>
            ),
          )}
        </SidebarSection>
      )}
    </>
  );

  const narrowed = Boolean(query.category || query.q);
  return (
    <CommunityContent className={GALLERY_FRAME}>
      <BrowseLayout
        activeFilters={(query.category ? 1 : 0) + (query.q ? 1 : 0)}
        aside={
          <HowToPublish
            footer={
              <Link
                className="text-foreground font-medium underline underline-offset-2"
                href={READY_ART_GALLERY_HREF}
              >
                Search by style, use and colour
              </Link>
            }
            label="How it works"
            title="Claim a design"
          >
            Each design is painted over its own short link. Claim one and that
            link becomes a dynamic code in your workspace, and nobody else gets
            it. Free includes {designs(READY_ART_ALLOWANCE.free.count)}, Pro{" "}
            {READY_ART_ALLOWANCE.pro.count} a month and Business{" "}
            {READY_ART_ALLOWANCE.business.count} a month.
          </HowToPublish>
        }
        sheetTitle="AI art"
        sidebar={sidebar}
        toolbar={
          <h2 className="text-lg font-semibold tracking-tight">
            {headingOf(query)}
          </h2>
        }
      >
        {list.designs.length > 0 ? (
          <>
            {list.page > 1 && (
              <ItemPages
                href={(page) => link({ page })}
                next={false}
                page={list.page}
                pages={list.pages}
              />
            )}
            <InfiniteList
              className={GALLERY_GRID}
              href={link({})}
              initialItems={list.designs.map((design, index) => ({
                key: readyArtKey(design),
                node: (
                  <ReadyArtCard
                    design={design}
                    eager={list.page === 1 && index < EAGER_CARDS}
                  />
                ),
              }))}
              labels={{
                loadMore: t("loadMore"),
                loading: t("loading"),
                failed: t("failed"),
              }}
              listKey={`${artHref(query).replace("/community/", "community:")}@${list.page}`}
              loadPage={loadCommunityReadyArtPage.bind(
                null,
                artListParams(query),
              )}
              nextPage={list.page < list.pages ? list.page + 1 : null}
            />
          </>
        ) : narrowed ? (
          <Empty
            action={
              <Link
                className="text-sm underline underline-offset-2"
                href={link({ category: null, q: null })}
              >
                Show every design
              </Link>
            }
            body="No ready-made design matches this. Try another category or fewer words."
            title="Nothing matches that"
          />
        ) : (
          <Empty
            action={
              <Link
                className="text-sm underline underline-offset-2"
                href="/ai/art"
              >
                Make your own AI art
              </Link>
            }
            body="Every ready-made design has been claimed. You can still make an AI art code of your own."
            title="No designs to claim right now"
          />
        )}
      </BrowseLayout>
    </CommunityContent>
  );
}

function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <HairlineFigure className="aspect-square w-36" figure="Palette" />
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="text-muted-foreground max-w-sm text-sm text-pretty">
        {body}
      </p>
      {action}
    </div>
  );
}

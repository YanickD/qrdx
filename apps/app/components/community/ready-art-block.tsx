// Ready-made AI art on the community's "All" page
// (app/(app)/(home)/community/all/page.tsx): a toolbar's row, as the list's
// own heading is, with "See all" to the AI art tab (with the search, when
// there is one), then the designs' cards. On phones, where the grid is one
// column, it shows the first three (owner, 16 Dec 2026). A server component.

import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import type { ReadyArtView } from "@/lib/ready-art/shared";
import { BROWSE_TOOLBAR } from "./browse-geometry";
import { GALLERY_GRID } from "./browse-sidebar";
import { ReadyArtCard, readyArtKey } from "./ready-art-card";

/** Designs the block shows: two rows on wider screens. */
export const ART_BLOCK = 6;

/** Designs the block shows on phones (below `sm`, one column). */
export const ART_BLOCK_PHONE = 3;

export function ReadyArtBlock({
  designs,
  total,
  href,
  divided,
}: {
  designs: ReadyArtView[];
  /** How many there are in all (the tab's or the search's) */
  total: number;
  href: string;
  /** Results come before it: a hairline over it */
  divided: boolean;
}) {
  const shown = designs.slice(0, ART_BLOCK);
  // "See all" while there are more than a screen shows: on phones that's
  // more than three, wider more than the block holds.
  const more = total > Math.min(shown.length, ART_BLOCK_PHONE);
  const moreWide = total > shown.length;
  return (
    <section aria-labelledby="ready-art-block">
      <div
        className={cn(
          BROWSE_TOOLBAR,
          divided && "border-t border-[var(--hc-line)]",
        )}
      >
        <h2 id="ready-art-block">Ready-made AI art</h2>
        {more && (
          <Link
            className={cn(
              "text-sm underline underline-offset-2",
              !moreWide && "sm:hidden",
            )}
            href={href}
          >
            See all {total}
          </Link>
        )}
      </div>
      <ol className={GALLERY_GRID}>
        {shown.map((design, index) => (
          <li
            className={index >= ART_BLOCK_PHONE ? "max-sm:hidden" : undefined}
            key={readyArtKey(design)}
          >
            <ReadyArtCard design={design} />
          </li>
        ))}
      </ol>
    </section>
  );
}

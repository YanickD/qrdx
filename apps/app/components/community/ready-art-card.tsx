// A ready-made AI art design (lib/ready-art) as a community card: the same
// hairline cell as the items' cards (./item-card.tsx), with the art standing
// on the grey stage, a "Ready-made" tag on its corner, the design's title,
// and QRdx with the style it was painted in. The card leads to the design's
// gallery page, where it's claimed. The picture is the gallery's tagged
// thumbnail: it carries the Preview tag over a finder, so it doesn't scan,
// and the clean file stays the claimer's. Ready-made designs aren't
// community items, so they have no likes or bookmarks. A server component.

import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AI_ART_PRESETS } from "@/components/sections/ai-art/presets";
import { OFFICIAL_CREATOR } from "@/lib/community/catalog";
import { type ReadyArtView, readyArtHref } from "@/lib/ready-art/shared";
import {
  CARD_ART,
  CARD_FRAME,
  CARD_LINE,
  CARD_TEXT,
  NEW_CHIP,
  RAIL_CARD,
} from "./card-layout";
import { CardRail } from "./card-rail";
import { CardTypeChip } from "./card-type-chip";
import { CreatorLine } from "./creator-line";
import stage from "./stage.module.css";

const styleNames = new Map(
  AI_ART_PRESETS.map((preset) => [preset.id, preset.name]),
);

/** The name of the style a design was painted in (its id when unknown). */
export const readyArtStyleName = (presetId: string) =>
  styleNames.get(presetId) ?? presetId;

/** A design's key in a list: unique beside the items' (cardKey). */
export const readyArtKey = (design: ReadyArtView) => `ready-art-${design.id}`;

export function ReadyArtCard({
  design,
  eager = false,
  className,
}: {
  design: ReadyArtView;
  /** Load the picture at once (first-screen cards); lazily otherwise */
  eager?: boolean;
  className?: string;
}) {
  const t = useTranslations("community.itemCard");
  const href = readyArtHref(design.slug);
  const label = t("typeReadyArt");
  const picture = design.images?.thumb;
  return (
    <article className={cn(CARD_FRAME, stage.card, className)}>
      <Link
        aria-label={`${design.title}, ${label}`}
        className="absolute inset-0 z-10 rounded-xl outline-none"
        href={href}
      />
      <div className="relative">
        <div className={CARD_ART} data-stage="">
          {picture && (
            // The art stands on the stage as a print would, and lifts off it
            // when the card is hovered, like a frame.
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className={cn("aspect-square h-[84%]", stage.frame)}
                data-ready-art=""
              >
                <img
                  alt={design.description}
                  className="size-full object-cover"
                  decoding="async"
                  height={picture.height}
                  loading={eager ? "eager" : "lazy"}
                  src={picture.url}
                  width={picture.width}
                />
              </div>
            </div>
          )}
          <span
            className={cn(
              NEW_CHIP,
              "absolute top-2.5 inset-s-2.5 z-[3] inline-flex items-center",
            )}
            data-ready-made-tag=""
          >
            <span aria-hidden />
            {t("readyMade")}
          </span>
        </div>
        <CardTypeChip
          className="absolute top-2.5 inset-e-2.5 z-20"
          href={href}
          label={label}
          type="ready-art"
        />
      </div>
      <div className={cn(CARD_TEXT, "pointer-events-none relative z-20")}>
        <div className={CARD_LINE}>
          <span className="min-w-0 text-sm font-medium text-pretty">
            {design.title}
          </span>
        </div>
        <div className={cn(CARD_LINE, "text-muted-foreground text-xs")}>
          <CreatorLine
            className="min-w-0 shrink-0"
            creator={OFFICIAL_CREATOR}
            handle={false}
            link={false}
          />
          <span className="min-w-0 truncate">
            {readyArtStyleName(design.presetId)}
          </span>
        </div>
      </div>
    </article>
  );
}

/** Designs in a row that scrolls sideways, as the overview's rows are. */
export function ReadyArtRowCards({
  designs,
  label,
  eager = 0,
}: {
  designs: ReadyArtView[];
  /** Names the row for screen readers */
  label: string;
  /** How many pictures, from the first, load at once */
  eager?: number;
}) {
  return (
    <CardRail label={label}>
      {designs.map((design, index) => (
        <li className={RAIL_CARD} key={readyArtKey(design)}>
          <ReadyArtCard design={design} eager={index < eager} />
        </li>
      ))}
    </CardRail>
  );
}

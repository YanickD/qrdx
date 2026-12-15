// The /community overview's "Kinds of code" strip: every kind of code QRdx
// makes, each a cell like the cards' (its picture on the grey stage, its
// name, how many there are) that leads where you browse it (a community
// tab) or make it (a maker page). The pictures are real: a list's first
// card as its own card draws it, the newest ready-made design's tagged
// thumbnail, a still of a 3D scene, and a barcode drawn from the barcode
// generator's own example. Lists with nothing published are left out, as
// their tabs are (lib/community/kinds.ts). On a wide screen they fill one
// row; narrower, the row scrolls sideways. A server component.

import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";
import { BARCODE_FORMATS } from "@/lib/barcode/formats";
import type { CommunityHome } from "@/lib/community/home";
import {
  type CodeKind,
  KINDS,
  kindCountLabel,
  visibleKinds,
} from "@/lib/community/kinds";
import type { CommunityItemCard } from "@/lib/community/types";
import { Barcode } from "@/lib/landing/blocks/coupon-barcode";
import { DEFAULT_SCENE } from "@/lib/scene-link";
import { CARD_ART, CARD_FRAME, CARD_TEXT, KIND_CELL } from "./card-layout";
import { CardRail } from "./card-rail";
import { CardPicture } from "./item-card";
import { RowSection } from "./row-section";
import stage from "./stage.module.css";

/** The still of the scene /qr-scenes opens on (public/images/qr-scenes). */
export const sceneStillSrc = `/images/qr-scenes/${DEFAULT_SCENE}-example.webp`;

/** The barcode generator's own EAN-13 example. */
const EAN13_EXAMPLE =
  BARCODE_FORMATS.find((format) => format.id === "ean13")?.example ?? "";

/** The real card whose picture stands for a list. */
function listCard(
  kind: CodeKind,
  home: CommunityHome,
): CommunityItemCard | undefined {
  switch (kind) {
    case "frames":
      return home.official[0];
    case "themes":
      return home.themes[0];
    case "templates":
      return home.templates[0];
    case "collections":
      return home.collections[0];
    case "kits":
      return home.kinds.kit ?? undefined;
    default:
      return undefined;
  }
}

/** What a kind's cell shows on its stage. */
function KindPicture({
  kind,
  home,
}: {
  kind: CodeKind;
  home: CommunityHome;
}): ReactNode {
  if (kind === "ai-art") {
    const thumb = home.art[0]?.images?.thumb;
    return thumb ? (
      <Standing>
        <img
          alt=""
          className="size-full object-cover"
          decoding="async"
          height={thumb.height}
          src={thumb.url}
          width={thumb.width}
        />
      </Standing>
    ) : null;
  }
  if (kind === "scenes") {
    return (
      <img
        alt=""
        className="absolute inset-0 size-full object-cover"
        decoding="async"
        height={1200}
        src={sceneStillSrc}
        width={1200}
      />
    );
  }
  if (kind === "barcodes") {
    return (
      <div className="absolute inset-0 grid place-items-center">
        <div className={cn("w-[74%] bg-white p-[6%]", stage.frame)}>
          <Barcode
            className="block h-auto w-full"
            format="ean13"
            value={EAN13_EXAMPLE}
          />
        </div>
      </div>
    );
  }
  const card = listCard(kind, home);
  return card ? <CardPicture card={card} eager /> : null;
}

/** A square picture standing on the stage, lifting when hovered. */
function Standing({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className={cn("aspect-square h-[80%]", stage.frame)}>{children}</div>
    </div>
  );
}

export function KindsStrip({ home }: { home: CommunityHome }) {
  const { counts, cap } = home.kinds;
  const kinds = visibleKinds(counts);
  return (
    <RowSection
      id="kinds"
      sub="Everything QRdx makes, from AI art to barcodes. Browse what's shared, or make your own."
      title="Kinds of code"
    >
      <CardRail label="Kinds of code">
        {kinds.map((kind) => {
          const spec = KINDS[kind];
          const listed =
            kind === "collections" || kind === "kits" ? cap : undefined;
          const count = kindCountLabel(kind, counts[kind], listed);
          const line =
            spec.role === "make"
              ? count
                ? `Make one · ${count}`
                : "Make one"
              : count;
          return (
            <li className={KIND_CELL} data-kind={kind} key={kind}>
              <article className={cn(CARD_FRAME, stage.card)}>
                <Link
                  aria-label={line ? `${spec.label}: ${line}` : spec.label}
                  className="absolute inset-0 z-10 outline-none"
                  href={spec.href}
                />
                <div className={CARD_ART} data-stage="">
                  <KindPicture home={home} kind={kind} />
                </div>
                <div className={cn(CARD_TEXT, "pointer-events-none")}>
                  <div>
                    <span className="min-w-0 text-sm font-medium">
                      {spec.label}
                    </span>
                  </div>
                  {line && (
                    <span className="text-muted-foreground text-xs">
                      {line}
                    </span>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </CardRail>
    </RowSection>
  );
}

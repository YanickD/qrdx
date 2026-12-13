// A ruled grid of style previews, each a link to its style's page: four to a
// row, two on phones (.qx-art-grid, as /ai/art's examples). A row that isn't
// full is finished with empty cells, so the grid's hairlines never show
// through as a grey block.

import { ArrowRight } from "iconsax-reactjs";
import { LocaleLink } from "@/components/i18n/locale-link";
import { STYLE_PREVIEW_SIZE } from "./catalogue";

export interface StyleTile {
  id: string;
  name: string;
  href: string;
  src: string;
  alt: string;
  /** A line under the name. */
  text?: string;
}

/** Empty cells that finish the last row: four columns wide, two on phones. */
export function fillerCells(count: number): { wide: boolean; narrow: boolean }[] {
  const wide = (4 - (count % 4)) % 4;
  const narrow = count % 2;
  return Array.from({ length: Math.max(wide, narrow) }, (_, index) => ({
    wide: index < wide,
    narrow: index < narrow,
  }));
}

export function StyleGrid({ tiles }: { tiles: StyleTile[] }) {
  return (
    <ul className="qx-art-grid qx-style-grid">
      {tiles.map((tile) => (
        <li key={tile.id}>
          <LocaleLink className="qx-style-tile" href={tile.href}>
            <span className="qx-art-pic">
              <img
                alt={tile.alt}
                decoding="async"
                height={STYLE_PREVIEW_SIZE}
                loading="lazy"
                src={tile.src}
                width={STYLE_PREVIEW_SIZE}
              />
            </span>
            <span className="qx-style-name">
              {tile.name}
              <ArrowRight aria-hidden className="hc-ix go" />
            </span>
            {tile.text && <span className="qx-style-text">{tile.text}</span>}
          </LocaleLink>
        </li>
      ))}
      {fillerCells(tiles.length).map(({ wide, narrow }, index) => (
        <li
          aria-hidden
          className="qx-style-fill"
          data-narrow={narrow || undefined}
          data-wide={wide || undefined}
          // biome-ignore lint/suspicious/noArrayIndexKey: empty cells, all alike
          key={index}
        />
      ))}
    </ul>
  );
}

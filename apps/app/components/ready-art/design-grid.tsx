// The gallery's designs as cells of the /ai/art examples grid
// (.qx-art-grid): the picture, its title, and its style. A server component.

import { LocaleLink } from "@/components/i18n/locale-link";
import { type ReadyArtView, readyArtHref } from "@/lib/ready-art/shared";

export function DesignGrid({
  designs,
  styleName,
}: {
  designs: ReadyArtView[];
  styleName: (presetId: string) => string;
}) {
  return (
    <ul className="qx-art-grid qx-ra-grid">
      {designs.map((design) => (
        <li key={design.id}>
          <LocaleLink className="qx-ra-card" href={readyArtHref(design.slug)}>
            <div className="qx-art-pic">
              {design.images ? (
                <img
                  alt={design.description}
                  decoding="async"
                  height={design.images.thumb.height}
                  loading="lazy"
                  src={design.images.thumb.url}
                  width={design.images.thumb.width}
                />
              ) : null}
            </div>
            <h3>{design.title}</h3>
            <p>{styleName(design.presetId)}</p>
          </LocaleLink>
        </li>
      ))}
    </ul>
  );
}

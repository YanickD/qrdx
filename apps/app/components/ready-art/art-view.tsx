"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";

/**
 * A design's art, and the plain code it carries in the same place, behind a
 * two-way switch ("Show the art" / "Show the code"), so people can see the
 * art is a real code. Both are in the server HTML; the switch only hides one.
 */
export function ArtView({ art, code }: { art: ReactNode; code: ReactNode }) {
  const t = useTranslations("readyArt.item");
  const [view, setView] = useState<"art" | "code">("art");
  const id = useId();
  const pick = (next: "art" | "code") => {
    if (next !== view) setView(next);
  };
  return (
    <div className="qx-ra-view">
      <div className="qx-ra-stage" id={id}>
        <div hidden={view !== "art"}>{art}</div>
        <div className="qx-ra-code" hidden={view !== "code"}>
          {code}
        </div>
      </div>
      <fieldset className="qx-ra-switch">
        <legend className="sr-only">{t("viewLabel")}</legend>
        <button
          aria-controls={id}
          aria-pressed={view === "art"}
          onClick={() => pick("art")}
          type="button"
        >
          {t("showArt")}
        </button>
        <button
          aria-controls={id}
          aria-pressed={view === "code"}
          onClick={() => pick("code")}
          type="button"
        >
          {t("showCode")}
        </button>
      </fieldset>
    </div>
  );
}

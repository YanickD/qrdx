"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { hasSnow } from "@/lib/seasonal";
import { Snowfall } from "./snowfall";
import { useActiveSeason } from "./use-season";

// Each season's cast (motion, QR art, sprites) loads only while that season
// runs, so the rest of the year marketing pages ship none of it. The season
// is known only after mount anyway (useActiveSeason), so nothing renders on
// the server either way.
const HalloweenSiteCharacters = dynamic(
  () => import("./site-characters").then((m) => m.HalloweenSiteCharacters),
  { ssr: false },
);
const ChristmasCharacters = dynamic(
  () => import("./christmas").then((m) => m.ChristmasCharacters),
  { ssr: false },
);
const NewYearCharacters = dynamic(
  () => import("./new-year").then((m) => m.NewYearCharacters),
  { ssr: false },
);
// A page with an editor canvas (data-season-canvas: the 3D scenes) gets the
// playground's treatment instead (components/seasonal/playground-layer.tsx)
const SeasonalEditorCanvas = dynamic(
  () => import("./playground-layer").then((m) => m.SeasonalEditorCanvas),
  { ssr: false },
);

/** Whether the page holds an editor canvas, checked after each navigation. */
function useEditorCanvas() {
  const pathname = usePathname();
  const [found, setFound] = useState(false);
  useEffect(() => {
    // The path is the dependency: each page is checked once it has rendered
    void pathname;
    setFound(document.querySelector("[data-season-canvas]") !== null);
  }, [pathname]);
  return found;
}

/**
 * Marketing pages: the running season's characters, and its snow. A page
 * with an editor canvas gets a character on that canvas instead, as the
 * playground has, so nothing hangs over the editor's controls.
 */
export function SeasonCharacters() {
  const season = useActiveSeason();
  const editor = useEditorCanvas();
  if (editor) {
    return <SeasonalEditorCanvas />;
  }
  return (
    <>
      {hasSnow(season) && <Snowfall count={season === "winter" ? 210 : 160} />}
      {season === "halloween" && <HalloweenSiteCharacters />}
      {season === "christmas" && <ChristmasCharacters />}
      {season === "new-year" && <NewYearCharacters />}
    </>
  );
}

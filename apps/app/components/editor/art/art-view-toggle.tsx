"use client";

// Art | Plain code on an AI art result (the playground's art canvas and the
// /ai/art studio): the plain code the art carries, the same size and in the
// same place, so people can see it's a real code. The studio's own box-style
// switch (a ToggleGroup in its outline look, like the art mode picker): one
// choice at a time, arrow keys between the two, read out as a pair of radio
// buttons.

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { cn } from "@repo/design-system/lib/utils";
import { Brush2, ScanBarcode } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import type { ArtMode } from "@/components/sections/ai-art/config";
import { dataUrlBytes, decodeImage } from "@/lib/art-print/image-io";
import { expectedArtGrid } from "@/lib/art-print/module-map";
import {
  type PlainCodeLayout,
  plainCodeLayout,
  plainCodePath,
  plainModuleMap,
} from "@/lib/art-print/plain-view";

export type ArtView = "art" | "code";

/** Which view the result's square shows. */
export function useArtView() {
  const [view, setView] = useState<ArtView>("art");
  return { view, setView };
}

export function ArtViewToggle({
  state,
  className,
}: {
  state: ReturnType<typeof useArtView>;
  className?: string;
}) {
  const t = useTranslations("editor.art.artPrint");
  return (
    <ToggleGroup
      aria-label={t("view")}
      className={cn("shrink-0", className)}
      onValueChange={(value) => value && state.setView(value as ArtView)}
      size="sm"
      type="single"
      value={state.view}
      variant="outline"
    >
      <ToggleGroupItem className="gap-1.5 px-3" value="art">
        <Brush2 aria-hidden className="size-3.5" />
        {t("art")}
      </ToggleGroupItem>
      <ToggleGroupItem className="gap-1.5 px-3" value="code">
        <ScanBarcode aria-hidden className="size-3.5" />
        {t("plainCode")}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

/**
 * The plain code of an art image, in its place: drawn at once where the
 * server put it, then on the grid found in the image itself.
 */
export function PlainCodeImage({
  imageUrl,
  text,
  mode,
  side,
  className,
}: {
  imageUrl: string;
  text: string;
  mode?: ArtMode;
  /** The image's side, px */
  side: number;
  className?: string;
}) {
  const t = useTranslations("editor.art.artPrint");
  const first = useMemo<PlainCodeLayout>(() => {
    const map = plainModuleMap(text);
    return { side, map, grid: expectedArtGrid(map.size, mode ?? "code", side) };
  }, [text, mode, side]);
  const [located, setLocated] = useState<{
    imageUrl: string;
    layout: PlainCodeLayout;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    decodeImage(dataUrlBytes(imageUrl))
      .then((pixels) => {
        if (!cancelled) {
          setLocated({ imageUrl, layout: plainCodeLayout(pixels, text, mode) });
        }
      })
      // Unreadable: the server's place stands.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [imageUrl, text, mode]);

  const layout =
    located?.imageUrl === imageUrl ? located.layout : first;
  const path = useMemo(
    () => plainCodePath(layout.map, layout.grid),
    [layout],
  );
  return (
    <svg
      aria-label={t("plainCodeAlt", { text })}
      className={cn("size-full bg-white", className)}
      role="img"
      shapeRendering="crispEdges"
      viewBox={`0 0 ${layout.side} ${layout.side}`}
    >
      <rect fill="#ffffff" height={layout.side} width={layout.side} />
      <path d={path} fill="#000000" />
    </svg>
  );
}

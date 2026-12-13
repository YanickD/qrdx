"use client";

// Art | Plain code on an AI art result (the playground's art canvas and the
// /ai/art studio): the plain code the art carries, the same size and in the
// same place, so people can see it's a real code. Two tabs over the result's
// square, which is their tab panel; the tab strip takes the app's box style
// (styles/clean-tabs.css styles every role="tablist" in the clean look).

import { cn } from "@repo/design-system/lib/utils";
import { Brush2, ScanBarcode } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ArtMode } from "@/components/sections/ai-art/config";
import { dataUrlBytes, decodeImage } from "@/lib/art-print/image-io";
import { artModuleMap, expectedArtGrid } from "@/lib/art-print/module-map";
import {
  type PlainCodeLayout,
  plainCodeLayout,
  plainCodePath,
} from "@/lib/art-print/plain-view";

export type ArtView = "art" | "code";

const VIEWS: readonly ArtView[] = ["art", "code"];

/** The view shown and the ids that tie the tabs to the square. */
export function useArtView() {
  const [view, setView] = useState<ArtView>("art");
  const id = useId();
  return {
    view,
    setView,
    panelId: `${id}-panel`,
    tabId: (of: ArtView) => `${id}-${of}`,
  };
}

/** Props for the square the tabs control. */
export function artViewPanelProps(state: ReturnType<typeof useArtView>) {
  return {
    role: "tabpanel" as const,
    id: state.panelId,
    "aria-labelledby": state.tabId(state.view),
  };
}

export function ArtViewTabs({
  state,
  className,
}: {
  state: ReturnType<typeof useArtView>;
  className?: string;
}) {
  const t = useTranslations("editor.art.artPrint");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const { view, setView, panelId, tabId } = state;

  // Arrow keys, Home and End move between the tabs and show each one.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = VIEWS.indexOf(view);
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const step =
      event.key === "ArrowRight"
        ? rtl
          ? -1
          : 1
        : event.key === "ArrowLeft"
          ? rtl
            ? 1
            : -1
          : 0;
    let next = at;
    if (step) next = (at + step + VIEWS.length) % VIEWS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = VIEWS.length - 1;
    else return;
    event.preventDefault();
    setView(VIEWS[next] as ArtView);
    tabs.current[next]?.focus();
  };

  return (
    <div
      aria-label={t("view")}
      className={cn("inline-flex shrink-0 border", className)}
      onKeyDown={onKeyDown}
      role="tablist"
    >
      {VIEWS.map((item, index) => {
        const selected = item === view;
        return (
          <button
            aria-controls={panelId}
            aria-selected={selected}
            className={cn(
              "text-muted-foreground inline-flex h-8 items-center gap-1.5 px-3 text-[13px] whitespace-nowrap outline-none",
              "focus-visible:ring-ring/50 focus-visible:ring-2 focus-visible:ring-inset",
              selected && "bg-muted text-foreground",
              index > 0 && "border-s",
            )}
            id={tabId(item)}
            key={item}
            onClick={() => setView(item)}
            ref={(node) => {
              tabs.current[index] = node;
            }}
            role="tab"
            tabIndex={selected ? 0 : -1}
            type="button"
          >
            {item === "art" ? (
              <Brush2 aria-hidden className="size-3.5" />
            ) : (
              <ScanBarcode aria-hidden className="size-3.5" />
            )}
            {item === "art" ? t("art") : t("plainCode")}
          </button>
        );
      })}
    </div>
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
    const map = artModuleMap(text);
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

// The AI art style presets as pages: which styles and categories have one,
// and which styles a page links to. It reads the catalogue itself
// (components/sections/ai-art/presets.ts), so a preset added there gets its
// page, its sitemap entry and its place in its category's lists with no
// other change. Server code only: presets.ts holds every prompt, and client
// code loads it lazily (load-presets.ts).
//
// Every preset has a page: components/sections/ai-art/config.test.ts fails
// when a preset has no preview, so none ships without one.

import { aiArtPresetPreview } from "@/components/sections/ai-art/preset-meta";
import {
  AI_ART_CATEGORIES,
  AI_ART_PRESETS,
  type AIArtCategory,
  type AIArtPreset,
} from "@/components/sections/ai-art/presets";
import { categoryPagePath, stylePagePath } from "./paths";

export type StyleCategory = (typeof AI_ART_CATEGORIES)[number];

/** The previews' size in pixels (scripts/ai/art-previews.ts PREVIEW_SIZE). */
export const STYLE_PREVIEW_SIZE = 256;

/** How many other styles a style's page links to. */
export const RELATED_STYLE_COUNT = 8;

/** What every style's preview encodes (scripts/ai/art-previews.ts PAYLOAD). */
export const STYLE_PREVIEW_TEXT = "https://qrdx.dev/playground";

export function findStyle(id: string): AIArtPreset | undefined {
  return AI_ART_PRESETS.find((preset) => preset.id === id);
}

export function findCategory(id: string): StyleCategory | undefined {
  return AI_ART_CATEGORIES.find((category) => category.id === id);
}

/** A category's styles, in the catalogue's order (the broadest first). */
export function stylesIn(category: AIArtCategory): AIArtPreset[] {
  return AI_ART_PRESETS.filter((preset) => preset.category === category);
}

/**
 * The styles a style's page links to: the ones after it in its category,
 * wrapping round to the start, so each page in a category is linked from
 * the pages before it and none is left without a link.
 */
export function relatedStyles(
  preset: AIArtPreset,
  count: number = RELATED_STYLE_COUNT,
): AIArtPreset[] {
  const siblings = stylesIn(preset.category);
  const at = siblings.findIndex(({ id }) => id === preset.id);
  const others = [...siblings.slice(at + 1), ...siblings.slice(0, at)];
  return others.slice(0, count);
}

/** Every category that has at least one style, in the picker's order. */
export function styleCategories(): StyleCategory[] {
  return AI_ART_CATEGORIES.filter(
    (category) => stylesIn(category.id).length > 0,
  );
}

export interface StylePageEntry {
  /** The page's English path. */
  path: string;
  /** The preview it's about, for the image sitemap. */
  images: string[];
}

/**
 * Every category page, then every style page, for the sitemap. A style's
 * page lists its preview (the page the image is about); a category's lists
 * none, though it shows the same previews.
 */
export function stylePageEntries(): StylePageEntry[] {
  return [
    ...styleCategories().map((category) => ({
      path: categoryPagePath(category.id),
      images: [],
    })),
    ...AI_ART_PRESETS.map((preset) => ({
      path: stylePagePath(preset.id),
      images: [aiArtPresetPreview(preset.id)],
    })),
  ];
}

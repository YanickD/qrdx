// The style pages' words in the page's language (messages/en.json
// aiArtStyles). A style's sentences are keyed by its preset id and a
// category's by its id, so the catalogue keeps its English names and
// prompts. A style that has no sentences yet (one just added to presets.ts)
// shows its category's; tests/ai-art-styles/style-pages.test.ts fails until
// it has its own.

import { DEFAULT_LOCALE } from "@repo/i18n/config";
import type { getTranslations } from "next-intl/server";
import type { AIArtPreset } from "@/components/sections/ai-art/presets";
import type { StyleCategory } from "./catalogue";

export type StylesTranslator = Awaited<
  ReturnType<typeof getTranslations<"aiArtStyles">>
>;

type Key = Parameters<StylesTranslator>[0];

/**
 * A message that takes no arguments, by a key built from a catalogue id, or
 * undefined when the catalog has none. The keys are typed as the whole
 * namespace's, some of which need arguments, hence the narrower call.
 */
function plain(t: StylesTranslator, key: string): string | undefined {
  const typed = key as Key;
  if (!t.has(typed)) return;
  return (t as unknown as (key: Key) => string)(typed);
}

/** A category's name in this language, else the catalogue's English. */
export function categoryName(
  t: StylesTranslator,
  category: StyleCategory,
): string {
  return plain(t, `categories.${category.id}.name`) ?? category.label;
}

/** What a category's styles have in common, in a sentence or two. */
export function categoryText(
  t: StylesTranslator,
  category: StyleCategory,
): string {
  return plain(t, `categories.${category.id}.description`) ?? "";
}

/** What a style looks like and where it works, else its category's words. */
export function styleText(
  t: StylesTranslator,
  preset: AIArtPreset,
  category: StyleCategory,
): string {
  return plain(t, `styles.${preset.id}`) ?? categoryText(t, category);
}

/**
 * A text's first sentence (a tile's line, a card's description). Latin and
 * CJK full stops end it; a text without one comes back whole.
 */
export function firstSentence(text: string): string {
  const end = text.search(/[.!?](\s|$)|[。！？]/);
  return end === -1 ? text : text.slice(0, end + 1);
}

const SMALL_WORDS = new Set(["&", "a", "and", "in", "of", "on", "the"]);

/**
 * A catalogue name in title case for an English page title ("Coral reef" →
 * "Coral Reef", "Festival of lights" → "Festival of Lights"), so it matches
 * the rest of the title; other languages keep the catalogue's name.
 */
export function titleName(name: string, locale: string): string {
  if (locale !== DEFAULT_LOCALE) return name;
  return name
    .split(" ")
    .map((word, index) =>
      index > 0 && SMALL_WORDS.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

// Where each AI art style and style category has its page:
// /ai/art/styles/<style> and /ai/art/styles/category/<category>, translated
// like /ai/art (packages/i18n/localized-paths.json). Under /ai/art/styles,
// not straight under /ai/art, so they never meet the ready-made art gallery
// (/ai/art/gallery). Client-safe and tiny: the style picker links here
// without loading the catalogue.

/** The page of one style preset: /ai/art/styles/coral-reef. */
export const stylePagePath = (styleId: string): string =>
  `/ai/art/styles/${styleId}`;

/** The page of one style category: /ai/art/styles/category/nature. */
export const categoryPagePath = (categoryId: string): string =>
  `/ai/art/styles/category/${categoryId}`;

/** The route paths, as localized-paths.json lists them. */
export const STYLE_PAGE_ROUTE = "/ai/art/styles/[style]";
export const CATEGORY_PAGE_ROUTE = "/ai/art/styles/category/[category]";

/**
 * Segments a style id can't take: a static folder beside [style] would
 * answer its URL instead (tests/ai-art-styles/style-pages.test.ts).
 */
export const RESERVED_STYLE_IDS: readonly string[] = ["category"];

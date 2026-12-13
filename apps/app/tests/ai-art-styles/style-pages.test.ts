// The AI art style pages (app/[lang]/(home)/ai/art/styles): every preset in
// the catalogue gets a page with its own words, every category too, under
// translated paths, rendered on request rather than at build time, with the
// metadata a search result shows.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isLocalizedPath,
  LOCALIZED_PATHS,
  localizePath,
} from "@repo/i18n/paths";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "next-intl/server",
  async () => (await import("../support/intl")).intlServer,
);
vi.mock(
  "@/lib/i18n/server",
  async () => (await import("../support/intl")).i18nServer,
);
// AI art is switched on by a key the tests don't have: the pages follow it.
const art = vi.hoisted(() => ({ configured: true }));
vi.mock("@/lib/ai/art", () => ({
  get isArtConfigured() {
    return art.configured;
  },
}));

import * as styleImage from "@/app/[lang]/(home)/ai/art/styles/[style]/opengraph-image";
import * as stylePage from "@/app/[lang]/(home)/ai/art/styles/[style]/page";
import * as categoryImage from "@/app/[lang]/(home)/ai/art/styles/category/[category]/opengraph-image";
import * as categoryPage from "@/app/[lang]/(home)/ai/art/styles/category/[category]/page";
import { aiArtPresetPreview } from "@/components/sections/ai-art/preset-meta";
import {
  AI_ART_CATEGORIES,
  AI_ART_PRESETS,
} from "@/components/sections/ai-art/presets";
import {
  RELATED_STYLE_COUNT,
  relatedStyles,
  styleCategories,
  stylePageEntries,
  stylesIn,
} from "@/components/sections/ai-art-styles/catalogue";
import {
  firstSentence,
  titleName,
} from "@/components/sections/ai-art-styles/copy";
import {
  CATEGORY_PAGE_ROUTE,
  categoryPagePath,
  RESERVED_STYLE_IDS,
  STYLE_PAGE_ROUTE,
  stylePagePath,
} from "@/components/sections/ai-art-styles/paths";
import { fillerCells } from "@/components/sections/ai-art-styles/style-grid";
import en from "@/messages/en.json";
import { ukWords } from "../support/us-spelling";

const PUBLIC = join(import.meta.dirname, "../../public");
const APP = join(import.meta.dirname, "../../app");
const ROUTE_FILES = [
  "[lang]/(home)/ai/art/styles/[style]/page.tsx",
  "[lang]/(home)/ai/art/styles/[style]/opengraph-image.tsx",
  "[lang]/(home)/ai/art/styles/category/[category]/page.tsx",
  "[lang]/(home)/ai/art/styles/category/[category]/opengraph-image.tsx",
];

const copy = en.aiArtStyles;
const styleCopy = copy.styles as Record<string, string>;
const categoryCopy = copy.categories as Record<
  string,
  { name: string; description: string }
>;
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** What notFound() throws (its digest), so a test can tell it from a crash. */
async function notFoundDigest(render: () => Promise<unknown>) {
  try {
    await render();
  } catch (error) {
    return (error as { digest?: string }).digest;
  }
  return undefined;
}

const styleProps = (style: string) =>
  ({ params: Promise.resolve({ lang: "en", style }) }) as never;
const categoryProps = (category: string) =>
  ({ params: Promise.resolve({ lang: "en", category }) }) as never;

beforeEach(() => {
  art.configured = true;
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("every style", () => {
  it.each(AI_ART_PRESETS.map((preset) => [preset.id, preset] as const))(
    "%s has a preview, a page and its own words",
    (id) => {
      expect(existsSync(join(PUBLIC, aiArtPresetPreview(id))), "preview").toBe(
        true,
      );
      expect(stylePageEntries()).toContainEqual({
        path: stylePagePath(id),
        images: [aiArtPresetPreview(id)],
      });
      const text = styleCopy[id];
      expect(text, "aiArtStyles.styles entry").toBeTruthy();
      // Two or three plain sentences, about 45 words at most.
      expect(words(text)).toBeGreaterThanOrEqual(15);
      expect(words(text)).toBeLessThanOrEqual(46);
      expect(ukWords(text)).toEqual([]);
    },
  );

  it("has no words left over for a style the catalogue no longer has", () => {
    const ids = new Set(AI_ART_PRESETS.map((preset) => preset.id));
    expect(Object.keys(styleCopy).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("has an id that makes a page path of its own", () => {
    for (const { id } of AI_ART_PRESETS) {
      expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(RESERVED_STYLE_IDS).not.toContain(id);
    }
  });
});

describe("every category", () => {
  it("with styles has a page, a name and a description", () => {
    const withStyles = AI_ART_CATEGORIES.filter(
      (category) => stylesIn(category.id).length > 0,
    );
    expect(styleCategories()).toEqual(withStyles);
    for (const category of withStyles) {
      expect(stylePageEntries()).toContainEqual({
        path: categoryPagePath(category.id),
        images: [],
      });
      const entry = categoryCopy[category.id];
      // English keeps the catalogue's name.
      expect(entry?.name, category.id).toBe(category.label);
      expect(words(entry?.description ?? ""), category.id).toBeGreaterThan(10);
      expect(ukWords(entry?.description ?? "")).toEqual([]);
    }
  });

  it("lists each page once in the sitemap entries", () => {
    const paths = stylePageEntries().map((entry) => entry.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toHaveLength(
      styleCategories().length + AI_ART_PRESETS.length,
    );
  });
});

describe("paths", () => {
  it("are translated like /ai/art", () => {
    expect(LOCALIZED_PATHS).toContain(STYLE_PAGE_ROUTE);
    expect(LOCALIZED_PATHS).toContain(CATEGORY_PAGE_ROUTE);
    expect(isLocalizedPath(stylePagePath("coral-reef"))).toBe(true);
    expect(isLocalizedPath(categoryPagePath("nature"))).toBe(true);
    expect(localizePath(stylePagePath("coral-reef"), "es")).toBe(
      "/es/ai/art/styles/coral-reef",
    );
    expect(localizePath(categoryPagePath("nature"), "pt-BR")).toBe(
      "/pt-br/ai/art/styles/category/nature",
    );
    expect(localizePath(stylePagePath("coral-reef"), "en")).toBe(
      "/ai/art/styles/coral-reef",
    );
  });
});

describe("rendering", () => {
  it.each(ROUTE_FILES)("%s lists no params at build time", (file) => {
    expect(readFileSync(join(APP, file), "utf8")).toMatch(
      /export function generateStaticParams\(\) \{\s*return onDemandParams\(\);/,
    );
  });

  it("prerenders no style, category or OG image, in production too", () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const route of [stylePage, styleImage, categoryPage, categoryImage]) {
      expect(route.generateStaticParams()).toEqual([]);
    }
  });

  it("answers 404 for an unknown style or category", async () => {
    for (const value of [
      "not-a-style",
      "category",
      "constructor",
      "__proto__",
    ]) {
      expect(
        await notFoundDigest(() => stylePage.default(styleProps(value))),
        value,
      ).toMatch(/;404$/);
    }
    for (const value of ["not-a-category", "constructor", "__proto__"]) {
      expect(
        await notFoundDigest(() => categoryPage.default(categoryProps(value))),
        value,
      ).toMatch(/;404$/);
    }
  });

  it("answers 404 where AI art isn't offered", async () => {
    art.configured = false;
    expect(
      await notFoundDigest(() => stylePage.default(styleProps("coral-reef"))),
    ).toMatch(/;404$/);
    expect(
      await notFoundDigest(() => categoryPage.default(categoryProps("nature"))),
    ).toMatch(/;404$/);
  });
});

describe("metadata", () => {
  it("a style page's title, description and canonical", async () => {
    const metadata = await stylePage.generateMetadata(styleProps("coral-reef"));
    expect(metadata.title).toBe("Coral Reef QR Code: AI Art That Scans");
    expect(String(metadata.description)).toContain("Coral reef");
    expect(String(metadata.alternates?.canonical)).toMatch(
      /\/ai\/art\/styles\/coral-reef$/,
    );
    expect(metadata.robots).toBeUndefined();
    expect(metadata.keywords).toContain("coral reef qr code");
  });

  it("a category page's title, description and canonical", async () => {
    const metadata = await categoryPage.generateMetadata(
      categoryProps("nature"),
    );
    const count = stylesIn("nature").length;
    expect(metadata.title).toBe(`Nature QR Code Art: ${count} AI Styles`);
    expect(String(metadata.description)).toContain("Nature");
    expect(String(metadata.alternates?.canonical)).toMatch(
      /\/ai\/art\/styles\/category\/nature$/,
    );
    expect(metadata.robots).toBeUndefined();
  });
});

describe("relatedStyles", () => {
  it("links the next styles in the category, wrapping round, never itself", () => {
    for (const preset of AI_ART_PRESETS) {
      const siblings = stylesIn(preset.category);
      const related = relatedStyles(preset);
      expect(related).toHaveLength(
        Math.min(RELATED_STYLE_COUNT, siblings.length - 1),
      );
      expect(related.map(({ id }) => id)).not.toContain(preset.id);
      for (const other of related) expect(other.category).toBe(preset.category);
    }
    const nature = stylesIn("nature");
    const last = nature.at(-1);
    if (!last) throw new Error("no nature styles");
    expect(relatedStyles(last, 2)).toEqual([nature[0], nature[1]]);
  });

  it("leaves no style in a category unlinked", () => {
    for (const category of styleCategories()) {
      const styles = stylesIn(category.id);
      if (styles.length < 2) continue;
      const linked = new Set(
        styles.flatMap((preset) => relatedStyles(preset).map(({ id }) => id)),
      );
      expect(linked.size, category.id).toBe(styles.length);
    }
  });
});

describe("fillerCells", () => {
  it("finishes the last row at four columns and at two", () => {
    for (let count = 1; count <= 20; count += 1) {
      const cells = fillerCells(count);
      const wide = cells.filter((cell) => cell.wide).length;
      const narrow = cells.filter((cell) => cell.narrow).length;
      expect((count + wide) % 4, `${count} at 4`).toBe(0);
      expect((count + narrow) % 2, `${count} at 2`).toBe(0);
      expect(wide).toBeLessThan(4);
      expect(narrow).toBeLessThan(2);
    }
    expect(fillerCells(8)).toEqual([]);
  });
});

describe("words", () => {
  it("titleName title-cases English names only", () => {
    expect(titleName("Coral reef", "en")).toBe("Coral Reef");
    expect(titleName("Festival of lights", "en")).toBe("Festival of Lights");
    expect(titleName("Bird & flower", "en")).toBe("Bird & Flower");
    expect(titleName("Ukiyo-e wave", "en")).toBe("Ukiyo-e Wave");
    expect(titleName("Coral reef", "es")).toBe("Coral reef");
  });

  it("firstSentence stops at the first full stop", () => {
    expect(firstSentence("One. Two.")).toBe("One.");
    expect(firstSentence("No stop")).toBe("No stop");
    expect(firstSentence("一つ。二つ。")).toBe("一つ。");
    expect(firstSentence("A 3.5 cm code. More.")).toBe("A 3.5 cm code.");
  });
});

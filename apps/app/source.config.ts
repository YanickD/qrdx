import {
  rehypeCodeDefaultOptions,
  remarkSteps,
} from "fumadocs-core/mdx-plugins";
import {
  defineConfig,
  defineDocs,
  frontmatterSchema,
} from "fumadocs-mdx/config";
import jsonSchema from "fumadocs-mdx/plugins/json-schema";
import lastModified from "fumadocs-mdx/plugins/last-modified";
import type { ElementContent } from "hast";
import { z } from "zod";
import { remarkNpmStatus } from "./lib/remark-npm-status";
import { remarkProductFacts } from "./lib/remark-product-facts";
import { gitFileDate } from "./lib/seo-dates";

// The app's MDX collections: the legal pages (read through
// lib/content-source.ts) and the changelog, whose entries the marketing site
// compiles from the core for qrdx.dev/changelogs (the app itself doesn't
// show them); its schema here keeps them checked in the core's build. The
// docs are the docs site's (apps/docs/source.config.ts).
export const legal = defineDocs({
  dir: "content/legal",
  docs: {
    schema: frontmatterSchema.extend({
      /**
       * The page's "Last updated" day (YYYY-MM-DD): its last substantive
       * change, set by hand with it. Not git's date: a shallow clone (as on
       * Vercel) dates every file by the clone.
       */
      lastUpdated: z.iso.date(),
    }),
  },
});

export const changelog = defineDocs({
  dir: "content/changelog",
  docs: {
    schema: frontmatterSchema.extend({
      date: z.string(),
      tags: z.array(z.string()).optional(),
      version: z.string().optional(),
      /**
       * npm packages this entry releases. While npm's `latest` is behind one
       * of them, the changelog marks the entry "Coming to npm".
       */
      npm: z
        .array(
          z.object({
            name: z.enum(["qrdx", "@qrdx/cli"]),
            version: z.string(),
          }),
        )
        .optional(),
      /**
       * A 16:9 picture (1600×900): a site path such as
       * /changelog/<slug>/cover.webp, or a media key (lib/media.ts), shown on
       * /changelogs.
       */
      image: z.string().optional(),
      /** The picture in the dark theme */
      imageDark: z.string().optional(),
      /** What the picture shows */
      imageAlt: z.string().optional(),
      /** A clip's media key (/videos/…, served through lib/media.ts) */
      video: z.string().optional(),
      /** A "Try it" link: an in-app path */
      cta: z
        .object({
          label: z.string().optional(),
          href: z.string().regex(/^\/(?!\/)/, "an in-app path, like /settings"),
        })
        .optional(),
      /**
       * Opened the entry in the app once by itself; the app's "What's new"
       * that did so was removed (13 Dec 2026), and the flag stays so the
       * entries that carry it still validate.
       */
      announce: z.boolean().optional(),
    }),
  },
});

export default defineConfig({
  plugins: [
    jsonSchema({
      insert: true,
    }),
    // Each page's "last modified" date comes from git, following moves:
    // fumadocs' own git dates count a moved file as changed (gitFileDate).
    // A Docker build has neither the git binary nor the .git folder (see
    // .dockerignore), so there the dates are left out. The sitemap already
    // handles pages without one.
    lastModified({
      versionControl: async (file) => gitFileDate(file),
    }),
  ],
  mdxOptions: {
    rehypeCodeOptions: {
      lazy: true,
      langs: ["ts", "js", "html", "tsx", "mdx"],
      inline: "tailing-curly-colon",
      themes: {
        // Catppuccin Latte's greens, peaches and pinks are 2.3–3.5:1 on a
        // light code block; GitHub Light Default's code tokens are 4.8–15:1
        // (comments 4.3:1).
        light: "github-light-default",
        dark: "catppuccin-mocha",
      },
      transformers: [
        ...(rehypeCodeDefaultOptions.transformers ?? []),
        {
          name: "@shikijs/transformers:remove-notation-escape",
          code(hast) {
            function replace(node: ElementContent): void {
              if (node.type === "text") {
                node.value = node.value.replace("[\\!code", "[!code");
              } else if ("children" in node) {
                for (const child of node.children) {
                  replace(child);
                }
              }
            }

            replace(hast);
            return hast;
          },
        },
      ],
    },
    remarkCodeTabOptions: {
      parseMdx: true,
    },
    remarkNpmOptions: {
      persist: {
        id: "package-manager",
      },
    },
    remarkPlugins: [remarkProductFacts, remarkNpmStatus, remarkSteps],
  },
});

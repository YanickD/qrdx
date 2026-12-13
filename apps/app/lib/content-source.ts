import { type InferPageType, loader } from "fumadocs-core/source";
import { legal } from "@/.source/server";

// The app's MDX content (source.config.ts): the legal pages. The changelog's
// entries (content/changelog) are shown by the marketing site, which compiles
// them from the core. The docs are the docs site's (apps/docs).

export const legalSource = loader({
  baseUrl: "/legal",
  source: legal.toFumadocsSource(),
});

/** A legal page's Open Graph image, served by app/og/legal/[...slug]. */
export function getLegalPageImage(page: InferPageType<typeof legalSource>) {
  const segments = [...page.slugs, "image.png"];

  return {
    segments,
    url: `/og/legal/${segments.join("/")}`,
  };
}

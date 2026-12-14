import { database as db, readyArtDesign } from "@repo/database";
import { desc, eq } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { localizedEntries } from "@/lib/i18n/sitemap";
import { baseUrl } from "@/lib/metadata";
import { readyArtImageUrl } from "@/lib/ready-art/images";
import { READY_ART_GALLERY_HREF, readyArtHref } from "@/lib/ready-art/shared";

// /ready-art/sitemap.xml: the ready-made AI art gallery and the page of each
// design nobody has claimed, with its picture (an image sitemap), named in
// robots.txt (app/robots.ts). Read when it's asked for, since the app is
// built without a database, and kept for an hour. Taken designs leave it
// (their pages are noindex). Empty when there are no designs.
export const dynamic = "force-dynamic";

const cachedDesigns = unstable_cache(
  async () =>
    db
      .select({
        id: readyArtDesign.id,
        slug: readyArtDesign.slug,
        images: readyArtDesign.images,
        createdAt: readyArtDesign.createdAt,
      })
      .from(readyArtDesign)
      .where(eq(readyArtDesign.status, "available"))
      .orderBy(desc(readyArtDesign.createdAt))
      .limit(5000),
  ["ready-art-sitemap"],
  { revalidate: 3600 },
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let designs: Awaited<ReturnType<typeof cachedDesigns>>;
  try {
    designs = await cachedDesigns();
  } catch {
    // ready_art_design not there yet (or the database down): nothing to list.
    return [];
  }
  if (designs.length === 0) return [];
  return [
    ...localizedEntries(READY_ART_GALLERY_HREF, {
      lastModified: designs[0]?.createdAt,
      changeFrequency: "daily",
      priority: 0.7,
    }),
    ...designs.flatMap((design) =>
      localizedEntries(readyArtHref(design.slug), {
        lastModified: design.createdAt,
        changeFrequency: "monthly",
        priority: 0.5,
        images: [
          new URL(readyArtImageUrl(design, "display"), baseUrl).toString(),
        ],
      }),
    ),
  ];
}

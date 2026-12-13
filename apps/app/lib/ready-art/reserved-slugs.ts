import "server-only";

import { database as db, readyArtDesign } from "@repo/database";
import { inArray } from "drizzle-orm";
import { isMissingTableError } from "@/lib/path-alias-missing";

// The short links of ready-made art designs (lib/ready-art/shared.ts) are
// reserved in the shared namespace from the moment a design exists, claimed
// or not, forever: lib/slug-claims.ts findTakenSlugs counts them as taken for
// generated slugs and chosen back-halves alike, except for the code that
// claimed the design.

let warned = false;

/**
 * Which of `slugs` belong to a ready-made design, leaving out the one whose
 * claimed code is `exceptCodeId`. Empty while ready_art_design doesn't exist
 * yet (logged once).
 */
export async function reservedDesignSlugs(
  slugs: string[],
  { exceptCodeId }: { exceptCodeId?: string } = {},
): Promise<Set<string>> {
  const reserved = new Set<string>();
  const unique = [...new Set(slugs)];
  try {
    for (let i = 0; i < unique.length; i += 500) {
      const rows = await db
        .select({
          slug: readyArtDesign.slug,
          codeId: readyArtDesign.claimedCodeId,
        })
        .from(readyArtDesign)
        .where(inArray(readyArtDesign.slug, unique.slice(i, i + 500)));
      for (const row of rows) {
        if (!(exceptCodeId && row.codeId === exceptCodeId)) {
          reserved.add(row.slug);
        }
      }
    }
  } catch (error) {
    if (!isMissingTableError(error)) throw error;
    if (!warned) {
      warned = true;
      console.warn(
        "Ready-made art: ready_art_design doesn't exist yet (update the database schema: bun run db:push). No slugs are reserved for it until it does.",
      );
    }
  }
  return reserved;
}

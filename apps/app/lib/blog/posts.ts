import "server-only";

import { SITE_KEY_HEADER } from "@repo/next-config/site-zone";
import { env } from "@/env";
import { HttpError } from "@/lib/http-error";
import { siteServes } from "@/lib/site-zone-on";

// The blog's posts live in the marketing site (SITE_ORIGIN), not here; its
// feed, /blog/rss.xml, lists every published post (link, title, date).
// Comments and views are only taken for a post in the feed. The list is kept for 10
// minutes per instance; a slug it doesn't have fetches it again (at most once
// a minute), so a post published a minute ago works.

export interface BlogPost {
  slug: string;
  title: string;
  date: string;
}

export const POSTS_PATH = "/blog/rss.xml";

const FRESH_MS = 10 * 60_000;
const REFETCH_GAP_MS = 60_000;
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

let list: { at: number; posts: Map<string, BlogPost> } | null = null;

/** Whether this deployment has the blog (the site serves it). */
export const blogIsHere = () => siteServes("blog");

/** The answer when the post list can't be read. */
export const blogUnavailable = () =>
  new HttpError(
    503,
    "UNAVAILABLE",
    "Comments are unavailable right now. Try again in a few minutes.",
  );

const XML_ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&amp;": "&",
};
const decodeXml = (text: string) =>
  text.replace(
    /&(?:lt|gt|quot|apos|amp);/g,
    (entity) => XML_ENTITIES[entity] ?? entity,
  );

/** The feed's posts, by the slug in each item's link (/blog/<slug>). */
export function parsePosts(xml: string): Map<string, BlogPost> {
  const posts = new Map<string, BlogPost>();
  for (const [, item = ""] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const link = item.match(/<link>([^<]+)<\/link>/)?.[1] ?? "";
    const slug = link.match(/\/blog\/([^/?#]+)\/?$/)?.[1];
    if (!(slug && SLUG.test(slug))) continue;
    const title = item.match(/<title>([\s\S]*?)<\/title>/)?.[1];
    posts.set(slug, {
      slug,
      title: title ? decodeXml(title).slice(0, 300) : slug,
      date: item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ?? "",
    });
  }
  if (posts.size === 0) throw new Error("the blog's feed lists no posts");
  return posts;
}

async function fetchPosts(
  fetchImpl: typeof fetch,
): Promise<Map<string, BlogPost>> {
  const origin = env.SITE_ORIGIN;
  if (!(origin && env.SITE_ZONE_KEY)) throw blogUnavailable();
  const response = await fetchImpl(new URL(POSTS_PATH, origin), {
    headers: {
      [SITE_KEY_HEADER]: env.SITE_ZONE_KEY,
      accept: "application/rss+xml",
    },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`the feed answered ${response.status}`);
  return parsePosts(await response.text());
}

/**
 * The published post `slug` names, or null. Throws the 503 HttpError when
 * the site's list can't be read and none is kept.
 */
export async function blogPost(
  slug: string,
  { fetchImpl = fetch, now = Date.now() } = {},
): Promise<BlogPost | null> {
  if (!SLUG.test(slug)) return null;
  const known = list?.posts.get(slug);
  const fresh = list && now - list.at < FRESH_MS;
  if (known && fresh) return known;
  if (list && !known && fresh && now - list.at < REFETCH_GAP_MS) return null;
  try {
    list = { at: now, posts: await fetchPosts(fetchImpl) };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "blog.posts_fetch_failed",
        error: error instanceof Error ? error.message.slice(0, 200) : "error",
      }),
    );
    // A stale list still answers for the posts it has.
    if (known) return known;
    throw blogUnavailable();
  }
  return list.posts.get(slug) ?? null;
}

/** Tests: forget the list. */
export function forgetBlogPosts(): void {
  list = null;
}

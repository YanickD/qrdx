import { blogRoute, json } from "@/lib/blog/http";
import { postCounts } from "@/lib/blog/views";

// GET: every post's views and comments, for the blog's lists. The same for
// everyone, so the CDN keeps it for a minute.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return blogRoute("blog.stats", async () => {
    const counts = await postCounts();
    return json({ ok: true, posts: Object.fromEntries(counts) }, 200, {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    });
  });
}

import { isbot } from "isbot";
import {
  assertSameOrigin,
  blogRoute,
  ipKey,
  json,
  viewAllowed,
} from "@/lib/blog/http";
import { blogPost } from "@/lib/blog/posts";
import {
  blogVisitorHash,
  countView,
  daySalt,
  postCounts,
  utcDay,
} from "@/lib/blog/views";
import { HttpError } from "@/lib/http-error";
import { getClientIp } from "@/lib/request-guards";

// POST from a post's page once it's on screen: counts one view per visitor
// per post per UTC day (lib/blog/views.ts) and answers the post's counts.
// Bots, link previews and prefetches get the counts without counting, and
// so do views over the per-IP limits (rotating user agents can't inflate a
// post). No cookie, no body.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const isPrefetch = (headers: Headers) =>
  /prefetch|prerender/i.test(
    `${headers.get("sec-purpose") ?? ""} ${headers.get("purpose") ?? ""}`,
  );

export function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  return blogRoute("blog.view", async () => {
    assertSameOrigin(request, { body: false });
    const { slug } = await params;
    if (!(await blogPost(slug))) {
      throw new HttpError(404, "NOT_FOUND", "There's no post here.");
    }
    const now = new Date();
    const ua = request.headers.get("user-agent")?.slice(0, 512) ?? "";
    let counted = false;
    if (ua && !isbot(ua) && !isPrefetch(request.headers)) {
      const ip = await ipKey(request, now);
      if (await viewAllowed(ip, slug)) {
        const day = utcDay(now);
        const hash = blogVisitorHash(
          await daySalt(day),
          getClientIp(request),
          ua,
        );
        counted = await countView(slug, day, hash);
      }
    }
    const counts = (await postCounts(slug, now)).get(slug);
    return json({
      ok: true,
      counted,
      views: counts?.views ?? 0,
      comments: counts?.comments ?? 0,
    });
  });
}

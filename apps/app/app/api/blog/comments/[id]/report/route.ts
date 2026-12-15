import { z } from "zod";
import { loadViewer, reportComment } from "@/lib/blog/comments";
import {
  assertSameOrigin,
  blogRoute,
  enforceBlogLimit,
  ipKey,
  json,
} from "@/lib/blog/http";
import { REPORT_DETAILS_MAX_CHARS, REPORT_REASONS } from "@/lib/blog/rules";
import { viewerId } from "@/lib/community/viewer";
import { HttpError } from "@/lib/http-error";
import { parseWithSchema, readJsonBody } from "@/lib/request-guards";

// POST { reason, details? }: reports someone else's comment, once per person.
// The third report from a different account holds it until a moderator
// looks (the console's /blog-comments). Any signed-in account can report,
// banned or not yet named included: reporting asks nothing of the reporter.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  details: z
    .string()
    .max(REPORT_DETAILS_MAX_CHARS * 4)
    .nullish(),
});

export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return blogRoute("blog.comments.report", async () => {
    assertSameOrigin(request);
    const now = new Date();
    const userId = await viewerId();
    const viewer = userId ? await loadViewer(userId, now) : null;
    if (!viewer)
      throw new HttpError(401, "SIGN_IN", "Sign in to report a comment.");
    const { id } = await params;
    if (!ID.test(id)) {
      throw new HttpError(
        404,
        "NOT_FOUND",
        "That comment isn't there any more.",
      );
    }
    const input = parseWithSchema(
      reportSchema,
      await readJsonBody(request, 4096),
    );
    await enforceBlogLimit("report", {
      userId: viewer.id,
      ip: await ipKey(request, now),
    });
    await reportComment({
      id,
      viewer,
      reason: input.reason,
      details: input.details
        ? Array.from(input.details).slice(0, REPORT_DETAILS_MAX_CHARS).join("")
        : null,
      now,
    });
    return json({ ok: true });
  });
}

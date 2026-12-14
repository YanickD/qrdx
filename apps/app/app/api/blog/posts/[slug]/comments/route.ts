import { after } from "next/server";
import { z } from "zod";
import {
  createComment,
  listThreads,
  loadViewer,
  type Viewer,
  writeRefusal,
} from "@/lib/blog/comments";
import {
  assertSameOrigin,
  blogRoute,
  enforceBlogLimit,
  ipKey,
  json,
} from "@/lib/blog/http";
import { blogPost } from "@/lib/blog/posts";
import { sendReplyEmails } from "@/lib/blog/reply-email";
import { postCounts } from "@/lib/blog/views";
import { viewerId } from "@/lib/community/viewer";
import { sendEmail } from "@/lib/email/send";
import { HttpError } from "@/lib/http-error";
import { parseWithSchema, readJsonBody } from "@/lib/request-guards";

// A post's comments. GET: a page of threads as the reader sees them, the
// post's count, and who the reader is to the comment box (never an email or
// a user id). POST: a comment, or a reply ({ text, replyTo }); a reply emails
// the people it concerns afterwards (lib/blog/reply-email.tsx).

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const postSchema = z.object({
  text: z.string().max(20_000),
  replyTo: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,64}$/)
    .nullish(),
});

const noPost = () => new HttpError(404, "NOT_FOUND", "There's no post here.");

/** The reader, as the comment box needs them. */
function viewerSummary(viewer: Viewer | null) {
  if (!viewer) {
    return {
      signedIn: false,
      name: null,
      needsName: false,
      canComment: false,
      reason: "SIGN_IN",
    };
  }
  const refusal = writeRefusal(viewer);
  return {
    signedIn: true,
    name: viewer.author?.name ?? null,
    needsName: viewer.author === null,
    canComment: refusal === null,
    reason: refusal?.code ?? null,
    canLink: !viewer.young,
  };
}

export function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  return blogRoute("blog.comments.list", async () => {
    const { slug } = await params;
    const now = new Date();
    await enforceBlogLimit("read", { ip: await ipKey(request, now) });
    // What's stored still shows while the site's post list can't be read.
    try {
      if (!(await blogPost(slug))) throw noPost();
    } catch (error) {
      if (!(error instanceof HttpError && error.status === 503)) throw error;
    }
    const userId = await viewerId();
    const viewer = userId ? await loadViewer(userId, now) : null;
    const cursor = new URL(request.url).searchParams.get("cursor");
    const [page, counts] = await Promise.all([
      listThreads(slug, viewer?.id ?? null, { cursor, now }),
      postCounts(slug, now),
    ]);
    return json({
      ok: true,
      viewer: viewerSummary(viewer),
      count: counts.get(slug)?.comments ?? 0,
      threads: page.threads,
      nextCursor: page.nextCursor,
    });
  });
}

export function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  return blogRoute("blog.comments.create", async () => {
    assertSameOrigin(request);
    const { slug } = await params;
    const now = new Date();
    const userId = await viewerId();
    const viewer = userId ? await loadViewer(userId, now) : null;
    const refusal = writeRefusal(viewer);
    if (refusal || !viewer) throw refusal;
    const input = parseWithSchema(
      postSchema,
      await readJsonBody(request, 8192),
    );
    if (!(await blogPost(slug))) throw noPost();
    await enforceBlogLimit("comment", {
      userId: viewer.id,
      ip: await ipKey(request, now),
    });
    const comment = await createComment({
      slug,
      viewer,
      text: input.text,
      replyTo: input.replyTo,
      now,
    });
    if (input.replyTo) {
      after(() => sendReplyEmails(comment.id, slug, { send: sendEmail }));
    }
    return json({ ok: true, comment }, 201);
  });
}

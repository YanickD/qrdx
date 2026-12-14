import { z } from "zod";
import {
  deleteComment,
  editComment,
  loadViewer,
  writeRefusal,
} from "@/lib/blog/comments";
import {
  assertSameOrigin,
  blogRoute,
  enforceBlogLimit,
  ipKey,
  json,
} from "@/lib/blog/http";
import { viewerId } from "@/lib/community/viewer";
import { HttpError } from "@/lib/http-error";
import { parseWithSchema, readJsonBody } from "@/lib/request-guards";

// One's own comment. PATCH { text }: an edit, within 15 minutes of posting.
// DELETE: at any time; the text is erased and the thread keeps "Comment
// deleted" while replies hang off it. A banned account can still delete.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const editSchema = z.object({ text: z.string().max(20_000) });

async function signedInViewer(now: Date) {
  const userId = await viewerId();
  const viewer = userId ? await loadViewer(userId, now) : null;
  if (!viewer) throw new HttpError(401, "SIGN_IN", "Sign in to comment.");
  return viewer;
}

async function commentId(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!ID.test(id)) {
    throw new HttpError(404, "NOT_FOUND", "That comment isn't there any more.");
  }
  return id;
}

export function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return blogRoute("blog.comments.edit", async () => {
    assertSameOrigin(request);
    const now = new Date();
    const viewer = await signedInViewer(now);
    const refusal = writeRefusal(viewer);
    if (refusal) throw refusal;
    const id = await commentId(params);
    const input = parseWithSchema(
      editSchema,
      await readJsonBody(request, 8192),
    );
    await enforceBlogLimit("edit", {
      userId: viewer.id,
      ip: await ipKey(request, now),
    });
    const comment = await editComment({ id, viewer, text: input.text, now });
    return json({ ok: true, comment });
  });
}

export function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return blogRoute("blog.comments.delete", async () => {
    assertSameOrigin(request, { body: false });
    const now = new Date();
    const viewer = await signedInViewer(now);
    const id = await commentId(params);
    await enforceBlogLimit("remove", {
      userId: viewer.id,
      ip: await ipKey(request, now),
    });
    await deleteComment({ id, viewer, now });
    return json({ ok: true, state: "deleted" });
  });
}

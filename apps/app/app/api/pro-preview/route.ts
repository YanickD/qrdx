import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import type { NextRequest } from "next/server";
import { trackServer, userEventOptions } from "@/lib/analytics/server";
import { parseCheckoutSurface } from "@/lib/checkout-surface";
import { startProPreview } from "@/lib/pro-preview";
import type {
  ProPreviewErrorCode,
  ProPreviewResponse,
} from "@/lib/pro-preview-client";
import { getCurrentUserId, logError } from "@/lib/shared";
import {
  FORM_BODY_BYTES,
  jsonResponse,
  readSameOriginJson,
} from "@/lib/widget-routes/server";
import { UnauthorizedError } from "@/types/errors";

const STATUS: Record<ProPreviewErrorCode, number> = {
  INVALID: 400,
  SIGN_IN: 401,
  FORBIDDEN: 403,
  ALREADY_USED: 409,
  NOT_ELIGIBLE: 409,
  NOT_AT_LIMIT: 409,
  RATE_LIMITED: 429,
  FAILED: 500,
  UNAVAILABLE: 503,
};

// A start is one insert at most, but a script shouldn't hammer the check.
const previewLimiter = createRateLimiter({
  limiter: slidingWindow(10, "10 m"),
});

const answer = (result: ProPreviewResponse) =>
  jsonResponse(result, result.ok ? 201 : STATUS[result.code]);

/**
 * Starts the signed-in person's free, no-card 14-day Pro preview
 * (lib/pro-preview.ts), from the "Try Pro free" shown where a dynamic-code
 * limit stopped them (components/billing/pro-preview-button.tsx; every
 * other "Try Pro free" opens Pro's card trial through Polar's checkout).
 * The button isn't trusted: the preview starts only when the person is
 * eligible (no subscription row of any status, no preview before, Pro on
 * sale here) and a workspace they own or pay for really is at its
 * dynamic-code limit (lib/pro-preview-wall.ts). Otherwise it refuses with a
 * code and writes nothing.
 *
 * Only this app's own pages may call it (same origin, a JSON body); the
 * body is { source }, the button or page it was pressed on, checked against
 * lib/checkout-surface.ts and kept as "unknown" otherwise. Answers
 * { ok: true, endsAt } (201) or { ok: false, code, error }: 401 signed
 * out, 403 another origin, 409 already used, not eligible or not at the
 * limit, 429 too many tries (10 per 10 minutes a person), 503 not offered
 * here.
 */
export async function POST(req: NextRequest) {
  const read = await readSameOriginJson(req, { maxBytes: FORM_BODY_BYTES });
  if ("refusal" in read) {
    const { status, code, message } = read.refusal;
    return jsonResponse(
      {
        ok: false,
        code: code === "FORBIDDEN" ? "FORBIDDEN" : "INVALID",
        error: message,
      },
      status,
    );
  }

  let userId: string;
  try {
    userId = await getCurrentUserId(req);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return answer({
        ok: false,
        code: "SIGN_IN",
        error: "Sign in to start a Pro preview.",
      });
    }
    logError(error as Error, { action: "pro-preview.session" });
    return answer({
      ok: false,
      code: "FAILED",
      error: "Something went wrong.",
    });
  }

  try {
    const { success } = await previewLimiter.limit(`pro-preview:${userId}`);
    if (!success) {
      return answer({
        ok: false,
        code: "RATE_LIMITED",
        error: "Too many attempts. Try again in a few minutes.",
      });
    }

    const source = parseCheckoutSurface(read.body.source);
    const result = await startProPreview(userId, { source });
    if (result.ok) {
      trackServer(
        "pro_preview_started",
        { source },
        await userEventOptions(userId, `pro-preview:${userId}`),
      );
    }
    return answer(result);
  } catch (error) {
    logError(error as Error, { action: "pro-preview.start" });
    return answer({
      ok: false,
      code: "FAILED",
      error: "The Pro preview didn't start. Try again in a moment.",
    });
  }
}

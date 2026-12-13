import type { ProPreviewResponse } from "@/lib/pro-preview-client";
import { jsonResponse } from "@/lib/widget-routes/server";

/**
 * Started the free, no-card Pro preview (lib/pro-preview.ts) until 13 Dec
 * 2026. No new one starts now: "Try Pro free" starts Pro's free trial
 * through Polar's checkout (components/billing/pro-preview-button.tsx,
 * POST /api/subscription/checkout with `trial: true`). A page loaded before
 * that, or anything else, gets 503 UNAVAILABLE here and nothing is written.
 * The previews already running keep working until they end.
 */
export function POST() {
  const answer: ProPreviewResponse = {
    ok: false,
    code: "UNAVAILABLE",
    error:
      "The Pro preview has been replaced by a free trial. Reload the page and press Try Pro free again.",
  };
  return jsonResponse(answer, 503);
}

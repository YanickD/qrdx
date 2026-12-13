// The browser side of "Try Pro free". Since 13 Dec 2026 it starts Pro's
// free trial through Polar's checkout (actions/checkout.ts, `trial: true`)
// by the call the upgrade buttons make (lib/widget-routes/client.ts
// startCheckout). The no-card Pro preview it used to start
// (lib/pro-preview.ts) takes no new starts: POST /api/pro-preview refuses
// them, and only its answers' types stay here. Client-safe.

import type { CheckoutResult } from "@/types/action-results";

/** Why a preview couldn't start for this person (lib/pro-preview.ts). */
export type ProPreviewRefusal = "ALREADY_USED" | "NOT_ELIGIBLE" | "UNAVAILABLE";

/** What a preview start answered (lib/pro-preview.ts). */
export type StartProPreviewResult =
  | { ok: true; endsAt: string }
  | { ok: false; code: ProPreviewRefusal; error: string };

/** Every answer of POST /api/pro-preview (app/api/pro-preview/route.ts). */
export type ProPreviewResponse =
  | StartProPreviewResult
  | {
      ok: false;
      code: "SIGN_IN" | "FORBIDDEN" | "INVALID" | "RATE_LIMITED" | "FAILED";
      error: string;
    };

export type ProPreviewErrorCode = Extract<
  ProPreviewResponse,
  { ok: false }
>["code"];

type TrialRefusal = NonNullable<
  Extract<CheckoutResult, { error: string }>["reason"]
>;

/**
 * The words for a trial checkout the server refused (nav.proPreview.errors):
 * trial_used is "already used" (a trial, a Pro preview or a subscription
 * before, or Polar recognised the customer), subscribed is someone already
 * paying.
 */
export function trialErrorKey(
  reason: TrialRefusal | undefined,
):
  | "alreadyUsed"
  | "notEligible"
  | "unavailable"
  | "signIn"
  | "rateLimited"
  | "failed" {
  switch (reason) {
    case "trial_used":
      return "alreadyUsed";
    case "subscribed":
      return "notEligible";
    case "unavailable":
      return "unavailable";
    case "sign_in":
      return "signIn";
    case "rate_limited":
      return "rateLimited";
    default:
      return "failed";
  }
}

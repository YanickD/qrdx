// The browser side of "Try Pro free". It is one of two things, by where it
// is pressed (components/billing/pro-preview-offer.ts):
//
// - where a Free workspace's dynamic-code limit stopped someone (owner
//   decision, 17 Dec 2026): the free, no-card Pro preview
//   (lib/pro-preview.ts), started by POST /api/pro-preview. Plain fetch, no
//   server actions, so any page on this origin can offer it;
// - everywhere else (since 13 Dec 2026): Pro's free trial through Polar's
//   checkout (actions/checkout.ts, `trial: true`), by the call the upgrade
//   buttons make (lib/widget-routes/client.ts startCheckout).
//
// Client-safe.

import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import type { CheckoutResult } from "@/types/action-results";

/**
 * Why a preview can't start for this person (lib/pro-preview.ts):
 * NOT_AT_LIMIT is someone eligible who isn't at a dynamic-code limit their
 * plan lifts, the only place a preview starts.
 */
export type ProPreviewRefusal =
  | "ALREADY_USED"
  | "NOT_ELIGIBLE"
  | "NOT_AT_LIMIT"
  | "UNAVAILABLE";

/** What startProPreview in lib/pro-preview.ts returns. */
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

export const PRO_PREVIEW_ROUTE = "/api/pro-preview";

const isResponse = (value: unknown): value is ProPreviewResponse => {
  if (typeof value !== "object" || value === null) return false;
  const answer = value as Record<string, unknown>;
  return answer.ok === true
    ? typeof answer.endsAt === "string"
    : answer.ok === false && typeof answer.code === "string";
};

/**
 * Starts the signed-in person's Pro preview from `source` (the button or
 * page). A network failure or an answer that isn't one (a proxy's error
 * page) comes back as FAILED.
 */
export async function requestProPreview(
  source: KnownCheckoutSurface,
): Promise<ProPreviewResponse> {
  try {
    const response = await fetch(PRO_PREVIEW_ROUTE, {
      method: "POST",
      body: JSON.stringify({ source }),
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
    const body: unknown = await response.json().catch(() => null);
    if (isResponse(body)) return body;
  } catch {
    // Offline or the request was cut off: FAILED below.
  }
  return { ok: false, code: "FAILED", error: "The Pro preview didn't start." };
}

/** The words for a preview's refusal (nav.proPreview.preview.errors). */
export function proPreviewErrorKey(
  code: ProPreviewErrorCode,
):
  | "alreadyUsed"
  | "notEligible"
  | "notAtLimit"
  | "unavailable"
  | "signIn"
  | "rateLimited"
  | "failed" {
  switch (code) {
    case "ALREADY_USED":
      return "alreadyUsed";
    case "NOT_ELIGIBLE":
      return "notEligible";
    case "NOT_AT_LIMIT":
      return "notAtLimit";
    case "UNAVAILABLE":
      return "unavailable";
    case "SIGN_IN":
      return "signIn";
    case "RATE_LIMITED":
      return "rateLimited";
    default:
      return "failed";
  }
}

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

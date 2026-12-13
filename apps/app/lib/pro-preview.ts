import "server-only";

import { isMissingProPreviewTable } from "@repo/auth/pro-preview";
import { database as db, proPreview, subscription } from "@repo/database";
import { eq } from "drizzle-orm";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import type { ProPreviewSummary } from "@/types/subscription";

// The Pro preview (owner decision, 29 Nov 2026): a free, no-card taste of
// Pro for PRO_PREVIEW_DAYS (packages/config/limits.ts). It wasn't a Polar
// trial: no checkout, no card, nothing is ever charged. Since 13 Dec 2026
// no new one starts (POST /api/pro-preview refuses): "Try Pro free" starts
// Pro's free trial through Polar's checkout instead (actions/checkout.ts),
// and this file's reads decide who may have that trial too: someone with
// no subscription row (any status) and no preview row.
//
// The previews already running keep working until ends_at. While one runs
// its person's own plan counts as Pro for limits and features, and so do
// the workspaces they own or pay for (lib/plans.ts getPlan,
// packages/auth/pro-preview.ts). AI art images and AI chat requests stay at
// Free's allowance (getPaidPlanForScope, lib/plans.ts). When it ends every
// code keeps redirecting, and, like a Pro subscription ending, the end
// counts as a move to Free: from the freeze's effective date, codes over
// Free's limit are frozen until the workspace upgrades or chooses which to
// keep (lib/freeze; the settings state and the ending email say so). There
// is no expiry job: the row simply stops counting after ends_at. Buying Pro
// works as before; the paid plan always wins.
//
// Only where this deployment sells Pro (lib/checkout-availability.ts).

export type ProPreviewState =
  /** Never had a subscription or a preview: may start Pro's free trial */
  | { status: "eligible" }
  /** Running until `endsAt` */
  | { status: "active"; startedAt: Date; endsAt: Date }
  /** Had one; it's over (once per person) */
  | { status: "ended"; startedAt: Date; endsAt: Date }
  /** Has, or had, a subscription */
  | { status: "subscribed" }
  /** Not offered here (Pro isn't sold, or the table isn't there yet) */
  | { status: "unavailable" };

/** The state from what was read. Pure. */
export function proPreviewStatus({
  preview,
  hadSubscription,
  sellsPro,
  now,
}: {
  preview: { startedAt: Date; endsAt: Date } | null;
  hadSubscription: boolean;
  sellsPro: boolean;
  now: Date;
}): ProPreviewState {
  if (preview) {
    return {
      status: preview.endsAt > now ? "active" : "ended",
      startedAt: preview.startedAt,
      endsAt: preview.endsAt,
    };
  }
  if (hadSubscription) return { status: "subscribed" };
  return sellsPro ? { status: "eligible" } : { status: "unavailable" };
}

/** A person's Pro preview: eligible, running, used, or not for them. */
export async function getProPreviewState(
  userId: string,
  now: Date = new Date(),
): Promise<ProPreviewState> {
  try {
    const [[preview], [paid]] = await Promise.all([
      db
        .select({
          startedAt: proPreview.startedAt,
          endsAt: proPreview.endsAt,
        })
        .from(proPreview)
        .where(eq(proPreview.userId, userId))
        .limit(1),
      // Any subscription row, whatever its status: a past customer doesn't
      // get a preview.
      db
        .select({ id: subscription.id })
        .from(subscription)
        .where(eq(subscription.userId, userId))
        .limit(1),
    ]);
    return proPreviewStatus({
      preview: preview ?? null,
      hadSubscription: Boolean(paid),
      sellsPro: getCheckoutOpen().pro,
      now,
    });
  } catch (error) {
    // packages/auth/pro-preview.ts logs the missing table once.
    if (isMissingProPreviewTable(error)) return { status: "unavailable" };
    throw error;
  }
}

/** What the browser needs (ShellLimits, GET /api/subscription). */
export function summarizeProPreview(state: ProPreviewState): ProPreviewSummary {
  return {
    eligible: state.status === "eligible",
    endsAt: state.status === "active" ? state.endsAt.toISOString() : null,
  };
}

/** The summary for a person; not eligible when it can't be read. */
export async function getProPreviewSummary(
  userId: string,
): Promise<ProPreviewSummary> {
  return summarizeProPreview(await getProPreviewState(userId));
}

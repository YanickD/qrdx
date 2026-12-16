"use client";

import type { ComponentProps } from "react";
import { useSubscription } from "@/lib/hooks/use-subscription";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import { useGateCheckout } from "./checkout-buttons";
import { ProPreviewButton } from "./pro-preview-button";
import { offersProPreview } from "./pro-preview-offer";

/**
 * Whether to offer the no-card Pro preview where the server has just
 * refused one more dynamic code (LIMIT_REACHED) and there is no limit card
 * to ask (components/limits/limit-card.tsx has the plan's caps; the editor
 * and the code builder don't). By the Get Pro dialog's rule for who
 * (components/get-pro-dialog.tsx): the dialog would show checkout, the
 * person may start one, and their plan is the one behind the gate, read
 * again from GET /api/subscription when this mounts, as the dialog does.
 * Dynamic codes aren't an AI allowance, so a preview lifts them. Mount it
 * only at that refusal: POST /api/pro-preview checks again that a
 * workspace they pay for is at its limit, and refuses otherwise.
 */
export function useWallPreviewOffer(): boolean {
  const shellCanUpgrade = useGetProDialogStore(
    (state) => state.shellCanUpgrade,
  );
  const { buttons, canLift } = useGateCheckout({
    open: true,
    plan: "pro",
    payer: "workspace",
    shellCanUpgrade,
  });
  const { subscriptionStatus } = useSubscription();
  return (
    buttons &&
    offersProPreview({
      preview: subscriptionStatus?.proPreview,
      canLift,
      plan: "pro",
    })
  );
}

/**
 * "Try Pro free" as the no-card preview, at its own width with the note
 * under it, for someone useWallPreviewOffer says may have it; nothing for
 * anyone else. `onStarted`: the limit no longer applies.
 */
export function WallPreviewOffer({
  onStarted,
  source = "inline_limit",
  className = "items-start pt-1",
}: Pick<ComponentProps<typeof ProPreviewButton>, "onStarted" | "className"> & {
  source?: ComponentProps<typeof ProPreviewButton>["source"];
}) {
  const offered = useWallPreviewOffer();
  if (!offered) return null;
  return (
    <ProPreviewButton
      className={className}
      offer="preview"
      onStarted={onStarted}
      source={source}
    />
  );
}

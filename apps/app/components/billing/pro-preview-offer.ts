// Where "Try Pro free" (Pro's free trial, ./pro-preview-button.tsx) is
// offered, by the Pro preview's eligibility (lib/pro-preview.ts). Pure and
// client-safe, so the rule is tested without a browser.

import type { ProPreviewSummary } from "@/types/subscription";

/**
 * Whether to offer Pro's free trial at a gate: the person may start one
 * (ProPreviewSummary.eligible), their plan is the one that lifts the gate
 * (`canLift`: their own workspace, or one they own or pay for), and Pro is
 * the plan the gate needs. AI allowances never: a trial leaves them at
 * Free's until it's paid (lib/plans.ts getAiPlan).
 */
export function offersProPreview({
  preview,
  canLift,
  plan,
  ai = false,
}: {
  preview: ProPreviewSummary | null | undefined;
  canLift: boolean;
  /** The plan that lifts the gate */
  plan: string | null | undefined;
  /** The gate is an AI allowance (AI art images, AI chat requests) */
  ai?: boolean;
}): boolean {
  return preview?.eligible === true && canLift && plan === "pro" && !ai;
}

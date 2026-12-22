"use client";

import { adsValueOf, trackAdsConversion } from "@repo/analytics";
import { useEffect } from "react";
import type { SuccessConversion } from "./_lib/outcome";

/**
 * Records this checkout's Google Ads conversion: a trial started, or a
 * purchase with what it charges. Sent only with the visitor's Marketing
 * consent (@repo/analytics google-tag.ts); the transaction id keeps a reload
 * from counting twice.
 */
export function AdsConversion({
  conversion,
}: {
  conversion: SuccessConversion;
}) {
  const { kind, transactionId } = conversion;
  const amount = conversion.kind === "purchase" ? conversion.amount : undefined;
  const currency =
    conversion.kind === "purchase" ? conversion.currency : undefined;

  useEffect(() => {
    if (kind === "trial") {
      trackAdsConversion("trial", { transactionId });
      return;
    }
    const value =
      amount !== undefined && currency ? adsValueOf(amount, currency) : null;
    trackAdsConversion("purchase", { transactionId, ...value });
  }, [kind, transactionId, amount, currency]);

  return null;
}

"use client";

import { useConsent, useHasConsentPolicy } from "@c15t/nextjs";
import { Analytics, type GetAnalyticsPlan } from "../analytics";
import { FeaturebaseGate } from "../featurebase-gate";

/**
 * QRdx's own third-party tools. Analytics: Umami (cookieless) always runs,
 * PostHog and Google Analytics only with the "Analytics" choice, which they
 * follow live (see ../posthog.ts, ../google-tag.ts); Google Ads conversion
 * measurement only with "Marketing". Featurebase loads in production after "Functionality" is
 * allowed, on the pages the app picks (featurebaseOn, ../featurebase-gate.tsx).
 * Revoking a category reloads the page (c15t default), so a tool that
 * already ran stops there.
 */
export function ConsentScripts({
  getPlan,
  featurebaseOn,
}: {
  getPlan?: GetAnalyticsPlan;
  /** The pages that show Featurebase (default: every page). */
  featurebaseOn?: (pathname: string) => boolean;
}) {
  const ready = useHasConsentPolicy();
  const measurement = useConsent("measurement");
  const functionality = useConsent("functionality");
  const marketing = useConsent("marketing");
  return (
    <>
      {/* null until the stored choice is known, so PostHog and Google wait for it. */}
      <Analytics
        getPlan={getPlan}
        marketing={ready ? marketing : null}
        measurement={ready ? measurement : null}
      />
      <FeaturebaseGate allowed={functionality} on={featurebaseOn} />
    </>
  );
}

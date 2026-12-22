import { onValidationError } from "@repo/next-config/env-errors";
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// The browser-side tools' public ids. NEXT_PUBLIC_ values are inlined into
// client bundles, so these are read through the literal process.env reads
// below. Each one is optional: without it, only its own tool stays off.
export const keys = () =>
  createEnv({
    client: {
      // PostHog product analytics, after the visitor's "Analytics" consent
      // (posthog.ts). Server events read it too (apps/app/lib/analytics/server.ts).
      NEXT_PUBLIC_POSTHOG_KEY: z.string().min(1).optional(),
      // Umami web analytics (cookieless). Off without the website id.
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: z.string().min(1).optional(),
      NEXT_PUBLIC_UMAMI_SCRIPT_URL: z.url().optional(),
      // Featurebase feedback widget, after the "Functionality" consent
      NEXT_PUBLIC_FEATUREBASE_APP_ID: z.string().min(1).optional(),
      // Google Analytics 4 (G-…), after the "Analytics" consent, and Google
      // Ads conversion measurement (AW-… and one label per conversion
      // action), after "Marketing" (google-tag.ts). Each conversion without
      // a label isn't sent.
      NEXT_PUBLIC_GA_MEASUREMENT_ID: z
        .string()
        .regex(/^G-[A-Z0-9]+$/)
        .optional(),
      NEXT_PUBLIC_GOOGLE_ADS_ID: z
        .string()
        .regex(/^AW-\d+$/)
        .optional(),
      NEXT_PUBLIC_GOOGLE_ADS_SIGN_UP_LABEL: z.string().min(1).optional(),
      NEXT_PUBLIC_GOOGLE_ADS_CHECKOUT_LABEL: z.string().min(1).optional(),
      NEXT_PUBLIC_GOOGLE_ADS_TRIAL_LABEL: z.string().min(1).optional(),
      NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL: z.string().min(1).optional(),
    },
    runtimeEnv: {
      NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
      NEXT_PUBLIC_UMAMI_SCRIPT_URL: process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL,
      NEXT_PUBLIC_FEATUREBASE_APP_ID:
        process.env.NEXT_PUBLIC_FEATUREBASE_APP_ID,
      NEXT_PUBLIC_GA_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
      NEXT_PUBLIC_GOOGLE_ADS_ID: process.env.NEXT_PUBLIC_GOOGLE_ADS_ID,
      NEXT_PUBLIC_GOOGLE_ADS_SIGN_UP_LABEL:
        process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGN_UP_LABEL,
      NEXT_PUBLIC_GOOGLE_ADS_CHECKOUT_LABEL:
        process.env.NEXT_PUBLIC_GOOGLE_ADS_CHECKOUT_LABEL,
      NEXT_PUBLIC_GOOGLE_ADS_TRIAL_LABEL:
        process.env.NEXT_PUBLIC_GOOGLE_ADS_TRIAL_LABEL,
      NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL:
        process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL,
    },
    emptyStringAsUndefined: true,
    onValidationError,
  });

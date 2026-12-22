/**
 * QRdx's one analytics layer: a typed event catalogue (events.ts) and
 * `track()`, which fans out to Umami (cookieless) and PostHog (with
 * consent); Google Ads conversions go through `trackAdsConversion()`
 * (google-tag.ts, with Marketing consent). Server events: the app's apps/app/lib/analytics/server.ts.
 * Mounting: analytics.tsx, rendered by the consent manager
 * (consent/consent-manager.tsx).
 */
export type {
  AuthPrompt,
  AuthPromptKind,
  AuthPromptReason,
} from "./auth-prompt";
export type {
  AnalyticsEventName,
  AnalyticsEvents,
  QrSource,
  SignInMethod,
} from "./events";
export type { AdsConversion, AdsConversionDetails } from "./google-tag";
export { adsValueOf, trackAdsConversion } from "./google-tag";
export {
  resetAnalytics,
  track,
  trackOncePerPageview,
  trackPageview,
} from "./track";

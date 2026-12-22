import { debugLog, isAnalyticsRuntime } from "./config";
import { keys } from "./keys";
import {
  hasPrivacySignal,
  isUntrackedAnalyticsPath,
  safeTitle,
  sanitizeUrl,
} from "./privacy";

/**
 * Google's tag (gtag.js) for two things, each behind its own consent:
 *
 * - Google Analytics 4, with the visitor's "Analytics" (measurement) choice:
 *   page views only, sent by hand with the same cleaned URLs PostHog gets.
 * - Google Ads conversion measurement, with "Marketing": which ad clicks led
 *   to a sign-up, a checkout, a trial or a purchase. Never ad personalisation
 *   (remarketing): `ad_personalization` stays denied whatever the choice, and
 *   it stays off when the browser sends Do Not Track or Global Privacy Control.
 *
 * Nothing loads and nothing goes to Google until one of the two is allowed
 * (Consent Mode v2, "basic"): before that, conversions wait in memory and are
 * dropped if Marketing is declined. Revoking a category reloads the page (c15t)
 * and the consent manager deletes Google's cookies (consent/config.ts).
 *
 * Off unless the deployment sets NEXT_PUBLIC_GA_MEASUREMENT_ID or
 * NEXT_PUBLIC_GOOGLE_ADS_ID (and a label per conversion), so self-hosted
 * copies never send anything to QRdx's accounts.
 */

/** The Google Ads conversion actions QRdx records. */
export type AdsConversion = "sign_up" | "checkout" | "trial" | "purchase";

export interface AdsConversionDetails {
  /** In major units (9.99), with `currency` */
  value?: number;
  /** ISO 4217, upper case ("USD") */
  currency?: string;
  /** Google Ads counts one conversion per id (a checkout or subscription id) */
  transactionId?: string;
}

interface GoogleTagConfig {
  measurementId: string | null;
  adsId: string | null;
  labels: Partial<Record<AdsConversion, string>>;
}

type ConsentState = boolean | null;
type GtagArgs = [string, ...unknown[]];

export const GTAG_SCRIPT_URL = "https://www.googletagmanager.com/gtag/js";

/**
 * The ad-click and campaign parameters Google reads from the landing URL.
 * They're kept from the page the visit started on, because consent may come
 * after a client-side navigation has dropped them from the address bar.
 */
const LANDING_PARAMS = [
  "gclid",
  "gbraid",
  "wbraid",
  "gclsrc",
  "gad_source",
  "gad_campaignid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
];
const MAX_WAITING = 20;
/** Google's ids are short and plain; anything else stays unsent. */
const SAFE_PARAM = /^[\w.~-]{1,200}$/;

let measurement: ConsentState = null;
let marketing: ConsentState = null;
let loaded = false;
let analyticsOn = false;
let adsOn = false;
let landing: URLSearchParams | null = null;
/** Whether GA4 got this load's first page view (with the landing parameters and referrer). */
let firstPageSent = false;
/** The path GA4 last got a page view for. */
let lastPagePath: string | null = null;
let waiting: { name: AdsConversion; details: AdsConversionDetails }[] = [];

export function getGoogleTagConfig(): GoogleTagConfig | null {
  const env = keys();
  const measurementId = env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? null;
  const adsId = env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? null;
  if (!(measurementId || adsId)) return null;
  return {
    measurementId,
    adsId,
    labels: {
      sign_up: env.NEXT_PUBLIC_GOOGLE_ADS_SIGN_UP_LABEL,
      checkout: env.NEXT_PUBLIC_GOOGLE_ADS_CHECKOUT_LABEL,
      trial: env.NEXT_PUBLIC_GOOGLE_ADS_TRIAL_LABEL,
      purchase: env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL,
    },
  };
}

/** Remembers the landing page's ad-click parameters (first call wins). */
function rememberLanding() {
  if (landing || typeof window === "undefined") return;
  landing = new URLSearchParams();
  const current = new URLSearchParams(window.location.search);
  for (const key of LANDING_PARAMS) {
    const value = current.get(key);
    if (value && SAFE_PARAM.test(value)) landing.set(key, value);
  }
}

/**
 * The page's address for Google: origin and path without secrets (as
 * privacy.ts cleans it for PostHog), plus, when asked, the landing page's
 * ad-click and campaign parameters.
 */
export function googlePageLocation(withLanding: boolean): string {
  const url = new URL(sanitizeUrl(window.location.href));
  if (withLanding && landing) {
    for (const [key, value] of landing) {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function gtag(..._args: GtagArgs) {
  const w = window as Window & { dataLayer?: unknown[] };
  w.dataLayer = w.dataLayer ?? [];
  // gtag.js only reads Arguments objects from the dataLayer, not arrays.
  // biome-ignore lint/complexity/noArguments: see above.
  w.dataLayer.push(arguments);
}

const granted = (on: boolean) => (on ? "granted" : "denied");

/** Loads gtag.js once, with every Consent Mode signal denied until updated. */
function load(firstId: string) {
  if (loaded) return;
  loaded = true;
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  gtag("set", "ads_data_redaction", true);
  gtag("js", new Date());
  const script = document.createElement("script");
  script.async = true;
  script.src = `${GTAG_SCRIPT_URL}?id=${encodeURIComponent(firstId)}`;
  document.head.appendChild(script);
}

function sendPageview(config: GoogleTagConfig) {
  if (!(analyticsOn && config.measurementId)) return;
  const path = window.location.pathname;
  if (path === lastPagePath || isUntrackedAnalyticsPath(path)) return;
  lastPagePath = path;
  const first = !firstPageSent;
  firstPageSent = true;
  const page = {
    page_location: googlePageLocation(first),
    page_title: safeTitle(path, document.title),
  };
  // Later events (engagement time) carry this page, not the raw address.
  gtag("set", page);
  gtag("event", "page_view", {
    send_to: config.measurementId,
    ...page,
    ...(first && document.referrer
      ? { page_referrer: sanitizeUrl(document.referrer) }
      : {}),
  });
  debugLog("google", "page_view", page.page_location);
}

function sendConversion(
  config: GoogleTagConfig,
  name: AdsConversion,
  details: AdsConversionDetails
) {
  const label = config.labels[name];
  if (!(config.adsId && label)) return;
  gtag("event", "conversion", {
    send_to: `${config.adsId}/${label}`,
    ...(details.value !== undefined && details.currency
      ? { value: details.value, currency: details.currency }
      : {}),
    ...(details.transactionId ? { transaction_id: details.transactionId } : {}),
  });
  debugLog("google", "conversion", name, details);
}

/** Starts whatever the current choices allow. */
function apply() {
  const config = getGoogleTagConfig();
  if (!(config && isAnalyticsRuntime())) {
    waiting = [];
    return;
  }
  const analytics = measurement === true && Boolean(config.measurementId);
  const ads =
    marketing === true && Boolean(config.adsId) && !hasPrivacySignal();
  if (marketing === false || (marketing === true && !ads)) waiting = [];
  if (!(analytics || ads)) return;

  rememberLanding();
  load((analytics ? config.measurementId : config.adsId) as string);
  gtag("consent", "update", {
    analytics_storage: granted(analytics),
    ad_storage: granted(ads),
    ad_user_data: granted(ads),
    ad_personalization: "denied",
  });
  if (analytics && !analyticsOn) {
    analyticsOn = true;
    gtag("config", config.measurementId, {
      send_page_view: false,
      page_location: googlePageLocation(true),
    });
    sendPageview(config);
  }
  if (ads && !adsOn) {
    adsOn = true;
    // The landing page's gclid lets Google tie later conversions to the click.
    gtag("config", config.adsId, {
      page_location: googlePageLocation(true),
      allow_ad_personalization_signals: false,
    });
    const calls = waiting;
    waiting = [];
    for (const call of calls) sendConversion(config, call.name, call.details);
  }
}

/** Called by the consent bridge with the visitor's two choices (null: not known yet). */
export function setGoogleConsent(next: {
  measurement: ConsentState;
  marketing: ConsentState;
}) {
  if (typeof window === "undefined") return;
  // Before anything loads: the landing URL may hold the ad click.
  rememberLanding();
  measurement = next.measurement;
  marketing = next.marketing;
  try {
    apply();
  } catch (error) {
    console.error("Google tag failed:", error);
  }
}

/** A page view for GA4 (App Router navigations), when Analytics is on. */
export function sendGooglePageview() {
  try {
    if (typeof window === "undefined") return;
    rememberLanding();
    const config = getGoogleTagConfig();
    if (config) sendPageview(config);
  } catch (error) {
    console.error("Google page view failed:", error);
  }
}

/**
 * Records a Google Ads conversion once Marketing is allowed: sent now, held
 * until the choice is known, or dropped when it's declined. Never throws.
 */
export function trackAdsConversion(
  name: AdsConversion,
  details: AdsConversionDetails = {}
) {
  try {
    if (typeof window === "undefined") return;
    if (isUntrackedAnalyticsPath(window.location.pathname)) return;
    const config = getGoogleTagConfig();
    if (!(config?.adsId && config.labels[name] && isAnalyticsRuntime())) {
      return;
    }
    if (adsOn) {
      sendConversion(config, name, details);
      return;
    }
    if (marketing === false) return;
    if (waiting.length < MAX_WAITING) waiting.push({ name, details });
  } catch (error) {
    console.error("Google Ads conversion failed:", name, error);
  }
}

/**
 * A price in a currency's minor units (500, "usd") as Google Ads takes it:
 * major units and an upper-case code (5, "USD"). Null for a code Intl
 * doesn't know.
 */
export function adsValueOf(
  amount: number,
  currency: string
): { value: number; currency: string } | null {
  const code = currency.toUpperCase();
  try {
    const digits =
      new Intl.NumberFormat("en", {
        style: "currency",
        currency: code,
      }).resolvedOptions().maximumFractionDigits ?? 2;
    return { value: amount / 10 ** digits, currency: code };
  } catch {
    return null;
  }
}

/** Test hook: forget all state between cases. */
export function __resetGoogleTagForTests() {
  measurement = null;
  marketing = null;
  loaded = false;
  analyticsOn = false;
  adsOn = false;
  landing = null;
  firstPageSent = false;
  lastPagePath = null;
  waiting = [];
}

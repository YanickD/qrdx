// Google's tag (@repo/analytics google-tag.ts): nothing loads before a
// consent choice, GA4 follows "Analytics", Google Ads conversions follow
// "Marketing" and never ask for ad personalisation, addresses are cleaned,
// and the landing page's ad click survives a client-side navigation. The
// browser is a stub: no script runs and nothing leaves the process.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const IDS = {
  NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-TEST123",
  NEXT_PUBLIC_GOOGLE_ADS_ID: "AW-111",
  NEXT_PUBLIC_GOOGLE_ADS_SIGN_UP_LABEL: "signupLabel",
  NEXT_PUBLIC_GOOGLE_ADS_CHECKOUT_LABEL: "checkoutLabel",
  NEXT_PUBLIC_GOOGLE_ADS_TRIAL_LABEL: "trialLabel",
  NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL: "purchaseLabel",
};

type Win = {
  location: {
    href: string;
    origin: string;
    hostname: string;
    pathname: string;
    search: string;
    protocol: string;
  };
  dataLayer?: IArguments[];
  localStorage: Storage;
  sessionStorage: Storage;
};

function locationOf(path: string) {
  const url = new URL(path, "http://localhost:3000");
  return {
    href: url.href,
    origin: url.origin,
    hostname: url.hostname,
    pathname: url.pathname,
    search: url.search,
    protocol: url.protocol,
  };
}

function installBrowser({
  path = "/playground",
  gpc = false,
  referrer = "",
}: {
  path?: string;
  gpc?: boolean;
  referrer?: string;
} = {}) {
  const store = new Map<string, string>([["qrdx:analytics-debug", "1"]]);
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, String(value)),
    removeItem: (key: string) => store.delete(key),
  } as unknown as Storage;
  const win: Win = {
    location: locationOf(path),
    localStorage: storage,
    sessionStorage: storage,
  };
  const scripts: { src: string; async: boolean }[] = [];
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    cookie: "",
    referrer,
    title: "QR code generator",
    createElement: () => ({ src: "", async: false }),
    head: {
      appendChild: (node: { src: string; async: boolean }) => {
        scripts.push(node);
      },
    },
  });
  vi.stubGlobal("navigator", {
    doNotTrack: null,
    globalPrivacyControl: gpc,
  });
  /** What the page pushed to gtag, as plain arrays. */
  const commands = () =>
    (win.dataLayer ?? []).map((entry) => Array.from(entry) as unknown[]);
  const navigate = (next: string) => {
    win.location = locationOf(next);
  };
  return { win, scripts, commands, navigate };
}

async function load(env: Record<string, string | undefined> = IDS) {
  vi.resetModules();
  for (const key of Object.keys(IDS)) vi.stubEnv(key, undefined as never);
  for (const [key, value] of Object.entries(env)) {
    vi.stubEnv(key, value as string);
  }
  // Registers the app's untracked pages, as the app does before tracking.
  await import("@/lib/analytics/privacy");
  return import("@repo/analytics/google-tag");
}

const conversions = (commands: unknown[][]) =>
  commands.filter((c) => c[0] === "event" && c[1] === "conversion");
const pageviews = (commands: unknown[][]) =>
  commands.filter((c) => c[0] === "event" && c[1] === "page_view");
const configs = (commands: unknown[][]) =>
  commands.filter((c) => c[0] === "config");

beforeEach(() => {
  vi.spyOn(console, "debug").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("before a choice", () => {
  it("loads nothing and sends nothing", async () => {
    const browser = installBrowser();
    const g = await load();
    g.setGoogleConsent({ measurement: null, marketing: null });
    g.trackAdsConversion("sign_up");
    g.sendGooglePageview();
    expect(browser.scripts).toEqual([]);
    expect(browser.commands()).toEqual([]);
  });

  it("loads nothing when the deployment has no Google ids", async () => {
    const browser = installBrowser();
    const g = await load({});
    expect(g.getGoogleTagConfig()).toBeNull();
    g.setGoogleConsent({ measurement: true, marketing: true });
    g.trackAdsConversion("purchase", { value: 5, currency: "USD" });
    expect(browser.scripts).toEqual([]);
    expect(browser.commands()).toEqual([]);
  });

  it("loads nothing when both are declined", async () => {
    const browser = installBrowser();
    const g = await load();
    g.trackAdsConversion("sign_up");
    g.setGoogleConsent({ measurement: false, marketing: false });
    expect(browser.scripts).toEqual([]);
    expect(conversions(browser.commands())).toEqual([]);
  });
});

describe("Analytics only", () => {
  it("loads GA4 with every signal denied first, then analytics only", async () => {
    const browser = installBrowser({
      path: "/playground?url=https%3A%2F%2Fsecret.example&utm_source=newsletter",
      referrer: "https://www.google.com/search?q=private+words",
    });
    const g = await load();
    g.setGoogleConsent({ measurement: true, marketing: false });

    expect(browser.scripts).toEqual([
      {
        src: "https://www.googletagmanager.com/gtag/js?id=G-TEST123",
        async: true,
      },
    ]);
    const commands = browser.commands();
    expect(commands[0]).toEqual([
      "consent",
      "default",
      {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "denied",
      },
    ]);
    expect(commands).toContainEqual([
      "consent",
      "update",
      {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      },
    ]);
    expect(configs(commands)).toEqual([
      [
        "config",
        "G-TEST123",
        {
          send_page_view: false,
          page_location:
            "http://localhost:3000/playground?utm_source=newsletter",
        },
      ],
    ]);
    // One page view, with the cleaned address and only the referrer's path.
    expect(pageviews(commands)).toEqual([
      [
        "event",
        "page_view",
        {
          send_to: "G-TEST123",
          page_location:
            "http://localhost:3000/playground?utm_source=newsletter",
          page_title: "",
          page_referrer: "https://www.google.com/search",
        },
      ],
    ]);
  });

  it("sends a page view per navigation, but none on untracked pages", async () => {
    const browser = installBrowser({ path: "/pricing" });
    const g = await load();
    g.setGoogleConsent({ measurement: true, marketing: false });
    browser.navigate("/scan");
    g.sendGooglePageview();
    browser.navigate("/ai");
    g.sendGooglePageview();
    g.sendGooglePageview();
    const sent = pageviews(browser.commands()).map(
      (c) => (c[2] as { page_location: string }).page_location,
    );
    expect(sent).toEqual([
      "http://localhost:3000/pricing",
      "http://localhost:3000/ai",
    ]);
  });

  it("drops Google Ads conversions", async () => {
    const browser = installBrowser();
    const g = await load();
    g.trackAdsConversion("sign_up");
    g.setGoogleConsent({ measurement: true, marketing: false });
    g.trackAdsConversion("checkout");
    expect(conversions(browser.commands())).toEqual([]);
    expect(configs(browser.commands()).map((c) => c[1])).toEqual(["G-TEST123"]);
  });
});

describe("Marketing", () => {
  it("sends the conversions that waited, never asking for ad personalisation", async () => {
    const browser = installBrowser();
    const g = await load();
    g.setGoogleConsent({ measurement: null, marketing: null });
    g.trackAdsConversion("sign_up");
    g.trackAdsConversion("checkout");
    expect(browser.scripts).toEqual([]);

    g.setGoogleConsent({ measurement: false, marketing: true });
    const commands = browser.commands();
    expect(browser.scripts[0]?.src).toBe(
      "https://www.googletagmanager.com/gtag/js?id=AW-111",
    );
    expect(commands).toContainEqual([
      "consent",
      "update",
      {
        analytics_storage: "denied",
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "denied",
      },
    ]);
    expect(conversions(commands)).toEqual([
      ["event", "conversion", { send_to: "AW-111/signupLabel" }],
      ["event", "conversion", { send_to: "AW-111/checkoutLabel" }],
    ]);
    expect(pageviews(commands)).toEqual([]);
  });

  it("keeps the landing page's ad click after a client-side navigation", async () => {
    const browser = installBrowser({
      path: "/?gclid=Cj0KCQ_abc-123&gad_source=1&token=secret",
    });
    const g = await load();
    g.setGoogleConsent({ measurement: null, marketing: null });
    browser.navigate("/pricing");
    g.setGoogleConsent({ measurement: true, marketing: true });

    const ads = configs(browser.commands()).find((c) => c[1] === "AW-111");
    expect(ads?.[2]).toEqual({
      page_location:
        "http://localhost:3000/pricing?gclid=Cj0KCQ_abc-123&gad_source=1",
      allow_ad_personalization_signals: false,
    });
    const [first] = pageviews(browser.commands());
    expect(first?.[2]).toMatchObject({
      page_location:
        "http://localhost:3000/pricing?gclid=Cj0KCQ_abc-123&gad_source=1",
    });
  });

  it("sends a purchase with its value, currency and transaction id", async () => {
    const browser = installBrowser({ path: "/success" });
    const g = await load();
    g.setGoogleConsent({ measurement: false, marketing: true });
    g.trackAdsConversion("purchase", {
      ...g.adsValueOf(1200, "eur"),
      transactionId: "checkout-1",
    });
    expect(conversions(browser.commands())).toEqual([
      [
        "event",
        "conversion",
        {
          send_to: "AW-111/purchaseLabel",
          value: 12,
          currency: "EUR",
          transaction_id: "checkout-1",
        },
      ],
    ]);
  });

  it("drops the waiting conversions when Marketing is declined", async () => {
    const browser = installBrowser();
    const g = await load();
    g.trackAdsConversion("sign_up");
    g.setGoogleConsent({ measurement: true, marketing: false });
    g.setGoogleConsent({ measurement: true, marketing: true });
    expect(conversions(browser.commands())).toEqual([]);
  });

  it("stays off under Global Privacy Control", async () => {
    const browser = installBrowser({ gpc: true });
    const g = await load();
    g.trackAdsConversion("sign_up");
    g.setGoogleConsent({ measurement: false, marketing: true });
    expect(browser.scripts).toEqual([]);
    expect(conversions(browser.commands())).toEqual([]);
  });

  it("skips conversions without a label, and on untracked pages", async () => {
    const browser = installBrowser({ path: "/scan" });
    const g = await load({ ...IDS, NEXT_PUBLIC_GOOGLE_ADS_TRIAL_LABEL: "" });
    g.setGoogleConsent({ measurement: false, marketing: true });
    g.trackAdsConversion("sign_up");
    browser.navigate("/success");
    g.trackAdsConversion("trial", { transactionId: "checkout-2" });
    expect(conversions(browser.commands())).toEqual([]);
  });
});

describe("adsValueOf", () => {
  it("turns minor units into the currency's major units", async () => {
    installBrowser();
    const g = await load();
    expect(g.adsValueOf(500, "usd")).toEqual({ value: 5, currency: "USD" });
    expect(g.adsValueOf(1000, "jpy")).toEqual({ value: 1000, currency: "JPY" });
    expect(g.adsValueOf(500, "not-a-currency")).toBeNull();
  });
});

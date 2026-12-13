// What the dashboard shows instead of locked scans (lib/freeze, Free's
// window): a frozen code's Analytics tab keeps its total and last scan, and
// puts the upgrade gate (components/limits/upgrade-gate.tsx) over a faded
// sample of the tab, with the upgrade for the roles that can take it;
// history older than Free's window reads "Scans older than 6 months:
// upgrade to view", and the time and precise-location sections say "Last 6
// months" like the range button. Server-rendered with the English catalog;
// nothing is fetched.
import { Writable } from "node:stream";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

vi.mock(
  "@/lib/i18n/app-locale",
  async () => (await import("../support/intl")).appLocale,
);
vi.mock(
  "next-intl/server",
  async () => (await import("../support/intl")).intlServer,
);
vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
// The precise-locations section: a Pro workspace whose code asked nobody yet.
vi.mock("@/lib/scope", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/scope")>()),
  getActiveScope: async () => ({ userId: "u_1", organizationId: "org_1" }),
}));
vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getPlanForScope: async () => "pro",
}));
vi.mock("@/lib/scans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/scans")>()),
  getPreciseLocations: async () => ({ asked: 0, shared: 0, points: [] }),
}));
// The figures load as their own chunks (next/dynamic); the name is enough here.
vi.mock("@repo/design-system/components/hairline/hairline", () => ({
  HairlineFigure: ({ figure }: { figure: string }) => (
    <span data-figure={figure} />
  ),
}));

const { AnalyticsLock } = await import(
  "@/app/(app)/dashboard/codes/[id]/_components/analytics-lock"
);
const { OlderScansLock } = await import(
  "@/app/(app)/dashboard/codes/[id]/_components/analytics-tab"
);
const { TimeCard } = await import(
  "@/app/(app)/dashboard/codes/[id]/_components/analytics-extra"
);
const { PreciseLocationsCard } = await import(
  "@/app/(app)/dashboard/codes/[id]/_components/precise-locations-card"
);
const { scanLabels } = await import("@/app/(app)/dashboard/_lib/scan-labels");
const { SCAN_HISTORY_DAYS } = await import("@/lib/scan-history");

/** The markup of an async server component, once everything resolved. */
const render = (node: ReactNode) =>
  new Promise<string>((resolve, reject) => {
    let html = "";
    const { pipe } = renderToPipeableStream(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
      {
        onAllReady() {
          pipe(
            new Writable({
              write(chunk, _encoding, next) {
                html += chunk;
                next();
              },
              final(done) {
                resolve(html);
                done();
              },
            }),
          );
        },
        onError: reject,
      },
    );
  });

const text = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");

const CODE = {
  id: "code_1",
  scanCount: 1234,
  lastScannedAt: new Date("2026-12-20T09:00:00Z"),
} as never;

const lock = (access: Partial<Parameters<typeof AnalyticsLock>[0]["access"]>) =>
  render(
    <AnalyticsLock
      access={{ canUpgrade: true, onSale: true, ...access }}
      code={CODE}
    />,
  );

/** The faded sample behind the gate. */
const sample = (html: string) =>
  html.match(
    /<div aria-hidden="true"[^>]*data-upgrade-gate-preview[^>]*>/,
  )?.[0];

describe("a frozen code's Analytics tab", () => {
  it("shows the scans recorded so far, then the gate over a sample", async () => {
    const html = await lock({});
    const words = text(html);
    expect(words).toContain("Total scans 1,234");
    expect(words).toContain("Every scan is still recorded");
    // The gate: a figure, the title, the plain body, Learn more, one button.
    expect(html).toContain('data-figure="Chart"');
    expect(words).toContain("This code's analytics need an upgrade");
    expect(words).toContain(
      "It's over Free's limit of active codes. Every scan is still recorded: upgrade to see its charts and breakdowns.",
    );
    expect(html).toContain(
      'href="/docs/help/account-and-billing/never-hostage#what-changes"',
    );
    expect(html.match(/<button[^>]*>Upgrade to view<\/button>/g)).toHaveLength(
      1,
    );
    // Keeping another code is the frozen note's, above the tabs.
    expect(words).not.toContain("Choose which codes to keep");
    expect(html).not.toContain("/codes/keep");
    // The account's data download keeps every scan, under the gate.
    expect(html).toContain('href="/settings/account#data"');
    expect(words).toContain("always includes every scan of the codes you made");
    expect(words).not.toContain("Ask a workspace owner");
  });

  it("draws a sample with no numbers: only the real section titles", async () => {
    const html = await lock({});
    expect(sample(html)).toMatch(/\binert=""/);
    const start = html.indexOf("data-upgrade-gate-preview");
    const end = html.indexOf("This code&#x27;s analytics need an upgrade");
    const picture = text(html.slice(start, end));
    expect(picture).toContain("Scans over time");
    expect(picture).toContain("Top countries");
    // No counts, dates or labels that could read as the code's own scans.
    expect(picture).not.toMatch(/\d/);
    expect(picture).not.toContain("1,234");
  });

  it("tells a member who can't upgrade who can, with no button", async () => {
    const html = await lock({ canUpgrade: false });
    expect(text(html)).toContain(
      "Ask a workspace owner or billing member to upgrade.",
    );
    expect(html).not.toMatch(/<button[^>]*>Upgrade to view/);
  });

  it("offers no upgrade where Pro isn't sold", async () => {
    const html = await lock({ onSale: false });
    expect(html).not.toMatch(/<button[^>]*>Upgrade to view/);
    expect(text(html)).toContain("This code's analytics need an upgrade");
  });
});

describe("scans older than Free's window", () => {
  it("read as locked, with the upgrade where Pro is sold", async () => {
    const labels = await scanLabels("en");
    const html = await render(
      <OlderScansLock
        labels={labels}
        onSale
        retentionDays={SCAN_HISTORY_DAYS.free}
      />,
    );
    expect(text(html)).toContain("Scans older than 6 months: upgrade to view");
    expect(html).toContain("<button");
    const plain = await render(
      <OlderScansLock
        labels={labels}
        onSale={false}
        retentionDays={SCAN_HISTORY_DAYS.free}
      />,
    );
    expect(text(plain)).toContain("Scans older than 6 months: upgrade to view");
    expect(plain).not.toContain("<button");
  });
});

describe("Free's window in the section notes", () => {
  const time = {
    hours: Array.from({ length: 24 }, (_, hour) => (hour === 10 ? 5 : 1)),
    weekdays: [1, 1, 1, 1, 1, 1, 1],
    timeZone: "UTC",
  };

  it("reads in months under When people scan, like the range button", async () => {
    const months = text(
      await render(
        <TimeCard days={SCAN_HISTORY_DAYS.free} switcher={null} time={time} />,
      ),
    );
    expect(months).toContain("Last 6 months, UTC · busiest hour 10:00");
    expect(months).not.toContain(String(SCAN_HISTORY_DAYS.free));
    // Ranges that aren't whole months still count days.
    const days = text(
      await render(<TimeCard days={90} switcher={null} time={time} />),
    );
    expect(days).toContain("Last 90 days, UTC · busiest hour 10:00");
  });

  it("reads in months under Precise locations", async () => {
    const code = { ...(CODE as object), preciseLocation: true } as never;
    const html = await render(
      <PreciseLocationsCard
        code={code}
        days={SCAN_HISTORY_DAYS.free}
        from={new Date("2026-06-13T00:00:00Z")}
        slug="acme"
      />,
    );
    const words = text(html);
    expect(words).toContain(
      "Separate from the IP-based countries and cities above. Last 6 months.",
    );
    expect(words).toContain(
      "No scans asked for a location in the last 6 months yet.",
    );
    expect(words).not.toContain(String(SCAN_HISTORY_DAYS.free));
  });
});

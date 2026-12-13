// What the dashboard shows instead of locked scans (lib/freeze, Free's
// window): a frozen code's Analytics tab keeps its total and last scan,
// says why the rest is locked and offers the ways out to the roles that can
// take them; history older than Free's window reads "Scans older than 6
// months: upgrade to view". Server-rendered with the English catalog;
// nothing is fetched.
import { Writable } from "node:stream";
import type { ReactNode } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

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

const { AnalyticsLock } = await import(
  "@/app/(app)/dashboard/codes/[id]/_components/analytics-lock"
);
const { OlderScansLock } = await import(
  "@/app/(app)/dashboard/codes/[id]/_components/analytics-tab"
);
const { scanLabels } = await import("@/app/(app)/dashboard/_lib/scan-labels");
const { SCAN_HISTORY_DAYS } = await import("@/lib/scan-history");

/** The markup of an async server component, once everything resolved. */
const render = (node: ReactNode) =>
  new Promise<string>((resolve, reject) => {
    let html = "";
    const { pipe } = renderToPipeableStream(node, {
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
    });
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
      access={{
        canUpgrade: true,
        canChoose: true,
        chooseHref: "/dashboard/acme/codes/keep",
        onSale: true,
        ...access,
      }}
      code={CODE}
    />,
  );

describe("a frozen code's Analytics tab", () => {
  it("shows the scans recorded so far and the ways out", async () => {
    const html = await lock({});
    const words = text(html);
    expect(words).toContain("Total scans 1,234");
    expect(words).toContain("Every scan is still recorded");
    expect(words).toContain("Upgrade to view this code's analytics");
    // The upgrade itself: a button that opens the Get Pro dialog.
    expect(html).toMatch(/<button[^>]*>Upgrade to view<\/button>/);
    expect(html).toContain('href="/dashboard/acme/codes/keep"');
    expect(html).toContain('href="/settings/account#data"');
    expect(words).not.toContain("Ask a workspace owner");
  });

  it("tells a member who can't upgrade or choose who can", async () => {
    const html = await lock({ canUpgrade: false, canChoose: false });
    const words = text(html);
    expect(words).toContain(
      "Ask a workspace owner or billing member to upgrade.",
    );
    expect(words).toContain("can choose which codes to keep");
    expect(html).not.toContain("<button");
    expect(html).not.toContain('href="/dashboard/acme/codes/keep"');
  });

  it("offers no upgrade where Pro isn't sold", async () => {
    const html = await lock({ onSale: false });
    expect(html).not.toContain("<button");
    expect(html).toContain('href="/dashboard/acme/codes/keep"');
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

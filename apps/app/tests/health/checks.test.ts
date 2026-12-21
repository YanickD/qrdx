// The workspace Health view's checks (lib/health/checks.ts), one block per
// check, then the ranking and the summary, and the destination walk's
// outcome (lib/health/destination.ts) with a fake fetcher.
import { describe, expect, it } from "vitest";
import {
  buildHealthReport,
  checkCode,
  checkDestination,
  checkDomain,
  checkPage,
  checkScanLimit,
  checkSchedule,
  checkTraffic,
  type DestinationCheck,
  type HealthCode,
  type HealthContext,
  isCheckableDestination,
} from "@/lib/health/checks";
import { checkDestinationUrl } from "@/lib/health/destination";

const NOW = new Date("2026-12-21T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(NOW.getTime() + days * DAY);

function code(over: Partial<HealthCode> = {}): HealthCode {
  return {
    id: "c1",
    title: "Menu",
    slug: "menu",
    kind: "redirect",
    destinationUrl: "https://example.org/menu",
    domainId: null,
    pageId: null,
    startsAt: null,
    expiresAt: null,
    scanLimit: null,
    scanCount: 0,
    pausedAt: null,
    ...over,
  };
}

function check(over: Partial<DestinationCheck> = {}): DestinationCheck {
  return {
    httpStatus: 200,
    errorKind: null,
    finalHost: "example.org",
    checkedAt: NOW,
    failures: 0,
    ...over,
  };
}

const scanned = { last7: 5, last30: 40, prior28: 30 };

describe("checkDestination", () => {
  it("passes a destination that answers 2xx or 3xx, and one never checked", () => {
    expect(checkDestination(code(), check())).toBeNull();
    expect(checkDestination(code(), check({ httpStatus: 304 }))).toBeNull();
    expect(checkDestination(code(), undefined)).toBeNull();
  });

  it("calls 404 and 410 critical at once", () => {
    for (const status of [404, 410]) {
      const issue = checkDestination(
        code(),
        check({ httpStatus: status, failures: 1 }),
      );
      expect(issue).toMatchObject({
        type: "destination",
        reason: "not-found",
        severity: "critical",
        fix: "edit-destination",
        detail: { status },
      });
    }
  });

  it("warns on a first 5xx, timeout or DNS failure and turns critical when it fails again", () => {
    const cases: [Partial<DestinationCheck>, string][] = [
      [{ httpStatus: 503 }, "server-error"],
      [{ httpStatus: 400 }, "client-error"],
      [{ httpStatus: null, errorKind: "timeout" }, "timeout"],
      [{ httpStatus: null, errorKind: "dns" }, "dns"],
      [{ httpStatus: null, errorKind: "tls" }, "tls"],
      [{ httpStatus: null, errorKind: "network" }, "network"],
      [{ httpStatus: null, errorKind: "bad-location" }, "bad-redirect"],
    ];
    for (const [over, reason] of cases) {
      expect(
        checkDestination(code(), check({ ...over, failures: 1 })),
      ).toMatchObject({ reason, severity: "warning" });
      expect(
        checkDestination(code(), check({ ...over, failures: 2 })),
      ).toMatchObject({ reason, severity: "critical" });
    }
  });

  it("asks for a review when the site turned the check away or can't be checked", () => {
    expect(
      checkDestination(code(), check({ httpStatus: 403, failures: 3 })),
    ).toMatchObject({ reason: "refused", severity: "review" });
    expect(
      checkDestination(
        code(),
        check({ httpStatus: null, errorKind: "private-address" }),
      ),
    ).toMatchObject({ reason: "not-checkable", severity: "review" });
    expect(
      checkDestination(
        code(),
        check({ httpStatus: null, errorKind: "too-many-redirects" }),
      ),
    ).toMatchObject({ reason: "long-chain", severity: "review" });
  });

  it("calls a loop and a QRdx code that's off or ended critical", () => {
    for (const [errorKind, reason] of [
      ["loop", "redirect-loop"],
      ["qrdx-code-off", "qrdx-code-off"],
      ["qrdx-code-ended", "qrdx-code-ended"],
    ] as const) {
      expect(
        checkDestination(code(), check({ httpStatus: null, errorKind })),
      ).toMatchObject({ reason, severity: "critical" });
    }
  });

  it("never checks page codes' destinations", () => {
    expect(
      checkDestination(code({ kind: "page" }), check({ httpStatus: 404 })),
    ).toBeNull();
  });

  it("only requests http(s) destinations", () => {
    expect(isCheckableDestination("https://example.org")).toBe(true);
    expect(isCheckableDestination("tel:+15550100")).toBe(false);
    expect(isCheckableDestination("market://details?id=x")).toBe(false);
    expect(isCheckableDestination("https://")).toBe(false);
  });
});

describe("checkDomain", () => {
  const domain = {
    hostname: "go.example.org",
    verified: true,
    pointing: true,
    checkedAt: NOW,
  };

  it("passes codes on QRdx's own domain and on a verified domain", () => {
    expect(checkDomain(code(), undefined)).toBeNull();
    expect(checkDomain(code({ domainId: "d1" }), domain)).toBeNull();
  });

  it("leaves a QRdx slug on an unverified domain alone: it keeps its default link", () => {
    expect(
      checkDomain(code({ domainId: "d1" }), { ...domain, verified: false }),
    ).toBeNull();
  });

  it("calls a back-half of an unverified domain critical", () => {
    expect(
      checkDomain(code({ domainId: "d1", domainScoped: true }), {
        ...domain,
        verified: false,
      }),
    ).toMatchObject({
      type: "domain",
      reason: "domain-unverified",
      severity: "critical",
      fix: "verify-domain",
      detail: { domain: "go.example.org" },
    });
  });

  it("warns when the domain's last check found it doesn't point here", () => {
    expect(
      checkDomain(code({ domainId: "d1" }), { ...domain, pointing: false }),
    ).toMatchObject({ reason: "domain-not-pointing", severity: "warning" });
  });
});

describe("checkPage", () => {
  const page = code({ kind: "page", pageId: "p1" });

  it("passes a published page and ignores redirect codes", () => {
    expect(checkPage(page, "ok")).toBeNull();
    expect(checkPage(code(), undefined)).toBeNull();
  });

  it("calls a deleted page critical", () => {
    expect(checkPage(page, undefined)).toMatchObject({
      reason: "page-missing",
      severity: "critical",
    });
    expect(checkPage(code({ kind: "page" }), undefined)).toMatchObject({
      reason: "page-missing",
    });
  });

  it("calls a never-published or unreadable page critical, fixed in the editor", () => {
    expect(checkPage(page, "never-published")).toMatchObject({
      reason: "page-not-published",
      severity: "critical",
      fix: "publish-page",
    });
    expect(checkPage(page, "unreadable")).toMatchObject({
      reason: "page-unreadable",
      severity: "critical",
    });
  });
});

describe("checkSchedule", () => {
  it("calls an expired code people still scan critical", () => {
    const expired = code({ expiresAt: daysFromNow(-3) });
    expect(checkSchedule(expired, scanned, NOW)).toMatchObject({
      type: "schedule",
      reason: "expired",
      severity: "critical",
      fix: "edit-schedule",
      detail: { at: daysFromNow(-3).toISOString() },
    });
  });

  it("asks for a review when the scans stopped a while ago, and leaves an unscanned ended code alone", () => {
    const expired = code({ expiresAt: daysFromNow(-20) });
    expect(
      checkSchedule(expired, { last7: 0, last30: 4, prior28: 4 }, NOW),
    ).toMatchObject({ reason: "expired", severity: "review" });
    expect(checkSchedule(expired, undefined, NOW)).toBeNull();
  });

  it("calls a scanned code that hasn't started critical", () => {
    expect(
      checkSchedule(code({ startsAt: daysFromNow(2) }), scanned, NOW),
    ).toMatchObject({ reason: "not-started", severity: "critical" });
  });

  it("warns about a scanned code ending within a week", () => {
    expect(
      checkSchedule(code({ expiresAt: daysFromNow(5) }), scanned, NOW),
    ).toMatchObject({ reason: "expiring", severity: "warning" });
    expect(
      checkSchedule(code({ expiresAt: daysFromNow(30) }), scanned, NOW),
    ).toBeNull();
  });
});

describe("checkScanLimit", () => {
  it("calls a scanned code at its limit critical", () => {
    expect(
      checkScanLimit(code({ scanLimit: 100, scanCount: 100 }), scanned, NOW),
    ).toMatchObject({
      type: "scan-limit",
      reason: "limit-reached",
      severity: "critical",
      detail: { used: 100, limit: 100 },
    });
  });

  it("warns at 90% of the limit and passes below it", () => {
    expect(
      checkScanLimit(code({ scanLimit: 100, scanCount: 92 }), scanned, NOW),
    ).toMatchObject({ reason: "limit-near", severity: "warning" });
    expect(
      checkScanLimit(code({ scanLimit: 100, scanCount: 50 }), scanned, NOW),
    ).toBeNull();
  });
});

describe("checkTraffic", () => {
  it("asks for a review when a busy code got no scans for a week", () => {
    expect(
      checkTraffic(code(), { last7: 0, last30: 20, prior28: 60 }),
    ).toMatchObject({
      reason: "scans-stopped",
      severity: "review",
      fix: "view-analytics",
      detail: { before: 60 },
    });
  });

  it("leaves quiet codes and codes still scanned alone", () => {
    expect(
      checkTraffic(code(), { last7: 0, last30: 3, prior28: 10 }),
    ).toBeNull();
    expect(
      checkTraffic(code(), { last7: 1, last30: 60, prior28: 60 }),
    ).toBeNull();
  });
});

function context(over: Partial<HealthContext> = {}): HealthContext {
  return {
    now: NOW,
    pages: new Map(),
    domains: new Map(),
    destinations: new Map(),
    scans: new Map(),
    ...over,
  };
}

describe("checkCode", () => {
  it("never reports a paused code", () => {
    const paused = code({ pausedAt: NOW, expiresAt: daysFromNow(-1) });
    expect(
      checkCode(paused, context({ scans: new Map([["c1", scanned]]) })),
    ).toEqual([]);
  });

  it("doesn't blame an ended code for its scans stopping too", () => {
    const issues = checkCode(
      code({ expiresAt: daysFromNow(-10) }),
      context({
        scans: new Map([["c1", { last7: 0, last30: 30, prior28: 40 }]]),
      }),
    );
    expect(issues.map((issue) => issue.reason)).toEqual(["expired"]);
  });
});

describe("buildHealthReport", () => {
  it("ranks by severity, then scans in 30 days, and counts healthy codes without paused ones", () => {
    const codes = [
      code({ id: "ok", title: "Fine" }),
      code({ id: "warn", title: "Slow", destinationUrl: "https://slow.test/" }),
      code({ id: "busy", title: "Busy", destinationUrl: "https://gone.test/" }),
      code({
        id: "quiet",
        title: "Quiet",
        destinationUrl: "https://gone.test/",
      }),
      code({
        id: "locked",
        analyticsLocked: true,
        destinationUrl: "https://gone.test/",
      }),
      code({
        id: "paused",
        pausedAt: NOW,
        destinationUrl: "https://gone.test/",
      }),
      code({ id: "app", destinationUrl: "tel:+15550100" }),
    ];
    const report = buildHealthReport(
      codes,
      context({
        destinations: new Map([
          ["https://example.org/menu", check()],
          [
            "https://slow.test/",
            check({ httpStatus: null, errorKind: "timeout", failures: 1 }),
          ],
          ["https://gone.test/", check({ httpStatus: 404, failures: 1 })],
        ]),
        scans: new Map([
          ["busy", { last7: 9, last30: 90, prior28: 0 }],
          ["quiet", { last7: 1, last30: 2, prior28: 0 }],
          ["warn", { last7: 50, last30: 500, prior28: 0 }],
          ["locked", { last7: 99, last30: 999, prior28: 0 }],
        ]),
      }),
    );
    expect(report.rows.map((row) => row.code.id)).toEqual([
      "busy",
      "quiet",
      "locked",
      "warn",
    ]);
    expect(report.rows.find((row) => row.code.id === "locked")?.scans30d).toBe(
      null,
    );
    expect(report.paused.map((row) => row.code.id)).toEqual(["paused"]);
    expect(report.summary).toMatchObject({
      codes: 6,
      healthy: 2,
      healthyShare: 2 / 6,
      issues: { critical: 3, warning: 1, review: 0 },
      paused: 1,
      destinations: { available: true, checked: 3, unchecked: 0 },
    });
  });

  it("says destination checks aren't available before the table exists, and is healthy when empty", () => {
    const empty = buildHealthReport([], context({ destinations: null }));
    expect(empty.summary.healthyShare).toBe(1);
    expect(empty.summary.destinations.available).toBe(false);
    const unchecked = buildHealthReport([code()], context());
    expect(unchecked.summary.destinations).toMatchObject({
      checked: 0,
      unchecked: 1,
    });
  });
});

describe("checkDestinationUrl", () => {
  it("follows redirects with the fetcher and keeps the final status and host", async () => {
    const outcome = await checkDestinationUrl("https://a.test/x", {
      fetchHop: async (url) =>
        url.hostname === "a.test"
          ? { status: 301, location: "https://b.test/y" }
          : { status: 404, location: null },
    });
    expect(outcome).toEqual({
      httpStatus: 404,
      errorKind: null,
      finalHost: "b.test",
      hops: 2,
      cutShort: false,
    });
  });

  it("reports a QRdx code that's off at the end of the chain", async () => {
    const outcome = await checkDestinationUrl("https://qrdx.dev/q/abc", {
      fetchHop: async () => {
        throw new Error("QRdx links are never requested");
      },
      qrdx: {
        resolveInternal: async () => ({ next: null }),
        getInfo: () => ({ status: "inactive" }),
      },
    });
    expect(outcome.errorKind).toBe("qrdx-code-off");
  });

  it("marks a walk the batch deadline cut short, so it isn't stored as a timeout", async () => {
    let clock = 0;
    const outcome = await checkDestinationUrl("https://slow.test/", {
      now: () => clock,
      deadline: 1000,
      fetchHop: async (_url, timeoutMs) => {
        expect(timeoutMs).toBe(1000);
        clock = 1000;
        const { HopError } = await import("@/app/api/scan/check/_lib/hop");
        throw new HopError("timeout", "timed out");
      },
    });
    expect(outcome).toMatchObject({ errorKind: "timeout", cutShort: true });
  });

  it("refuses private addresses without requesting them", async () => {
    const outcome = await checkDestinationUrl("http://127.0.0.1/admin", {
      fetchHop: async () => {
        throw new Error("never requested");
      },
    });
    expect(outcome.errorKind).toBe("private-address");
  });
});

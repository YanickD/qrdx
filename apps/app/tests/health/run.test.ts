// The Health view's batch runner (lib/health/run.ts) with a fake checker,
// store and clock: one request at a time per host with a gap, nothing new
// started near the deadline, walks cut short left due, and the store's
// failure counting rule (lib/health/store.ts isFailedOutcome).
import { describe, expect, it } from "vitest";
import type { DestinationOutcome } from "@/lib/health/destination";
import { HOST_GAP_MS, MIN_START_MS, runBatch } from "@/lib/health/run";
import { isFailedOutcome, urlHash } from "@/lib/health/store";

const ok: DestinationOutcome = {
  httpStatus: 200,
  errorKind: null,
  finalHost: "a.test",
  hops: 1,
  cutShort: false,
};

function clock() {
  let time = 0;
  return {
    now: () => time,
    sleep: async (ms: number) => {
      time += ms;
    },
    advance: (ms: number) => {
      time += ms;
    },
  };
}

describe("runBatch", () => {
  it("checks one URL at a time per host, with the gap between them", async () => {
    const time = clock();
    const log: string[] = [];
    let running = 0;
    let most = 0;
    const items = [
      { url: "https://a.test/1" },
      { url: "https://a.test/2" },
      { url: "https://b.test/1" },
    ];
    const summary = await runBatch(items, 60_000, {
      now: time.now,
      sleep: time.sleep,
      check: async (item) => {
        running += 1;
        most = Math.max(most, running);
        log.push(`${new URL(item.url).host}@${time.now()}`);
        await Promise.resolve();
        running -= 1;
        return ok;
      },
      save: async () => {},
    });
    expect(summary).toEqual({ checked: 3, failed: 0, left: 0 });
    const aTimes = log
      .filter((line) => line.split("@")[0] === "a.test")
      .map((line) => Number(line.split("@")[1]));
    expect(
      (aTimes[1] as number) - (aTimes[0] as number),
    ).toBeGreaterThanOrEqual(HOST_GAP_MS);
    expect(most).toBe(2);
  });

  it("starts nothing new near the deadline and counts what's left", async () => {
    const time = clock();
    const saved: string[] = [];
    const summary = await runBatch(
      [{ url: "https://a.test/1" }, { url: "https://a.test/2" }],
      MIN_START_MS + 500,
      {
        now: time.now,
        sleep: time.sleep,
        check: async () => {
          time.advance(1000);
          return ok;
        },
        save: async (item) => {
          saved.push(item.url);
        },
      },
    );
    expect(saved).toEqual(["https://a.test/1"]);
    expect(summary).toEqual({ checked: 1, failed: 0, left: 1 });
  });

  it("doesn't store a walk the deadline cut short, and survives a failing check", async () => {
    const saved: string[] = [];
    const summary = await runBatch(
      [{ url: "https://a.test/" }, { url: "https://b.test/" }],
      Date.now() + 60_000,
      {
        sleep: async () => {},
        check: async (item) => {
          if (item.url.includes("b.test")) throw new Error("boom");
          return { ...ok, errorKind: "timeout", cutShort: true };
        },
        save: async (item) => {
          saved.push(item.url);
        },
      },
    );
    expect(saved).toEqual([]);
    expect(summary).toEqual({ checked: 0, failed: 1, left: 1 });
  });
});

describe("isFailedOutcome", () => {
  it("counts errors and 4xx/5xx, not answers or app links", () => {
    expect(isFailedOutcome(ok)).toBe(false);
    expect(isFailedOutcome({ ...ok, httpStatus: 404 })).toBe(true);
    expect(isFailedOutcome({ ...ok, httpStatus: null, errorKind: "dns" })).toBe(
      true,
    );
    expect(
      isFailedOutcome({
        ...ok,
        httpStatus: null,
        errorKind: "unsupported-scheme",
      }),
    ).toBe(false);
  });
});

describe("urlHash", () => {
  it("matches Postgres's sha256 of the UTF-8 URL", () => {
    // select encode(sha256(convert_to('https://example.org/', 'UTF8')), 'hex')
    expect(urlHash("https://example.org/")).toBe(
      "8198d1bac40a1033653a78e48800cefc9e6b974ff075c66e5548b5c1e145a2b0",
    );
  });
});

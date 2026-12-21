// Runs destination checks in batches for the Health view: from the webhook
// worker (app/api/cron/webhooks) and from Check now (actions/code-health.ts).
// Polite: a few hosts at a time, one request at a time per host with a gap
// between them, the /scan checker's short timeouts, and nothing new started
// when too little time is left. A walk the deadline cut short isn't stored,
// so the destination stays due rather than being blamed for a timeout.

import type { DestinationOutcome } from "./destination";

/** Hosts checked at the same time. */
export const HOST_CONCURRENCY = 6;
/** Gap between two requests to the same host. */
export const HOST_GAP_MS = 1000;
/** A walk isn't started with less time than this left (one hop's timeout and some). */
export const MIN_START_MS = 3500;

export interface BatchItem {
  url: string;
}

export interface BatchDeps<T extends BatchItem> {
  check: (item: T, deadline: number) => Promise<DestinationOutcome>;
  save: (item: T, outcome: DestinationOutcome) => Promise<void>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  concurrency?: number;
  hostGapMs?: number;
}

export interface BatchSummary {
  checked: number;
  failed: number;
  /** Not started, or cut short by the deadline: still due */
  left: number;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

const realSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Checks the items until `deadline` (epoch ms), host by host. */
export async function runBatch<T extends BatchItem>(
  items: readonly T[],
  deadline: number,
  {
    check,
    save,
    now = Date.now,
    sleep = realSleep,
    concurrency = HOST_CONCURRENCY,
    hostGapMs = HOST_GAP_MS,
  }: BatchDeps<T>,
): Promise<BatchSummary> {
  const byHost = new Map<string, T[]>();
  for (const item of items) {
    const host = hostOf(item.url);
    byHost.set(host, [...(byHost.get(host) ?? []), item]);
  }
  const queues = [...byHost.values()];
  const summary: BatchSummary = { checked: 0, failed: 0, left: 0 };

  async function drain(queue: T[]) {
    for (const [index, item] of queue.entries()) {
      if (index > 0) {
        if (deadline - now() < MIN_START_MS + hostGapMs) {
          summary.left += queue.length - index;
          return;
        }
        await sleep(hostGapMs);
      }
      if (deadline - now() < MIN_START_MS) {
        summary.left += queue.length - index;
        return;
      }
      try {
        const outcome = await check(item, deadline);
        if (outcome.cutShort) {
          summary.left += 1;
          continue;
        }
        await save(item, outcome);
        summary.checked += 1;
      } catch (error) {
        summary.failed += 1;
        console.error(
          JSON.stringify({
            event: "health.check_failed",
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    }
  }

  let next = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, queues.length) },
    async () => {
      while (next < queues.length) {
        const queue = queues[next++] as T[];
        await drain(queue);
      }
    },
  );
  await Promise.all(workers);
  return summary;
}

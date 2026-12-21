import "server-only";

import { createQrdxResolver } from "@/app/api/scan/check/_lib/qrdx";
import { checkDestinationUrl } from "./destination";
import { type BatchSummary, runBatch } from "./run";
import {
  type DueDestination,
  pickDueDestinations,
  pruneDestinationChecks,
  saveDestinationCheck,
} from "./store";

/** Destinations picked for one worker run (more than fit; the rest stay due). */
const WORKER_BATCH = 60;
/** Check now: at most this many right away, the rest go to the worker. */
const CHECK_NOW_BATCH = 20;
/**
 * While destinations are due, the worker is woken again after this long
 * (not every 5 minutes, so the database can still sleep between runs).
 */
export const HEALTH_RECHECK_INTERVAL_MS = 30 * 60 * 1000;

export interface HealthRunSummary extends BatchSummary {
  picked: number;
  /** Destinations Check now asked for that this run didn't reach */
  requestedLeft: number;
  /** The batch was full: more destinations may be due */
  more: boolean;
  pruned: number;
}

function checkOne(item: DueDestination, deadline: number) {
  // QRdx links in the chain are read from the database, never requested.
  return checkDestinationUrl(item.url, {
    qrdx: createQrdxResolver(),
    deadline,
  });
}

async function run(
  items: DueDestination[],
  deadline: number,
): Promise<BatchSummary & { requestedLeft: number }> {
  const done = new Set<DueDestination>();
  const summary = await runBatch(items, deadline, {
    check: checkOne,
    save: async (item, outcome) => {
      await saveDestinationCheck(item, outcome);
      done.add(item);
    },
  });
  const requestedLeft = items.filter(
    (item) => item.requested && !done.has(item),
  ).length;
  return { ...summary, requestedLeft };
}

/** The webhook worker's step: due destinations of every workspace until `deadline`. */
export async function runScheduledHealthChecks({
  deadline,
  prune = false,
}: {
  deadline: number;
  prune?: boolean;
}): Promise<HealthRunSummary> {
  const pruned = prune ? await pruneDestinationChecks() : 0;
  const items = await pickDueDestinations({ limit: WORKER_BATCH });
  const summary = await run(items, deadline);
  return {
    ...summary,
    picked: items.length,
    more: items.length === WORKER_BATCH,
    pruned,
  };
}

/** Check now: one workspace's due destinations until `deadline`. */
export async function runWorkspaceHealthChecks(
  scopeKey: string,
  deadline: number,
): Promise<HealthRunSummary> {
  const items = await pickDueDestinations({ limit: CHECK_NOW_BATCH, scopeKey });
  const summary = await run(items, deadline);
  return {
    ...summary,
    picked: items.length,
    more: items.length === CHECK_NOW_BATCH,
    pruned: 0,
  };
}

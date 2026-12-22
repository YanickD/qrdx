// One destination check for the Health view: the /scan link checker's
// redirect walk (app/api/scan/check/_lib: SSRF-guarded, headers only, HEAD
// then GET, at most 5 hops) with QRdx's own short links read from the
// database instead of requested, so a check is never a scan. Nothing here
// talks to any other service: the URL goes to its own host only.

import { fetchHop as httpFetchHop } from "@/app/api/scan/check/_lib/hop";
import {
  type ChainDeps,
  type ChainResult,
  type ChainStop,
  resolveChain,
} from "@/app/api/scan/check/_lib/resolve";

/** Why a stored check failed: a stop of the redirect walk, or a QRdx code at its end. */
export type DestinationErrorKind =
  | ChainStop
  | "qrdx-code-off"
  | "qrdx-code-ended";

export interface DestinationOutcome {
  httpStatus: number | null;
  errorKind: DestinationErrorKind | null;
  finalHost: string | null;
  hops: number;
  /**
   * The walk ran out of the time it was given (the cron's batch deadline),
   * so a timeout says nothing about the site: not stored.
   */
  cutShort: boolean;
}

/** What createQrdxResolver learned about the first QRdx code in the chain. */
export interface QrdxStatus {
  status: "active" | "not-found" | "inactive" | "ended" | "password" | "gated";
}

/** The stored outcome of one walk. */
export function outcomeOf(
  chain: ChainResult,
  qrdx: QrdxStatus | null,
  cutShort = false,
): DestinationOutcome {
  let finalHost: string | null = null;
  try {
    finalHost = chain.finalUrl ? new URL(chain.finalUrl).hostname : null;
  } catch {
    finalHost = null;
  }
  let errorKind: DestinationErrorKind | null = chain.stop;
  if (qrdx?.status === "not-found" || qrdx?.status === "inactive") {
    errorKind = "qrdx-code-off";
  } else if (qrdx?.status === "ended" && errorKind === null) {
    errorKind = "qrdx-code-ended";
  }
  return {
    httpStatus: chain.finalStatus,
    errorKind,
    finalHost,
    hops: chain.hops.length,
    cutShort: cutShort && chain.stop === "timeout",
  };
}

export interface DestinationCheckDeps {
  fetchHop?: ChainDeps["fetchHop"];
  /** Resolves QRdx links from the database (createQrdxResolver) */
  qrdx?: {
    resolveInternal: NonNullable<ChainDeps["resolveInternal"]>;
    getInfo: () => QrdxStatus | null;
  };
  /** Epoch ms the walk must end by (the batch's deadline) */
  deadline?: number;
  now?: () => number;
}

/** Walks one destination's redirects and says how it ended. */
export async function checkDestinationUrl(
  url: string,
  { fetchHop, qrdx, deadline, now = Date.now }: DestinationCheckDeps = {},
): Promise<DestinationOutcome> {
  let start: URL;
  try {
    start = new URL(url);
  } catch {
    return {
      httpStatus: null,
      errorKind: "bad-location",
      finalHost: null,
      hops: 0,
      cutShort: false,
    };
  }
  let clamped = false;
  const deps: ChainDeps = { now };
  if (fetchHop) deps.fetchHop = fetchHop;
  if (qrdx) deps.resolveInternal = qrdx.resolveInternal;
  if (deadline !== undefined) {
    const inner = deps.fetchHop;
    deps.fetchHop = async (hopUrl, timeoutMs) => {
      const left = deadline - now();
      if (left < timeoutMs) clamped = true;
      return (inner ?? httpFetchHop)(
        hopUrl,
        Math.max(1, Math.min(timeoutMs, left)),
      );
    };
  }
  const chain = await resolveChain(start, deps);
  return outcomeOf(chain, qrdx?.getInfo() ?? null, clamped);
}

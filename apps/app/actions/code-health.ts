"use server";

import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { scheduleWorkerRun } from "@/lib/events/worker-due";
import { HttpError } from "@/lib/error-response";
import { runWorkspaceHealthChecks } from "@/lib/health/scheduled";
import { healthScopeKey, requestDestinationChecks } from "@/lib/health/store";
import { assertCan } from "@/lib/permissions-server";
import { enforceRateLimits } from "@/lib/request-guards";
import { getActiveScope } from "@/lib/scope";
import { logError } from "@/lib/shared";

/** Check now, per workspace: a few times an hour is plenty for a daily check. */
const checkNowLimiter = createRateLimiter({
  limiter: slidingWindow(4, "1 h"),
});
/** What Check now may spend before answering; the rest goes to the worker. */
const CHECK_NOW_BUDGET_MS = 15_000;

export type CheckNowResult =
  | { ok: true; checked: number; queued: number }
  | { ok: false; code: "RATE_LIMITED" | "FORBIDDEN" | "FAILED"; error: string };

/**
 * The Health view's Check now: re-checks the workspace's destinations,
 * about 20 right away (the page then shows them), and asks the webhook
 * worker for the rest. Members who can change codes only (viewers and
 * billing members see the results without the button).
 */
export async function checkHealthNow(): Promise<CheckNowResult> {
  try {
    const scope = await getActiveScope();
    assertCan(scope, "content.write");
    const scopeKey = healthScopeKey(scope);
    await enforceRateLimits([
      { limiter: checkNowLimiter, key: `health-check-now:${scopeKey}` },
    ]);
    await requestDestinationChecks(scopeKey);
    const summary = await runWorkspaceHealthChecks(
      scopeKey,
      Date.now() + CHECK_NOW_BUDGET_MS,
    );
    const queued = summary.left + summary.failed + (summary.more ? 1 : 0);
    if (queued > 0) await scheduleWorkerRun(Date.now());
    return { ok: true, checked: summary.checked, queued };
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status === 429) {
        return { ok: false, code: "RATE_LIMITED", error: error.message };
      }
      if (error.status === 403) {
        return { ok: false, code: "FORBIDDEN", error: error.message };
      }
    }
    logError(error as Error, { action: "checkHealthNow" });
    return { ok: false, code: "FAILED", error: "The check didn't run." };
  }
}

// The prompt to turn on two-step verification (components/app-shell/
// two-step-prompt.tsx): who sees it and how often. Pure and client-safe;
// the account remembers it in user.settings.twoStepPrompt
// (actions/two-step-prompt.ts).

import {
  TWO_FACTOR_SECTION_ID,
  TWO_FACTOR_SETTINGS_PATH,
} from "@/lib/workspace-two-factor";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** "Not now" puts it away for this long. */
export const TWO_STEP_PROMPT_SNOOZE_DAYS = 30;
/** Never shown twice within this long, whatever happened the first time. */
export const TWO_STEP_PROMPT_GAP_HOURS = 24;
/**
 * Not in an account's first day: a new account has the setup guide and its
 * first code to make, and it isn't stacked on that.
 */
export const TWO_STEP_PROMPT_NEW_ACCOUNT_HOURS = 24;

/** What user.settings.twoStepPrompt holds (ISO times). */
export interface TwoStepPromptRecord {
  /** The last time it was shown */
  shownAt?: string;
  /** "Not now" until then */
  snoozedUntil?: string;
}

const time = (value: unknown): number | null => {
  if (typeof value !== "string") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** A stored record read back; anything unreadable counts as never shown. */
export function readTwoStepPrompt(value: unknown): TwoStepPromptRecord {
  if (!value || typeof value !== "object") return {};
  const record = value as Record<string, unknown>;
  const shownAt = time(record.shownAt);
  const snoozedUntil = time(record.snoozedUntil);
  return {
    ...(shownAt !== null && { shownAt: new Date(shownAt).toISOString() }),
    ...(snoozedUntil !== null && {
      snoozedUntil: new Date(snoozedUntil).toISOString(),
    }),
  };
}

export interface TwoStepPromptFacts {
  now: Date;
  /** Two-step verification is on (user.two_factor_enabled) */
  twoFactorOn: boolean;
  accountCreatedAt: Date;
  /** One of the person's workspaces requires two-step verification */
  workspaceRequires: boolean;
  record: TwoStepPromptRecord;
}

/**
 * Whether the prompt may show now: two-step verification is off, no
 * workspace of theirs requires it (that workspace's own page asks), the
 * account is past its first day, it isn't snoozed, and it wasn't shown in
 * the last day.
 */
export function twoStepPromptDue({
  now,
  twoFactorOn,
  accountCreatedAt,
  workspaceRequires,
  record,
}: TwoStepPromptFacts): boolean {
  if (twoFactorOn || workspaceRequires) return false;
  const at = now.getTime();
  if (
    at - accountCreatedAt.getTime() <
    TWO_STEP_PROMPT_NEW_ACCOUNT_HOURS * HOUR_MS
  ) {
    return false;
  }
  const snoozedUntil = time(record.snoozedUntil);
  if (snoozedUntil !== null && at < snoozedUntil) return false;
  const shownAt = time(record.shownAt);
  if (shownAt !== null && at - shownAt < TWO_STEP_PROMPT_GAP_HOURS * HOUR_MS) {
    return false;
  }
  return true;
}

/** The record after it shows now. */
export function shownRecord(
  record: TwoStepPromptRecord,
  now: Date,
): TwoStepPromptRecord {
  return { ...record, shownAt: now.toISOString() };
}

/** The record after "Not now" (Escape and the close button count as it). */
export function snoozedRecord(
  record: TwoStepPromptRecord,
  now: Date,
): TwoStepPromptRecord {
  return {
    ...record,
    shownAt: record.shownAt ?? now.toISOString(),
    snoozedUntil: new Date(
      now.getTime() + TWO_STEP_PROMPT_SNOOZE_DAYS * DAY_MS,
    ).toISOString(),
  };
}

/** The query Settings → Profile & security reads to start the setup. */
export const TWO_STEP_SETUP_PARAM = "setup";

/** Where Set up goes: the two-step card in Settings, which starts its setup. */
export const TWO_STEP_SETUP_HREF = `${TWO_FACTOR_SETTINGS_PATH}?${TWO_STEP_SETUP_PARAM}=two-step#${TWO_FACTOR_SECTION_ID}`;

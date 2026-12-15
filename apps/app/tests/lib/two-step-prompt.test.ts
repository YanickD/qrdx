// The two-step prompt's rules (lib/two-step-prompt.ts): who sees it and
// how often. Off for accounts with two-step verification, for anyone in a
// workspace that requires it, and in an account's first day; at most once a
// day; Not now puts it away for 30 days.
import { describe, expect, it, it as test } from "vitest";
import {
  readTwoStepPrompt,
  shownRecord,
  snoozedRecord,
  TWO_STEP_SETUP_HREF,
  type TwoStepPromptFacts,
  twoStepPromptDue,
} from "@/lib/two-step-prompt";

const NOW = new Date("2026-12-14T10:00:00Z");
const hoursAgo = (hours: number) =>
  new Date(NOW.getTime() - hours * 60 * 60 * 1000);

const facts = (
  patch: Partial<TwoStepPromptFacts> = {},
): TwoStepPromptFacts => ({
  now: NOW,
  twoFactorOn: false,
  accountCreatedAt: hoursAgo(24 * 40),
  workspaceRequires: false,
  record: {},
  ...patch,
});

describe("twoStepPromptDue", () => {
  it("is due for an older account with no second step and no record", () => {
    expect(twoStepPromptDue(facts())).toBe(true);
  });

  it("never shows once two-step verification is on", () => {
    expect(twoStepPromptDue(facts({ twoFactorOn: true }))).toBe(false);
  });

  it("leaves it to a workspace that requires two-step verification", () => {
    expect(twoStepPromptDue(facts({ workspaceRequires: true }))).toBe(false);
  });

  it("waits out an account's first day", () => {
    expect(twoStepPromptDue(facts({ accountCreatedAt: hoursAgo(2) }))).toBe(
      false,
    );
    expect(twoStepPromptDue(facts({ accountCreatedAt: hoursAgo(23) }))).toBe(
      false,
    );
    expect(twoStepPromptDue(facts({ accountCreatedAt: hoursAgo(25) }))).toBe(
      true,
    );
  });

  it("shows at most once a day", () => {
    const shown = shownRecord({}, hoursAgo(3));
    expect(twoStepPromptDue(facts({ record: shown }))).toBe(false);
    const yesterday = shownRecord({}, hoursAgo(25));
    expect(twoStepPromptDue(facts({ record: yesterday }))).toBe(true);
  });

  it("stays away for 30 days after Not now", () => {
    const snoozed = snoozedRecord({}, hoursAgo(24 * 29));
    expect(twoStepPromptDue(facts({ record: snoozed }))).toBe(false);
    const older = snoozedRecord({}, hoursAgo(24 * 31));
    expect(twoStepPromptDue(facts({ record: older }))).toBe(true);
  });
});

describe("the stored record", () => {
  it("reads anything unreadable as never shown", () => {
    expect(readTwoStepPrompt(null)).toEqual({});
    expect(readTwoStepPrompt("x")).toEqual({});
    expect(
      readTwoStepPrompt({ shownAt: "not a date", snoozedUntil: 3 }),
    ).toEqual({});
  });

  it("keeps the times it can read, as ISO strings", () => {
    expect(
      readTwoStepPrompt({ shownAt: "2026-12-01T09:00:00.000Z", extra: true }),
    ).toEqual({ shownAt: "2026-12-01T09:00:00.000Z" });
  });

  it("Not now keeps when it was shown and sets the 30 days", () => {
    const record = snoozedRecord({ shownAt: hoursAgo(1).toISOString() }, NOW);
    expect(record.shownAt).toBe(hoursAgo(1).toISOString());
    expect(record.snoozedUntil).toBe("2027-01-13T10:00:00.000Z");
  });
});

test("Set up opens the two-step card in Profile & security and starts it", () => {
  expect(TWO_STEP_SETUP_HREF).toBe(
    "/settings/account?setup=two-step#two-factor",
  );
});

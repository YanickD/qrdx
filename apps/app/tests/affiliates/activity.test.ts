// The Activity chart's weeks (lib/affiliates/activity.ts): Monday to Sunday
// in UTC, like Postgres' date_trunc('week'), the current week last, empty
// weeks as 0. Pure: no database.
import { describe, expect, it } from "vitest";
import {
  ACTIVITY_WEEKS,
  activityStart,
  fillWeeks,
  startOfUtcWeek,
} from "@/lib/affiliates/activity";

describe("startOfUtcWeek", () => {
  it("goes back to Monday 00:00 UTC", () => {
    // Sunday 13 Dec 2026, late in the day.
    expect(startOfUtcWeek(new Date("2026-12-13T23:30:00Z")).toISOString()).toBe(
      "2026-12-07T00:00:00.000Z",
    );
    expect(startOfUtcWeek(new Date("2026-12-07T00:00:00Z")).toISOString()).toBe(
      "2026-12-07T00:00:00.000Z",
    );
    expect(startOfUtcWeek(new Date("2026-12-14T08:00:00Z")).toISOString()).toBe(
      "2026-12-14T00:00:00.000Z",
    );
  });
});

describe("fillWeeks", () => {
  const now = new Date("2026-12-13T12:00:00Z");

  it("has one point per week, oldest first, ending with the current week", () => {
    const weeks = fillWeeks([], now);
    expect(weeks).toHaveLength(ACTIVITY_WEEKS);
    expect(weeks[0]?.date).toBe(activityStart(now).toISOString().slice(0, 10));
    expect(weeks.at(-1)?.date).toBe("2026-12-07");
    expect(weeks.every((week) => week.count === 0)).toBe(true);
  });

  it("puts each counted week in its place and leaves the rest at 0", () => {
    const weeks = fillWeeks(
      [
        { week: "2026-12-07", count: 3 },
        { week: "2026-11-23", count: 1 },
        // Older than the chart: left out.
        { week: "2026-01-05", count: 9 },
      ],
      now,
    );
    expect(weeks.at(-1)).toEqual({ date: "2026-12-07", count: 3 });
    expect(weeks.at(-3)).toEqual({ date: "2026-11-23", count: 1 });
    expect(weeks.reduce((sum, week) => sum + week.count, 0)).toBe(4);
  });
});

// Feature spotlights (lib/spotlights.ts): how the seen lists merge and read
// back, and which spotlight shows. Pure; nothing reads the disk or a
// database.
import { describe, expect, it } from "vitest";
import {
  activeSpotlight,
  appendRecent,
  knownIds,
  SPOTLIGHTS_LIMIT,
  spotlightStorageKey,
  storedList,
} from "@/lib/spotlights";

describe("appendRecent", () => {
  it("adds to the end, moving one already there", () => {
    expect(appendRecent(["a", "b", "c"], ["b"])).toEqual(["a", "c", "b"]);
    expect(appendRecent([], ["a", "a"])).toEqual(["a"]);
  });

  it("keeps only the newest ones", () => {
    const full = Array.from({ length: SPOTLIGHTS_LIMIT }, (_, i) => `e${i}`);
    const next = appendRecent(full, ["new"]);
    expect(next).toHaveLength(SPOTLIGHTS_LIMIT);
    expect(next[0]).toBe("e1");
    expect(next.at(-1)).toBe("new");
    expect(appendRecent(["a", "b", "c"], ["d"], 2)).toEqual(["c", "d"]);
  });
});

describe("knownIds and storedList", () => {
  const known = new Set(["setup-guide", "home-invite"]);

  it("drops unknown ids, non-strings and repeats", () => {
    expect(
      knownIds(
        ["home-invite", "nope", 4, null, "home-invite", "setup-guide"],
        known,
      ),
    ).toEqual(["home-invite", "setup-guide"]);
    expect(knownIds("setup-guide", known)).toEqual(["setup-guide"]);
    expect(knownIds({ id: "setup-guide" }, known)).toEqual([]);
    expect(knownIds(undefined, known)).toEqual([]);
  });

  it("takes at most `max` from one request", () => {
    expect(knownIds(["setup-guide", "home-invite"], known, 1)).toEqual([
      "setup-guide",
    ]);
  });

  it("reads back only lists of strings", () => {
    expect(storedList(["a", 1, "b"])).toEqual(["a", "b"]);
    expect(storedList("a")).toEqual([]);
    expect(storedList(undefined)).toEqual([]);
  });
});

describe("storage keys and the spotlight queue", () => {
  it("keeps each person's copy apart", () => {
    expect(spotlightStorageKey("user_1")).toBe("qrdx:spotlights-seen:user_1");
  });

  it("shows one spotlight at a time, the first one waiting", () => {
    expect(activeSpotlight(["a", "b"], new Set())).toBe("a");
    expect(activeSpotlight(["a", "b"], new Set(["a"]))).toBe("b");
    expect(activeSpotlight(["a"], new Set(["a"]))).toBeNull();
    expect(activeSpotlight([], new Set())).toBeNull();
  });
});

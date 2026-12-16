// What a tool call sent that its input schema dropped
// (lib/qr-design/ignored-keys.ts): the keys are found by comparing the
// arguments as sent with the input as parsed, and each gets the accepted
// option it most likely meant when that's clear.
import { describe, expect, it } from "vitest";
import {
  ignoredKeys,
  ignoredKeysNote,
  MAX_IGNORED_KEYS,
  nearestKey,
} from "@/lib/qr-design/ignored-keys";

describe("ignoredKeys", () => {
  it("finds nothing when everything sent was parsed", () => {
    expect(
      ignoredKeys(
        { content: { type: "url", url: "https://qrdx.dev" }, size: 256 },
        // Defaults the schema added don't count
        {
          content: { type: "url", url: "https://qrdx.dev" },
          size: 256,
          include_svg: true,
        },
      ),
    ).toEqual([]);
  });

  it("names dropped keys with their path, at any depth", () => {
    expect(
      ignoredKeys(
        {
          colour: "red",
          style: { fgColor: "#111111", eyes: "rounded", frame: { tex: "Hi" } },
        },
        { style: { fgColor: "#111111", frame: { style: "none" } } },
      ),
    ).toEqual([
      { key: "colour" },
      { key: "style.eyes" },
      { key: "style.frame.tex" },
    ]);
  });

  it("doesn't count a key sent as null or undefined", () => {
    expect(ignoredKeys({ a: null, b: undefined, c: 1 }, {})).toEqual([
      { key: "c" },
    ]);
  });

  it("doesn't look inside what was dropped, or inside values that aren't objects", () => {
    expect(
      ignoredKeys({ style: { extra: { deep: 1 } } }, { style: {} }),
    ).toEqual([{ key: "style.extra" }]);
    expect(ignoredKeys("text", {})).toEqual([]);
    expect(ignoredKeys({ a: { b: 1 } }, { a: "parsed to a string" })).toEqual(
      [],
    );
  });

  it("suggests an alias, then a sibling that differs by case, separators or a typo", () => {
    const hints = {
      accepted: { style: ["fgColor", "bgColor", "cornerEyePattern", "margin"] },
      aliases: { style: { eyes: "style.cornerEyePattern" } },
    };
    expect(
      ignoredKeys(
        {
          style: {
            eyes: "rounded",
            fg_color: "#000000",
            BGCOLOUR: "#ffffff",
            cornerEyePatern: "square",
            wobble: 1,
          },
        },
        { style: {} },
        hints,
      ),
    ).toEqual([
      { key: "style.eyes", use: "style.cornerEyePattern" },
      { key: "style.fg_color", use: "style.fgColor" },
      { key: "style.BGCOLOUR", use: "style.bgColor" },
      { key: "style.cornerEyePatern", use: "style.cornerEyePattern" },
      { key: "style.wobble" },
    ]);
  });

  it("reports at most MAX_IGNORED_KEYS and prints keys on one short line", () => {
    const many = Object.fromEntries(
      Array.from({ length: 40 }, (_, index) => [`k${index}`, 1]),
    );
    expect(ignoredKeys(many, {})).toHaveLength(MAX_IGNORED_KEYS);
    const [odd] = ignoredKeys({ [`a\n\u0000b ${"x".repeat(200)}`]: 1 }, {});
    expect(odd?.key.includes("\n")).toBe(false);
    expect(odd?.key.includes("\u0000")).toBe(false);
    expect(odd?.key.length).toBeLessThan(60);
  });
});

describe("nearestKey", () => {
  it("gives nothing when no key is clearly meant", () => {
    // Too short to guess from typos
    expect(nearestKey("fgc", ["fgColor"])).toBeUndefined();
    // Two keys equally near
    expect(nearestKey("xgColor", ["fgColor", "bgColor"])).toBeUndefined();
    expect(nearestKey("wobble", ["fgColor", "margin"])).toBeUndefined();
    expect(nearestKey("", ["fgColor"])).toBeUndefined();
  });
});

describe("ignoredKeysNote", () => {
  it("is empty for nothing, and one sentence otherwise", () => {
    expect(ignoredKeysNote([])).toBe("");
    expect(ignoredKeysNote([{ key: "style.wobble" }])).toBe(
      "Ignored: style.wobble. It isn't an option of this tool, so it changed nothing; list_options lists the accepted ones.",
    );
    expect(
      ignoredKeysNote([
        { key: "style.eyes", use: "style.cornerEyePattern" },
        { key: "style.wobble" },
      ]),
    ).toBe(
      "Ignored: style.eyes (use style.cornerEyePattern), style.wobble. They aren't options of this tool, so they changed nothing; list_options lists the accepted ones.",
    );
  });
});

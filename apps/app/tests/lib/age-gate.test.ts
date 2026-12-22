// The age gate's rules (lib/age-gate/shared.ts) and the hosted page's pass
// (lib/age-gate/pass.ts).
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: { BETTER_AUTH_SECRET: "test-secret" } }));

const {
  ageOn,
  normalizeAgeGate,
  parseAgeGate,
  AGE_GATE_MESSAGE_MAX,
  AGE_GATE_TITLE_MAX,
} = await import("@/lib/age-gate/shared");
const { createAgeGatePass, verifyAgeGatePass, AGE_GATE_PASS_TTL_SECONDS } =
  await import("@/lib/age-gate/pass");

const age = { minimum: 18, answer: "yes-no" as const, underAgeUrl: null };

describe("normalizeAgeGate", () => {
  it("keeps an age question or a notice, and stores a gate that asks nothing as null", () => {
    expect(normalizeAgeGate({ age })).toEqual({
      age,
      notice: null,
      logo: null,
    });
    expect(normalizeAgeGate({ age: null, notice: null })).toBeNull();
    expect(normalizeAgeGate(null)).toBeNull();
  });

  it("takes 13 to 99 as whole numbers only", () => {
    for (const minimum of [13, 18, 21, 99]) {
      expect(normalizeAgeGate({ age: { ...age, minimum } })?.age?.minimum).toBe(
        minimum,
      );
    }
    for (const minimum of [12, 100, 18.5]) {
      expect(() => normalizeAgeGate({ age: { ...age, minimum } })).toThrow();
    }
  });

  it("takes https links only, without credentials", () => {
    const withUrl = (underAgeUrl: string) =>
      normalizeAgeGate({ age: { ...age, underAgeUrl } })?.age?.underAgeUrl;
    expect(withUrl("https://kids.example/path")).toBe(
      "https://kids.example/path",
    );
    expect(withUrl("")).toBeNull();
    for (const bad of [
      "http://kids.example/",
      "javascript:alert(1)",
      "https://user:pw@kids.example/",
      "kids.example",
    ]) {
      expect(() => withUrl(bad)).toThrow();
    }
  });

  it("keeps the notice's line breaks, trims, and checks lengths", () => {
    const gate = normalizeAgeGate({
      notice: {
        title: "  Before  you go ",
        message: "Line one\r\n\r\n\r\n\r\nLine two",
        checkbox: { label: "" },
        leave: { label: null, url: "https://example.com" },
      },
    });
    expect(gate?.notice).toEqual({
      title: "Before you go",
      message: "Line one\n\nLine two",
      checkbox: { label: null },
      continueLabel: null,
      leave: { label: null, url: "https://example.com/" },
    });
    expect(() =>
      normalizeAgeGate({ notice: { message: "" } }),
    ).toThrow("Write the notice");
    expect(() =>
      normalizeAgeGate({
        notice: { message: "x".repeat(AGE_GATE_MESSAGE_MAX + 1) },
      }),
    ).toThrow();
    expect(() =>
      normalizeAgeGate({
        notice: { message: "Hi", title: "x".repeat(AGE_GATE_TITLE_MAX + 1) },
      }),
    ).toThrow();
    expect(() =>
      normalizeAgeGate({
        notice: { message: "Hi", leave: { label: "Go", url: "" } },
      }),
    ).toThrow();
  });

  it("rejects unknown fields", () => {
    expect(() => normalizeAgeGate({ age, colour: "red" } as never)).toThrow();
  });
});

describe("parseAgeGate", () => {
  it("never throws on what's stored, and reads a broken gate as none", () => {
    expect(parseAgeGate(null)).toBeNull();
    expect(parseAgeGate("yes")).toBeNull();
    expect(parseAgeGate({ age: { minimum: 5 } })).toBeNull();
    expect(parseAgeGate({ age })?.age?.minimum).toBe(18);
  });
});

describe("ageOn", () => {
  const today = { year: 2026, month: 12, day: 22 };
  it("counts whole years, the birthday included", () => {
    expect(ageOn({ year: 2008, month: 12, day: 22 }, today)).toBe(18);
    expect(ageOn({ year: 2008, month: 12, day: 23 }, today)).toBe(17);
    expect(ageOn({ year: 2005, month: 1, day: 1 }, today)).toBe(21);
  });
});

describe("the hosted page's pass", () => {
  const code = { id: "code_1", slug: "Beer123" };
  const now = new Date("2026-12-22T12:00:00Z");

  it("opens that code's page until it expires", () => {
    const pass = createAgeGatePass(code, now);
    expect(verifyAgeGatePass(code, pass, now)).toBe(true);
    const later = new Date(now.getTime() + AGE_GATE_PASS_TTL_SECONDS * 1000);
    expect(verifyAgeGatePass(code, pass, later)).toBe(false);
  });

  it("is refused for another code, a changed signature or nothing", () => {
    const pass = createAgeGatePass(code, now);
    expect(verifyAgeGatePass({ ...code, slug: "Other1" }, pass, now)).toBe(
      false,
    );
    expect(verifyAgeGatePass(code, `${pass.slice(0, -1)}A`, now)).toBe(
      pass.endsWith("A") ? true : false,
    );
    expect(verifyAgeGatePass(code, null, now)).toBe(false);
    expect(verifyAgeGatePass(code, "123.abc", now)).toBe(false);
  });
});

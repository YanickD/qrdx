// Blog comments' rules (lib/blog/rules.ts): the text as stored, what's
// refused, the edit window, where a reply goes, and the name a comment
// shows (a handle, else a first name; never an address or its local part).
import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_CHARS,
  charCount,
  cleanCommentText,
  commentAuthor,
  commentTextProblem,
  countLinks,
  EDIT_WINDOW_MS,
  replyPlacement,
  withinEditWindow,
} from "@/lib/blog/rules";

// Invisible characters, built from code points so none sits in the source.
const RLO = String.fromCodePoint(0x202e);
const LRI = String.fromCodePoint(0x2066);
const ZWSP = String.fromCodePoint(0x200b);
const BOM = String.fromCodePoint(0xfeff);
const ZWJ = String.fromCodePoint(0x200d);

describe("cleanCommentText", () => {
  it("keeps line breaks, one empty line at most, and trims", () => {
    expect(cleanCommentText("  First line  \r\n\r\n\r\n\nSecond\tline  ")).toBe(
      "First line\n\nSecond line",
    );
  });

  it("drops controls and characters that reorder or hide text", () => {
    expect(cleanCommentText(`a\u0000b${RLO}c${LRI}d${ZWSP}e${BOM}f`)).toBe(
      "abcdef",
    );
  });

  it("keeps zero-width joiners and tag characters (emoji sequences need them)", () => {
    const family = `👩${ZWJ}👩${ZWJ}👧`;
    expect(cleanCommentText(family)).toBe(family);
    const scotland = `🏴${[0xe0067, 0xe0062, 0xe0073, 0xe0063, 0xe0074, 0xe007f].map((c) => String.fromCodePoint(c)).join("")}`;
    expect(cleanCommentText(scotland)).toBe(scotland);
  });
});

describe("commentTextProblem", () => {
  const ok = { canLink: true };

  it("refuses empty text and text over the limit, counting code points", () => {
    expect(commentTextProblem("", ok)).toBe("EMPTY");
    expect(commentTextProblem("😀".repeat(COMMENT_MAX_CHARS), ok)).toBeNull();
    expect(charCount("😀".repeat(COMMENT_MAX_CHARS))).toBe(COMMENT_MAX_CHARS);
    expect(commentTextProblem("a".repeat(COMMENT_MAX_CHARS + 1), ok)).toBe(
      "TOO_LONG",
    );
  });

  it("allows two links, not three", () => {
    expect(
      commentTextProblem("https://a.example and www.b.example", ok),
    ).toBeNull();
    expect(
      commentTextProblem(
        "https://a.example http://b.example www.c.example",
        ok,
      ),
    ).toBe("TOO_MANY_LINKS");
  });

  it("refuses links from young accounts, but not bare names", () => {
    expect(
      commentTextProblem("see https://a.example", { canLink: false }),
    ).toBe("NO_LINKS_YET");
    expect(
      commentTextProblem("I printed it at qrdx.dev", { canLink: false }),
    ).toBeNull();
  });

  it("refuses email addresses but not years or sizes", () => {
    expect(commentTextProblem("write to sam@example.com", ok)).toBe(
      "EMAIL_ADDRESS",
    );
    expect(
      commentTextProblem("In 2025-2026 we used 2.5 x 2.5 cm", ok),
    ).toBeNull();
  });

  it("counts what the blog links", () => {
    expect(
      countLinks("http://a.example, https://b.example/x?y=1 www.c.d"),
    ).toBe(3);
    expect(countLinks("ftp://a.example javascript:alert(1)")).toBe(0);
  });
});

describe("commentAuthor", () => {
  it("shows the handle when there is one", () => {
    expect(
      commentAuthor({ handle: "ana", name: "jdoe1987", email: "jdoe1987@x.y" }),
    ).toEqual({ name: "@ana", handle: "ana" });
  });

  it("shows the first name", () => {
    expect(
      commentAuthor({ handle: null, name: "Sam Lee", email: "sam@x.y" }),
    ).toEqual({ name: "Sam", handle: null });
  });

  it("never shows the address's local part, or a name that looks like a handle", () => {
    expect(
      commentAuthor({ handle: null, name: "jdoe1987", email: "jdoe1987@x.y" }),
    ).toBeNull();
    expect(
      commentAuthor({ handle: null, name: "info", email: "info@x.y" }),
    ).toBeNull();
    expect(
      commentAuthor({ handle: null, name: "sam@x.y", email: "other@x.y" }),
    ).toBeNull();
    expect(
      commentAuthor({ handle: null, name: "", email: "a@x.y" }),
    ).toBeNull();
  });

  it("drops invisible characters from a name", () => {
    expect(
      commentAuthor({ handle: null, name: `${RLO}Sam`, email: "s@x.y" }),
    ).toEqual({ name: "Sam", handle: null });
  });
});

describe("edit window and reply placement", () => {
  it("allows edits for 15 minutes", () => {
    const at = new Date("2026-12-14T10:00:00Z");
    expect(EDIT_WINDOW_MS).toBe(15 * 60_000);
    expect(withinEditWindow(at, new Date("2026-12-14T10:14:59Z"))).toBe(true);
    expect(withinEditWindow(at, new Date("2026-12-14T10:15:01Z"))).toBe(false);
  });

  it("keeps replies one level deep", () => {
    expect(replyPlacement({ id: "top", parentId: null })).toEqual({
      parentId: "top",
      replyToId: "top",
    });
    expect(replyPlacement({ id: "r1", parentId: "top" })).toEqual({
      parentId: "top",
      replyToId: "r1",
    });
  });
});

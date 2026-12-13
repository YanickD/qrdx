// The changelog's entries (content/changelog/*.mdx), which the marketing
// site's /changelogs compiles from the core with lib/changelog-feed.ts: each
// is dated as a day and has its own anchor. Read from disk; nothing else.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { changelogAnchor } from "@/lib/changelog-feed";

describe("content/changelog", () => {
  const dir = path.resolve(import.meta.dirname, "../../content/changelog");
  const files = readdirSync(dir).filter((file) => file.endsWith(".mdx"));

  it("dates every entry as a day", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const source = readFileSync(path.join(dir, file), "utf8");
      const date = /^date:\s*"?([^"\n]+)"?/m.exec(source)?.[1];
      expect(date, file).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("gives every entry a distinct anchor", () => {
    expect(changelogAnchor(["v0.18.0"])).toBe("v0.18.0");
    const anchors = files.map((file) =>
      changelogAnchor([file.replace(/\.mdx$/, "")]),
    );
    expect(new Set(anchors).size).toBe(anchors.length);
  });
});

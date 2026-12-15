// The /community overview's "Kinds of code" strip (lib/community/kinds.ts,
// components/community/kinds-strip.tsx): every kind of code QRdx makes, in
// order, each leading where it's browsed or made; a list only while it has
// something published, a maker page always; counts as copy writes them. The
// scene still it shows is one the app ships.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COMMUNITY_ART_HREF,
  KIND_ORDER,
  KINDS,
  type KindCounts,
  kindCountLabel,
  visibleKinds,
} from "@/lib/community/kinds";
import { DEFAULT_SCENE } from "@/lib/scene-link";

const all: KindCounts = {
  "ai-art": 279,
  scenes: 4,
  themes: 71,
  frames: 1126,
  templates: 5,
  kits: 3,
  collections: 7,
  barcodes: 23,
};

describe("the kinds", () => {
  it("lead to the community's tabs, the scene maker and the barcode generator", () => {
    expect(
      KIND_ORDER.map((kind) => [KINDS[kind].label, KINDS[kind].href]),
    ).toEqual([
      ["AI art", COMMUNITY_ART_HREF],
      ["3D scenes", "/qr-scenes"],
      ["Styled codes", "/community/themes"],
      ["Frames", "/community/frames"],
      ["Page templates", "/community/templates"],
      ["Kits", "/community/kits"],
      ["Collections", "/community/collections"],
      ["Barcodes", "/barcode-generator"],
    ]);
    expect(COMMUNITY_ART_HREF).toBe("/community/ai-art");
  });

  it("show every kind when everything has something", () => {
    expect(visibleKinds(all)).toEqual([...KIND_ORDER]);
  });

  it("leave out an empty list, but never a maker", () => {
    const shown = visibleKinds({
      ...all,
      "ai-art": 0,
      kits: 0,
      collections: 0,
      templates: null,
      scenes: null,
      barcodes: 0,
    });
    expect(shown).toEqual(["scenes", "themes", "frames", "barcodes"]);
  });

  it("count as copy writes them, with a list's cap as a floor", () => {
    expect(kindCountLabel("frames", 1126)).toBe("1,126 frames");
    expect(kindCountLabel("ai-art", 1)).toBe("1 ready-made design");
    expect(kindCountLabel("ai-art", 279)).toBe("279 ready-made designs");
    expect(kindCountLabel("collections", 200, 200)).toBe("200+ collections");
    expect(kindCountLabel("collections", 199, 200)).toBe("199 collections");
    expect(kindCountLabel("themes", null)).toBeNull();
  });

  it("show a 3D scene still the app ships", () => {
    const still = join(
      process.cwd(),
      "public/images/qr-scenes",
      `${DEFAULT_SCENE}-example.webp`,
    );
    expect(existsSync(still)).toBe(true);
  });
});

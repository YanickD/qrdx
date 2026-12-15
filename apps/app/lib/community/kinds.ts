// The kinds of code QRdx makes, as the /community overview's strip lists
// them (components/community/kinds-strip.tsx): each one's name, where you
// browse or make it, and how its count reads. Pure (no database), so the
// rules are tested on their own; the counts come from lib/community/home.ts
// (queries) and from code. Safe to import anywhere.

import { formatCount } from "@/lib/format-count";

/** The community's AI art tab: the ready-made designs (lib/ready-art). */
export const COMMUNITY_ART_HREF = "/community/ai-art";

export type CodeKind =
  | "ai-art"
  | "scenes"
  | "themes"
  | "frames"
  | "templates"
  | "kits"
  | "collections"
  | "barcodes";

export interface KindSpec {
  /** What the strip calls it */
  label: string;
  /** Where you browse it (a community tab) or make it (a maker page) */
  href: string;
  /**
   * "browse": a list of what's published, shown only when it has any;
   * "make": a page that makes it, always there.
   */
  role: "browse" | "make";
  /** The count's noun: "1 design", "279 designs" */
  noun: { one: string; many: string };
}

/** Every kind, in the strip's order. */
export const KIND_ORDER: readonly CodeKind[] = [
  "ai-art",
  "scenes",
  "themes",
  "frames",
  "templates",
  "kits",
  "collections",
  "barcodes",
];

export const KINDS: Record<CodeKind, KindSpec> = {
  "ai-art": {
    label: "AI art",
    href: COMMUNITY_ART_HREF,
    role: "browse",
    noun: { one: "ready-made design", many: "ready-made designs" },
  },
  scenes: {
    label: "3D scenes",
    href: "/qr-scenes",
    role: "make",
    noun: { one: "scene", many: "scenes" },
  },
  themes: {
    label: "Styled codes",
    href: "/community/themes",
    role: "browse",
    noun: { one: "theme", many: "themes" },
  },
  frames: {
    label: "Frames",
    href: "/community/frames",
    role: "browse",
    noun: { one: "frame", many: "frames" },
  },
  templates: {
    label: "Page templates",
    href: "/community/templates",
    role: "browse",
    noun: { one: "template", many: "templates" },
  },
  kits: {
    label: "Kits",
    href: "/community/kits",
    role: "browse",
    noun: { one: "kit", many: "kits" },
  },
  collections: {
    label: "Collections",
    href: "/community/collections",
    role: "browse",
    noun: { one: "collection", many: "collections" },
  },
  barcodes: {
    label: "Barcodes",
    href: "/barcode-generator",
    role: "make",
    noun: { one: "format", many: "formats" },
  },
};

/**
 * How many of each kind there are: a list's published items, a maker's
 * choices (scenes, barcode formats). null when it can't be told (the count
 * line is left out then).
 */
export type KindCounts = Record<CodeKind, number | null>;

/**
 * The kinds to show, in order: a list only when something is published in
 * it (as the tabs come and go), a maker page always.
 */
export function visibleKinds(counts: KindCounts): CodeKind[] {
  return KIND_ORDER.filter(
    (kind) => KINDS[kind].role === "make" || (counts[kind] ?? 0) > 0,
  );
}

/**
 * A list that reads its items with a cap (lib/community/queries.ts
 * listItems: 200) can't count past it: it says "200+".
 */
export function kindCountLabel(
  kind: CodeKind,
  count: number | null,
  cap?: number,
): string | null {
  if (count === null) return null;
  const { one, many } = KINDS[kind].noun;
  if (cap !== undefined && count >= cap) {
    return `${formatCount(cap)}+ ${many}`;
  }
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

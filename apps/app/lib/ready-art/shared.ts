// Ready-made AI art designs: what the gallery pages, the claim dialog, the
// generation script and the tests share. Client-safe and pure: the queries
// and the claim are in ./server.ts, the reserved slugs in ./reserved-slugs.ts.
//
// A design is a finished AI art code (made by scripts/ai/ready-art-generate.ts
// on the app's art pipeline, kept only when it scans) painted over its own
// short link, qrdx.dev/q/<slug>. Claiming one makes that link a dynamic code
// in the claimer's workspace; the design then leaves the gallery for good.

import { READY_ART_ALLOWANCE } from "@/lib/plan-allowances";
import type { Plan } from "@/lib/pricing";

/** What a design is good for, for the gallery's filter (copy: readyArt.useCases). */
export const READY_ART_USE_CASES = [
  "menu",
  "poster",
  "flyer",
  "business-card",
  "packaging",
  "event",
  "wedding",
  "shop",
  "social",
  "travel",
] as const;
export type ReadyArtUseCase = (typeof READY_ART_USE_CASES)[number];

/** The colour names a design's colours fall in (copy: readyArt.colors). */
export const READY_ART_COLORS = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
  "brown",
  "black",
  "white",
  "grey",
] as const;
export type ReadyArtColor = (typeof READY_ART_COLORS)[number];

/** Designs a gallery page shows. */
export const READY_ART_PAGE_SIZE = 24;
/** Related designs under a design. */
export const READY_ART_RELATED = 8;
/** Longest search the gallery takes. */
export const READY_ART_QUERY_MAX = 80;

export const isReadyArtUseCase = (value: unknown): value is ReadyArtUseCase =>
  typeof value === "string" &&
  (READY_ART_USE_CASES as readonly string[]).includes(value);

export const isReadyArtColor = (value: unknown): value is ReadyArtColor =>
  typeof value === "string" &&
  (READY_ART_COLORS as readonly string[]).includes(value);

/** A design's page. */
export const readyArtHref = (slug: string) =>
  `/ai/art/gallery/${encodeURIComponent(slug)}`;
export const READY_ART_GALLERY_HREF = "/ai/art/gallery";

// ── Colours ────────────────────────────────────────────────────────────────

/** "#1a2b3c" → [26, 43, 60]; null for anything else. */
export function parseHex(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = Number.parseInt(match[1] as string, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Hue (0-360), saturation and lightness (0-1) of an RGB colour. */
function hsl([r, g, b]: [number, number, number]) {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { hue: 0, saturation: 0, lightness };
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue =
    max === rn
      ? ((gn - bn) / delta) % 6
      : max === gn
        ? (bn - rn) / delta + 2
        : (rn - gn) / delta + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  return { hue, saturation, lightness };
}

/**
 * The colour name a hex colour falls in: greys by lightness first, browns
 * (dark or muted oranges), then the hue's band.
 */
export function colorName(hex: string): ReadyArtColor | null {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const { hue, saturation, lightness } = hsl(rgb);
  if (lightness < 0.14) return "black";
  if (lightness > 0.9 && saturation < 0.5) return "white";
  if (saturation < 0.16) {
    if (lightness > 0.82) return "white";
    return lightness < 0.22 ? "black" : "grey";
  }
  if (hue >= 15 && hue < 45 && (lightness < 0.42 || saturation < 0.4)) {
    return "brown";
  }
  if (hue < 12 || hue >= 345) return lightness > 0.72 ? "pink" : "red";
  if (hue < 42) return "orange";
  if (hue < 68) return "yellow";
  if (hue < 160) return "green";
  if (hue < 195) return "teal";
  if (hue < 255) return "blue";
  if (hue < 290) return "purple";
  return "pink";
}

/** The distinct colour names of a palette, in its order. */
export function colorNames(palette: readonly string[]): ReadyArtColor[] {
  const names: ReadyArtColor[] = [];
  for (const hex of palette) {
    const name = colorName(hex);
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

// ── Allowance ──────────────────────────────────────────────────────────────

export interface ReadyArtAllowance {
  plan: Plan;
  /** Designs the plan includes in its period */
  limit: number;
  /** "total": Free's one design, ever; "month": a calendar month (UTC) */
  per: "total" | "month";
  used: number;
  remaining: number;
  /** ISO date the monthly allowance resets; null for "total" */
  resetsAt: string | null;
}

/**
 * The claims that count, and from when: Free counts the person's claims made
 * on Free, ever; Pro and Business count the workspace's claims since the
 * first of this month (UTC), the month AI art counts (lib/ai/art.ts
 * artCreditWindow).
 */
export function readyArtWindow(
  plan: Plan,
  now = new Date(),
): { per: "total" | "month"; start: Date | null; resetsAt: Date | null } {
  const { per } = READY_ART_ALLOWANCE[plan];
  if (per === "total") return { per, start: null, resetsAt: null };
  return {
    per,
    start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    resetsAt: new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    ),
  };
}

export function readyArtAllowance(
  plan: Plan,
  used: number,
  now = new Date(),
): ReadyArtAllowance {
  const { count } = READY_ART_ALLOWANCE[plan];
  const { per, resetsAt } = readyArtWindow(plan, now);
  return {
    plan,
    limit: count,
    per,
    used,
    remaining: Math.max(0, count - used),
    resetsAt: resetsAt?.toISOString() ?? null,
  };
}

// ── What the pages show ────────────────────────────────────────────────────

export type ReadyArtImageFile = "full" | "display" | "thumb";

/** One design as the pages and the API show it (never who claimed it). */
export interface ReadyArtView {
  id: string;
  slug: string;
  status: "available" | "claimed" | "retired";
  title: string;
  description: string;
  presetId: string;
  category: string;
  mode: string;
  subjectTags: string[];
  useCases: string[];
  colors: string[];
  colorNames: string[];
  scanScore: number;
  /** The short link the art encodes */
  shortLink: string;
  /** The tagged pictures (they don't scan); null once retired */
  images: {
    display: { url: string; width: number; height: number };
    thumb: { url: string; width: number; height: number };
  } | null;
  createdAt: string;
}

/** The in-browser scan score's grade (qrdx scan-score.ts gradeFor): 85+ great, 65+ ok. */
export function scanGradeOf(score: number): "great" | "ok" | "risky" {
  return score >= 85 ? "great" : score >= 65 ? "ok" : "risky";
}

export interface ReadyArtFilters {
  category?: string;
  style?: string;
  use?: ReadyArtUseCase;
  color?: ReadyArtColor;
  q?: string;
  page?: number;
}

/** The gallery's filters from its query string; anything unknown is dropped. */
export function parseReadyArtFilters(
  params: Record<string, string | string[] | undefined>,
): ReadyArtFilters {
  const one = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };
  const filters: ReadyArtFilters = {};
  const id = /^[a-z][a-z0-9-]{0,63}$/;
  const category = one("category");
  if (category && id.test(category)) filters.category = category;
  const style = one("style");
  if (style && id.test(style)) filters.style = style;
  const use = one("use");
  if (isReadyArtUseCase(use)) filters.use = use;
  const color = one("color");
  if (isReadyArtColor(color)) filters.color = color;
  const q = one("q")?.slice(0, READY_ART_QUERY_MAX);
  if (q) filters.q = q;
  const page = Number(one("page"));
  if (Number.isInteger(page) && page > 1 && page <= 1000) filters.page = page;
  return filters;
}

/** The gallery's URL for a set of filters (page 1 and empty ones left out). */
export function readyArtGalleryHref(filters: ReadyArtFilters): string {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.category) query.set("category", filters.category);
  if (filters.style) query.set("style", filters.style);
  if (filters.use) query.set("use", filters.use);
  if (filters.color) query.set("color", filters.color);
  if (filters.page && filters.page > 1) query.set("page", String(filters.page));
  const search = query.toString();
  return search
    ? `${READY_ART_GALLERY_HREF}?${search}`
    : READY_ART_GALLERY_HREF;
}

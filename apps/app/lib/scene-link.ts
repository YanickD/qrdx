// The /qr-scenes page's link rules (app/[lang]/(home)/qr-scenes,
// components/scene/qr-scenes-tool.tsx). Pure: no DOM, no three.js.
//
// The scene is a plain static code for the link exactly as typed (trimmed):
// never normalised, shortened or sent anywhere. A share link carries it in
// the URL hash (#scene=…&link=…), which browsers never send to a server, so
// it reaches no server log; nothing is stored.

import type { SceneId } from "@/components/scene/scenes";

/** The scenes in the picker's order (components/scene/scenes/index.ts). */
export const SCENE_IDS = [
  "rooftops",
  "towers",
  "books",
  "gifts",
] as const satisfies readonly SceneId[];

/** The scene a page opens on without one in its hash. */
export const DEFAULT_SCENE: SceneId = "rooftops";

/** Longest link a scene takes, in characters, so the code stays readable as a scene. */
export const SCENE_LINK_MAX = 300;

/**
 * The downloaded picture of a scene, px square (Stage.snapshot). At 1,200 px
 * the faced picture decodes with zbarimg; at 1,600 px and up the scenes' fine
 * detail starts to read as edges.
 */
export const SCENE_PICTURE_SIZE = 1200;

export type SceneLinkError = "empty" | "not-a-link" | "not-http" | "too-long";

export type SceneLinkResult =
  | { ok: true; link: string }
  | { ok: false; reason: SceneLinkError };

/** Whether `value` is one of the scenes' ids. */
export function isSceneId(value: unknown): value is SceneId {
  return (SCENE_IDS as readonly unknown[]).includes(value);
}

/**
 * Checks a typed link: an absolute http or https web address, written out
 * with its `//` (`https://…`), with no spaces inside and at most
 * SCENE_LINK_MAX characters. Anything else is refused (javascript:, data:,
 * mailto:, ftp:, relative paths, bare words and domains without a scheme).
 * The link comes back trimmed and otherwise exactly as typed.
 */
export function parseSceneLink(input: string): SceneLinkResult {
  const link = input.trim();
  if (!link) return { ok: false, reason: "empty" };
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return { ok: false, reason: "not-a-link" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "not-http" };
  }
  // "https:example.com" and "https:/example.com" parse, but a phone may not
  // open them as typed; a space would end the link in some readers.
  if (!/^https?:\/\/[^/]/i.test(link) || /\s/.test(link) || !url.hostname) {
    return { ok: false, reason: "not-a-link" };
  }
  // Characters as people count them (an emoji is one), not UTF-16 units.
  if (Array.from(link).length > SCENE_LINK_MAX) {
    return { ok: false, reason: "too-long" };
  }
  return { ok: true, link };
}

/**
 * The share link's hash: `#scene=rooftops&link=https%3A%2F%2F…`. Without a
 * link (the page's example), the scene alone.
 */
export function encodeSceneHash({
  link,
  scene,
}: {
  link?: string;
  scene: SceneId;
}): string {
  const params = new URLSearchParams({ scene });
  if (link) params.set("link", link);
  return `#${params.toString()}`;
}

/**
 * Reads a share link's hash (with or without its `#`). Only valid values
 * come back: a link that passes parseSceneLink, and one of the scenes' ids.
 */
export function decodeSceneHash(hash: string): {
  link?: string;
  scene?: SceneId;
} {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const result: { link?: string; scene?: SceneId } = {};
  const scene = params.get("scene");
  if (isSceneId(scene)) result.scene = scene;
  const typed = params.get("link");
  if (typed !== null) {
    const parsed = parseSceneLink(typed);
    if (parsed.ok) result.link = parsed.link;
  }
  return result;
}

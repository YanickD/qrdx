import { SCENE_GENERATE_RELEASED } from "@repo/availability/releases";
import { RELEASED_SCENE_MESSAGES } from "./catalog";

// The catalog parts the scenes page and its embed send the browser
// (components/i18n/client-messages.tsx): only the released scenes' copy
// (catalog.ts RELEASED_SCENES), and Generate's words only once it's released
// (SCENE_GENERATE_RELEASED, packages/availability/releases.ts).

/**
 * The page's client components (components/scene/qr-scenes-*.tsx), the
 * playground's own wording for the scan score (scene-score-pill.tsx) and
 * for undo and redo, and, once Generate is released, Generate's
 * (components/scene/generate: its section, the faded upgrade gate and the
 * upgrade button).
 */
export const SCENES_PAGE_MESSAGES: readonly string[] = [
  "qrScenes.tool",
  ...RELEASED_SCENE_MESSAGES,
  "qrScenes.editor",
  "qrScenes.share",
  "editor.scanScore",
  "editor.actionBar.undoRedoButtons",
  ...(SCENE_GENERATE_RELEASED
    ? ["qrScenes.generate", "limits.upgradeGate", "limits.meters"]
    : []),
];

/** The embed's: the stage, the released scenes' names and the link back. */
export const SCENES_EMBED_MESSAGES: readonly string[] = [
  "qrScenes.tool",
  ...RELEASED_SCENE_MESSAGES,
  "qrScenes.share",
];

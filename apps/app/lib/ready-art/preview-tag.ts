// The "Preview" tag over a ready-made design's top-right finder square, so
// no public picture of a design scans before it's claimed (owner, 13 Dec
// 2026): the gallery's tiles and the design page's art are made tagged by
// scripts/ai/ready-art-generate.ts, and the page draws the plain-code view
// with the same tag. A finder with its middle covered isn't a finder, and
// every decoder needs all three. The claiming workspace gets the clean file.
// Pure: the script, the page and the tests use it.

export interface ModuleGridBox {
  /** Top-left corner of the code (not of the quiet zone), in pixels */
  left: number;
  top: number;
  /** Module size in pixels */
  pitch: number;
}

export interface TagBox {
  x: number;
  y: number;
  side: number;
}

/** Modules the tag covers across: the finder's 3 × 3 middle and its ring, with room for a drawn code's drift. */
export const PREVIEW_TAG_MODULES = 6;

/**
 * The tag's square, centred on the top-right finder (modules N-7 to N-1
 * across, 0 to 6 down), `scale` times PREVIEW_TAG_MODULES across, kept inside
 * an image `size` px square.
 */
export function previewTagBox(
  grid: ModuleGridBox,
  modules: number,
  size: number,
  scale = 1,
): TagBox {
  const side = Math.round(PREVIEW_TAG_MODULES * scale * grid.pitch);
  const cx = grid.left + (modules - 3.5) * grid.pitch;
  const cy = grid.top + 3.5 * grid.pitch;
  const clamp = (value: number) =>
    Math.min(Math.max(Math.round(value), 0), size - side);
  return { x: clamp(cx - side / 2), y: clamp(cy - side / 2), side };
}

const escapeXml = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string,
  );

/** The tag's type size and hairline for a box, shared by the SVG string and the page's JSX. */
export function previewTagStyle(box: TagBox): { font: number; inset: number } {
  return {
    font: Math.max(9, Math.round(box.side / 6.2)),
    inset: Math.max(1, box.side / 160),
  };
}

/** The tag as SVG elements in an image's own pixels: a white square, a hairline, the word. */
export function previewTagElements(box: TagBox, label: string): string {
  const { font, inset } = previewTagStyle(box);
  return [
    `<rect x="${box.x}" y="${box.y}" width="${box.side}" height="${box.side}" fill="#ffffff"/>`,
    `<rect x="${box.x + inset / 2}" y="${box.y + inset / 2}" width="${box.side - inset}" height="${box.side - inset}" fill="none" stroke="#d4d4d4" stroke-width="${inset}"/>`,
    `<text x="${box.x + box.side / 2}" y="${box.y + box.side / 2}" fill="#171717" font-family="Funnel Sans, Helvetica, Arial, sans-serif" font-size="${font}" font-weight="500" letter-spacing="${(font * 0.02).toFixed(2)}" text-anchor="middle" dominant-baseline="central">${escapeXml(label)}</text>`,
  ].join("");
}

/** A whole SVG the size of the image, to lay over it (sharp's composite). */
export function previewTagOverlay(
  box: TagBox,
  size: number,
  label = "Preview",
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${previewTagElements(box, label)}</svg>`;
}

/** Byte-mode capacity at error correction H, versions 1 to 10. */
const BYTES_AT_H = [7, 14, 24, 44, 64, 84, 98, 119, 137, 167];

/**
 * Modules across the smallest level-H code for `text` (byte mode), as the
 * engine draws a short link; null past version 10 (no short link is that long).
 */
export function modulesAtLevelH(text: string): number | null {
  const bytes = new TextEncoder().encode(text).length;
  const version = BYTES_AT_H.findIndex((capacity) => bytes <= capacity) + 1;
  return version > 0 ? 17 + 4 * version : null;
}

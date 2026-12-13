// The style pages' Open Graph images: the brand frame with the style's
// preview beside the title. The previews are read from public/ on the
// server (next.config.ts traces them into these routes) and handed to
// next/og as PNG, since it doesn't draw WebP; a preview that can't be read
// leaves the card without its picture rather than failing. Each preview is
// resized by sharp to the exact size the card draws it at (next/og's own
// scaling blurs the modules), and a category card's four codes keep a white
// gap between them, so every code scans from the card.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  OG_PICTURE_INNER,
  renderPageOgImage,
} from "@repo/design-system/og/brand";
import type { ReactNode } from "react";
import sharp from "sharp";
import { aiArtPresetPreview } from "@/components/sections/ai-art/preset-meta";
import { STYLE_PREVIEW_SIZE } from "./catalogue";

/**
 * The white gap between two codes on a card, and the margin round them. Kept
 * small so the codes are as big as they can be. The sizes were picked by
 * decoding every preview at each candidate size: at 308 px all of them
 * scanned, at 316 two didn't (comic book, retro-futurism); for the four, at
 * 142 px one of them (cozy cats) no longer scanned and at 150 px all did.
 */
const GAP = 8;
const PAD = 4;

/** A style card's code: the picture box less a 4 px white margin. */
export const OG_CODE_SIDE = OG_PICTURE_INNER - 2 * PAD;
/** A category card's four codes, two by two. */
export const OG_QUAD_SIDE = (OG_PICTURE_INNER - 2 * PAD - GAP) / 2;

/**
 * A preview as a PNG data: URL `side` pixels square for a card, or null
 * when it can't be read.
 */
export async function previewDataUrl(
  styleId: string,
  side: number = OG_CODE_SIDE,
): Promise<string | null> {
  const file = join(process.cwd(), "public", aiArtPresetPreview(styleId));
  try {
    let image = sharp(await readFile(file));
    if (side !== STYLE_PREVIEW_SIZE) image = image.resize(side, side);
    const png = await image.png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "og.style_preview_missing",
        style: styleId,
        message: error instanceof Error ? error.message : String(error),
      }),
    );
    return null;
  }
}

/**
 * Codes centred on white: one, or rows of them (the category card's two by
 * two). Each is drawn `side` pixels square, the size previewDataUrl made it.
 */
export function OgCodes({
  rows,
  side,
}: {
  rows: string[][];
  side: number;
}): ReactNode {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        gap: GAP,
        background: "#ffffff",
      }}
    >
      {rows.map((row) => (
        <div key={row.join()} style={{ display: "flex", gap: GAP }}>
          {row.map((src) => (
            <img
              alt=""
              height={side}
              key={src}
              src={src}
              style={{ width: side, height: side }}
              width={side}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export async function renderStyleOgImage({
  label,
  title,
  description,
  footer,
  preview,
}: {
  label: string;
  title: string;
  description: string;
  footer: string;
  /** The preview's data: URL (previewDataUrl at OG_CODE_SIDE). */
  preview: string | null;
}) {
  return renderPageOgImage({
    label,
    title,
    description,
    footer,
    picture: preview ? (
      <OgCodes rows={[[preview]]} side={OG_CODE_SIDE} />
    ) : undefined,
  });
}

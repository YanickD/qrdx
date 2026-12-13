// The style pages' Open Graph images: the brand frame with the style's
// preview beside the title. The previews are read from public/ on the
// server (next.config.ts traces them into these routes) and handed to
// next/og as PNG, since it doesn't draw WebP; a preview that can't be read
// leaves the card without its picture rather than failing.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  OG_PICTURE_SIZE,
  renderPageOgImage,
} from "@repo/design-system/og/brand";
import sharp from "sharp";
import { aiArtPresetPreview } from "@/components/sections/ai-art/preset-meta";

/** A preview as a data: URL for the card, or null when it can't be read. */
export async function previewDataUrl(styleId: string): Promise<string | null> {
  const file = join(process.cwd(), "public", aiArtPresetPreview(styleId));
  try {
    const png = await sharp(await readFile(file)).png().toBuffer();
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
  /** The preview's data: URL (previewDataUrl). */
  preview: string | null;
}) {
  return renderPageOgImage({
    label,
    title,
    description,
    footer,
    picture: preview ? (
      // biome-ignore lint/performance/noImgElement: drawn by next/og, not the browser
      <img
        alt=""
        height={OG_PICTURE_SIZE}
        src={preview}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
        width={OG_PICTURE_SIZE}
      />
    ) : undefined,
  });
}

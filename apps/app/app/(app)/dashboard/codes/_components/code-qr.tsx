"use client";

import { track } from "@repo/analytics";
import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowDown2, Import as Download, Printer } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  DOWNLOAD_FORMATS,
  downloadQRCode,
  GIFScanError,
  getQRData,
  QRCode,
} from "qrdx";
import { useState } from "react";
import { markSpotlightSeen } from "@/actions/spotlights";
import { storedStyleDefaults } from "@/config/qr";
import { downloadLookProps } from "@/lib/analytics/download-look";
import { DEFAULT_QR_LOGO } from "@/lib/constants";
import { styleEngineOptions } from "@/lib/qr-design/engine-options";
import { soundEvent } from "@/lib/sound/emit";
import type { ThemeStyles } from "@/types/theme";

const DOWNLOAD_SIZE = 1024;

/**
 * The files a saved code downloads as; WebP is lossless, JPG and BMP (an
 * uncompressed 24-bit bitmap) can't keep a transparent background, so it
 * comes out white, ICO a favicon with the code at 16, 32, 48 and 256 px,
 * GIF holds at most 256 colors (a design that would stop scanning when
 * reduced to them is refused).
 */
export type CodeImageFormat =
  | "png"
  | "webp"
  | "jpg"
  | "gif"
  | "bmp"
  | "ico"
  | "tiff"
  | "tiff-cmyk"
  | "svg";
/** The Download button's menu: every format but PNG, its main half's. */
const MENU_FORMATS: CodeImageFormat[] = [
  "webp",
  "svg",
  "jpg",
  "gif",
  "bmp",
  "ico",
  "tiff",
  "tiff-cmyk",
];
const FORMAT_LABELS: Record<CodeImageFormat, string> = {
  png: "PNG",
  webp: "WebP",
  jpg: "JPG",
  gif: "GIF",
  bmp: "BMP",
  ico: "ICO",
  tiff: "TIFF",
  "tiff-cmyk": "CMYK TIFF",
  svg: "SVG",
};

const resolveStyle = (style: ThemeStyles | null | undefined): ThemeStyles =>
  style ?? storedStyleDefaults;

/** The code's saved design rendered with its short link. */
export function CodeQr({
  value,
  style,
  className,
}: {
  value: string;
  style: ThemeStyles | null | undefined;
  className?: string;
}) {
  const s = resolveStyle(style);
  return (
    <div
      className={cn(
        "flex aspect-square items-center justify-center [&_svg]:size-full",
        className,
      )}
    >
      <QRCode
        bgColor={s.bgColor}
        bodyPattern={s.bodyPattern}
        cornerEyeDotPattern={s.cornerEyeDotPattern}
        cornerEyePattern={s.cornerEyePattern}
        dotColor={s.dotColor}
        eyeColor={s.eyeColor}
        fgColor={s.fgColor}
        hideLogo={!s.showLogo}
        level={s.level}
        frame={s.frame}
        logo={s.customLogo ?? DEFAULT_QR_LOGO}
        margin={s.margin}
        value={value}
        {...styleEngineOptions(s, value)}
      />
    </div>
  );
}

/**
 * Any value in a saved design (the default look for `null`) as a file, the
 * way saved codes download: the engine's own download at 1,024 px.
 */
export async function downloadStyledQr(
  value: string,
  style: ThemeStyles | null,
  format: CodeImageFormat,
  filename: string,
): Promise<void> {
  const s = resolveStyle(style);
  await downloadQRCode(
    {
      ...getQRData({
        value,
        fgColor: s.fgColor,
        bgColor: s.bgColor,
        eyeColor: s.eyeColor,
        dotColor: s.dotColor,
        bodyPattern: s.bodyPattern,
        hideLogo: !s.showLogo,
        logo: s.customLogo ?? DEFAULT_QR_LOGO,
        margin: s.margin,
        level: s.level,
        ...styleEngineOptions(s, value),
      }),
      level: s.level,
      cornerEyePattern: s.cornerEyePattern,
      cornerEyeDotPattern: s.cornerEyeDotPattern,
      frame: s.frame,
    },
    {
      format,
      size: { width: DOWNLOAD_SIZE, height: DOWNLOAD_SIZE },
      filename: `${filename}${DOWNLOAD_FORMATS[format].nameSuffix ?? ""}.${DOWNLOAD_FORMATS[format].extension}`,
    },
  );
}

export async function downloadCodeQr(
  code: { slug: string; shortLink: string; style: ThemeStyles | null },
  format: CodeImageFormat,
): Promise<void> {
  const s = resolveStyle(code.style);
  await downloadStyledQr(
    code.shortLink,
    code.style,
    format,
    `qrdx-${code.slug}`,
  );
  soundEvent("download");
  // Home's first steps: "Download it for print" is done (first-steps-card.tsx).
  markSpotlightSeen("first-download").catch(() => undefined);
  track("qr_downloaded", {
    format,
    source: "dashboard",
    content_type: "dynamic",
    // A saved code downloads without art (see the props above)
    ...downloadLookProps({ ...s, art: undefined }),
  });
}

/**
 * One Download button for a saved code: its main half saves a PNG at
 * DOWNLOAD_SIZE, its menu every other format and, with `onPrintReady`,
 * the playground's print-ready PDF or EPS.
 */
export function CodeDownloadButtons({
  code,
  onPrintReady,
  className,
}: {
  code: { slug: string; shortLink: string; style: ThemeStyles | null };
  /** Opens the print-ready flow; left out, the menu has no print item */
  onPrintReady?: () => void;
  className?: string;
}) {
  const t = useTranslations("app.dashboard.codes.codeQr");
  const [pending, setPending] = useState<CodeImageFormat | null>(null);

  const download = async (format: CodeImageFormat) => {
    setPending(format);
    try {
      await downloadCodeQr(code, format);
    } catch (error) {
      // Trying again can't help a GIF the palette would break: say why
      toast.error(
        error instanceof GIFScanError
          ? t("gifWouldNotScan")
          : t("downloadFailedPleaseTryAgain"),
      );
    } finally {
      setPending(null);
    }
  };

  return (
    // Two halves on one edge: the menu's half drops its start border.
    <div className={cn("qc-dl flex w-full", className)}>
      <Button
        className="min-w-0 flex-1"
        disabled={pending !== null}
        onClick={() => download("png")}
        size="sm"
        variant="outline"
      >
        <Download />
        {t("downloadPng")}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={t("otherFormats")}
            className="w-8 shrink-0 px-0"
            disabled={pending !== null}
            size="sm"
            variant="outline"
          >
            <ArrowDown2 />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {MENU_FORMATS.map((format) => (
            <DropdownMenuItem key={format} onSelect={() => download(format)}>
              <Download />
              {FORMAT_LABELS[format]}
            </DropdownMenuItem>
          ))}
          {onPrintReady && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onPrintReady}>
                <Printer />
                {t("printReady")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

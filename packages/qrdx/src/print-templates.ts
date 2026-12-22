/** biome-ignore-all lint/style/noMagicNumbers: physical print measurements in mm and pt */
import type { jsPDF as JsPDF } from "jspdf";
import type { QRProps } from "../types";
import { downloadFile } from "./download";
import { loadJsPDF } from "./jspdf";
import {
  drawQRCodeOnPDF,
  getQRModuleCount,
  type PrintColorMode,
} from "./print";
import { getScanScore, type ScanScoreResult } from "./scan-score";
import { COORD_DECIMALS } from "./utils/fmt";
import { parseColor, rgbToCmyk } from "./utils/parse-color";

// ── Physical constants ──────────────────────────────────────────────────────

const MM_PER_INCH = 25.4;
const CROP_MARK_LENGTH = 5;
const CROP_MARK_GAP = 2;
const CROP_MARK_WIDTH = 0.25 * (MM_PER_INCH / 72); // 0.25pt hairline
const GUIDE_LINE_WIDTH = 0.2;
const MIN_MODULE_MM = 0.4;
/** Scan distance per mm of module (10:1 at 25 modules = 250). */
const SCAN_DISTANCE_PER_MODULE = 250;

// ── Template & paper definitions ────────────────────────────────────────────

export type CollateralTemplateId =
  | "table-tent"
  | "counter-sign"
  | "window-sticker"
  | "business-card"
  | "hang-tag";

export type CollateralSizeId =
  | "tent-a6"
  | "tent-us"
  | "a4"
  | "a5"
  | "letter"
  | "sticker-100"
  | "sticker-150"
  | "card-iso"
  | "card-us"
  | "tag-50x90"
  | "tag-us";

export interface CollateralSizeSpec {
  id: CollateralSizeId;
  label: string;
  /** Finished (trimmed) width in millimetres */
  widthMm: number;
  /** Finished (trimmed) height in millimetres (unfolded for bi-fold table tents) */
  heightMm: number;
}

export interface CollateralTemplateSpec {
  id: CollateralTemplateId;
  name: string;
  shortDescription: string;
  defaultSize: CollateralSizeId;
  sizes: readonly CollateralSizeSpec[];
  defaultScanDistanceMm: number;
  defaultBleedMm: number;
  supportsFoldGuide: boolean;
  supportsCutGuide: boolean;
  supportsPunchHole: boolean;
  defaultCopy: CollateralCopy;
}

export interface CollateralCopy {
  brand?: string;
  headline: string;
  subheadline?: string;
  cta?: string;
  footer?: string;
}

export const PRINT_COLLATERAL_TEMPLATES: readonly CollateralTemplateSpec[] = [
  {
    id: "table-tent",
    name: "Table Tent",
    shortDescription:
      "Bi-fold tent card with center fold guide and upright front + back faces.",
    defaultSize: "tent-a6",
    sizes: [
      {
        id: "tent-a6",
        label: "A6 Bi-Fold (105 × 148 mm per face)",
        widthMm: 105,
        heightMm: 296,
      },
      {
        id: "tent-us",
        label: "4 × 6 in Bi-Fold (101.6 × 152.4 mm per face)",
        widthMm: 101.6,
        heightMm: 304.8,
      },
    ],
    defaultScanDistanceMm: 450,
    defaultBleedMm: 3,
    supportsFoldGuide: true,
    supportsCutGuide: false,
    supportsPunchHole: false,
    defaultCopy: {
      brand: "HOUSE ROASTERY",
      headline: "Scan for the Menu",
      subheadline: "Order and pay right from your table",
      cta: "POINT CAMERA TO OPEN",
      footer: "Free Wi-Fi · qrdx.dev",
    },
  },
  {
    id: "counter-sign",
    name: "Counter Sign / Poster",
    shortDescription:
      "High-visibility poster for counters, walls, and storefronts in A4, A5, or US Letter.",
    defaultSize: "a4",
    sizes: [
      { id: "a4", label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
      { id: "a5", label: "A5 (148 × 210 mm)", widthMm: 148, heightMm: 210 },
      {
        id: "letter",
        label: "US Letter (8.5 × 11 in)",
        widthMm: 215.9,
        heightMm: 279.4,
      },
    ],
    defaultScanDistanceMm: 900,
    defaultBleedMm: 3,
    supportsFoldGuide: false,
    supportsCutGuide: false,
    supportsPunchHole: false,
    defaultCopy: {
      brand: "WELCOME",
      headline: "Scan to Check In",
      subheadline: "Quick mobile access with no app required",
      cta: "OPEN IN CAMERA",
      footer: "qrdx.dev",
    },
  },
  {
    id: "window-sticker",
    name: "Window Sticker / Decal",
    shortDescription:
      "Square rounded decal with die-cut guide line and bleed for storefronts or doors.",
    defaultSize: "sticker-100",
    sizes: [
      {
        id: "sticker-100",
        label: "100 × 100 mm (≈ 4 × 4 in)",
        widthMm: 100,
        heightMm: 100,
      },
      {
        id: "sticker-150",
        label: "150 × 150 mm (≈ 6 × 6 in)",
        widthMm: 150,
        heightMm: 150,
      },
    ],
    defaultScanDistanceMm: 600,
    defaultBleedMm: 3,
    supportsFoldGuide: false,
    supportsCutGuide: true,
    supportsPunchHole: false,
    defaultCopy: {
      brand: "",
      headline: "Scan Here",
      subheadline: "",
      cta: "HOURS · MENU · REVIEWS",
      footer: "",
    },
  },
  {
    id: "business-card",
    name: "Business Card",
    shortDescription:
      "Standard ISO or US horizontal business card with contact details and scannable QR.",
    defaultSize: "card-iso",
    sizes: [
      {
        id: "card-iso",
        label: "ISO / EU (85 × 55 mm)",
        widthMm: 85,
        heightMm: 55,
      },
      {
        id: "card-us",
        label: "US Standard (3.5 × 2 in)",
        widthMm: 88.9,
        heightMm: 50.8,
      },
    ],
    defaultScanDistanceMm: 250,
    defaultBleedMm: 3,
    supportsFoldGuide: false,
    supportsCutGuide: false,
    supportsPunchHole: false,
    defaultCopy: {
      brand: "QRDX STUDIO",
      headline: "Alex Rivera",
      subheadline: "Product Designer",
      cta: "SCAN FOR VCARD",
      footer: "alex@example.com · qrdx.dev",
    },
  },
  {
    id: "hang-tag",
    name: "Packaging Hang Tag",
    shortDescription:
      "Vertical retail hang tag with top punch-hole guide, QR code, and SKU caption.",
    defaultSize: "tag-50x90",
    sizes: [
      {
        id: "tag-50x90",
        label: "Standard (50 × 90 mm)",
        widthMm: 50,
        heightMm: 90,
      },
      {
        id: "tag-us",
        label: "US Retail (2 × 3.5 in)",
        widthMm: 50.8,
        heightMm: 88.9,
      },
    ],
    defaultScanDistanceMm: 250,
    defaultBleedMm: 3,
    supportsFoldGuide: false,
    supportsCutGuide: false,
    supportsPunchHole: true,
    defaultCopy: {
      brand: "EDITION 01",
      headline: "Care & Origin",
      subheadline: "Scan for materials & warranty",
      cta: "SKU-1042",
      footer: "qrdx.dev",
    },
  },
] as const;

export function getCollateralTemplate(
  id: CollateralTemplateId
): CollateralTemplateSpec {
  const found = PRINT_COLLATERAL_TEMPLATES.find((t) => t.id === id);
  if (!found) {
    throw new Error(`Unknown collateral template: ${id}`);
  }
  return found;
}

export function getCollateralSize(
  templateId: CollateralTemplateId,
  sizeId?: CollateralSizeId
): CollateralSizeSpec {
  const template = getCollateralTemplate(templateId);
  const target = sizeId ?? template.defaultSize;
  const found = template.sizes.find((s) => s.id === target);
  return found ?? template.sizes[0];
}

// ── Multi-up Label Sheet presets ────────────────────────────────────────────

export type LabelSheetPresetId =
  | "avery-5160"
  | "avery-5163"
  | "avery-22806"
  | "a4-24"
  | "a4-12";

export interface LabelSheetPreset {
  id: LabelSheetPresetId;
  name: string;
  paper: "US Letter" | "A4";
  pageWidthMm: number;
  pageHeightMm: number;
  columns: number;
  rows: number;
  labelWidthMm: number;
  labelHeightMm: number;
  marginLeftMm: number;
  marginTopMm: number;
  pitchXMm: number;
  pitchYMm: number;
  cornerRadiusMm: number;
  defaultScanDistanceMm: number;
}

export const LABEL_SHEET_PRESETS: readonly LabelSheetPreset[] = [
  {
    id: "avery-5160",
    name: "Avery 5160 (30-up, 2.625 × 1 in)",
    paper: "US Letter",
    pageWidthMm: 215.9,
    pageHeightMm: 279.4,
    columns: 3,
    rows: 10,
    labelWidthMm: 66.675,
    labelHeightMm: 25.4,
    marginLeftMm: 4.7625,
    marginTopMm: 12.7,
    pitchXMm: 69.85,
    pitchYMm: 25.4,
    cornerRadiusMm: 1.5,
    defaultScanDistanceMm: 200,
  },
  {
    id: "avery-5163",
    name: "Avery 5163 (10-up, 4 × 2 in)",
    paper: "US Letter",
    pageWidthMm: 215.9,
    pageHeightMm: 279.4,
    columns: 2,
    rows: 5,
    labelWidthMm: 101.6,
    labelHeightMm: 50.8,
    marginLeftMm: 3.968_75,
    marginTopMm: 12.7,
    pitchXMm: 106.3625,
    pitchYMm: 50.8,
    cornerRadiusMm: 2,
    defaultScanDistanceMm: 350,
  },
  {
    id: "avery-22806",
    name: "Avery 22806 (12-up Square, 2 × 2 in)",
    paper: "US Letter",
    pageWidthMm: 215.9,
    pageHeightMm: 279.4,
    columns: 3,
    rows: 4,
    labelWidthMm: 50.8,
    labelHeightMm: 50.8,
    marginLeftMm: 19.05,
    marginTopMm: 15.875,
    pitchXMm: 63.5,
    pitchYMm: 63.5,
    cornerRadiusMm: 2,
    defaultScanDistanceMm: 300,
  },
  {
    id: "a4-24",
    name: "A4 24-up (70 × 37 mm)",
    paper: "A4",
    pageWidthMm: 210,
    pageHeightMm: 297,
    columns: 3,
    rows: 8,
    labelWidthMm: 70,
    labelHeightMm: 37,
    marginLeftMm: 0,
    marginTopMm: 0.5,
    pitchXMm: 70,
    pitchYMm: 37,
    cornerRadiusMm: 0,
    defaultScanDistanceMm: 250,
  },
  {
    id: "a4-12",
    name: "A4 12-up (99.1 × 42.3 mm)",
    paper: "A4",
    pageWidthMm: 210,
    pageHeightMm: 297,
    columns: 2,
    rows: 6,
    labelWidthMm: 99.1,
    labelHeightMm: 42.3,
    marginLeftMm: 4.7,
    marginTopMm: 21.6,
    pitchXMm: 101.6,
    pitchYMm: 42.3,
    cornerRadiusMm: 1.5,
    defaultScanDistanceMm: 300,
  },
] as const;

export function getLabelSheetPreset(id: LabelSheetPresetId): LabelSheetPreset {
  const found = LABEL_SHEET_PRESETS.find((p) => p.id === id);
  if (!found) {
    throw new Error(`Unknown label sheet preset: ${id}`);
  }
  return found;
}

// ── Collateral Layout Geometry ──────────────────────────────────────────────

export interface CollateralQRBox {
  /** Top-left X in page millimetres */
  x: number;
  /** Top-left Y in page millimetres */
  y: number;
  /** Width & height of square QR code in millimetres */
  size: number;
  /** True on the inverted top panel of a bi-fold table tent */
  rotated?: boolean;
}

export interface CollateralTextSlot {
  role: "brand" | "headline" | "subheadline" | "cta" | "footer";
  x: number;
  y: number;
  maxWidth: number;
  fontSizePt: number;
  fontWeight: "normal" | "bold";
  align: "left" | "center";
  colorRole: "accent" | "ink" | "muted";
  rotated?: boolean;
}

export interface CollateralLayout {
  templateId: CollateralTemplateId;
  sizeId: CollateralSizeId;
  trimWidth: number;
  trimHeight: number;
  bleed: number;
  pageWidth: number;
  pageHeight: number;
  trimX: number;
  trimY: number;
  /** Primary QR width in millimetres (used for preflight validation) */
  qrWidthMm: number;
  qrBoxes: CollateralQRBox[];
  accentBars: { x: number; y: number; width: number; height: number }[];
  foldLines: { x1: number; y1: number; x2: number; y2: number }[];
  cutRect?: {
    x: number;
    y: number;
    width: number;
    height: number;
    radius: number;
  };
  punchHole?: { cx: number; cy: number; r: number };
  textSlots: CollateralTextSlot[];
}

export interface CollateralLayoutOptions {
  templateId: CollateralTemplateId;
  sizeId?: CollateralSizeId;
  bleed?: number;
  cropMarks?: boolean;
}

export function computeCollateralLayout(
  options: CollateralLayoutOptions
): CollateralLayout {
  const template = getCollateralTemplate(options.templateId);
  const size = getCollateralSize(options.templateId, options.sizeId);
  const bleed = Math.min(
    Math.max(options.bleed ?? template.defaultBleedMm, 0),
    10
  );
  const cropMarks = options.cropMarks ?? false;
  const slug = cropMarks ? bleed + CROP_MARK_GAP + CROP_MARK_LENGTH + 1 : bleed;

  const trimX = slug;
  const trimY = slug;
  const trimWidth = size.widthMm;
  const trimHeight = size.heightMm;
  const pageWidth = trimWidth + 2 * slug;
  const pageHeight = trimHeight + 2 * slug;

  const qrBoxes: CollateralQRBox[] = [];
  const accentBars: { x: number; y: number; width: number; height: number }[] =
    [];
  const foldLines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const textSlots: CollateralTextSlot[] = [];
  let cutRect: CollateralLayout["cutRect"];
  let punchHole: CollateralLayout["punchHole"];

  if (options.templateId === "table-tent") {
    const faceH = trimHeight / 2;
    const cx = trimX + trimWidth / 2;
    const qrSize = Math.min(trimWidth * 0.62, faceH * 0.44);
    const maxW = trimWidth - 16;

    // Center fold guide
    foldLines.push({
      x1: trimX - bleed,
      y1: trimY + faceH,
      x2: trimX + trimWidth + bleed,
      y2: trimY + faceH,
    });

    // Bottom face (front, upright)
    const frontTop = trimY + faceH;
    accentBars.push({
      x: trimX - bleed,
      y: frontTop,
      width: trimWidth + 2 * bleed,
      height: 4,
    });
    textSlots.push(
      {
        role: "brand",
        x: cx,
        y: frontTop + 14,
        maxWidth: maxW,
        fontSizePt: 8,
        fontWeight: "bold",
        align: "center",
        colorRole: "accent",
      },
      {
        role: "headline",
        x: cx,
        y: frontTop + 24,
        maxWidth: maxW,
        fontSizePt: 17,
        fontWeight: "bold",
        align: "center",
        colorRole: "ink",
      },
      {
        role: "subheadline",
        x: cx,
        y: frontTop + 31.5,
        maxWidth: maxW,
        fontSizePt: 9,
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
      }
    );
    const frontQrY = frontTop + 40;
    qrBoxes.push({
      x: cx - qrSize / 2,
      y: frontQrY,
      size: qrSize,
      rotated: false,
    });
    textSlots.push(
      {
        role: "cta",
        x: cx,
        y: frontQrY + qrSize + 10,
        maxWidth: maxW,
        fontSizePt: 9.5,
        fontWeight: "bold",
        align: "center",
        colorRole: "accent",
      },
      {
        role: "footer",
        x: cx,
        y: trimY + trimHeight - 8,
        maxWidth: maxW,
        fontSizePt: 7.5,
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
      }
    );

    // Top face (back, rotated 180° around center so it stands upright when folded)
    const backBottom = trimY + faceH;
    accentBars.push({
      x: trimX - bleed,
      y: backBottom - 4,
      width: trimWidth + 2 * bleed,
      height: 4,
    });
    const backQrY = backBottom - 40 - qrSize;
    qrBoxes.push({
      x: cx - qrSize / 2,
      y: backQrY,
      size: qrSize,
      rotated: true,
    });
    textSlots.push(
      {
        role: "brand",
        x: cx,
        y: backBottom - 14,
        maxWidth: maxW,
        fontSizePt: 8,
        fontWeight: "bold",
        align: "center",
        colorRole: "accent",
        rotated: true,
      },
      {
        role: "headline",
        x: cx,
        y: backBottom - 24,
        maxWidth: maxW,
        fontSizePt: 17,
        fontWeight: "bold",
        align: "center",
        colorRole: "ink",
        rotated: true,
      },
      {
        role: "subheadline",
        x: cx,
        y: backBottom - 31.5,
        maxWidth: maxW,
        fontSizePt: 9,
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
        rotated: true,
      },
      {
        role: "cta",
        x: cx,
        y: backQrY - 10,
        maxWidth: maxW,
        fontSizePt: 9.5,
        fontWeight: "bold",
        align: "center",
        colorRole: "accent",
        rotated: true,
      },
      {
        role: "footer",
        x: cx,
        y: trimY + 8,
        maxWidth: maxW,
        fontSizePt: 7.5,
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
        rotated: true,
      }
    );
  } else if (options.templateId === "counter-sign") {
    const cx = trimX + trimWidth / 2;
    const scale = trimWidth / 210; // normalize against A4
    const qrSize = Math.min(trimWidth * 0.56, trimHeight * 0.42);
    const maxW = trimWidth - 28 * scale;

    accentBars.push({
      x: trimX - bleed,
      y: trimY - bleed,
      width: trimWidth + 2 * bleed,
      height: 10 * scale + bleed,
    });
    textSlots.push(
      {
        role: "brand",
        x: cx,
        y: trimY + 26 * scale,
        maxWidth: maxW,
        fontSizePt: Math.round(11 * scale),
        fontWeight: "bold",
        align: "center",
        colorRole: "accent",
      },
      {
        role: "headline",
        x: cx,
        y: trimY + 46 * scale,
        maxWidth: maxW,
        fontSizePt: Math.round(30 * scale),
        fontWeight: "bold",
        align: "center",
        colorRole: "ink",
      },
      {
        role: "subheadline",
        x: cx,
        y: trimY + 60 * scale,
        maxWidth: maxW,
        fontSizePt: Math.round(13 * scale),
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
      }
    );

    const qrY = trimY + trimHeight * 0.28;
    qrBoxes.push({ x: cx - qrSize / 2, y: qrY, size: qrSize });

    textSlots.push(
      {
        role: "cta",
        x: cx,
        y: qrY + qrSize + 18 * scale,
        maxWidth: maxW,
        fontSizePt: Math.round(14 * scale),
        fontWeight: "bold",
        align: "center",
        colorRole: "accent",
      },
      {
        role: "footer",
        x: cx,
        y: trimY + trimHeight - 14 * scale,
        maxWidth: maxW,
        fontSizePt: Math.round(10 * scale),
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
      }
    );
  } else if (options.templateId === "window-sticker") {
    const cx = trimX + trimWidth / 2;
    const scale = trimWidth / 100;
    const inset = 3 * scale;
    cutRect = {
      x: trimX + inset,
      y: trimY + inset,
      width: trimWidth - 2 * inset,
      height: trimHeight - 2 * inset,
      radius: 8 * scale,
    };

    const qrSize = trimWidth * 0.56;
    const qrY = trimY + trimHeight * 0.24;
    const maxW = trimWidth - 16 * scale;

    textSlots.push({
      role: "headline",
      x: cx,
      y: trimY + 17 * scale,
      maxWidth: maxW,
      fontSizePt: Math.round(15 * scale),
      fontWeight: "bold",
      align: "center",
      colorRole: "ink",
    });
    qrBoxes.push({ x: cx - qrSize / 2, y: qrY, size: qrSize });
    textSlots.push({
      role: "cta",
      x: cx,
      y: qrY + qrSize + 9 * scale,
      maxWidth: maxW,
      fontSizePt: Math.round(8.5 * scale),
      fontWeight: "bold",
      align: "center",
      colorRole: "accent",
    });
  } else if (options.templateId === "business-card") {
    const pad = 6;
    const qrSize = Math.min(trimHeight - pad * 2, 34);
    const qrX = trimX + trimWidth - pad - qrSize;
    const qrY = trimY + (trimHeight - qrSize) / 2;
    const leftX = trimX + pad;
    const textMaxW = qrX - leftX - 5;

    accentBars.push({
      x: trimX - bleed,
      y: trimY - bleed,
      width: 3 + bleed,
      height: trimHeight + 2 * bleed,
    });

    qrBoxes.push({ x: qrX, y: qrY, size: qrSize });
    textSlots.push(
      {
        role: "brand",
        x: leftX,
        y: trimY + 11,
        maxWidth: textMaxW,
        fontSizePt: 7,
        fontWeight: "bold",
        align: "left",
        colorRole: "accent",
      },
      {
        role: "headline",
        x: leftX,
        y: trimY + 21,
        maxWidth: textMaxW,
        fontSizePt: 13,
        fontWeight: "bold",
        align: "left",
        colorRole: "ink",
      },
      {
        role: "subheadline",
        x: leftX,
        y: trimY + 27,
        maxWidth: textMaxW,
        fontSizePt: 8.5,
        fontWeight: "normal",
        align: "left",
        colorRole: "muted",
      },
      {
        role: "cta",
        x: leftX,
        y: trimY + trimHeight - 13,
        maxWidth: textMaxW,
        fontSizePt: 6.5,
        fontWeight: "bold",
        align: "left",
        colorRole: "accent",
      },
      {
        role: "footer",
        x: leftX,
        y: trimY + trimHeight - 7,
        maxWidth: textMaxW,
        fontSizePt: 7,
        fontWeight: "normal",
        align: "left",
        colorRole: "muted",
      }
    );
  } else {
    // hang-tag
    const cx = trimX + trimWidth / 2;
    const maxW = trimWidth - 10;
    punchHole = { cx, cy: trimY + 9, r: 2.5 };

    const qrSize = Math.min(trimWidth - 12, 36);
    const qrY = trimY + 34;

    textSlots.push(
      {
        role: "brand",
        x: cx,
        y: trimY + 19,
        maxWidth: maxW,
        fontSizePt: 7,
        fontWeight: "bold",
        align: "center",
        colorRole: "accent",
      },
      {
        role: "headline",
        x: cx,
        y: trimY + 26,
        maxWidth: maxW,
        fontSizePt: 11,
        fontWeight: "bold",
        align: "center",
        colorRole: "ink",
      },
      {
        role: "subheadline",
        x: cx,
        y: trimY + 31,
        maxWidth: maxW,
        fontSizePt: 6.5,
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
      }
    );
    qrBoxes.push({ x: cx - qrSize / 2, y: qrY, size: qrSize });
    textSlots.push(
      {
        role: "cta",
        x: cx,
        y: qrY + qrSize + 7,
        maxWidth: maxW,
        fontSizePt: 8,
        fontWeight: "bold",
        align: "center",
        colorRole: "ink",
      },
      {
        role: "footer",
        x: cx,
        y: trimY + trimHeight - 6,
        maxWidth: maxW,
        fontSizePt: 6.5,
        fontWeight: "normal",
        align: "center",
        colorRole: "muted",
      }
    );
  }

  return {
    templateId: options.templateId,
    sizeId: size.id,
    trimWidth,
    trimHeight,
    bleed,
    pageWidth,
    pageHeight,
    trimX,
    trimY,
    qrWidthMm: qrBoxes[0]?.size ?? 0,
    qrBoxes,
    accentBars,
    foldLines,
    cutRect,
    punchHole,
    textSlots,
  };
}

// ── Label Sheet Layout Geometry ─────────────────────────────────────────────

export interface LabelSlotGeometry {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  qrX: number;
  qrY: number;
  qrSize: number;
  layout: "horizontal" | "vertical";
  textX: number;
  titleY: number;
  skuY: number;
  textMaxWidth: number;
  textAlign: "left" | "center";
  titleFontPt: number;
  skuFontPt: number;
}

export interface LabelSheetLayout {
  preset: LabelSheetPreset;
  pageWidth: number;
  pageHeight: number;
  slotsPerPage: number;
  qrWidthMm: number;
  slots: LabelSlotGeometry[];
}

export function computeLabelSheetLayout(
  presetId: LabelSheetPresetId,
  options?: { showCaptions?: boolean }
): LabelSheetLayout {
  const preset = getLabelSheetPreset(presetId);
  const showCaptions = options?.showCaptions ?? true;
  const isWide = preset.labelWidthMm / preset.labelHeightMm >= 1.45;
  const pad = Math.min(preset.labelHeightMm, preset.labelWidthMm) * 0.1;

  const slots: LabelSlotGeometry[] = [];
  let qrWidthMm = 0;

  for (let row = 0; row < preset.rows; row++) {
    for (let col = 0; col < preset.columns; col++) {
      const x = preset.marginLeftMm + col * preset.pitchXMm;
      const y = preset.marginTopMm + row * preset.pitchYMm;
      const width = preset.labelWidthMm;
      const height = preset.labelHeightMm;

      let qrSize: number;
      let qrX: number;
      let qrY: number;
      let textX: number;
      let titleY: number;
      let skuY: number;
      let textMaxWidth: number;
      let textAlign: "left" | "center";
      let titleFontPt: number;
      let skuFontPt: number;

      if (isWide) {
        qrSize = height - pad * 2;
        if (showCaptions) {
          qrX = x + pad;
          qrY = y + (height - qrSize) / 2;
          const gap = Math.max(2, pad * 0.8);
          textX = qrX + qrSize + gap;
          textMaxWidth = Math.max(8, x + width - pad - textX);
          textAlign = "left";
          titleFontPt = height >= 40 ? 10 : height >= 30 ? 8.5 : 7.5;
          skuFontPt = height >= 40 ? 8 : height >= 30 ? 7 : 6.5;
          titleY = y + height * 0.44;
          skuY = y + height * 0.66;
        } else {
          qrX = x + (width - qrSize) / 2;
          qrY = y + (height - qrSize) / 2;
          textX = x + width / 2;
          textMaxWidth = width - pad * 2;
          textAlign = "center";
          titleFontPt = 8;
          skuFontPt = 7;
          titleY = y + height - pad;
          skuY = y + height - pad;
        }
      } else {
        // Square or portrait label (e.g. Avery 22806)
        const captionBand = showCaptions ? height * 0.24 : 0;
        qrSize = Math.min(width - pad * 2, height - pad * 2 - captionBand);
        qrX = x + (width - qrSize) / 2;
        qrY = showCaptions ? y + pad : y + (height - qrSize) / 2;
        textX = x + width / 2;
        textMaxWidth = width - pad * 2;
        textAlign = "center";
        titleFontPt = 8.5;
        skuFontPt = 7;
        titleY = qrY + qrSize + 4.2;
        skuY = qrY + qrSize + 7.8;
      }

      if (slots.length === 0) {
        qrWidthMm = qrSize;
      }

      slots.push({
        index: row * preset.columns + col,
        row,
        col,
        x,
        y,
        width,
        height,
        qrX,
        qrY,
        qrSize,
        layout: isWide ? "horizontal" : "vertical",
        textX,
        titleY,
        skuY,
        textMaxWidth,
        textAlign,
        titleFontPt,
        skuFontPt,
      });
    }
  }

  return {
    preset,
    pageWidth: preset.pageWidthMm,
    pageHeight: preset.pageHeightMm,
    slotsPerPage: preset.columns * preset.rows,
    qrWidthMm,
    slots,
  };
}

// ── Preflight Validation (getScanScore + physical print-size check) ─────────

export interface PrintPreflightIssue {
  severity: "error" | "warning";
  code:
    | "module-too-small"
    | "below-scan-distance"
    | "scan-score-low"
    | "scan-score-warn";
  message: string;
  suggestion: string;
}

export interface PrintPreflightResult {
  status: "pass" | "warn" | "fail";
  scanScore: ScanScoreResult | null;
  moduleCount: number;
  actualQrWidthMm: number;
  requiredQrWidthMm: number;
  moduleSizeMm: number;
  minModuleMm: number;
  expectedScanDistanceMm: number;
  maxReliableDistanceMm: number;
  issues: PrintPreflightIssue[];
}

export interface PrintPreflightInput {
  qrProps: QRProps;
  /** Printed width of the QR code (quiet zone included) in millimetres */
  qrWidthMm: number;
  /** Expected scanning distance in millimetres */
  expectedScanDistanceMm: number;
  /** Set false to skip getScanScore (defaults to true) */
  runScanScore?: boolean;
  /** Optional precomputed scan score (skips calling getScanScore) */
  scanScore?: ScanScoreResult | null;
  /** Optional custom scorer (defaults to getScanScore) */
  scoreFn?: (props: QRProps) => Promise<ScanScoreResult>;
}

/**
 * Validates a QR code before PDF export: runs `getScanScore` and checks the
 * physical module size and minimum print width for the expected scan distance.
 */
export async function validatePrintPreflight(
  input: PrintPreflightInput
): Promise<PrintPreflightResult> {
  const { qrProps, qrWidthMm, expectedScanDistanceMm } = input;
  const moduleCount = getQRModuleCount(qrProps);
  const moduleSizeMm = qrWidthMm / moduleCount;
  const requiredModuleMm = Math.max(
    expectedScanDistanceMm / SCAN_DISTANCE_PER_MODULE,
    MIN_MODULE_MM
  );
  const requiredQrWidthMm = requiredModuleMm * moduleCount;
  const maxReliableDistanceMm =
    moduleSizeMm >= MIN_MODULE_MM - 1e-9
      ? moduleSizeMm * SCAN_DISTANCE_PER_MODULE
      : 0;

  let scanScore: ScanScoreResult | null = input.scanScore ?? null;
  if (scanScore === null && input.runScanScore !== false) {
    try {
      const scorer = input.scoreFn ?? getScanScore;
      scanScore = await scorer(qrProps);
    } catch {
      scanScore = null;
    }
  }

  const issues: PrintPreflightIssue[] = [];

  if (moduleSizeMm < MIN_MODULE_MM - 1e-9) {
    issues.push({
      severity: "error",
      code: "module-too-small",
      message: `Each QR module is ${moduleSizeMm.toFixed(2)} mm, below the ${MIN_MODULE_MM} mm print minimum.`,
      suggestion: `Use a larger template or label preset (at least ${Math.ceil(MIN_MODULE_MM * moduleCount)} mm QR width) or shorten the URL.`,
    });
  } else if (qrWidthMm + 0.5 < requiredQrWidthMm) {
    issues.push({
      severity: "warning",
      code: "below-scan-distance",
      message: `Printed QR is ${qrWidthMm.toFixed(1)} mm; scanning from ${Math.round(expectedScanDistanceMm)} mm recommends at least ${Math.ceil(requiredQrWidthMm)} mm.`,
      suggestion:
        "Switch to a larger paper size, shorten the encoded URL, or lower the expected scan distance.",
    });
  }

  if (!scanScore) {
    const fg = parseColor(
      typeof qrProps.fgColor === "string" ? qrProps.fgColor : "#000000"
    );
    const bg = parseColor(
      typeof qrProps.bgColor === "string" ? qrProps.bgColor : "#ffffff"
    );
    if (fg && bg && bg.a > 0) {
      const lum = (c: { r: number; g: number; b: number }) => {
        const ch = [c.r, c.g, c.b].map((v) => {
          const s = v / 255;
          return s <= 0.039_28 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
      };
      const l1 = Math.max(lum(fg), lum(bg));
      const l2 = Math.min(lum(fg), lum(bg));
      const ratio = (l1 + 0.05) / (l2 + 0.05);
      if (ratio < 3) {
        issues.push({
          severity: "error",
          code: "scan-score-low",
          message: `Foreground/background contrast ratio is ${ratio.toFixed(1)}:1 (too low to scan reliably).`,
          suggestion:
            "Use a dark foreground on a light background with at least 4.5:1 contrast.",
        });
      } else if (ratio < 4.5) {
        issues.push({
          severity: "warning",
          code: "scan-score-warn",
          message: `Foreground/background contrast ratio is ${ratio.toFixed(1)}:1.`,
          suggestion:
            "Increase contrast to at least 4.5:1 for reliable scanning under dim lighting.",
        });
      }
    }
  } else if (scanScore) {
    const failedChecks = scanScore.checks.filter((c) => !c.passed);
    if (scanScore.grade === "fails" || scanScore.score < 50) {
      issues.push({
        severity: "error",
        code: "scan-score-low",
        message: `Scan score is ${scanScore.score}/100 (${scanScore.grade}).`,
        suggestion:
          failedChecks[0]?.fix ??
          failedChecks[0]?.message ??
          "Increase contrast between foreground and background colors or simplify the QR design.",
      });
    } else if (scanScore.grade === "risky" || scanScore.score < 80) {
      issues.push({
        severity: "warning",
        code: "scan-score-warn",
        message: `Scan score is ${scanScore.score}/100 (${scanScore.grade}).`,
        suggestion:
          failedChecks[0]?.fix ??
          failedChecks[0]?.message ??
          "Consider raising contrast or error correction for more reliable print scans.",
      });
    }
  }

  const hasError = issues.some((i) => i.severity === "error");
  const hasWarning = issues.some((i) => i.severity === "warning");
  const status: PrintPreflightResult["status"] = hasError
    ? "fail"
    : hasWarning
      ? "warn"
      : "pass";

  return {
    status,
    scanScore,
    moduleCount,
    actualQrWidthMm: qrWidthMm,
    requiredQrWidthMm,
    moduleSizeMm,
    minModuleMm: MIN_MODULE_MM,
    expectedScanDistanceMm,
    maxReliableDistanceMm,
    issues,
  };
}

// ── PDF Color & Drawing Helpers ─────────────────────────────────────────────

function setPdfColor(
  pdf: JsPDF,
  kind: "fill" | "draw" | "text",
  colorStr: string,
  cmyk: boolean
): void {
  const parsed = parseColor(colorStr) ?? { r: 0, g: 0, b: 0, a: 1 };
  const set =
    kind === "fill"
      ? pdf.setFillColor.bind(pdf)
      : kind === "draw"
        ? pdf.setDrawColor.bind(pdf)
        : pdf.setTextColor.bind(pdf);
  if (cmyk) {
    const [c, m, y, k] = rgbToCmyk(parsed.r, parsed.g, parsed.b);
    set(c, m, y, k);
  } else {
    set(Math.round(parsed.r), Math.round(parsed.g), Math.round(parsed.b));
  }
}

function setRegistrationStroke(pdf: JsPDF, cmyk: boolean): void {
  if (cmyk) {
    pdf.setDrawColor(1, 1, 1, 1);
  } else {
    pdf.setDrawColor(0, 0, 0);
  }
}

function drawPageCropMarks(
  pdf: JsPDF,
  layout: Pick<
    CollateralLayout,
    "trimX" | "trimY" | "trimWidth" | "trimHeight" | "bleed"
  >,
  cmyk: boolean
): void {
  const { trimX, trimY, trimWidth, trimHeight, bleed } = layout;
  const offset = bleed + CROP_MARK_GAP;
  const left = trimX;
  const right = trimX + trimWidth;
  const top = trimY;
  const bottom = trimY + trimHeight;

  setRegistrationStroke(pdf, cmyk);
  pdf.setLineWidth(CROP_MARK_WIDTH);
  for (const x of [left, right]) {
    const outward = x === left ? -1 : 1;
    for (const y of [top, bottom]) {
      const vertical = y === top ? -1 : 1;
      pdf.line(
        x + outward * offset,
        y,
        x + outward * (offset + CROP_MARK_LENGTH),
        y
      );
      pdf.line(
        x,
        y + vertical * offset,
        x,
        y + vertical * (offset + CROP_MARK_LENGTH)
      );
    }
  }
}

function drawDashedLine(
  pdf: JsPDF,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  dashMm = 2,
  gapMm = 1.5
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const total = Math.hypot(dx, dy);
  if (total <= 0) return;
  const ux = dx / total;
  const uy = dy / total;
  let d = 0;
  while (d < total) {
    const end = Math.min(d + dashMm, total);
    pdf.line(x1 + ux * d, y1 + uy * d, x1 + ux * end, y1 + uy * end);
    d += dashMm + gapMm;
  }
}

function fitText(pdf: JsPDF, text: string, maxWidth: number): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (pdf.getTextWidth(trimmed) <= maxWidth) return trimmed;
  let lo = 0;
  let hi = trimmed.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${trimmed.slice(0, mid)}…`;
    if (pdf.getTextWidth(candidate) <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? `${trimmed.slice(0, lo)}…` : "";
}

// ── Collateral PDF Generation (Single & Multi-Page VDP) ─────────────────────

export interface CollateralItem {
  qrProps: QRProps;
  copy: CollateralCopy;
}

export interface CollateralPDFOptions {
  templateId: CollateralTemplateId;
  sizeId?: CollateralSizeId;
  /** One item for single print, or multiple items for multi-page Variable Data Printing */
  items: CollateralItem[];
  bleed?: number;
  cropMarks?: boolean;
  showGuides?: boolean;
  colorMode?: PrintColorMode;
  paperBackground?: string;
  accentColor?: string;
  inkColor?: string;
  mutedColor?: string;
}

async function createCollateralPDF(
  options: CollateralPDFOptions
): Promise<JsPDF> {
  if (options.items.length === 0) {
    throw new Error("At least one collateral item is required");
  }
  const layout = computeCollateralLayout({
    templateId: options.templateId,
    sizeId: options.sizeId,
    bleed: options.bleed,
    cropMarks: options.cropMarks,
  });
  const cmyk = options.colorMode === "cmyk";
  const paperBg = options.paperBackground ?? "#ffffff";
  const accent = options.accentColor ?? "#111111";
  const ink = options.inkColor ?? "#111111";
  const muted = options.mutedColor ?? "#555555";
  const showGuides = options.showGuides ?? true;

  const jsPDF = await loadJsPDF();
  const pdf = new jsPDF({
    orientation:
      layout.pageWidth > layout.pageHeight ? "landscape" : "portrait",
    unit: "mm",
    format: [layout.pageWidth, layout.pageHeight],
    compress: true,
    floatPrecision: COORD_DECIMALS,
  });
  pdf.setProperties({
    title: `QRdx ${getCollateralTemplate(options.templateId).name}`,
    creator: "qrdx",
  });

  for (let i = 0; i < options.items.length; i++) {
    if (i > 0) {
      pdf.addPage(
        [layout.pageWidth, layout.pageHeight],
        layout.pageWidth > layout.pageHeight ? "landscape" : "portrait"
      );
    }
    const item = options.items[i];

    // Background extending into bleed
    setPdfColor(pdf, "fill", paperBg, cmyk);
    pdf.rect(
      layout.trimX - layout.bleed,
      layout.trimY - layout.bleed,
      layout.trimWidth + 2 * layout.bleed,
      layout.trimHeight + 2 * layout.bleed,
      "F"
    );

    // Accent bars
    for (const bar of layout.accentBars) {
      setPdfColor(pdf, "fill", accent, cmyk);
      pdf.rect(bar.x, bar.y, bar.width, bar.height, "F");
    }

    // Draw vector QR code(s)
    for (const box of layout.qrBoxes) {
      await drawQRCodeOnPDF(pdf, item.qrProps, {
        x: box.x,
        y: box.y,
        width: box.size,
        colorMode: options.colorMode ?? "rgb",
        rotate180: box.rotated,
      });
    }

    // Draw text slots
    for (const slot of layout.textSlots) {
      const value = item.copy[slot.role];
      if (!value?.trim()) continue;
      pdf.setFont("helvetica", slot.fontWeight);
      pdf.setFontSize(slot.fontSizePt);
      const color =
        slot.colorRole === "accent"
          ? accent
          : slot.colorRole === "muted"
            ? muted
            : ink;
      setPdfColor(pdf, "text", color, cmyk);
      const text = fitText(pdf, value, slot.maxWidth);
      if (!text) continue;
      if (slot.rotated) {
        pdf.text(text, slot.x, slot.y, {
          align: slot.align,
          angle: 180,
          baseline: "middle",
        });
      } else {
        pdf.text(text, slot.x, slot.y, {
          align: slot.align,
          baseline: "middle",
        });
      }
    }

    // Guides (fold lines, die-cut border, punch hole)
    if (showGuides) {
      setPdfColor(pdf, "draw", "#888888", cmyk);
      pdf.setLineWidth(GUIDE_LINE_WIDTH);
      for (const line of layout.foldLines) {
        drawDashedLine(pdf, line.x1, line.y1, line.x2, line.y2, 2.5, 2);
      }
      if (layout.cutRect) {
        pdf.roundedRect(
          layout.cutRect.x,
          layout.cutRect.y,
          layout.cutRect.width,
          layout.cutRect.height,
          layout.cutRect.radius,
          layout.cutRect.radius,
          "S"
        );
      }
      if (layout.punchHole) {
        pdf.circle(
          layout.punchHole.cx,
          layout.punchHole.cy,
          layout.punchHole.r,
          "S"
        );
      }
    }

    if (options.cropMarks) {
      drawPageCropMarks(pdf, layout, cmyk);
    }
  }

  return pdf;
}

export async function getCollateralPDFBuffer(
  options: CollateralPDFOptions
): Promise<ArrayBuffer> {
  const pdf = await createCollateralPDF(options);
  return pdf.output("arraybuffer");
}

export async function downloadCollateralPDF(
  options: CollateralPDFOptions,
  filename?: string
): Promise<void> {
  const pdf = await createCollateralPDF(options);
  const dataUrl = pdf.output("dataurlstring");
  downloadFile(
    dataUrl,
    filename ?? `qrdx-${options.templateId}-${options.colorMode ?? "cmyk"}.pdf`
  );
}

// ── Multi-up Label Sheet PDF Generation (Single & Multi-Page VDP) ───────────

export interface LabelSheetItem {
  qrProps: QRProps;
  title?: string;
  sku?: string;
}

export interface LabelSheetPDFOptions {
  presetId: LabelSheetPresetId;
  items: LabelSheetItem[];
  showCaptions?: boolean;
  showCutGrid?: boolean;
  colorMode?: PrintColorMode;
  inkColor?: string;
  mutedColor?: string;
}

async function createLabelSheetPDF(
  options: LabelSheetPDFOptions
): Promise<JsPDF> {
  if (options.items.length === 0) {
    throw new Error("At least one label item is required");
  }
  const showCaptions = options.showCaptions ?? true;
  const showCutGrid = options.showCutGrid ?? false;
  const cmyk = options.colorMode === "cmyk";
  const ink = options.inkColor ?? "#111111";
  const muted = options.mutedColor ?? "#555555";

  const layout = computeLabelSheetLayout(options.presetId, { showCaptions });
  const jsPDF = await loadJsPDF();
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [layout.pageWidth, layout.pageHeight],
    compress: true,
    floatPrecision: COORD_DECIMALS,
  });
  pdf.setProperties({
    title: `QRdx Label Sheet — ${layout.preset.name}`,
    creator: "qrdx",
  });

  const perPage = layout.slotsPerPage;
  const totalPages = Math.ceil(options.items.length / perPage);

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) {
      pdf.addPage([layout.pageWidth, layout.pageHeight], "portrait");
    }

    const startIdx = page * perPage;
    const endIdx = Math.min(startIdx + perPage, options.items.length);

    for (let idx = startIdx; idx < endIdx; idx++) {
      const slot = layout.slots[idx - startIdx];
      const item = options.items[idx];

      if (showCutGrid) {
        setPdfColor(pdf, "draw", "#cccccc", cmyk);
        pdf.setLineWidth(0.15);
        if (layout.preset.cornerRadiusMm > 0) {
          pdf.roundedRect(
            slot.x,
            slot.y,
            slot.width,
            slot.height,
            layout.preset.cornerRadiusMm,
            layout.preset.cornerRadiusMm,
            "S"
          );
        } else {
          pdf.rect(slot.x, slot.y, slot.width, slot.height, "S");
        }
      }

      await drawQRCodeOnPDF(pdf, item.qrProps, {
        x: slot.qrX,
        y: slot.qrY,
        width: slot.qrSize,
        colorMode: options.colorMode ?? "rgb",
      });

      if (showCaptions) {
        if (item.title?.trim()) {
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(slot.titleFontPt);
          setPdfColor(pdf, "text", ink, cmyk);
          const fitted = fitText(pdf, item.title, slot.textMaxWidth);
          if (fitted) {
            pdf.text(fitted, slot.textX, slot.titleY, {
              align: slot.textAlign,
              baseline: "middle",
            });
          }
        }
        if (item.sku?.trim()) {
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(slot.skuFontPt);
          setPdfColor(pdf, "text", muted, cmyk);
          const fitted = fitText(pdf, item.sku, slot.textMaxWidth);
          if (fitted) {
            pdf.text(fitted, slot.textX, slot.skuY, {
              align: slot.textAlign,
              baseline: "middle",
            });
          }
        }
      }
    }
  }

  return pdf;
}

export async function getLabelSheetPDFBuffer(
  options: LabelSheetPDFOptions
): Promise<ArrayBuffer> {
  const pdf = await createLabelSheetPDF(options);
  return pdf.output("arraybuffer");
}

export async function downloadLabelSheetPDF(
  options: LabelSheetPDFOptions,
  filename?: string
): Promise<void> {
  const pdf = await createLabelSheetPDF(options);
  const dataUrl = pdf.output("dataurlstring");
  downloadFile(
    dataUrl,
    filename ?? `qrdx-${options.presetId}-${options.colorMode ?? "cmyk"}.pdf`
  );
}

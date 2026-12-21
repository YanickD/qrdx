"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/design-system/components/ui/tabs";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import {
  CloseCircle,
  DocumentDownload,
  Element3,
  Grid2,
  Printer,
  TableDocument,
  TickCircle,
  Warning2,
} from "iconsax-reactjs";
import { useSearchParams } from "next/navigation";
import {
  type CollateralCopy,
  type CollateralLayout,
  type CollateralSizeId,
  type CollateralTemplateId,
  computeCollateralLayout,
  computeLabelSheetLayout,
  downloadCollateralPDF,
  downloadLabelSheetPDF,
  getCollateralTemplate,
  getLabelSheetPreset,
  LABEL_SHEET_PRESETS,
  type LabelSheetItem,
  type LabelSheetLayout,
  type LabelSheetPresetId,
  PRINT_COLLATERAL_TEMPLATES,
  type PrintColorMode,
  type PrintPreflightResult,
  type QRProps,
  toSVGString,
  validatePrintPreflight,
} from "qrdx";
import { useEffect, useMemo, useState } from "react";
import {
  buildCollateralItemsFromCsv,
  buildLabelSheetItemsFromCsv,
  guessColumnIndex,
  parseVdpCsv,
  SAMPLE_COLLATERAL_CSV,
  SAMPLE_LABEL_CSV,
} from "./print-studio-vdp";

type StudioMode = "collateral" | "labels";
type EccLevel = "L" | "M" | "Q" | "H";

const DEFAULT_VALUE = CANONICAL_ORIGIN;
const MM_PER_INCH = 25.4;

function formatMm(mm: number): string {
  const inches = mm / MM_PER_INCH;
  return `${mm.toFixed(1)} mm (${inches.toFixed(2)} in)`;
}

function qrDataUri(props: QRProps): string {
  try {
    const svg = toSVGString({ ...props, size: 256 });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch {
    return "";
  }
}

// ── Exact-Scale Collateral SVG Preview ──────────────────────────────────────

function CollateralPreview({
  layout,
  qrProps,
  copy,
  accentColor,
  paperBackground,
  inkColor,
  mutedColor,
  showGuides,
  cropMarks,
}: {
  layout: CollateralLayout;
  qrProps: QRProps;
  copy: CollateralCopy;
  accentColor: string;
  paperBackground: string;
  inkColor: string;
  mutedColor: string;
  showGuides: boolean;
  cropMarks: boolean;
}) {
  const qrHref = useMemo(() => qrDataUri(qrProps), [qrProps]);
  const { pageWidth, pageHeight, trimX, trimY, trimWidth, trimHeight, bleed } =
    layout;
  const cropOffset = bleed + 2;
  const cropLen = 5;

  return (
    <div className="flex w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/40 p-4 sm:p-6">
      <svg
        aria-label="Printable collateral preview"
        className="max-h-[540px] w-auto max-w-full drop-shadow-sm"
        role="img"
        viewBox={`0 0 ${pageWidth} ${pageHeight}`}
      >
        {/* Outer slug / paper canvas */}
        <rect
          fill="#f4f4f5"
          height={pageHeight}
          width={pageWidth}
          x={0}
          y={0}
        />

        {/* Bleed + artwork background */}
        <rect
          fill={paperBackground}
          height={trimHeight + 2 * bleed}
          width={trimWidth + 2 * bleed}
          x={trimX - bleed}
          y={trimY - bleed}
        />

        {/* Accent bars */}
        {layout.accentBars.map((bar, i) => (
          <rect
            fill={accentColor}
            height={bar.height}
            key={`bar-${i}`}
            width={bar.width}
            x={bar.x}
            y={bar.y}
          />
        ))}

        {/* QR Code(s) */}
        {qrHref &&
          layout.qrBoxes.map((box, i) => (
            <g
              key={`qr-${i}`}
              transform={
                box.rotated
                  ? `rotate(180 ${box.x + box.size / 2} ${box.y + box.size / 2})`
                  : undefined
              }
            >
              <image
                height={box.size}
                href={qrHref}
                width={box.size}
                x={box.x}
                y={box.y}
              />
            </g>
          ))}

        {/* Text slots */}
        {layout.textSlots.map((slot, i) => {
          const text = copy[slot.role]?.trim();
          if (!text) return null;
          const fill =
            slot.colorRole === "accent"
              ? accentColor
              : slot.colorRole === "muted"
                ? mutedColor
                : inkColor;
          // 1 pt = 0.3528 mm
          const fontSizeMm = slot.fontSizePt * 0.3528;
          return (
            <text
              dominantBaseline="middle"
              fill={fill}
              fontFamily="system-ui, -apple-system, Helvetica, Arial, sans-serif"
              fontSize={fontSizeMm}
              fontWeight={slot.fontWeight === "bold" ? 700 : 400}
              key={`text-${slot.role}-${i}`}
              textAnchor={slot.align === "center" ? "middle" : "start"}
              transform={
                slot.rotated ? `rotate(180 ${slot.x} ${slot.y})` : undefined
              }
              x={slot.x}
              y={slot.y}
            >
              {text}
            </text>
          );
        })}

        {/* Trim boundary indicator */}
        {bleed > 0 && (
          <rect
            fill="none"
            height={trimHeight}
            stroke="#94a3b8"
            strokeDasharray="1.5 1.5"
            strokeWidth={0.25}
            width={trimWidth}
            x={trimX}
            y={trimY}
          />
        )}

        {/* Fold, die-cut, and punch-hole guides */}
        {showGuides && (
          <g fill="none" stroke="#64748b" strokeWidth={0.35}>
            {layout.foldLines.map((line, i) => (
              <g key={`fold-${i}`}>
                <line
                  strokeDasharray="2.5 2"
                  x1={line.x1}
                  x2={line.x2}
                  y1={line.y1}
                  y2={line.y2}
                />
                <text
                  fill="#64748b"
                  fontSize={2.6}
                  stroke="none"
                  textAnchor="end"
                  x={trimX + trimWidth - 2}
                  y={line.y1 - 1.5}
                >
                  FOLD LINE
                </text>
              </g>
            ))}
            {layout.cutRect && (
              <rect
                height={layout.cutRect.height}
                rx={layout.cutRect.radius}
                ry={layout.cutRect.radius}
                strokeDasharray="2 1.5"
                width={layout.cutRect.width}
                x={layout.cutRect.x}
                y={layout.cutRect.y}
              />
            )}
            {layout.punchHole && (
              <circle
                cx={layout.punchHole.cx}
                cy={layout.punchHole.cy}
                r={layout.punchHole.r}
              />
            )}
          </g>
        )}

        {/* Crop marks */}
        {cropMarks && (
          <g stroke="#18181b" strokeWidth={0.25}>
            {[trimX, trimX + trimWidth].map((x) => {
              const out = x === trimX ? -1 : 1;
              return [trimY, trimY + trimHeight].map((y) => {
                const vert = y === trimY ? -1 : 1;
                return (
                  <g key={`crop-${x}-${y}`}>
                    <line
                      x1={x + out * cropOffset}
                      x2={x + out * (cropOffset + cropLen)}
                      y1={y}
                      y2={y}
                    />
                    <line
                      x1={x}
                      x2={x}
                      y1={y + vert * cropOffset}
                      y2={y + vert * (cropOffset + cropLen)}
                    />
                  </g>
                );
              });
            })}
          </g>
        )}
      </svg>
    </div>
  );
}

// ── Exact-Scale Multi-up Label Sheet SVG Preview ────────────────────────────

function LabelSheetPreview({
  layout,
  items,
  showCaptions,
  showCutGrid,
  inkColor,
  mutedColor,
}: {
  layout: LabelSheetLayout;
  items: LabelSheetItem[];
  showCaptions: boolean;
  showCutGrid: boolean;
  inkColor: string;
  mutedColor: string;
}) {
  // Memoize SVG data URIs by QR value to keep multi-up sheet preview instant
  const qrUris = useMemo(() => {
    const cache = new Map<string, string>();
    const pageItems = items.slice(0, layout.slotsPerPage);
    for (const item of pageItems) {
      const key = JSON.stringify([
        item.qrProps.value,
        item.qrProps.level,
        item.qrProps.fgColor,
        item.qrProps.bgColor,
      ]);
      if (!cache.has(key)) {
        cache.set(key, qrDataUri(item.qrProps));
      }
    }
    return cache;
  }, [items, layout.slotsPerPage]);

  return (
    <div className="flex w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/40 p-4 sm:p-6">
      <svg
        aria-label="Multi-up label sheet preview"
        className="max-h-[540px] w-auto max-w-full drop-shadow-sm"
        role="img"
        viewBox={`0 0 ${layout.pageWidth} ${layout.pageHeight}`}
      >
        <rect
          fill="#ffffff"
          height={layout.pageHeight}
          stroke="#e4e4e7"
          strokeWidth={0.5}
          width={layout.pageWidth}
          x={0}
          y={0}
        />

        {layout.slots.map((slot, idx) => {
          const item = items[idx];
          const key = item
            ? JSON.stringify([
                item.qrProps.value,
                item.qrProps.level,
                item.qrProps.fgColor,
                item.qrProps.bgColor,
              ])
            : "";
          const href = item ? (qrUris.get(key) ?? "") : "";
          const titleMm = slot.titleFontPt * 0.3528;
          const skuMm = slot.skuFontPt * 0.3528;

          return (
            <g key={`slot-${slot.index}`}>
              <rect
                fill="none"
                height={slot.height}
                rx={layout.preset.cornerRadiusMm}
                ry={layout.preset.cornerRadiusMm}
                stroke={showCutGrid ? "#94a3b8" : "#e4e4e7"}
                strokeDasharray={showCutGrid ? undefined : "1.5 1.5"}
                strokeWidth={showCutGrid ? 0.3 : 0.2}
                width={slot.width}
                x={slot.x}
                y={slot.y}
              />
              {item && href && (
                <>
                  <image
                    height={slot.qrSize}
                    href={href}
                    width={slot.qrSize}
                    x={slot.qrX}
                    y={slot.qrY}
                  />
                  {showCaptions && item.title && (
                    <text
                      dominantBaseline="middle"
                      fill={inkColor}
                      fontFamily="system-ui, -apple-system, Helvetica, Arial, sans-serif"
                      fontSize={titleMm}
                      fontWeight={700}
                      textAnchor={
                        slot.textAlign === "center" ? "middle" : "start"
                      }
                      x={slot.textX}
                      y={slot.titleY}
                    >
                      {item.title.length > 24
                        ? `${item.title.slice(0, 23)}…`
                        : item.title}
                    </text>
                  )}
                  {showCaptions && item.sku && (
                    <text
                      dominantBaseline="middle"
                      fill={mutedColor}
                      fontFamily="system-ui, -apple-system, Helvetica, Arial, sans-serif"
                      fontSize={skuMm}
                      textAnchor={
                        slot.textAlign === "center" ? "middle" : "start"
                      }
                      x={slot.textX}
                      y={slot.skuY}
                    >
                      {item.sku.length > 26
                        ? `${item.sku.slice(0, 25)}…`
                        : item.sku}
                    </text>
                  )}
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── Preflight Status Card ───────────────────────────────────────────────────

function PreflightCard({
  preflight,
  checking,
}: {
  preflight: PrintPreflightResult | null;
  checking: boolean;
}) {
  if (!preflight) {
    return (
      <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        {checking
          ? "Running scan & print-size preflight…"
          : "Waiting for QR data…"}
      </div>
    );
  }

  const badgeVariant =
    preflight.status === "pass"
      ? "secondary"
      : preflight.status === "warn"
        ? "outline"
        : "destructive";

  const StatusIcon =
    preflight.status === "pass"
      ? TickCircle
      : preflight.status === "warn"
        ? Warning2
        : CloseCircle;

  const statusLabel =
    preflight.status === "pass"
      ? "Ready for print"
      : preflight.status === "warn"
        ? "Print warnings"
        : "Action needed before print";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusIcon
            aria-hidden
            className={cn(
              "size-4 shrink-0",
              preflight.status === "pass" &&
                "text-emerald-600 dark:text-emerald-400",
              preflight.status === "warn" &&
                "text-amber-600 dark:text-amber-400",
              preflight.status === "fail" && "text-destructive",
            )}
          />
          <span className="text-sm font-medium">{statusLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          {preflight.scanScore && (
            <Badge variant={badgeVariant}>
              Scan score {preflight.scanScore.score}/100 (
              {preflight.scanScore.grade})
            </Badge>
          )}
          <Badge variant="outline">
            {preflight.actualQrWidthMm.toFixed(1)} mm QR
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-background p-2.5">
          <p className="text-muted-foreground">QR physical size</p>
          <p className="mt-0.5 font-medium tabular-nums">
            {formatMm(preflight.actualQrWidthMm)}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-background p-2.5">
          <p className="text-muted-foreground">Module width</p>
          <p className="mt-0.5 font-medium tabular-nums">
            {preflight.moduleSizeMm.toFixed(2)} mm (min {preflight.minModuleMm}{" "}
            mm)
          </p>
        </div>
        <div className="rounded-lg border border-border bg-background p-2.5">
          <p className="text-muted-foreground">Max scan distance</p>
          <p className="mt-0.5 font-medium tabular-nums">
            {preflight.maxReliableDistanceMm > 0
              ? `${Math.round(preflight.maxReliableDistanceMm / 10)} cm`
              : "Too small"}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-background p-2.5">
          <p className="text-muted-foreground">Recommended min</p>
          <p className="mt-0.5 font-medium tabular-nums">
            {Math.ceil(preflight.requiredQrWidthMm)} mm
          </p>
        </div>
      </div>

      {preflight.issues.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-xs">
          {preflight.issues.map((issue) => (
            <li
              className={cn(
                "rounded-lg border px-3 py-2",
                issue.severity === "error"
                  ? "border-destructive/40 bg-destructive/5 text-destructive"
                  : "border-amber-500/40 bg-amber-500/5 text-amber-800 dark:text-amber-300",
              )}
              key={issue.code}
            >
              <p className="font-medium">{issue.message}</p>
              <p className="mt-0.5 opacity-90">{issue.suggestion}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Main PrintStudio Component ──────────────────────────────────────────────

export function PrintStudio() {
  const searchParams = useSearchParams();

  const initialMode: StudioMode =
    searchParams.get("mode") === "labels" ? "labels" : "collateral";
  const initialTemplate = ((): CollateralTemplateId => {
    const param = searchParams.get("template");
    if (param && PRINT_COLLATERAL_TEMPLATES.some((t) => t.id === param)) {
      return param as CollateralTemplateId;
    }
    return "table-tent";
  })();
  const initialValue = searchParams.get("value")?.trim() || DEFAULT_VALUE;
  const initialEcc = ((): EccLevel => {
    const e = searchParams.get("ecc");
    return e === "L" || e === "M" || e === "Q" || e === "H" ? e : "M";
  })();

  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [templateId, setTemplateId] =
    useState<CollateralTemplateId>(initialTemplate);
  const template = useMemo(
    () => getCollateralTemplate(templateId),
    [templateId],
  );
  const [sizeId, setSizeId] = useState<CollateralSizeId>(template.defaultSize);

  // Label sheet state
  const [presetId, setPresetId] = useState<LabelSheetPresetId>("avery-5160");
  const preset = useMemo(() => getLabelSheetPreset(presetId), [presetId]);
  const [showCaptions, setShowCaptions] = useState(true);
  const [showCutGrid, setShowCutGrid] = useState(false);
  const [repeatCount, setRepeatCount] = useState<number>(30);
  const [labelTitle, setLabelTitle] = useState("Ethiopia Yirgacheffe");
  const [labelSku, setLabelSku] = useState("SKU-1001");

  // QR design & print options
  const [qrValue, setQrValue] = useState(initialValue);
  const [level, setLevel] = useState<EccLevel>(initialEcc);
  const [fgColor, setFgColor] = useState("#111111");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [accentColor, setAccentColor] = useState("#111111");
  const [colorMode, setColorMode] = useState<PrintColorMode>("cmyk");
  const [bleed, setBleed] = useState<number>(3);
  const [cropMarks, setCropMarks] = useState<boolean>(true);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [scanDistanceCm, setScanDistanceCm] = useState<number>(
    Math.round(template.defaultScanDistanceMm / 10),
  );

  // Copy for single collateral piece
  const [copy, setCopy] = useState<CollateralCopy>(template.defaultCopy);

  // Variable Data Printing (CSV)
  const [useCsv, setUseCsv] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [previewIndex, setPreviewIndex] = useState(0);

  // Export & preflight state
  const [preflight, setPreflight] = useState<PrintPreflightResult | null>(null);
  const [checkingPreflight, setCheckingPreflight] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const selectTemplate = (nextId: CollateralTemplateId) => {
    const next = getCollateralTemplate(nextId);
    setTemplateId(nextId);
    setSizeId(next.defaultSize);
    setCopy(next.defaultCopy);
    setScanDistanceCm(Math.round(next.defaultScanDistanceMm / 10));
    setBleed(next.defaultBleedMm);
  };

  const selectPreset = (nextId: LabelSheetPresetId) => {
    const next = getLabelSheetPreset(nextId);
    setPresetId(nextId);
    setRepeatCount(next.columns * next.rows);
    setScanDistanceCm(Math.round(next.defaultScanDistanceMm / 10));
  };

  const collateralLayout = useMemo(
    () =>
      computeCollateralLayout({
        templateId,
        sizeId,
        bleed,
        cropMarks,
      }),
    [templateId, sizeId, bleed, cropMarks],
  );

  const labelLayout = useMemo(
    () => computeLabelSheetLayout(presetId, { showCaptions }),
    [presetId, showCaptions],
  );

  const baseQrProps = useMemo<Omit<QRProps, "value">>(
    () => ({
      level,
      fgColor,
      bgColor,
      margin: 2,
    }),
    [level, fgColor, bgColor],
  );

  const csvTable = useMemo(() => parseVdpCsv(csvText), [csvText]);

  const vdpLabelItems = useMemo<LabelSheetItem[]>(() => {
    if (!useCsv || csvTable.rows.length === 0) return [];
    const valueCol = guessColumnIndex(
      csvTable.columns,
      ["url", "link", "value", "qr", "data"],
      0,
    );
    const titleCol = guessColumnIndex(
      csvTable.columns,
      ["title", "name", "label", "headline", "product"],
      csvTable.columns.length > 1 ? 1 : -1,
    );
    const skuCol = guessColumnIndex(
      csvTable.columns,
      ["sku", "code", "id", "subtitle", "caption"],
      csvTable.columns.length > 2 ? 2 : -1,
    );
    return buildLabelSheetItemsFromCsv(csvTable, baseQrProps, {
      valueCol,
      titleCol,
      skuCol,
    });
  }, [useCsv, csvTable, baseQrProps]);

  const vdpCollateralItems = useMemo(() => {
    if (!useCsv || csvTable.rows.length === 0) return [];
    const valueCol = guessColumnIndex(
      csvTable.columns,
      ["url", "link", "value", "qr", "data"],
      0,
    );
    const headlineCol = guessColumnIndex(
      csvTable.columns,
      ["headline", "title", "name", "table"],
      csvTable.columns.length > 1 ? 1 : -1,
    );
    const subheadlineCol = guessColumnIndex(
      csvTable.columns,
      ["subheadline", "subtitle", "description"],
      csvTable.columns.length > 2 ? 2 : -1,
    );
    const ctaCol = guessColumnIndex(
      csvTable.columns,
      ["cta", "sku", "code", "caption"],
      csvTable.columns.length > 3 ? 3 : -1,
    );
    return buildCollateralItemsFromCsv(csvTable, baseQrProps, copy, {
      valueCol,
      headlineCol,
      subheadlineCol,
      ctaCol,
    });
  }, [useCsv, csvTable, baseQrProps, copy]);

  // Active items for preview & export
  const activeCollateralItems = useMemo(() => {
    if (useCsv && vdpCollateralItems.length > 0) return vdpCollateralItems;
    return [
      {
        qrProps: { ...baseQrProps, value: qrValue.trim() || DEFAULT_VALUE },
        copy,
      },
    ];
  }, [useCsv, vdpCollateralItems, baseQrProps, qrValue, copy]);

  const activeLabelItems = useMemo<LabelSheetItem[]>(() => {
    if (useCsv && vdpLabelItems.length > 0) return vdpLabelItems;
    const count = Math.max(1, Math.min(repeatCount, 500));
    const single: LabelSheetItem = {
      qrProps: { ...baseQrProps, value: qrValue.trim() || DEFAULT_VALUE },
      title: labelTitle,
      sku: labelSku,
    };
    return Array.from({ length: count }, () => single);
  }, [
    useCsv,
    vdpLabelItems,
    repeatCount,
    baseQrProps,
    qrValue,
    labelTitle,
    labelSku,
  ]);

  const previewCollateralItem =
    activeCollateralItems[
      Math.min(previewIndex, activeCollateralItems.length - 1)
    ] ?? activeCollateralItems[0];

  const activeQrWidthMm =
    mode === "collateral" ? collateralLayout.qrWidthMm : labelLayout.qrWidthMm;

  const activePreflightQr =
    mode === "collateral"
      ? previewCollateralItem.qrProps
      : (activeLabelItems[0]?.qrProps ?? {
          ...baseQrProps,
          value: qrValue.trim() || DEFAULT_VALUE,
        });

  // Automatically run getScanScore + physical print-size validation
  useEffect(() => {
    let cancelled = false;
    setCheckingPreflight(true);
    const timer = setTimeout(() => {
      void validatePrintPreflight({
        qrProps: activePreflightQr,
        qrWidthMm: activeQrWidthMm,
        expectedScanDistanceMm: Math.max(50, scanDistanceCm * 10),
      }).then((result) => {
        if (!cancelled) {
          setPreflight(result);
          setCheckingPreflight(false);
        }
      });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activePreflightQr, activeQrWidthMm, scanDistanceCm]);

  const pageCount =
    mode === "collateral"
      ? activeCollateralItems.length
      : Math.ceil(activeLabelItems.length / labelLayout.slotsPerPage);

  const handleExportPdf = async () => {
    setExportError(null);
    setExporting(true);
    try {
      // Run fresh preflight check right before export
      const latest = await validatePrintPreflight({
        qrProps: activePreflightQr,
        qrWidthMm: activeQrWidthMm,
        expectedScanDistanceMm: Math.max(50, scanDistanceCm * 10),
      });
      setPreflight(latest);

      if (mode === "collateral") {
        await downloadCollateralPDF(
          {
            templateId,
            sizeId,
            items: activeCollateralItems,
            bleed,
            cropMarks,
            showGuides,
            colorMode,
            paperBackground: bgColor,
            accentColor,
            inkColor: fgColor,
          },
          `qrdx-${templateId}-${sizeId}-${colorMode}.pdf`,
        );
      } else {
        await downloadLabelSheetPDF(
          {
            presetId,
            items: activeLabelItems,
            showCaptions,
            showCutGrid,
            colorMode,
            inkColor: fgColor,
          },
          `qrdx-${presetId}-${colorMode}.pdf`,
        );
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not generate print PDF.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Tabs
        onValueChange={(v) => {
          setMode(v as StudioMode);
          setPreviewIndex(0);
        }}
        value={mode}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger className="gap-1.5" value="collateral">
              <Element3 aria-hidden className="size-4" />
              Collateral Templates
            </TabsTrigger>
            <TabsTrigger className="gap-1.5" value="labels">
              <Grid2 aria-hidden className="size-4" />
              Multi-up Label Sheets
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Printer aria-hidden className="size-4" />
            <span>
              Browser-local vector {colorMode.toUpperCase()} PDF · Zero
              watermarks
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[380px_1fr]">
          {/* Left Controls Column */}
          <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 sm:p-5">
            <TabsContent className="m-0 flex flex-col gap-4" value="collateral">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs" htmlFor="ps-template">
                  Template
                </Label>
                <Select
                  onValueChange={(v) =>
                    selectTemplate(v as CollateralTemplateId)
                  }
                  value={templateId}
                >
                  <SelectTrigger className="w-full" id="ps-template">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRINT_COLLATERAL_TEMPLATES.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {template.shortDescription}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs" htmlFor="ps-size">
                  Paper / Trim Size
                </Label>
                <Select
                  onValueChange={(v) => setSizeId(v as CollateralSizeId)}
                  value={sizeId}
                >
                  <SelectTrigger className="w-full" id="ps-size">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {template.sizes.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {!useCsv && (
                <div className="flex flex-col gap-3 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Collateral Copy
                  </p>
                  <div className="grid gap-2.5">
                    <div className="flex flex-col gap-1">
                      <Label className="text-xs" htmlFor="ps-brand">
                        Brand / Kicker
                      </Label>
                      <Input
                        id="ps-brand"
                        onChange={(e) =>
                          setCopy((c) => ({ ...c, brand: e.target.value }))
                        }
                        placeholder="Optional brand label"
                        value={copy.brand ?? ""}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label className="text-xs" htmlFor="ps-headline">
                        Headline
                      </Label>
                      <Input
                        id="ps-headline"
                        onChange={(e) =>
                          setCopy((c) => ({ ...c, headline: e.target.value }))
                        }
                        value={copy.headline}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label className="text-xs" htmlFor="ps-subheadline">
                        Subheadline
                      </Label>
                      <Input
                        id="ps-subheadline"
                        onChange={(e) =>
                          setCopy((c) => ({
                            ...c,
                            subheadline: e.target.value,
                          }))
                        }
                        value={copy.subheadline ?? ""}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <Label className="text-xs" htmlFor="ps-cta">
                          CTA / SKU
                        </Label>
                        <Input
                          id="ps-cta"
                          onChange={(e) =>
                            setCopy((c) => ({ ...c, cta: e.target.value }))
                          }
                          value={copy.cta ?? ""}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <Label className="text-xs" htmlFor="ps-footer">
                          Footer
                        </Label>
                        <Input
                          id="ps-footer"
                          onChange={(e) =>
                            setCopy((c) => ({ ...c, footer: e.target.value }))
                          }
                          value={copy.footer ?? ""}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent className="m-0 flex flex-col gap-4" value="labels">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs" htmlFor="ps-preset">
                  Label Sheet Grid
                </Label>
                <Select
                  onValueChange={(v) => selectPreset(v as LabelSheetPresetId)}
                  value={presetId}
                >
                  <SelectTrigger className="w-full" id="ps-preset">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LABEL_SHEET_PRESETS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {preset.paper} · {preset.columns} × {preset.rows} (
                  {preset.columns * preset.rows} labels per sheet)
                </p>
              </div>

              {!useCsv && (
                <div className="flex flex-col gap-3 border-t border-border pt-3">
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs" htmlFor="ps-repeat">
                      Copies to print
                    </Label>
                    <Input
                      id="ps-repeat"
                      max={500}
                      min={1}
                      onChange={(e) =>
                        setRepeatCount(
                          Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                        )
                      }
                      type="number"
                      value={repeatCount}
                    />
                  </div>
                  {showCaptions && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <Label className="text-xs" htmlFor="ps-label-title">
                          Label Title
                        </Label>
                        <Input
                          id="ps-label-title"
                          onChange={(e) => setLabelTitle(e.target.value)}
                          value={labelTitle}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <Label className="text-xs" htmlFor="ps-label-sku">
                          SKU / Caption
                        </Label>
                        <Input
                          id="ps-label-sku"
                          onChange={(e) => setLabelSku(e.target.value)}
                          value={labelSku}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={showCaptions}
                    id="ps-captions"
                    onCheckedChange={(c) => setShowCaptions(c === true)}
                  />
                  <Label className="text-xs font-normal" htmlFor="ps-captions">
                    Include per-label text & SKU captions
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={showCutGrid}
                    id="ps-cut-grid"
                    onCheckedChange={(c) => setShowCutGrid(c === true)}
                  />
                  <Label className="text-xs font-normal" htmlFor="ps-cut-grid">
                    Draw light label cut-grid outlines (for plain paper)
                  </Label>
                </div>
              </div>
            </TabsContent>

            {/* Shared QR Content & Variable Data Printing (CSV) */}
            <div className="flex flex-col gap-3 border-t border-border pt-3">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-medium" htmlFor="ps-qr-value">
                  {useCsv
                    ? "Variable Data CSV (Mail-Merge)"
                    : "QR Code URL / Text"}
                </Label>
                <Button
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => {
                    const next = !useCsv;
                    setUseCsv(next);
                    if (next && !csvText.trim()) {
                      setCsvText(
                        mode === "labels"
                          ? SAMPLE_LABEL_CSV
                          : SAMPLE_COLLATERAL_CSV,
                      );
                    }
                  }}
                  size="sm"
                  type="button"
                  variant={useCsv ? "secondary" : "outline"}
                >
                  <TableDocument aria-hidden className="size-3.5" />
                  {useCsv ? "Single QR" : "CSV Mail-Merge"}
                </Button>
              </div>

              {useCsv ? (
                <div className="flex flex-col gap-2">
                  <Textarea
                    aria-label="Variable Data CSV"
                    className="min-h-[112px] font-mono text-xs"
                    onChange={(e) => {
                      setCsvText(e.target.value);
                      setPreviewIndex(0);
                    }}
                    placeholder={
                      mode === "labels"
                        ? "url,title,sku\nhttps://qrdx.dev/1,Item 1,SKU-001"
                        : "url,headline,subheadline,cta"
                    }
                    value={csvText}
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {csvTable.rows.length} row
                      {csvTable.rows.length === 1 ? "" : "s"} parsed
                    </span>
                    <button
                      className="underline underline-offset-4 hover:text-foreground"
                      onClick={() =>
                        setCsvText(
                          mode === "labels"
                            ? SAMPLE_LABEL_CSV
                            : SAMPLE_COLLATERAL_CSV,
                        )
                      }
                      type="button"
                    >
                      Load sample CSV
                    </button>
                  </div>
                </div>
              ) : (
                <Input
                  id="ps-qr-value"
                  onChange={(e) => setQrValue(e.target.value)}
                  placeholder="https://example.com"
                  value={qrValue}
                />
              )}
            </div>

            {/* Print & Color Settings */}
            <div className="flex flex-col gap-3 border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground">
                Print Specifications
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <Label className="text-xs" htmlFor="ps-color-mode">
                    Color Space
                  </Label>
                  <Select
                    onValueChange={(v) => setColorMode(v as PrintColorMode)}
                    value={colorMode}
                  >
                    <SelectTrigger className="w-full" id="ps-color-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cmyk">CMYK (Press)</SelectItem>
                      <SelectItem value="rgb">RGB (Office / Inkjet)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1">
                  <Label className="text-xs" htmlFor="ps-ecc">
                    Error Correction
                  </Label>
                  <Select
                    onValueChange={(v) => setLevel(v as EccLevel)}
                    value={level}
                  >
                    <SelectTrigger className="w-full" id="ps-ecc">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="L">L (7%)</SelectItem>
                      <SelectItem value="M">M (15%)</SelectItem>
                      <SelectItem value="Q">Q (25%)</SelectItem>
                      <SelectItem value="H">H (30%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="flex flex-col gap-1">
                  <Label className="text-xs" htmlFor="ps-fg">
                    QR Ink
                  </Label>
                  <Input
                    className="h-9 p-1"
                    id="ps-fg"
                    onChange={(e) => setFgColor(e.target.value)}
                    type="color"
                    value={fgColor}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-xs" htmlFor="ps-bg">
                    Paper
                  </Label>
                  <Input
                    className="h-9 p-1"
                    id="ps-bg"
                    onChange={(e) => setBgColor(e.target.value)}
                    type="color"
                    value={bgColor}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-xs" htmlFor="ps-accent">
                    Accent
                  </Label>
                  <Input
                    className="h-9 p-1"
                    id="ps-accent"
                    onChange={(e) => setAccentColor(e.target.value)}
                    type="color"
                    value={accentColor}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <Label className="text-xs" htmlFor="ps-distance">
                    Expected scan distance (cm)
                  </Label>
                  <Input
                    id="ps-distance"
                    max={1000}
                    min={5}
                    onChange={(e) =>
                      setScanDistanceCm(
                        Math.max(5, Number.parseInt(e.target.value, 10) || 30),
                      )
                    }
                    type="number"
                    value={scanDistanceCm}
                  />
                </div>
                {mode === "collateral" && (
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs" htmlFor="ps-bleed">
                      Bleed (mm)
                    </Label>
                    <Select
                      onValueChange={(v) => setBleed(Number(v))}
                      value={String(bleed)}
                    >
                      <SelectTrigger className="w-full" id="ps-bleed">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">0 mm (No bleed)</SelectItem>
                        <SelectItem value="3">3 mm (Standard)</SelectItem>
                        <SelectItem value="5">5 mm (Wide)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {mode === "collateral" && (
                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={cropMarks}
                      id="ps-crop-marks"
                      onCheckedChange={(c) => setCropMarks(c === true)}
                    />
                    <Label
                      className="text-xs font-normal"
                      htmlFor="ps-crop-marks"
                    >
                      Include 0.25pt registration crop marks
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={showGuides}
                      id="ps-guides"
                      onCheckedChange={(c) => setShowGuides(c === true)}
                    />
                    <Label className="text-xs font-normal" htmlFor="ps-guides">
                      Show fold, die-cut, and punch-hole guides
                    </Label>
                  </div>
                </div>
              )}
            </div>

            {/* Export CTA */}
            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <Button
                className="w-full gap-2"
                disabled={exporting}
                onClick={() => void handleExportPdf()}
                size="lg"
                type="button"
              >
                <DocumentDownload aria-hidden className="size-4" />
                {exporting
                  ? "Building vector PDF…"
                  : `Download ${colorMode.toUpperCase()} PDF (${pageCount} ${pageCount === 1 ? "page" : "pages"})`}
              </Button>
              {exportError && (
                <p className="text-xs text-destructive">{exportError}</p>
              )}
            </div>
          </div>

          {/* Right Preview + Preflight Column */}
          <div className="flex flex-col gap-4">
            <PreflightCard checking={checkingPreflight} preflight={preflight} />

            {mode === "collateral" ? (
              <div className="flex flex-col gap-2">
                {useCsv && activeCollateralItems.length > 1 && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Previewing row {previewIndex + 1} of{" "}
                      {activeCollateralItems.length}
                    </span>
                    <div className="flex gap-1.5">
                      <Button
                        disabled={previewIndex <= 0}
                        onClick={() =>
                          setPreviewIndex((i) => Math.max(0, i - 1))
                        }
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Previous
                      </Button>
                      <Button
                        disabled={
                          previewIndex >= activeCollateralItems.length - 1
                        }
                        onClick={() =>
                          setPreviewIndex((i) =>
                            Math.min(activeCollateralItems.length - 1, i + 1),
                          )
                        }
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
                <CollateralPreview
                  accentColor={accentColor}
                  copy={previewCollateralItem.copy}
                  cropMarks={cropMarks}
                  inkColor={fgColor}
                  layout={collateralLayout}
                  mutedColor="#555555"
                  paperBackground={bgColor}
                  qrProps={previewCollateralItem.qrProps}
                  showGuides={showGuides}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Trim: {formatMm(collateralLayout.trimWidth)} ×{" "}
                    {formatMm(collateralLayout.trimHeight)}
                  </span>
                  <span>
                    PDF page: {collateralLayout.pageWidth.toFixed(1)} ×{" "}
                    {collateralLayout.pageHeight.toFixed(1)} mm (bleed {bleed}{" "}
                    mm)
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <LabelSheetPreview
                  inkColor={fgColor}
                  items={activeLabelItems}
                  layout={labelLayout}
                  mutedColor="#555555"
                  showCaptions={showCaptions}
                  showCutGrid={showCutGrid}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {preset.name} · {activeLabelItems.length} label
                    {activeLabelItems.length === 1 ? "" : "s"} across{" "}
                    {pageCount} page{pageCount === 1 ? "" : "s"}
                  </span>
                  <span>
                    Sheet: {preset.pageWidthMm} × {preset.pageHeightMm} mm
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </Tabs>
    </div>
  );
}

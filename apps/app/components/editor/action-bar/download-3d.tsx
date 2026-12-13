"use client";

// The download dialog's "3D" format: the code as a 3D picture (PNG or SVG)
// or as a model for 3D printing (STL or 3MF), both drawn by the engine
// (packages/qrdx isometric.ts and print-3d.ts). The choice lives in the
// dialog for the visit; it isn't one of the saved download formats.

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@repo/design-system/components/ui/input-group";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { cn } from "@repo/design-system/lib/utils";
import { Box, Gallery } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  downloadQRAs3DPrint,
  downloadQRAsIsometric,
  getIsometricViews,
  getPrint3DDefaultWidth,
  getPrint3DGrid,
  getQR3DModel,
  getQRAsIsometricSVG,
  ISOMETRIC_DEFAULTS,
  ISOMETRIC_HEIGHT_LIMITS,
  type IsometricView,
  PRINT_3D_DEFAULTS,
  PRINT_3D_LIMITS,
} from "qrdx";
import type { QRProps } from "qrdx/types";
import React from "react";
import { toggleTileClass } from "@/components/editor/control-sections/toggle-tile";
import { fromMillimeters, scanDistanceForModule } from "@/lib/print-size";

export type ThreeDKind = "picture" | "print";

export interface ThreeDSettings {
  kind: ThreeDKind;
  /** Which modules rise, for both kinds */
  raise: "dark" | "light";
  /** The picture's block height, in modules */
  height: number;
  view: IsometricView;
  plate: boolean;
  pictureFile: "png" | "svg";
  /** The PNG's width in pixels */
  pictureWidth: number;
  /** The print's width in millimetres; null: the code's default */
  widthMm: number | null;
  moduleHeightMm: number;
  baseMm: number;
  printFile: "stl" | "3mf";
}

export const THREE_D_DEFAULTS: ThreeDSettings = {
  kind: "picture",
  raise: ISOMETRIC_DEFAULTS.raise,
  height: ISOMETRIC_DEFAULTS.height,
  view: ISOMETRIC_DEFAULTS.view,
  plate: ISOMETRIC_DEFAULTS.plate,
  pictureFile: "png",
  pictureWidth: 2048,
  widthMm: null,
  moduleHeightMm: PRINT_3D_DEFAULTS.moduleHeightMm,
  baseMm: PRINT_3D_DEFAULTS.baseMm,
  printFile: "stl",
};

// Names in messages/en.json: editor.actionBar.downloadDialog.threeD.heights
const HEIGHTS = [
  { id: "low", value: 0.2 },
  { id: "medium", value: ISOMETRIC_DEFAULTS.height },
  { id: "high", value: ISOMETRIC_HEIGHT_LIMITS.max },
] as const;
const PICTURE_WIDTHS = [1024, 2048, 4096] as const;
const MODULE_HEIGHTS_MM = [0.6, 1, 2] as const;
const BASES_MM = [1.2, 2, 3] as const;

/** A transparent pixel: the print preview keeps the logo's clear area without drawing the logo. */
const CLEAR_LOGO =
  "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%221%22%20height%3D%221%22%2F%3E";

/** The print's width: the one set, or the code's default (1 mm modules). */
export function threeDPrintWidth(props: QRProps, settings: ThreeDSettings) {
  if (settings.widthMm !== null) return settings.widthMm;
  try {
    return getPrint3DDefaultWidth(props);
  } catch {
    return null;
  }
}

/** The views this design reads in: "front" always, "corner" for some eye frames. */
export function useThreeDViews(props: QRProps): IsometricView[] {
  return React.useMemo(() => getIsometricViews(props), [props]);
}

export function threeDFilename(props: QRProps, settings: ThreeDSettings) {
  if (settings.kind === "picture") {
    return `qr-code-3d.${settings.pictureFile}`;
  }
  const width = threeDPrintWidth(props, settings);
  return `qr-code-3d${width ? `-${Math.round(width)}mm` : ""}.${settings.printFile}`;
}

/** Why the print can't be made with these settings ("" when it can). */
export function threeDPrintError(
  props: QRProps,
  settings: ThreeDSettings,
  t: ReturnType<typeof useTranslations>,
): string {
  if (settings.kind !== "print") return "";
  const width = threeDPrintWidth(props, settings);
  const { min, max } = PRINT_3D_LIMITS.widthMm;
  if (width === null) return t("threeD.cantEncode");
  if (!(Number.isFinite(width) && width >= min && width <= max)) {
    return t("threeD.widthRange", { min, max });
  }
  return "";
}

/** Downloads the 3D file the settings describe. */
export async function downloadThreeD(
  props: QRProps,
  settings: ThreeDSettings,
  filename: string,
) {
  if (settings.kind === "picture") {
    await downloadQRAsIsometric(props, {
      format: settings.pictureFile,
      size: settings.pictureWidth,
      height: settings.height,
      raise: settings.raise,
      view: settings.view,
      plate: settings.plate,
      filename,
    });
    return;
  }
  await downloadQRAs3DPrint(props, {
    format: settings.printFile,
    widthMm: threeDPrintWidth(props, settings) ?? undefined,
    moduleHeightMm: settings.moduleHeightMm,
    baseMm: settings.baseMm,
    raise: settings.raise,
    filename,
  });
}

/**
 * What the preview draws for a print: the model's own look (square
 * modules in its two colours, the logo's area left clear) as a 3D picture.
 */
function printPreviewProps(props: QRProps, settings: ThreeDSettings) {
  const widthMm = threeDPrintWidth(props, settings);
  const model = getQR3DModel(props, {
    widthMm: widthMm ?? undefined,
    moduleHeightMm: settings.moduleHeightMm,
    baseMm: settings.baseMm,
    raise: settings.raise,
  });
  const ink =
    settings.raise === "dark" ? model.modules.color : model.plate.color;
  const paper =
    settings.raise === "dark" ? model.plate.color : model.modules.color;
  const height = Math.min(
    Math.max(
      model.moduleHeightMm / model.moduleMm,
      ISOMETRIC_HEIGHT_LIMITS.min,
    ),
    ISOMETRIC_HEIGHT_LIMITS.max,
  );
  const {
    eyeShapes: _eyeShapes,
    eyeColors: _eyeColors,
    ...rest
  } = props as QRProps & { eyeColors?: unknown };
  return {
    props: {
      ...rest,
      fgColor: ink,
      bgColor: paper,
      eyeColor: ink,
      dotColor: ink,
      bodyPattern: "square",
      cornerEyePattern: "square",
      cornerEyeDotPattern: "square",
      imageSettings: props.imageSettings
        ? { ...props.imageSettings, src: CLEAR_LOGO }
        : undefined,
    } as QRProps,
    height,
    plateDepth: model.baseMm / model.moduleMm,
  };
}

/** The 3D picture (or the print's look) in the dialog's preview square. */
export function ThreeDPreview({
  props,
  settings,
}: {
  props: QRProps;
  settings: ThreeDSettings;
}) {
  const t = useTranslations("editor.actionBar.downloadDialog");
  const [src, setSrc] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      const draw = async () => {
        if (settings.kind === "picture") {
          return await getQRAsIsometricSVG(props, {
            size: 440,
            height: settings.height,
            raise: settings.raise,
            view: settings.view,
            plate: settings.plate,
          });
        }
        const preview = printPreviewProps(props, settings);
        return await getQRAsIsometricSVG(preview.props, {
          size: 440,
          height: preview.height,
          raise: settings.raise,
          view: "front",
          plateDepth: preview.plateDepth,
        });
      };
      draw().then(
        (svg) => {
          if (!current) return;
          setFailed(false);
          // As an image: the markup can't run anything in the page
          setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
        },
        () => {
          if (current) setFailed(true);
        },
      );
    }, 120);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [props, settings]);

  if (failed) {
    return (
      <p className="text-muted-foreground px-4 text-center text-xs">
        {t("threeD.previewFailed")}
      </p>
    );
  }
  return src ? (
    <img
      alt={
        settings.kind === "picture"
          ? t("threeD.previewPicture")
          : t("threeD.previewPrint")
      }
      className="h-auto max-h-full w-full max-w-full"
      src={src}
    />
  ) : null;
}

/** The facts under the preview while "3D" is picked. */
export function ThreeDSummary({
  props,
  settings,
}: {
  props: QRProps;
  settings: ThreeDSettings;
}) {
  const t = useTranslations("editor.actionBar.downloadDialog");
  if (settings.kind === "picture") {
    return (
      <>
        <dt>{t("format")}</dt>
        <dd className="text-foreground text-end">
          {t("threeD.pictureFormat", {
            file: settings.pictureFile.toUpperCase(),
          })}
        </dd>
        <dt>{t("width")}</dt>
        <dd className="text-foreground text-end tabular-nums">
          {settings.pictureFile === "svg"
            ? t("anySize")
            : `${settings.pictureWidth} ${t("px")}`}
        </dd>
      </>
    );
  }
  const width = threeDPrintWidth(props, settings);
  return (
    <>
      <dt>{t("format")}</dt>
      <dd className="text-foreground text-end">
        {settings.printFile.toUpperCase()}
      </dd>
      <dt>{t("width")}</dt>
      <dd className="text-foreground text-end tabular-nums">
        {width === null ? "–" : `${Math.round(width * 10) / 10} mm`}
      </dd>
      <dt>{t("threeD.totalHeight")}</dt>
      <dd className="text-foreground text-end tabular-nums">
        {Math.round((settings.baseMm + settings.moduleHeightMm) * 10) / 10} mm
      </dd>
    </>
  );
}

interface ThreeDOptionsProps {
  props: QRProps;
  settings: ThreeDSettings;
  onChange: (settings: ThreeDSettings) => void;
}

/** The 3D options, in place of the size controls. */
export function ThreeDOptions({
  props,
  settings,
  onChange,
}: ThreeDOptionsProps) {
  const t = useTranslations("editor.actionBar.downloadDialog");
  const views = useThreeDViews(props);
  const set = <K extends keyof ThreeDSettings>(
    key: K,
    value: ThreeDSettings[K],
  ) => onChange({ ...settings, [key]: value });
  const label = "text-muted-foreground mb-2.5 block text-xs font-medium";
  const tile = cn(toggleTileClass, "h-10 px-1 text-xs");

  // A design whose eyes don't read at a corner keeps the front view
  React.useEffect(() => {
    if (!views.includes(settings.view))
      onChange({ ...settings, view: "front" });
  }, [views, settings, onChange]);

  const width = threeDPrintWidth(props, settings);
  const moduleCount = React.useMemo(() => {
    try {
      return getPrint3DGrid(props).modules.length;
    } catch {
      return null;
    }
  }, [props]);
  const moduleMm =
    width !== null && moduleCount && Number.isFinite(width) && width > 0
      ? width / moduleCount
      : null;

  return (
    <div className="space-y-6">
      <section>
        <span className={label} id="dl-3d-kind">
          {t("threeD.kind")}
        </span>
        <ToggleGroup
          aria-labelledby="dl-3d-kind"
          className="grid w-full grid-cols-2"
          onValueChange={(next) => {
            if (next) set("kind", next as ThreeDKind);
          }}
          spacing={2}
          type="single"
          value={settings.kind}
        >
          <ToggleGroupItem
            className={cn(
              toggleTileClass,
              "h-14 flex-col gap-1 px-1 text-xs font-medium",
            )}
            value="picture"
          >
            <Gallery className="size-4" />
            {t("threeD.picture")}
          </ToggleGroupItem>
          <ToggleGroupItem
            className={cn(
              toggleTileClass,
              "h-14 flex-col gap-1 px-1 text-xs font-medium",
            )}
            value="print"
          >
            <Box className="size-4" />
            {t("threeD.print")}
          </ToggleGroupItem>
        </ToggleGroup>
        <p className="text-muted-foreground mt-2 text-xs text-pretty">
          {settings.kind === "picture"
            ? t("threeD.pictureHint")
            : t("threeD.printHint")}
        </p>
      </section>

      <section>
        <span className={label} id="dl-3d-raise">
          {t("threeD.raised")}
        </span>
        <ToggleGroup
          aria-labelledby="dl-3d-raise"
          className="grid w-full grid-cols-2"
          onValueChange={(next) => {
            if (next) set("raise", next as ThreeDSettings["raise"]);
          }}
          spacing={2}
          type="single"
          value={settings.raise}
        >
          <ToggleGroupItem className={tile} value="dark">
            {t("threeD.raiseDark")}
          </ToggleGroupItem>
          <ToggleGroupItem className={tile} value="light">
            {t("threeD.raiseLight")}
          </ToggleGroupItem>
        </ToggleGroup>
      </section>

      {settings.kind === "picture" ? (
        <>
          <section className="grid grid-cols-2 gap-2">
            <div>
              <span className={label} id="dl-3d-height">
                {t("threeD.blockHeight")}
              </span>
              <ToggleGroup
                aria-labelledby="dl-3d-height"
                className="grid w-full grid-cols-3"
                onValueChange={(next) => {
                  if (next) set("height", Number(next));
                }}
                spacing={2}
                type="single"
                value={String(settings.height)}
              >
                {HEIGHTS.map((option) => (
                  <ToggleGroupItem
                    className={tile}
                    key={option.id}
                    value={String(option.value)}
                  >
                    {t(`threeD.heights.${option.id}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div>
              <span className={label} id="dl-3d-view">
                {t("threeD.view")}
              </span>
              <ToggleGroup
                aria-labelledby="dl-3d-view"
                className="grid w-full grid-cols-2"
                onValueChange={(next) => {
                  if (next) set("view", next as IsometricView);
                }}
                spacing={2}
                type="single"
                value={settings.view}
              >
                <ToggleGroupItem className={tile} value="front">
                  {t("threeD.viewFront")}
                </ToggleGroupItem>
                <ToggleGroupItem
                  className={tile}
                  disabled={!views.includes("corner")}
                  title={
                    views.includes("corner")
                      ? undefined
                      : t("threeD.cornerUnavailable")
                  }
                  value="corner"
                >
                  {t("threeD.viewCorner")}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
          </section>
          {!views.includes("corner") && (
            <p className="text-muted-foreground -mt-4 text-xs text-pretty">
              {t("threeD.cornerUnavailable")}
            </p>
          )}

          <section className="grid grid-cols-2 gap-2">
            <div>
              <span className={label} id="dl-3d-file">
                {t("threeD.file")}
              </span>
              <ToggleGroup
                aria-labelledby="dl-3d-file"
                className="grid w-full grid-cols-2"
                onValueChange={(next) => {
                  if (next)
                    set("pictureFile", next as ThreeDSettings["pictureFile"]);
                }}
                spacing={2}
                type="single"
                value={settings.pictureFile}
              >
                <ToggleGroupItem className={tile} value="png">
                  PNG
                </ToggleGroupItem>
                <ToggleGroupItem className={tile} value="svg">
                  SVG
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            {settings.pictureFile === "png" && (
              <div>
                <span className={label} id="dl-3d-width">
                  {t("width")}
                </span>
                <ToggleGroup
                  aria-labelledby="dl-3d-width"
                  className="grid w-full grid-cols-3"
                  onValueChange={(next) => {
                    if (next) set("pictureWidth", Number(next));
                  }}
                  spacing={2}
                  type="single"
                  value={String(settings.pictureWidth)}
                >
                  {PICTURE_WIDTHS.map((px) => (
                    <ToggleGroupItem
                      className={cn(tile, "tabular-nums")}
                      key={px}
                      value={String(px)}
                    >
                      {px}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            )}
          </section>

          <section className="flex items-center gap-2.5">
            <Switch
              checked={settings.plate}
              id="dl-3d-plate"
              onCheckedChange={(checked) => set("plate", checked)}
            />
            <Label className="cursor-pointer text-xs" htmlFor="dl-3d-plate">
              {t("threeD.basePlate")}
            </Label>
          </section>
        </>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-2">
            <div>
              <Label className={label} htmlFor="dl-3d-print-width">
                {t("codeWidth")}
              </Label>
              <InputGroup>
                <InputGroupInput
                  id="dl-3d-print-width"
                  inputMode="decimal"
                  max={PRINT_3D_LIMITS.widthMm.max}
                  min={PRINT_3D_LIMITS.widthMm.min}
                  onChange={(event) =>
                    set(
                      "widthMm",
                      event.target.value === ""
                        ? Number.NaN
                        : Number(event.target.value),
                    )
                  }
                  step={1}
                  type="number"
                  value={
                    width === null || Number.isNaN(width)
                      ? ""
                      : Math.round(width * 10) / 10
                  }
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText>{t("mm")}</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </div>
            <p className="text-muted-foreground self-end pb-2 text-xs text-pretty">
              {moduleMm
                ? t("threeD.moduleSize", {
                    module: Math.round(moduleMm * 100) / 100,
                    distance: Math.round(
                      fromMillimeters(scanDistanceForModule(moduleMm), "cm"),
                    ),
                  })
                : ""}
            </p>
          </section>

          <section className="grid grid-cols-2 gap-2">
            <div>
              <span className={label} id="dl-3d-module-height">
                {t("threeD.moduleHeight")}
              </span>
              <ToggleGroup
                aria-labelledby="dl-3d-module-height"
                className="grid w-full grid-cols-3"
                onValueChange={(next) => {
                  if (next) set("moduleHeightMm", Number(next));
                }}
                spacing={2}
                type="single"
                value={String(settings.moduleHeightMm)}
              >
                {MODULE_HEIGHTS_MM.map((mm) => (
                  <ToggleGroupItem
                    className={cn(tile, "tabular-nums")}
                    key={mm}
                    value={String(mm)}
                  >
                    {mm} mm
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div>
              <span className={label} id="dl-3d-base">
                {t("threeD.base")}
              </span>
              <ToggleGroup
                aria-labelledby="dl-3d-base"
                className="grid w-full grid-cols-3"
                onValueChange={(next) => {
                  if (next) set("baseMm", Number(next));
                }}
                spacing={2}
                type="single"
                value={String(settings.baseMm)}
              >
                {BASES_MM.map((mm) => (
                  <ToggleGroupItem
                    className={cn(tile, "tabular-nums")}
                    key={mm}
                    value={String(mm)}
                  >
                    {mm} mm
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </section>

          <section>
            <span className={label} id="dl-3d-print-file">
              {t("threeD.file")}
            </span>
            <ToggleGroup
              aria-labelledby="dl-3d-print-file"
              className="grid w-full grid-cols-2"
              onValueChange={(next) => {
                if (next) set("printFile", next as ThreeDSettings["printFile"]);
              }}
              spacing={2}
              type="single"
              value={settings.printFile}
            >
              <ToggleGroupItem className={tile} value="stl">
                {t("threeD.stl")}
              </ToggleGroupItem>
              <ToggleGroupItem className={tile} value="3mf">
                {t("threeD.threeMf")}
              </ToggleGroupItem>
            </ToggleGroup>
            <p className="text-muted-foreground mt-2 text-xs text-pretty">
              {settings.printFile === "stl"
                ? t("threeD.stlHint", { base: settings.baseMm })
                : t("threeD.threeMfHint")}
            </p>
          </section>
        </>
      )}
    </div>
  );
}

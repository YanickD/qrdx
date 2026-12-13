"use client";

import { track } from "@repo/analytics";
import { toast } from "@repo/design-system";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@repo/design-system/components/ui/revola";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowLeft2,
  ArrowRight2,
  Eye,
  Import,
  Warning2,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import React from "react";
import { DialogCloseButton } from "@/components/editor/dialog-close-button";
import { saveBlob } from "@/components/sections/ai-art/image-utils";
import type { MockupCode } from "@/lib/mockups/codes";
import type { Pixels } from "@/lib/mockups/composite";
import { printedSize } from "@/lib/mockups/placement";
import {
  canvasToPng,
  codePixels,
  MOCKUP_DOWNLOAD_WIDTH,
  renderMockup,
} from "@/lib/mockups/render";
import {
  MOCKUP_SCENES,
  type MockupKind,
  type MockupScene,
} from "@/lib/mockups/scenes";
import { MIN_MODULE_MM } from "@/lib/print-size";

export type { MockupCode } from "@/lib/mockups/codes";

/** Where the view was opened from, for analytics. */
export type MockupSource = "playground" | "ai_art";

/** The stage's canvas width: sharp at up to about 720 CSS px on a 2× screen. */
const STAGE_WIDTH = 1440;
const THUMB_WIDTH = 384;

const KINDS: readonly MockupKind[] = ["photo", "drawing"];

const scenesOf = (kind: MockupKind) =>
  MOCKUP_SCENES.filter((scene) => scene.kind === kind);

/** Draws `from` onto the visible canvas `to`, sized to it. */
function paint(to: HTMLCanvasElement | null, from: HTMLCanvasElement) {
  if (!to) return;
  to.width = from.width;
  to.height = from.height;
  to.getContext("2d")?.drawImage(from, 0, 0);
}

/**
 * Flip through the scenes with the code in place and download one. Takes
 * any code picture, so the playground, AI art and the ready-made gallery
 * share it.
 */
export function MockupView({
  code,
  source,
}: {
  code: MockupCode;
  source: MockupSource;
}) {
  const t = useTranslations("mockups");
  const [kind, setKind] = React.useState<MockupKind>("photo");
  const [index, setIndex] = React.useState(0);
  const [pixels, setPixels] = React.useState<Pixels | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [placementMm, setPlacementMm] = React.useState<number | null>(null);
  const stage = React.useRef<HTMLCanvasElement>(null);
  const rendered = React.useRef(new Map<string, HTMLCanvasElement>());

  const scenes = scenesOf(kind);
  const scene = scenes[Math.min(index, scenes.length - 1)];

  React.useEffect(() => {
    let current = true;
    rendered.current.clear();
    setPixels(null);
    setFailed(false);
    codePixels(code.source).then(
      (next) => current && setPixels(next),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [code.source]);

  React.useEffect(() => {
    if (!(pixels && scene)) return;
    let current = true;
    const key = `${scene.id}:${STAGE_WIDTH}`;
    const known = rendered.current.get(key);
    if (known) {
      paint(stage.current, known);
      setPlacementMm(
        Number(known.dataset.widthMm) > 0
          ? Number(known.dataset.widthMm)
          : null,
      );
      return;
    }
    renderMockup(scene, pixels, STAGE_WIDTH).then(
      ({ canvas, placement }) => {
        canvas.dataset.widthMm = String(placement.widthMm);
        rendered.current.set(key, canvas);
        if (!current) return;
        paint(stage.current, canvas);
        setPlacementMm(placement.widthMm);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [pixels, scene]);

  const step = (by: number) =>
    setIndex((previous) => (previous + by + scenes.length) % scenes.length);

  const download = async () => {
    if (!(pixels && scene)) return;
    setBusy(true);
    try {
      const { canvas } = await renderMockup(
        scene,
        pixels,
        MOCKUP_DOWNLOAD_WIDTH,
      );
      saveBlob(await canvasToPng(canvas), `qrdx-mockup-${scene.id}`);
      track("qr_downloaded", { format: "mockup", source });
      toast.success(t("downloaded"));
    } catch {
      toast.error(t("couldntMake"));
    } finally {
      setBusy(false);
    }
  };

  const size =
    placementMm && code.modulesAcross
      ? printedSize(placementMm, code.modulesAcross)
      : null;
  const widthCm = Math.round(placementMm ?? 0) / 10;
  const subject = scene ? t(`subjects.${scene.subject}.name`) : "";
  const downloadHeight = scene
    ? Math.round((MOCKUP_DOWNLOAD_WIDTH * scene.height) / scene.width)
    : 0;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: arrow keys flip the scenes anywhere in the view; every control is also a button
    <div
      className="flex min-w-0 flex-col gap-4"
      onKeyDown={(event) => {
        // The style toggle moves its own focus with the arrow keys.
        if (
          event.target instanceof Element &&
          event.target.closest("input, [data-mockup-kinds]")
        ) {
          return;
        }
        if (event.key === "ArrowLeft") step(-1);
        if (event.key === "ArrowRight") step(1);
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          aria-label={t("sceneStyle")}
          data-mockup-kinds=""
          onValueChange={(next) => {
            if (!next) return;
            setKind(next as MockupKind);
            setIndex(0);
          }}
          size="sm"
          type="single"
          value={kind}
          variant="outline"
        >
          {KINDS.map((item) => (
            <ToggleGroupItem className="px-3 text-xs" key={item} value={item}>
              {item === "photo" ? t("photos") : t("drawings")}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex items-center gap-1">
          <span
            aria-live="polite"
            className="text-muted-foreground me-1 text-xs tabular-nums"
          >
            {t("sceneOf", { index: index + 1, count: scenes.length })}
          </span>
          <Button
            aria-label={t("previous")}
            onClick={() => step(-1)}
            size="icon-sm"
            variant="outline"
          >
            <ArrowLeft2 className="size-4 rtl:rotate-180" />
          </Button>
          <Button
            aria-label={t("next")}
            onClick={() => step(1)}
            size="icon-sm"
            variant="outline"
          >
            <ArrowRight2 className="size-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      <div className="bg-muted/40 relative aspect-[3/2] w-full overflow-hidden border">
        <canvas
          aria-label={scene ? t(`subjects.${scene.subject}.alt`) : undefined}
          className={cn(
            "block h-full w-full object-contain transition-opacity duration-200",
            pixels ? "opacity-100" : "opacity-0",
          )}
          ref={stage}
          role="img"
        />
        {!(pixels || failed) && (
          <div className="text-muted-foreground absolute inset-0 grid place-items-center text-xs">
            <span className="flex items-center gap-2">
              <ModuleOrbit aria-hidden />
              {t("preparing")}
            </span>
          </div>
        )}
        {failed && (
          <div className="text-muted-foreground absolute inset-0 grid place-items-center px-6 text-center text-xs">
            {t("couldntMake")}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-h-9 min-w-0 flex-1 flex-col gap-1 text-xs">
          <p className="text-foreground font-medium">{subject}</p>
          {size &&
            (size.tooDense ? (
              <p className="text-foreground flex items-start gap-1.5">
                <Warning2 className="mt-px size-4 shrink-0" />
                <span>
                  {t("tooDense", {
                    width: widthCm,
                    module: Math.round(size.moduleMm * 100) / 100,
                    min: MIN_MODULE_MM,
                  })}
                </span>
              </p>
            ) : (
              <p className="text-muted-foreground">
                {t("printedAt", { width: widthCm })}
                {size.scanCm !== null && (
                  <>
                    {" · "}
                    {size.scanCm < 100
                      ? t("scansFromCm", { distance: Math.round(size.scanCm) })
                      : t("scansFromM", {
                          distance: Math.round(size.scanCm / 10) / 10,
                        })}
                  </>
                )}
              </p>
            ))}
        </div>
        <div className="flex shrink-0 flex-col gap-1 sm:items-end">
          <Button disabled={!pixels || busy} onClick={download}>
            {busy ? <ModuleOrbit aria-hidden /> : <Import />}
            {t("download")}
          </Button>
          <p className="text-muted-foreground text-[11px] tabular-nums">
            {t("downloadSize", {
              width: MOCKUP_DOWNLOAD_WIDTH,
              height: downloadHeight,
            })}
          </p>
        </div>
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pt-1 pb-1">
        {scenes.map((item, itemIndex) => (
          <SceneThumb
            active={itemIndex === index}
            key={item.id}
            label={t(`subjects.${item.subject}.name`)}
            onSelect={() => setIndex(itemIndex)}
            pixels={pixels}
            scene={item}
          />
        ))}
      </div>
    </div>
  );
}

function SceneThumb({
  scene,
  pixels,
  label,
  active,
  onSelect,
}: {
  scene: MockupScene;
  pixels: Pixels | null;
  label: string;
  active: boolean;
  onSelect: () => void;
}) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    if (!pixels) return;
    let current = true;
    renderMockup(scene, pixels, THUMB_WIDTH, scene.thumb).then(
      ({ canvas: drawn }) => current && paint(canvas.current, drawn),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [pixels, scene]);
  return (
    <button
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "bg-muted/40 relative aspect-[3/2] w-24 shrink-0 overflow-hidden border outline-offset-2 transition-colors sm:w-28",
        active ? "border-foreground" : "hover:border-foreground/40",
      )}
      onClick={onSelect}
      type="button"
    >
      <canvas aria-hidden className="block h-full w-full" ref={canvas} />
    </button>
  );
}

/** The view in a dialog. `code` may arrive after it opens. */
export function SeeItOnDialog({
  open,
  onOpenChange,
  code,
  source,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  code: MockupCode | null;
  source: MockupSource;
}) {
  const t = useTranslations("mockups");
  return (
    <ResponsiveDialog onOpenChange={onOpenChange} open={open}>
      <ResponsiveDialogContent className="max-h-[92dvh] gap-0 overflow-hidden p-0 sm:max-w-[44rem] dark:!border-border">
        <div className="flex max-h-[inherit] min-h-0 flex-col">
          <ResponsiveDialogHeader className="flex-row items-start gap-3 px-6 pt-1 pb-0 text-start sm:pt-6">
            <div className="min-w-0 flex-1 space-y-1">
              <ResponsiveDialogTitle>{t("title")}</ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {t("description")}
              </ResponsiveDialogDescription>
            </div>
            <DialogCloseButton className="-mt-1 -me-2 hidden sm:inline-flex" />
          </ResponsiveDialogHeader>
          <div className="min-h-0 overflow-y-auto px-6 py-5">
            {code ? (
              <MockupView code={code} source={source} />
            ) : (
              <div className="text-muted-foreground grid aspect-[3/2] place-items-center border text-xs">
                <span className="flex items-center gap-2">
                  <ModuleOrbit aria-hidden />
                  {t("preparing")}
                </span>
              </div>
            )}
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/**
 * The "See it on…" entry: a button that makes the code picture when it's
 * pressed (`getCode`) and opens the view.
 */
export function SeeItOnButton({
  getCode,
  source,
  disabled,
  className,
  variant = "outline",
  size,
}: {
  getCode: () => Promise<MockupCode> | MockupCode;
  source: MockupSource;
  disabled?: boolean;
  className?: string;
  /** "text": a small muted link, for a dialog's footer strip. */
  variant?: "outline" | "ghost" | "text";
  size?: "default" | "sm";
}) {
  const t = useTranslations("mockups");
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState<MockupCode | null>(null);

  const start = () => {
    setCode(null);
    setOpen(true);
    Promise.resolve()
      .then(getCode)
      .then(setCode, () => {
        setOpen(false);
        toast.error(t("couldntMake"));
      });
  };

  return (
    <>
      {variant === "text" ? (
        <button
          className={cn(
            "text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs underline-offset-4 transition-colors hover:underline disabled:pointer-events-none disabled:opacity-50",
            className,
          )}
          disabled={disabled}
          onClick={start}
          type="button"
        >
          <Eye className="size-3.5 shrink-0" />
          {t("seeItOn")}
        </button>
      ) : (
        <Button
          className={className}
          disabled={disabled}
          onClick={start}
          size={size}
          type="button"
          variant={variant}
        >
          <Eye />
          {t("seeItOn")}
        </Button>
      )}
      <SeeItOnDialog
        code={code}
        onOpenChange={setOpen}
        open={open}
        source={source}
      />
    </>
  );
}

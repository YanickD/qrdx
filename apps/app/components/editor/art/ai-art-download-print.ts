"use client";

// The print PNG and the print pack of an AI art result, for the art
// download dialog, the /ai/art studio's result and the playground's art
// canvas. The files are made in the browser (lib/art-print/client.ts); this
// adds the README's words, zips the pack and saves it. Free, like the
// delivered PNG: whoever has the result may download every file.

import type { QrSource } from "@repo/analytics";
import { track } from "@repo/analytics";
import { BRAND_NAME } from "@repo/config";
import { toast } from "@repo/design-system";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { AIArtRun } from "@/components/sections/ai-art/ai-art-run";
import {
  type AIArtVariant,
  ART_IMAGE_SIZE,
  ART_PRINT_SIZE,
} from "@/components/sections/ai-art/config";
import { saveBlob } from "@/components/sections/ai-art/image-utils";
import { requestPrintFiles } from "@/lib/art-print/client";
import type { PrintFiles, PrintStep } from "@/lib/art-print/make-files";
import {
  ART_PRINT_DPI,
  ART_WEB_SIZE,
  buildPrintPackZip,
  type PrintPackNames,
  printPackNames,
} from "@/lib/art-print/pack";

export type ArtPrintKind = "png" | "pack";

type Translate = ReturnType<typeof useTranslations<"editor.art.artPrint">>;

/** The pack's README.txt, in the visitor's language. */
export function printPackReadme(
  t: Translate,
  files: PrintFiles,
  names: PrintPackNames,
  text: string,
): string {
  const { facts } = files;
  const cm = facts.widthMm / 10;
  const lines = [
    t("readme.title", { brand: BRAND_NAME }),
    "",
    t("readme.inside"),
    `- ${t("readme.png", { file: names.png, size: ART_PRINT_SIZE, cm, inches: facts.widthIn })}`,
    `- ${t("readme.pdf", { file: names.pdf, cm })}`,
    `- ${t("readme.jpg", { file: names.jpg, size: ART_WEB_SIZE })}`,
    `- ${t("readme.svg", { file: names.svg })}`,
    `- ${t("readme.self", { file: names.readme })}`,
    "",
  ];
  if (facts.scanDistanceMm !== null) {
    lines.push(
      t("readme.distance", {
        cm,
        metres: facts.scanDistanceMm / 1000,
        feet: facts.scanDistanceMm / 304.8,
      }),
      "",
    );
  }
  // Larger prints: twice the width at half the resolution, enlarged by the
  // print app; the art is from ART_IMAGE_SIZE px, so it gets softer.
  lines.push(
    t("readme.larger", {
      source: ART_IMAGE_SIZE,
      largerCm: cm * 2,
      largerDpi: ART_PRINT_DPI / 2,
    }),
    "",
    t("readme.opens", { text }),
    "",
    t("readme.madeWith", { brand: BRAND_NAME }),
    "",
  );
  return lines.join("\n");
}

/** Downloads a result's print PNG or print pack, with the step in progress. */
export function useArtPrint(source: QrSource) {
  const t = useTranslations("editor.art.artPrint");
  const [busy, setBusy] = useState<ArtPrintKind | null>(null);
  const [step, setStep] = useState<PrintStep | null>(null);

  const download = async (
    kind: ArtPrintKind,
    run: AIArtRun,
    variant: AIArtVariant,
  ): Promise<boolean> => {
    setBusy(kind);
    setStep(null);
    try {
      const files = await requestPrintFiles(
        {
          kind,
          imageUrl: variant.imageUrl,
          text: run.text,
          mode: run.mode,
          blend: variant.blend,
          blendStrength: variant.blendStrength,
          visibility: run.visibility,
          size: ART_PRINT_SIZE,
        },
        { onStep: setStep },
      );
      if (!files) {
        toast.error(t("didntPass"), {
          description: t("downloadDelivered", { width: variant.width }),
        });
        return false;
      }
      if (kind === "png") {
        saveBlob(
          new Blob([files.png as BlobPart], { type: "image/png" }),
          `qrdx-ai-art-${variant.seed}-print-${ART_PRINT_SIZE}px`,
        );
        track("qr_downloaded", { format: "ai-art-print", source });
        return true;
      }
      const names = printPackNames(
        variant.seed,
        ART_PRINT_SIZE,
        files.facts.widthMm / 10,
      );
      const zip = buildPrintPackZip(
        {
          png: files.png,
          pdf: files.pdf as Uint8Array,
          jpg: files.jpg as Uint8Array,
          svg: files.svg as string,
          readme: printPackReadme(t, files, names, run.text),
        },
        names,
      );
      saveBlob(
        new Blob([zip as BlobPart], { type: "application/zip" }),
        names.zip.replace(/\.zip$/, ""),
      );
      track("qr_downloaded", { format: "ai-art-print-pack", source });
      return true;
    } catch {
      toast.error(t("couldntPrepare"));
      return false;
    } finally {
      setBusy(null);
      setStep(null);
    }
  };

  return {
    busy,
    /** What's happening now, for the busy button's label */
    stepLabel: busy ? t(`step.${step ?? "locate"}`) : null,
    download,
  };
}

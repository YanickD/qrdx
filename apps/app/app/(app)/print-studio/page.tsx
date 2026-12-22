import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PrintStudio } from "@/components/sections/tools/print-studio";
import { playgroundHref } from "@/lib/playground-links";

export const metadata: Metadata = {
  title: "Print Studio — Printable QR Collateral & Avery Label Sheets",
  description:
    "Create zero-watermark CMYK print-ready table tents, posters, window stickers, business cards, hang tags, and multi-up Avery label sheets right in your browser.",
};

export default function PrintStudioPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="border-b border-border bg-card/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              className="text-sm font-semibold tracking-tight hover:opacity-80"
              href={playgroundHref()}
            >
              QRdx
            </Link>
            <span aria-hidden className="text-muted-foreground">
              /
            </span>
            <span className="text-sm font-medium text-muted-foreground">
              Print Studio
            </span>
          </div>
          <Link
            className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            href={playgroundHref()}
          >
            Back to Playground
          </Link>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:py-10">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Printable QR Collateral &amp; Label Sheets
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Export vector CMYK PDFs with exact physical dimensions, bleed, crop
            marks, fold guides, live scan-distance preflight checks, and CSV
            mail-merge for variable-data printing.
          </p>
        </header>
        <Suspense fallback={null}>
          <PrintStudio />
        </Suspense>
      </main>
    </div>
  );
}

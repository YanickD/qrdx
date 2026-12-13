"use client";

import {
  HairlineFigure,
  type HairlineFigureName,
} from "@repo/design-system/components/hairline/hairline";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ExportSquare } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import type { PaidPlan } from "@/lib/pricing";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";

/**
 * A part of a page the plan doesn't include, kept in place instead of
 * hidden: `preview`, the feature's own UI drawn with sample data, fades out
 * toward the bottom, and over it sit a figure, a title, a sentence or two
 * with "Learn more" and one button. The button opens the Get Pro dialog
 * for `plan` (store/get-pro-dialog-store.ts), and a checkout started there
 * records `surface` (lib/checkout-surface.ts); the dialog tells someone who
 * can't upgrade the workspace who can.
 *
 * The preview is a picture: hidden from assistive tech, inert, never
 * focusable or selectable. It sits next to the page's real figures (its
 * header, tabs and stat cards stay outside the gate), so it must hold
 * nothing that reads as this person's data: no counts, no dates, axes
 * without numbers.
 */
export function UpgradeGate({
  preview,
  figure,
  title,
  body,
  learnMoreHref,
  surface,
  action,
  plan = "pro",
  canUpgrade = true,
  className,
}: {
  /** The feature's UI with sample data (rendered aria-hidden and inert) */
  preview: ReactNode;
  /** A figure from @repo/design-system/components/hairline */
  figure: HairlineFigureName;
  title: string;
  /** One or two plain sentences: what's locked and why */
  body: ReactNode;
  /** A docs page (or section) that explains it: "Learn more" opens it in a new tab */
  learnMoreHref?: string;
  /** Recorded with a checkout started from the dialog */
  surface: KnownCheckoutSurface;
  /** The button's label, e.g. "Upgrade to view" */
  action: string;
  /** The lowest plan that lifts the gate */
  plan?: PaidPlan;
  /** false: no button (the plan isn't sold here); say what to do in `body` */
  canUpgrade?: boolean;
  className?: string;
}) {
  const t = useTranslations("limits.upgradeGate");
  const openUpgradeDialog = useGetProDialogStore((s) => s.openUpgradeDialog);
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn("relative isolate grid overflow-hidden", className)}
      data-upgrade-gate=""
    >
      <div
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 max-h-[26rem] overflow-hidden opacity-60 select-none [mask-image:linear-gradient(to_bottom,#000_30%,transparent)]"
        data-upgrade-gate-preview=""
        inert
      >
        {preview}
      </div>
      <div className="col-start-1 row-start-1 flex items-center justify-center px-4 py-12">
        <div className="relative isolate flex max-w-sm flex-col items-center gap-3 text-center">
          {/* Lifts the copy off the sample behind it, without a box. */}
          <span
            aria-hidden="true"
            className="absolute -inset-x-16 -inset-y-10 -z-10 bg-[radial-gradient(closest-side,var(--background)_65%,transparent)]"
          />
          <HairlineFigure className="h-20 w-24" figure={figure} />
          <h2 className="text-base font-semibold text-balance" id={titleId}>
            {title}
          </h2>
          <p className="text-muted-foreground text-sm text-pretty">
            {body}
            {learnMoreHref && (
              <>
                {" "}
                <Link
                  className="text-foreground inline-flex items-center gap-1 whitespace-nowrap underline underline-offset-4"
                  href={learnMoreHref}
                  rel="noopener"
                  target="_blank"
                >
                  {t("learnMore")}
                  <ExportSquare aria-hidden className="size-3.5" />
                </Link>
              </>
            )}
          </p>
          {canUpgrade && (
            <Button
              className="mt-1"
              onClick={() => openUpgradeDialog(plan, { surface })}
              type="button"
            >
              {action}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

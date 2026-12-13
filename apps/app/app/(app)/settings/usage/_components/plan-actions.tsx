import { Button } from "@repo/design-system/components/ui/button";
import { Card as CreditCard } from "iconsax-reactjs";
import { ProPreviewButton } from "@/components/billing/pro-preview-button";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";

/**
 * The plan section's buttons on Plan & usage, at the right of the plan line
 * (under it on phones): Manage billing, the upgrade and "Try Pro free" (Pro's
 * free trial), in one row at their natural width, and the trial's note under
 * the row: the card, the price after it and how to cancel, then, quieter,
 * AI during it and what cancelling means. The note is a paragraph of its
 * own, capped in width, so it never widens a button or squeezes the plan
 * line beside it.
 */
export function PlanActions({
  manageBilling,
  upgrade,
  preview,
}: {
  /** "Manage billing" (the Polar portal): shown, and leading when it is the only plan action */
  manageBilling: { label: string; primary: boolean } | null;
  upgrade: { label: string; href: string; primary: boolean } | null;
  /**
   * Pro's free trial is offered: what its checkout records as its source,
   * and the two lines under the row (the terms; AI and cancelling)
   */
  preview: {
    source: KnownCheckoutSurface;
    note: string;
    whenItEnds: string;
  } | null;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:items-end">
      <div className="flex flex-wrap gap-2">
        {manageBilling && (
          <Button
            asChild
            variant={manageBilling.primary ? "default" : "outline"}
          >
            {/* A route handler that redirects to Polar, so no <Link>. */}
            <a href="/settings/portal">
              <CreditCard aria-hidden />
              {manageBilling.label}
            </a>
          </Button>
        )}
        {upgrade && (
          <Button asChild variant={upgrade.primary ? "default" : "outline"}>
            <Link href={upgrade.href}>{upgrade.label}</Link>
          </Button>
        )}
        {preview && (
          <ProPreviewButton
            note={false}
            size="default"
            source={preview.source}
          />
        )}
      </div>
      {preview && (
        // Left-aligned, its right edge under the buttons': the trial's
        // terms run three lines or so, which read badly ragged on the left.
        <div className="max-w-md space-y-0.5 text-pretty">
          <p className="text-muted-foreground text-xs">{preview.note}</p>
          <p className="text-muted-foreground/80 text-xs sm:text-[11px] sm:leading-4">
            {preview.whenItEnds}
          </p>
        </div>
      )}
    </div>
  );
}

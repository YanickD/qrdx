"use client";

import { track, trackOncePerPageview } from "@repo/analytics";
import { PRO_PREVIEW_DAYS, PRO_TRIAL_REMINDER_DAYS } from "@repo/config";
import { toast } from "@repo/design-system";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { type ComponentProps, useEffect, useState } from "react";
import { useLocaleRouter } from "@/components/i18n/locale-link";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import { FREEZE_EFFECTIVE_DATE_LABEL } from "@/lib/freeze/rule";
import {
  SUBSCRIPTION_STATUS_QUERY_KEY,
  useSubscription,
} from "@/lib/hooks/use-subscription";
import { type BillingInterval, formatPrice, PRICING } from "@/lib/pricing";
import { trialErrorKey } from "@/lib/pro-preview-client";
import { startCheckout } from "@/lib/widget-routes/client";

/** Refusals that mean the page offered a trial it shouldn't have. */
const STALE_OFFER = new Set<string>([
  "trial_used",
  "subscribed",
  "unavailable",
]);

/**
 * Pro's price after the trial, in the currency checkout charges (GET
 * /api/subscription), as the upgrade buttons show it; null until known.
 */
function useTrialPrice(interval: BillingInterval): string | null {
  const locale = useLocale();
  const { subscriptionStatus } = useSubscription();
  const currency = subscriptionStatus?.currency;
  return currency
    ? formatPrice(PRICING.pro[interval].amounts[currency], currency, locale)
    : null;
}

/**
 * "Try Pro free for 14 days": Pro's free trial (owner decision, 13 Dec
 * 2026). It opens Polar's checkout the way the upgrade buttons do
 * (./checkout-buttons.tsx, POST /api/subscription/checkout), with
 * `trial: true`: Polar takes a card, charges nothing for PRO_PREVIEW_DAYS
 * days, then charges Pro's price for `interval` unless it's cancelled
 * first. The server checks the person may have one; a refusal is said here
 * and, when the offer was stale, what the page shows is read again. Never
 * a paid checkout from this button: signed out, it asks to sign in. Shown
 * only where offersProPreview (./pro-preview-offer.ts) says so. Records
 * pro_preview_offer_shown once per page view for its `source`, and
 * pro_preview_clicked on press, so an offer nobody saw can be told from
 * one nobody took.
 */
export function ProPreviewButton({
  source,
  onStarted,
  note = true,
  size = "sm",
  variant = "outline",
  interval = "month",
  className,
}: {
  /** Recorded on the checkout (lib/checkout-surface.ts names) */
  source: KnownCheckoutSurface;
  /** Before leaving for checkout (close a dialog) */
  onStarted?: () => void;
  /**
   * The lines under it: the card, the price after the trial and how to
   * cancel, then, quieter, AI during it and what cancelling means
   */
  note?: boolean;
  size?: ComponentProps<typeof Button>["size"];
  variant?: ComponentProps<typeof Button>["variant"];
  /** The billing period after the trial: the surface's own choice, else monthly */
  interval?: BillingInterval;
  className?: string;
}) {
  const t = useTranslations("nav.proPreview");
  const router = useLocaleRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    trackOncePerPageview("pro_preview_offer_shown", { source });
  }, [source]);
  // Back from Polar, the browser may show this page from its back/forward
  // cache, still waiting: let it be pressed again.
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);

  const start = async () => {
    track("pro_preview_clicked", { source });
    setPending(true);
    try {
      const result = await startCheckout({
        plan: "pro",
        interval,
        surface: source,
        trial: true,
      });
      if ("url" in result) {
        onStarted?.();
        window.location.assign(result.url);
        return;
      }
      setPending(false);
      // The server's message is English; the page may not be.
      toast.error(t(`errors.${trialErrorKey(result.reason)}`));
      // Signed out, too many tries or a hiccup: what the page shows holds.
      if (!(result.reason && STALE_OFFER.has(result.reason))) return;
      // The offer wasn't what the page thought: read it again.
      void queryClient.invalidateQueries({
        queryKey: [SUBSCRIPTION_STATUS_QUERY_KEY],
      });
      router.refresh();
    } catch {
      setPending(false);
      toast.error(t("errors.failed"));
    }
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Button
        disabled={pending}
        onClick={start}
        size={size}
        type="button"
        variant={variant}
      >
        {pending && <ModuleOrbit aria-hidden />}
        {t("start", { days: PRO_PREVIEW_DAYS })}
      </Button>
      {note && <ProPreviewNote interval={interval} />}
    </div>
  );
}

/**
 * What the trial is, under its button (or under the row it sits in): a
 * card, Pro's price after it unless it's cancelled in Manage billing
 * before, the reminder email; then, quieter, AI art and chat at Free's
 * allowance during it, and what cancelling means (Free, codes keep
 * redirecting, the freeze from its date). Every fact the offer has to
 * state is in one of the two lines. `price`: Pro's price for `interval`
 * when the page already has it (else read like the upgrade buttons').
 */
export function ProPreviewNote({
  className,
  interval = "month",
  price,
}: {
  className?: string;
  interval?: BillingInterval;
  price?: string;
}) {
  const t = useTranslations("nav.proPreview");
  const read = useTrialPrice(interval);
  const shown = price ?? read;
  // A readable measure under a wide row (Home's card), and the second line
  // at full size on phones, quieter only by its colour there.
  return (
    <div className={cn("max-w-lg space-y-0.5 text-pretty", className)}>
      <p className="text-muted-foreground text-xs">
        {shown
          ? t("note", {
              price: shown,
              interval,
              reminderDays: PRO_TRIAL_REMINDER_DAYS,
            })
          : t("noteNoPrice", { reminderDays: PRO_TRIAL_REMINDER_DAYS })}
      </p>
      <p className="text-muted-foreground/80 text-xs sm:text-[11px] sm:leading-4">
        {t("whenItEnds", { freezeFromDate: FREEZE_EFFECTIVE_DATE_LABEL })}
      </p>
    </div>
  );
}

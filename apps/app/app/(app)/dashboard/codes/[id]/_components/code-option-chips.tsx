"use client";

import { Tick } from "@repo/design-system/components/icons";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/design-system/components/ui/sheet";
import useMediaQuery from "@repo/design-system/hooks/use-media-query";
import { cn } from "@repo/design-system/lib/utils";
import { Lock } from "iconsax-reactjs";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  CodeOptionPanel,
  CodeOptionPlanNote,
  OPTION_ICONS,
  useCodeOptions,
  useKnownCodeOptionPlans,
  useOfferedCodeOptions,
} from "@/app/(app)/dashboard/codes/_components/code-options";
import {
  CODE_OPTION_ANCHORS,
  type CodeKind,
  type CodeOptionId,
  codeOptionCopy,
} from "@/app/(app)/dashboard/codes/_lib/code-options";
import { PanelFallback } from "@/app/(app)/dashboard/codes/[id]/_components/routing-panel";
import { ViewOnly } from "@/components/workspaces/view-only";
import { PLAN_NAMES } from "@/lib/pricing";

/** The option a link's #anchor opens (the old Settings tab anchors too). */
export function optionForAnchor(
  hash: string,
  offered: readonly CodeOptionId[],
): CodeOptionId | null {
  const anchor = hash.replace(/^#/, "");
  if (!anchor) return null;
  return (
    offered.find((id) => id === anchor) ??
    offered.find((id) => CODE_OPTION_ANCHORS[id] === anchor) ??
    null
  );
}

/**
 * The code's options as a row of chips on its form (UTM, Routing, A/B test,
 * Password, Schedule, Pixels, Conversions): a tick once one is set up, a
 * lock and the plan when the workspace's plan doesn't include it. A chip
 * opens that option's existing panel (the same ones the code builder opens)
 * in a side sheet, where it saves itself; an option off the plan shows the
 * panel's own upgrade prompt there. `#utm`, `#routing`, `#access` and
 * `#tracking` in the address open theirs on arrival.
 */
export function CodeOptionChips({
  codeId,
  kind,
  status: initialStatus,
  readOnly,
}: {
  codeId: string;
  kind: CodeKind;
  /** Which options are set up, as the server read them */
  status: Partial<Record<CodeOptionId, boolean>>;
  /** Viewers and billing members see the panels disabled */
  readOnly: boolean;
}) {
  const t = useTranslations("app.dashboard.codes.codeOptions");
  const tChips = useTranslations("app.dashboard.codes.codeForm");
  const router = useRouter();
  const wide = useMediaQuery("(min-width: 768px)") ?? true;
  const offered = useOfferedCodeOptions(kind);
  const plans = useKnownCodeOptionPlans();
  const [open, setOpen] = useState<CodeOptionId | null>(null);
  // The panels' settings load the first time one opens.
  const [load, setLoad] = useState(false);
  const options = useCodeOptions(load, codeId);
  const status = options.data ? options.status : initialStatus;

  const show = (id: CodeOptionId) => {
    setLoad(true);
    setOpen(id);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: on arrival only
  useEffect(() => {
    const id = optionForAnchor(window.location.hash, offered);
    if (id) show(id);
  }, []);

  const close = () => {
    setOpen(null);
    // The panels save themselves: the ticks and the page catch up.
    options.reload();
    router.refresh();
    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
  };

  const copy = open ? codeOptionCopy(t, open) : null;

  return (
    <>
      <ul aria-label={t("options")} className="flex flex-wrap gap-1.5">
        {offered.map((id) => {
          const Icon = OPTION_ICONS[id];
          const label = codeOptionCopy(t, id).label;
          const access = plans?.options[id];
          const locked = Boolean(access?.requiredPlan && !access.included);
          const on = Boolean(status[id]);
          return (
            <li key={id}>
              <button
                aria-haspopup="dialog"
                className={cn(
                  "qc-chip focus-visible:ring-ring/50 inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-[3px]",
                  on && "qc-chip-on",
                )}
                onClick={() => show(id)}
                title={codeOptionCopy(t, id).blurb}
                type="button"
              >
                <Icon aria-hidden className="text-muted-foreground size-3.5" />
                {label}
                {on && (
                  <>
                    <Tick className="size-3" />
                    <span className="sr-only">{t("on")}</span>
                  </>
                )}
                {locked && access?.requiredPlan && (
                  <span className="text-muted-foreground inline-flex items-center gap-0.5 text-[10px] leading-4 font-medium">
                    <Lock aria-hidden className="size-2.5" />
                    {PLAN_NAMES[access.requiredPlan]}
                    <span className="sr-only">{t("notOnYourPlan")}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <Sheet
        onOpenChange={(next) => {
          if (!next) close();
        }}
        open={open !== null}
      >
        <SheetContent
          className={cn(
            "gap-0 overflow-y-auto motion-reduce:animate-none!",
            wide ? "w-full sm:max-w-xl" : "max-h-[90svh]",
          )}
          side={wide ? "right" : "bottom"}
        >
          {open && copy && (
            <>
              <SheetHeader className="border-b p-5 pe-12">
                <SheetTitle>{copy.label}</SheetTitle>
                <SheetDescription>
                  {plans ? (
                    <CodeOptionPlanNote option={open} plans={plans} />
                  ) : (
                    copy.summary
                  )}
                </SheetDescription>
              </SheetHeader>
              <div className="p-5">
                {options.error ? (
                  <p className="text-destructive text-sm" role="alert">
                    {options.error}
                  </p>
                ) : options.ready && options.plans ? (
                  <ViewOnly notice={tChips("viewOnly")} readOnly={readOnly}>
                    <CodeOptionPanel
                      lifecycle={options.data?.lifecycle ?? null}
                      marketing={options.marketing}
                      option={open}
                      plans={options.plans}
                    />
                  </ViewOnly>
                ) : (
                  <PanelFallback title={copy.label} />
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

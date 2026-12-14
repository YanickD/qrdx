"use client";

import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { TickSquare } from "iconsax-reactjs";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { noteTwoStepPrompt } from "@/actions/two-step-prompt";
import { TWO_STEP_SETUP_HREF } from "@/lib/two-step-prompt";
import { TWO_FACTOR_SETTINGS_PATH } from "@/lib/workspace-two-factor";
import { anotherDialogOpen } from "./open-dialogs";

/** How long the page has to be calm first, so it never lands mid-click. */
const DELAY_MS = 1200;
const CHECK_MS = 400;

/** The cookie banner (@repo/analytics) is on screen, waiting for an answer. */
function consentBannerShowing(): boolean {
  const title = document.getElementById("cookie-banner-title");
  return title !== null && title.getClientRects().length > 0;
}

/**
 * "Turn on two-step verification": one dialog, on a page of the app, for
 * someone whose account has no second step (the server decides who:
 * TwoStepPromptGate, lib/two-step-prompt.ts). It waits while any other
 * dialog is open (the setup guide's panel, a limit, Get Pro, the code
 * builder) or the cookie banner waits for an answer, and never opens over
 * them, nor on Profile & security itself.
 * Set up opens the two-step card there, which starts its own setup (Confirm
 * it's you first). Not now, Escape and the close button put it away for 30
 * days; it's never shown twice in a day.
 */
export function TwoStepPrompt({ passkeys }: { passkeys: boolean }) {
  const t = useTranslations("app.shell.twoStepPrompt");
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<"waiting" | "open" | "done">("waiting");
  const onSetupPage = pathname?.startsWith(TWO_FACTOR_SETTINGS_PATH) ?? false;

  useEffect(() => {
    if (state !== "waiting" || onSetupPage) return;
    let calm = 0;
    const timer = setInterval(() => {
      if (document.hidden || anotherDialogOpen() || consentBannerShowing()) {
        calm = 0;
        return;
      }
      calm += CHECK_MS;
      if (calm < DELAY_MS) return;
      clearInterval(timer);
      setState("open");
      void noteTwoStepPrompt("shown");
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, [state, onSetupPage]);

  const notNow = () => {
    setState("done");
    void noteTwoStepPrompt("snoozed");
  };
  const setUp = () => {
    setState("done");
    router.push(TWO_STEP_SETUP_HREF);
  };

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) notNow();
      }}
      open={state === "open"}
    >
      {/* Reduced motion: it appears in place (the kit's dialog zooms in; "!" outranks its data-state animation). */}
      <DialogContent className="gap-0 overflow-hidden p-0 motion-reduce:animate-none! sm:max-w-md">
        <div className="qc-panel border-0 border-b">
          <HairlineFigure
            className="mx-auto h-36 w-44"
            figure="AuthorizedApp"
          />
        </div>
        <div className="space-y-4 p-6">
          <DialogHeader className="text-start">
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription className="text-pretty">
              {t("body")}
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 text-sm">
            <li className="flex gap-2.5">
              <TickSquare
                aria-hidden
                className="text-primary mt-0.5 size-4 shrink-0"
              />
              <span>{passkeys ? t("methods") : t("methodsApp")}</span>
            </li>
            <li className="flex gap-2.5">
              <TickSquare
                aria-hidden
                className="text-primary mt-0.5 size-4 shrink-0"
              />
              <span>{t("backupCodes")}</span>
            </li>
          </ul>
        </div>
        <DialogFooter className="border-t px-6 py-4">
          <Button onClick={notNow} variant="ghost">
            {t("notNow")}
          </Button>
          <Button onClick={setUp}>{t("setUp")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { track } from "@repo/analytics";
import { toast } from "@repo/design-system";
import { Tick, Close as X } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import { Card } from "@repo/design-system/components/ui/card";
import { Copy } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSpotlightsSeen } from "@/components/app-shell/feature-spotlight";
import { INVITE_BONUS_CODES } from "@/lib/invites/terms";

/**
 * Home, once one of the workspace's codes has been scanned
 * (first-run-rules.ts): the person's invite link, one button to copy it.
 * The title opens how invites work; the × hides the card for good (the
 * account remembers it with the spotlights).
 */
export function InviteCard({ link }: { link: string }) {
  const t = useTranslations("app.dashboard.home.inviteCard");
  const spotlights = useSpotlightsSeen();
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  // Nothing until this browser's copy of what was hidden is read.
  if (!spotlights || hidden || spotlights.seen.has("home-invite")) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      track("invite_link_copied", { surface: "home_card" });
      toast.success(t("linkCopied"));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("couldntCopy"));
    }
  };

  return (
    <Card className="relative gap-3 p-5 shadow-none">
      {/* Hiding is a small mark at the corner, not a button in the row. */}
      <Button
        aria-label={t("hide")}
        className="text-muted-foreground absolute top-2 inset-e-2"
        onClick={() => {
          setHidden(true);
          spotlights.markSeen("home-invite");
        }}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <X aria-hidden />
      </Button>
      <div className="space-y-1 pe-6">
        <h2 className="text-sm font-semibold tracking-tight">
          <Link
            className="underline-offset-4 hover:underline"
            href="/settings/invite"
          >
            {t("title")}
          </Link>
        </h2>
        <p className="text-muted-foreground text-sm text-pretty">
          {t("body", { count: INVITE_BONUS_CODES })}
        </p>
      </div>
      {/* Outlined, not filled: Home's one filled button is the page header's
          "New dynamic code". */}
      <div>
        <Button onClick={copy} size="sm" type="button" variant="outline">
          {copied ? <Tick aria-hidden /> : <Copy aria-hidden />}
          {copied ? t("copied") : t("copyLink")}
        </Button>
      </div>
    </Card>
  );
}

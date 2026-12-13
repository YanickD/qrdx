"use client";

import { SUPPORT_EMAIL } from "@repo/config";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowRight,
  ArrowSwapHorizontal,
  ExportSquare as ExternalLink,
  ColorSwatch as Palette,
  Edit2 as Pencil,
} from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { openCodeBuilder } from "@/components/code-builder/store";
import { CopyButton } from "@/components/copy-button";
import { useCan, useWorkspaceHref } from "@/components/workspace-provider";
import { ChangeTypeDialog } from "../[id]/_components/change-type-dialog";
import { CodeActionsMenu } from "./code-actions-menu";
import { CodeDownloadButtons, CodeQr } from "./code-qr";
import { displayUrl } from "./format";
import { StatusBadge } from "./status-badge";
import { useOpenInPlayground } from "./use-open-in-playground";

/** The help page behind "How it works" (apps/docs). */
const HOW_IT_WORKS_HREF = "/docs/help/account-and-billing/never-hostage";

const STATUS_NOTES = {
  archived:
    'Archived: scans show a "no longer active" page. Restore it from the menu to redirect again.',
  disabled:
    "Disabled by QRdx: this code was turned off by moderation and does not redirect. Contact support if you think this is a mistake.",
} as const;

/** The hosted page a code opens, for its page's head. */
export interface CodeHostedPage {
  /** The page's editor in the dashboard */
  editHref: string;
  /** The page as people see it after a scan */
  viewHref: string;
}

/**
 * The code page's summary, above its tabs (styles/clean-calm.css .qc-code):
 * the code itself, its name and status, the short link it encodes (copy)
 * and what it opens. Edit link is the screen's one filled button, Change
 * type and the menu stay quiet. A code that opens a hosted page leads with
 * Edit page instead; its link and type are edited from the menu, and what
 * it opens is the page itself (the link with ↗ views it).
 */
export function CodeHeader({
  code,
  hostedPage,
}: {
  code: QrCodeView;
  hostedPage?: CodeHostedPage | null;
}) {
  const t = useTranslations("app.dashboard.codes.codeOverview");
  const tNotice = useTranslations("app.dashboard.codes.frozenNotice");
  const inWorkspace = useWorkspaceHref();
  // Viewers and billing members read only (lib/permissions.ts).
  const canWrite = useCan("content.write");
  // Owners and billing members run the plan.
  const canUpgrade = useCan("billing.manage");
  // Frozen over a Free limit (lib/freeze): the server refuses every edit,
  // so the edit buttons give way to the note below and its two ways out.
  const frozen = code.status === "active" && code.frozen === true;
  const canEdit = canWrite && !frozen;
  // Website link ⇄ hosted page, same short link (code-kind.ts).
  const [changingType, setChangingType] = useState(false);
  const opens = hostedPage?.viewHref ?? code.destinationUrl;
  // Buttons beside the menu: the edit pair, or the hosted page's own.
  const hasButtons = canEdit || Boolean(hostedPage);

  return (
    <div className="space-y-3">
      {/* The edit buttons go under the title on phones; a lone menu button
          (nothing to edit) stays on the title's line. */}
      <div
        className={cn(
          "flex gap-3",
          hasButtons
            ? "flex-col sm:flex-row sm:items-start sm:justify-between"
            : "items-start justify-between",
        )}
      >
        <div className="qc-code min-w-0">
          <CodeQr
            className="qc-code-qr"
            style={code.style}
            value={code.shortLink}
          />
          <div className="min-w-0 space-y-1.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <h1 className="qa-h1 truncate">
                {code.title || displayUrl(code.destinationUrl)}
              </h1>
              <StatusBadge
                ended={code.ended}
                frozen={code.frozen}
                held={code.heldForReview}
                paused={code.paused}
                status={code.status}
              />
            </div>
            {/* The short link it encodes (copy beside it), then what it opens. */}
            <dl className="qc-code-links">
              <dt className="sr-only">{t("shortLinkEncodedInThe")}</dt>
              <dd className="flex min-w-0 items-center gap-0.5">
                <span className="qc-code-short truncate">
                  {displayUrl(code.shortLink)}
                </span>
                <CopyButton
                  className="size-7"
                  successMessage={{ title: t("shortLinkCopied") }}
                  textToCopy={code.shortLink}
                />
              </dd>
              <dt className="sr-only">{t("opens")}</dt>
              <dd className="flex min-w-0 items-center gap-1.5">
                <ArrowRight
                  aria-hidden
                  className="text-muted-foreground size-3.5 shrink-0 rtl:-scale-x-100"
                />
                <a
                  className="qc-code-dest truncate"
                  href={opens}
                  rel="noopener noreferrer nofollow"
                  target="_blank"
                  title={opens}
                >
                  {displayUrl(opens)}
                </a>
                <ExternalLink
                  aria-hidden
                  className="text-muted-foreground size-3.5 shrink-0"
                />
              </dd>
            </dl>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {hostedPage ? (
            // Viewers and billing members open the page read-only.
            <Button asChild variant={canWrite ? "default" : "outline"}>
              <Link href={hostedPage.editHref}>
                <Pencil />
                {canWrite ? t("editPage") : t("openPage")}
              </Link>
            </Button>
          ) : (
            canEdit && (
              <>
                <Button
                  onClick={() => openCodeBuilder({ mode: "edit", code })}
                >
                  <Pencil />
                  {t("editLink")}
                </Button>
                <Button onClick={() => setChangingType(true)} variant="ghost">
                  <ArrowSwapHorizontal />
                  {t("changeType")}
                </Button>
              </>
            )
          )}
          <CodeActionsMenu
            afterDelete={inWorkspace("/codes")}
            code={code}
            codePage
            onChangeType={
              hostedPage && canEdit ? () => setChangingType(true) : undefined
            }
            showAnalyticsLink={false}
          />
        </div>
      </div>
      {frozen && (
        <div className="bg-muted space-y-3 rounded-md p-3 text-sm">
          <p>
            {t("frozenNote")} {!canUpgrade && <>{tNotice("askUpgrade")} </>}
            {!canWrite && <>{tNotice("askChoose")} </>}
            <Link
              className="text-foreground underline underline-offset-4"
              href={HOW_IT_WORKS_HREF}
            >
              {t("howItWorks")}
            </Link>
          </p>
          {(canUpgrade || canWrite) && (
            <div className="flex flex-wrap gap-2">
              {canUpgrade && (
                <Button asChild size="sm" variant="outline">
                  <Link href={inWorkspace("/settings/usage")}>
                    {t("frozenUpgrade")}
                  </Link>
                </Button>
              )}
              {canWrite && (
                <Button asChild size="sm" variant="outline">
                  <Link href={inWorkspace("/codes/keep")}>
                    {t("frozenChoose")}
                  </Link>
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {code.status !== "active" && (
        <p className="bg-muted rounded-md p-3 text-sm">
          {code.status === "disabled" && code.heldForReview
            ? t("heldNote", { email: SUPPORT_EMAIL })
            : STATUS_NOTES[code.status]}
        </p>
      )}
      {canWrite && (
        <ChangeTypeDialog
          code={code}
          onOpenChange={setChangingType}
          open={changingType}
        />
      )}
    </div>
  );
}

/**
 * The Overview tab: short link and destination, the QR code with downloads,
 * and `children` (the scans and options sections) under the details. No
 * boxes: the code's own preview is the one thing with an edge.
 */
export function CodeOverview({
  code,
  children,
}: {
  code: QrCodeView;
  children?: ReactNode;
}) {
  const t = useTranslations("app.dashboard.codes.codeOverview");
  const openInPlayground = useOpenInPlayground();
  // Editing the design saves it back to the code: not for read-only roles.
  const canWrite = useCan("content.write");

  return (
    // Phones: the QR code with its downloads, then the rest. Wide screens:
    // it sits in its own column beside everything else. The short link and
    // what it opens are in the page's head (CodeHeader).
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[1fr_280px] lg:grid-rows-[auto_1fr]">
      <div className="h-fit space-y-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {/* The code's preview on a panel: its own quiet zone reads against it on either theme. */}
        <CodeQr
          className="qc-panel p-4"
          style={code.style}
          value={code.shortLink}
        />
        {/* One Download: PNG, or any other format and print-ready from its menu. */}
        <CodeDownloadButtons
          code={code}
          onPrintReady={
            canWrite
              ? () => openInPlayground(code, { print: true })
              : undefined
          }
        />
        {canWrite && !(code.status === "active" && code.frozen) && (
          <Button
            className="w-full"
            onClick={() => openInPlayground(code)}
            size="sm"
            variant="ghost"
          >
            <Palette />
            {t("editDesignInPlayground")}
          </Button>
        )}
      </div>

      {children && (
        <div className="min-w-0 space-y-10 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {children}
        </div>
      )}
    </div>
  );
}

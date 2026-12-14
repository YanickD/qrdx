"use client";

import { SUPPORT_EMAIL } from "@repo/config";
import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import {
  ArrowRight,
  ArrowRight2,
  Chart,
  Copy,
  ExportSquare as ExternalLink,
  Edit2 as Pencil,
} from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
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
 * The code page's head (styles/clean-calm.css .qc-cp): the breadcrumb
 * "Codes › <name>" with the code's status, the short link it encodes and
 * what it opens, then Copy link, the scans pill (it opens Analytics) and
 * the menu. The page under it is the code's edit form, so there's no Edit
 * button; Change type sits in the menu. A code that opens a hosted page
 * leads with Edit page, and what it opens is the page itself (the link with
 * ↗ views it).
 */
export function CodeHeader({
  code,
  hostedPage,
  analyticsHref,
  scans,
}: {
  code: QrCodeView;
  hostedPage?: CodeHostedPage | null;
  /** The Analytics tab */
  analyticsHref: string;
  /** The total, as the page's language writes it */
  scans: string;
}) {
  const t = useTranslations("app.dashboard.codes.codeOverview");
  const tNotice = useTranslations("app.dashboard.codes.frozenNotice");
  const inWorkspace = useWorkspaceHref();
  // Viewers and billing members read only (lib/permissions.ts).
  const canWrite = useCan("content.write");
  // Owners and billing members run the plan.
  const canUpgrade = useCan("billing.manage");
  // Frozen over a Free limit (lib/freeze): the server refuses every edit,
  // so the form is disabled and the note below offers two ways out.
  const frozen = code.status === "active" && code.frozen === true;
  const canEdit = canWrite && !frozen;
  // Website link ⇄ hosted page, same short link (code-kind.ts).
  const [changingType, setChangingType] = useState(false);
  const opens = hostedPage?.viewHref ?? code.destinationUrl;
  const name = code.title || displayUrl(code.destinationUrl);

  const copyLink = () => {
    navigator.clipboard
      .writeText(code.shortLink)
      .then(() => toast.success(t("shortLinkCopied")))
      .catch(() => toast.error(t("couldntCopy")));
  };

  return (
    <div className="space-y-4">
      {/* The actions go under the title on phones. */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="qc-cp-title min-w-0 space-y-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <nav aria-label={t("breadcrumb")} className="min-w-0">
              <ol className="flex min-w-0 items-center gap-1.5">
                <li className="shrink-0">
                  <Link className="qc-crumb qa-h1" href={inWorkspace("/codes")}>
                    {t("codes")}
                  </Link>
                </li>
                <li aria-hidden className="shrink-0">
                  <ArrowRight2 className="text-muted-foreground size-4 rtl:-scale-x-100" />
                </li>
                <li className="min-w-0">
                  <h1 aria-current="page" className="qa-h1 truncate">
                    {name}
                  </h1>
                </li>
              </ol>
            </nav>
            <StatusBadge
              ended={code.ended}
              frozen={code.frozen}
              held={code.heldForReview}
              paused={code.paused}
              status={code.status}
            />
          </div>
          {/* The short link it encodes, then what it opens. */}
          <dl className="qc-code-links">
            <dt className="sr-only">{t("shortLinkEncodedInThe")}</dt>
            <dd className="qc-code-short truncate">
              {displayUrl(code.shortLink)}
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
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {hostedPage && (
            // Viewers and billing members open the page read-only.
            <Button
              asChild
              size="sm"
              variant={canWrite ? "default" : "outline"}
            >
              <Link href={hostedPage.editHref}>
                <Pencil />
                {canWrite ? t("editPage") : t("openPage")}
              </Link>
            </Button>
          )}
          <Button onClick={copyLink} size="sm" variant="outline">
            <Copy />
            {t("copyLink")}
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link
              aria-label={t("scansViewAnalytics", { scans })}
              href={analyticsHref}
            >
              <Chart />
              <span className="tabular-nums">{scans}</span>
            </Link>
          </Button>
          <CodeActionsMenu
            afterDelete={inWorkspace("/codes")}
            code={code}
            codePage
            onChangeType={canEdit ? () => setChangingType(true) : undefined}
            showAnalyticsLink={false}
          />
        </div>
      </div>
      {frozen && (
        <div className="bg-muted space-y-3 p-3 text-sm">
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
        <p className="bg-muted p-3 text-sm">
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
 * The Overview tab, which is the code's edit form: `children` (the form) in
 * the main column, and beside it (above it on phones) the QR code as a tile
 * whose pencil opens its design in the playground, the one Download menu,
 * `scans` (the last week and the last scan) and `aside` (Use with NFC).
 */
export function CodeOverview({
  code,
  scans,
  aside,
  children,
}: {
  code: QrCodeView;
  scans?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations("app.dashboard.codes.codeOverview");
  const openInPlayground = useOpenInPlayground();
  // Editing the design saves it back to the code: not for read-only roles
  // nor a frozen code.
  const canWrite = useCan("content.write");
  const canDesign = canWrite && !(code.status === "active" && code.frozen);

  return (
    <div className="qc-cp grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_280px]">
      <aside className="qc-cp-side min-w-0 space-y-3 lg:col-start-2 lg:row-start-1">
        <section aria-labelledby="code-qr-title" className="qc-panel">
          <div className="flex h-11 items-center justify-between gap-2 border-b ps-4 pe-1.5">
            <h2 className="text-sm font-medium" id="code-qr-title">
              {t("qrCode")}
            </h2>
            {canDesign && (
              <Button
                aria-label={t("editDesignInPlayground")}
                onClick={() => openInPlayground(code)}
                size="icon-sm"
                title={t("editDesignInPlayground")}
                variant="ghost"
              >
                <Pencil />
              </Button>
            )}
          </div>
          {/* The code on the panel: its own quiet zone reads against it on either theme. */}
          <div className="p-4">
            <CodeQr
              className="mx-auto max-w-[200px] lg:max-w-none"
              style={code.style}
              value={code.shortLink}
            />
          </div>
        </section>
        {/* One Download: PNG, or any other format and print-ready from its menu. */}
        <CodeDownloadButtons
          code={code}
          onPrintReady={
            canWrite ? () => openInPlayground(code, { print: true }) : undefined
          }
        />
        {scans}
        {aside}
      </aside>

      <div className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
    </div>
  );
}

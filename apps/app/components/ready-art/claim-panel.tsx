"use client";

import { toast } from "@repo/design-system";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { ArrowRight, DocumentDownload } from "iconsax-reactjs";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useState } from "react";
import { LocaleLink } from "@/components/i18n/locale-link";
import {
  claimReadyArtAction,
  type ReadyArtClaimErrorCode,
  type ReadyArtViewer,
  type ReadyArtWorkspace,
  readyArtViewer,
} from "@/lib/ready-art/actions";
import { soundEvent } from "@/lib/sound/emit";
import { useAuthStore } from "@/store/auth-store";

/** The workspace the dialog starts on: one that can claim, the viewer's own first. */
function firstPick(
  workspaces: ReadyArtWorkspace[],
): ReadyArtWorkspace | undefined {
  return (
    workspaces.find((w) => w.canCreate && w.allowance.remaining > 0) ??
    workspaces.find((w) => w.canCreate) ??
    workspaces[0]
  );
}

/**
 * The design page's claim: the button, what the viewer's plan has left, and
 * the dialog (workspace, where the code goes, confirm). The page is cached
 * for everyone, so the viewer's state is asked for here. Signed out, the
 * button opens the sign-in dialog and comes back to the page.
 */
export function ClaimPanel({
  slug,
  taken = false,
  children,
}: {
  slug: string;
  /** Claimed: only its owner sees anything but `children` (the page's "taken" note). */
  taken?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("readyArt.item");
  const format = useFormatter();
  const router = useRouter();
  const openSignInTo = useAuthStore((state) => state.openSignInTo);
  const [viewer, setViewer] = useState<ReadyArtViewer | null>(null);
  const [open, setOpen] = useState(false);
  const [workspaceId, setWorkspaceId] = useState("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReadyArtClaimErrorCode | null>(null);
  const ids = { workspace: useId(), destination: useId(), hint: useId() };

  useEffect(() => {
    let live = true;
    readyArtViewer(slug)
      .then((state) => {
        if (!live) return;
        setViewer(state);
        if (state.signedIn)
          setWorkspaceId(firstPick(state.workspaces)?.id ?? "");
      })
      .catch(() => live && setViewer({ signedIn: false }));
    return () => {
      live = false;
    };
  }, [slug]);

  if (!viewer) {
    return taken ? (
      children
    ) : (
      <div aria-hidden className="qx-ra-claim qx-ra-wait" />
    );
  }

  // Someone else's: the page's note says so; its owner gets theirs instead.
  if (taken && !(viewer.signedIn && viewer.owned)) return children;

  if (!viewer.signedIn) {
    return (
      <div className="qx-ra-claim">
        <button
          className="hc-b pri"
          onClick={() => openSignInTo(window.location.pathname, "claim_art")}
          type="button"
        >
          {t("signInToClaim")}
          <ArrowRight aria-hidden className="hc-ix go" />
        </button>
      </div>
    );
  }

  if (viewer.owned) {
    return (
      <div className="qx-ra-claim">
        <p className="qx-ra-note">
          <b>{t("yoursTitle")}</b>{" "}
          {t("yoursText", { workspace: viewer.owned.workspace })}
        </p>
        <div className="hc-btns">
          <a
            className="hc-b sec"
            download
            href={viewer.owned.downloadHref}
            onClick={() => soundEvent("download")}
          >
            <DocumentDownload aria-hidden className="hc-ix" />
            {t("download")}
          </a>
          <LocaleLink className="hc-b pri" href={viewer.owned.codeHref}>
            {t("openCode")}
            <ArrowRight aria-hidden className="hc-ix go" />
          </LocaleLink>
        </div>
      </div>
    );
  }

  const picked = viewer.workspaces.find((w) => w.id === workspaceId);
  const anyLeft = viewer.workspaces.some(
    (w) => w.canCreate && w.allowance.remaining > 0,
  );
  const allowanceLine = (workspace: ReadyArtWorkspace) => {
    const { allowance } = workspace;
    if (allowance.remaining > 0) {
      return t("left", {
        remaining: allowance.remaining,
        limit: allowance.limit,
        per: allowance.per,
      });
    }
    return allowance.per === "total"
      ? t("usedFree", { limit: allowance.limit })
      : t("usedMonth", {
          limit: allowance.limit,
          date: format.dateTime(new Date(allowance.resetsAt as string), {
            month: "long",
            day: "numeric",
            timeZone: "UTC",
          }),
        });
  };
  const summary = picked ?? firstPick(viewer.workspaces);

  const claim = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    const outcome = await claimReadyArtAction({
      slug,
      workspaceId: picked.id,
      destinationUrl: destination,
    }).catch(() => ({ ok: false as const, error: "generic" as const }));
    setBusy(false);
    if (!outcome.ok) {
      setError(outcome.error);
      soundEvent("error");
      return;
    }
    soundEvent("success");
    toast.success(t("dialog.done", { workspace: outcome.workspace }));
    setOpen(false);
    router.push(outcome.codeHref);
  };

  return (
    <div className="qx-ra-claim">
      {summary && <p className="qx-ra-note">{allowanceLine(summary)}</p>}
      <div className="hc-btns">
        {anyLeft ? (
          <button
            className="hc-b pri"
            onClick={() => setOpen(true)}
            type="button"
          >
            {t("claim")}
            <ArrowRight aria-hidden className="hc-ix go" />
          </button>
        ) : (
          <LocaleLink className="hc-b pri" href="/pricing">
            {t("seePlans")}
            <ArrowRight aria-hidden className="hc-ix go" />
          </LocaleLink>
        )}
      </div>
      <Dialog onOpenChange={(next) => !busy && setOpen(next)} open={open}>
        <DialogContent className="qx-clean qx-ra-dialog">
          <DialogHeader>
            <DialogTitle>{t("dialog.title")}</DialogTitle>
            <DialogDescription>{t("dialog.intro")}</DialogDescription>
          </DialogHeader>
          <div className="qx-ra-form">
            {viewer.workspaces.length > 1 && (
              <label htmlFor={ids.workspace}>
                <span>{t("dialog.workspace")}</span>
                <select
                  className="hc-field"
                  id={ids.workspace}
                  onChange={(event) => {
                    setWorkspaceId(event.target.value);
                    setError(null);
                  }}
                  value={workspaceId}
                >
                  {viewer.workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {picked && (
              <p
                className="qx-ra-note"
                data-tone={
                  picked.canCreate && picked.allowance.remaining > 0
                    ? undefined
                    : "warn"
                }
              >
                {!picked.canCreate
                  ? t("dialog.viewer")
                  : picked.allowance.remaining > 0
                    ? t("dialog.allowanceLeft", {
                        remaining: picked.allowance.remaining,
                        limit: picked.allowance.limit,
                        workspace: picked.name,
                        per: picked.allowance.per,
                      })
                    : t("dialog.allowanceUsed", {
                        workspace: picked.name,
                        per: picked.allowance.per,
                      })}
              </p>
            )}
            <label htmlFor={ids.destination}>
              <span>{t("dialog.destination")}</span>
              <input
                aria-describedby={ids.hint}
                aria-invalid={error === "destination" || undefined}
                autoComplete="url"
                className="hc-field"
                dir="ltr"
                id={ids.destination}
                inputMode="url"
                onChange={(event) => setDestination(event.target.value)}
                placeholder="https://"
                type="url"
                value={destination}
              />
              <small id={ids.hint}>{t("dialog.destinationHint")}</small>
            </label>
            {error && (
              <p className="qx-ra-note" data-tone="bad" role="alert">
                {t(`errors.${error}`)}
              </p>
            )}
          </div>
          <DialogFooter>
            <button
              className="hc-b sec"
              disabled={busy}
              onClick={() => setOpen(false)}
              type="button"
            >
              {t("dialog.cancel")}
            </button>
            <button
              className="hc-b pri"
              disabled={
                busy ||
                !picked?.canCreate ||
                (picked?.allowance.remaining ?? 0) < 1
              }
              onClick={claim}
              type="button"
            >
              {busy ? t("dialog.claiming") : t("dialog.confirm")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

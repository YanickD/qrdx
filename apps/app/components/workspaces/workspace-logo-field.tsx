"use client";

import { toast } from "@repo/design-system";
import { Label } from "@repo/design-system/components/ui/label";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  removeWorkspaceLogo,
  setWorkspaceLogoUrl,
  uploadWorkspaceLogo,
} from "@/actions/workspace-logo";
import { useAvailability } from "@/components/availability-provider";
import { IdentityImageField } from "@/components/image-field/identity-image-field";
import { useRefreshTeams } from "@/components/org-switcher";
import { squareImage } from "@/lib/square-image";
import {
  LOGO_INPUT_ACCEPT,
  LOGO_INPUT_MAX_BYTES,
  LOGO_MAX_BYTES,
  LOGO_PIXELS,
  LOGO_URL_MAX_LENGTH,
  logoUrlProblem,
} from "@/lib/workspace-logo";
import { WorkspaceAvatar } from "./workspace-avatar";

/**
 * The open workspace's logo: the square is the control (upload one when file
 * storage is set up, or point at an https image); without one the switcher
 * shows the initial.
 */
export function WorkspaceLogoField({
  name,
  logo: savedLogo,
  canEdit,
}: {
  name: string;
  logo: string | null;
  canEdit: boolean;
}) {
  const t = useTranslations("app.workspaces.workspaceLogoField");
  const tField = useTranslations("app.workspaces.imageField");
  const refresh = useRefreshTeams();
  const canUpload = useAvailability().has("fileStorage");
  const [logo, setLogo] = useState(savedLogo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = (next: string | null, message: string) => {
    setLogo(next);
    setError(null);
    toast.success(message);
    refresh();
  };

  const onFile = async (file: File) => {
    if (file.size > LOGO_INPUT_MAX_BYTES) {
      setError(t("chooseAPictureUnder10"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let blob: Blob;
      try {
        blob = await squareImage(file, LOGO_PIXELS);
      } catch {
        setError(t("weCouldntReadThatPicture"));
        return;
      }
      if (blob.size > LOGO_MAX_BYTES) {
        setError(t("thatPictureIsTooLarge"));
        return;
      }
      const form = new FormData();
      form.append("logo", new File([blob], "logo", { type: blob.type }));
      const result = await uploadWorkspaceLogo(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      done(result.logo, "Logo updated");
    } catch {
      // The request itself failed (offline, the server down): say so under the image.
      setError(tField("failed"));
    } finally {
      setBusy(false);
    }
  };

  const saveUrl = async (url: string) => {
    const problem = logoUrlProblem(url);
    if (problem) {
      setError(problem);
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await setWorkspaceLogoUrl({ url });
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      done(result.logo, "Logo updated");
      return true;
    } catch {
      // The request itself failed (offline, the server down): say so under the image.
      setError(tField("failed"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await removeWorkspaceLogo();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      done(null, "Logo removed");
    } catch {
      // The request itself failed (offline, the server down): say so under the image.
      setError(tField("failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <Label>{t("logo")}</Label>
      <IdentityImageField
        accept={LOGO_INPUT_ACCEPT}
        busy={busy}
        canUpload={canUpload}
        disabled={!canEdit}
        error={error}
        hasImage={Boolean(logo)}
        hint={
          canEdit &&
          (canUpload
            ? tField("sizeHint", {
                pixels: LOGO_PIXELS,
                megabytes: LOGO_INPUT_MAX_BYTES / (1024 * 1024),
              })
            : tField("sizeHintUrl", { pixels: LOGO_PIXELS }))
        }
        onFile={onFile}
        onRemove={remove}
        onUrl={saveUrl}
        picture={
          <WorkspaceAvatar logo={logo} name={name} size="lg" tone="muted" />
        }
        urlLabel={t("logoImageUrl")}
        urlMaxLength={LOGO_URL_MAX_LENGTH}
      />
    </div>
  );
}

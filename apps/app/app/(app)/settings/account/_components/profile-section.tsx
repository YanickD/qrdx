"use client";

import { authClient } from "@repo/auth/client";
import { toast } from "@repo/design-system";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { IdentityImageField } from "@/components/image-field/identity-image-field";
import {
  AVATAR_INPUT_ACCEPT,
  AVATAR_INPUT_MAX_BYTES,
  AVATAR_MAX_BYTES,
  AVATAR_PIXELS,
  initialsOf,
} from "@/lib/account/avatar";
import { squareImage } from "@/lib/square-image";
import { removeAvatar, updateProfileName, uploadAvatar } from "../_lib/actions";
import { ChangeEmailDialog } from "./change-email-dialog";
import { SettingsRow, SettingsSection, StatusMark } from "./settings-section";

export interface ProfileView {
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  memberSince: string;
  /** R2 is configured, so pictures can be uploaded */
  canUpload: boolean;
  /** A code can reach a new address here, so the email can be changed */
  canChangeEmail: boolean;
}

function Avatar({
  image,
  name,
  email,
}: {
  image: string | null;
  name: string;
  email: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = image && failed !== image;
  return (
    // A person's picture: a circle in the clean look too ([data-avatar]).
    <span
      className="bg-muted text-muted-foreground relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border text-lg font-medium select-none"
      data-avatar=""
    >
      {showImage ? (
        <img
          alt=""
          className="size-full object-cover"
          height={64}
          onError={() => setFailed(image)}
          referrerPolicy="no-referrer"
          src={image}
          width={64}
        />
      ) : (
        <span aria-hidden>{initialsOf(name, email)}</span>
      )}
    </span>
  );
}

function AvatarField({ profile }: { profile: ProfileView }) {
  const t = useTranslations("app.settings.account.profileSection");
  const tField = useTranslations("app.workspaces.imageField");
  const router = useRouter();
  const { refetch } = authClient.useSession();
  const [image, setImage] = useState(profile.image);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The header avatar (session) and server-rendered parts catch up in the background.
  const done = (message: string) => {
    setError(null);
    toast.success(message);
    void refetch();
    router.refresh();
  };

  const onFile = async (file: File) => {
    if (file.size > AVATAR_INPUT_MAX_BYTES) {
      setError(t("chooseAPictureUnder10"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let blob: Blob;
      try {
        blob = await squareImage(file, AVATAR_PIXELS);
      } catch {
        setError(t("weCouldntReadThatPicture"));
        return;
      }
      if (blob.size > AVATAR_MAX_BYTES) {
        setError(t("thatPictureIsTooLarge"));
        return;
      }
      const form = new FormData();
      form.append("avatar", new File([blob], "avatar", { type: blob.type }));
      const result = await uploadAvatar(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setImage(result.image ?? null);
      done("Picture updated");
    } catch {
      // The request itself failed (offline, the server down): say so under the image.
      setError(tField("failed"));
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await removeAvatar();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setImage(null);
      done("Picture removed");
    } catch {
      // The request itself failed (offline, the server down): say so under the image.
      setError(tField("failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <IdentityImageField
      accept={AVATAR_INPUT_ACCEPT}
      busy={busy}
      canUpload={profile.canUpload}
      error={error}
      hasImage={Boolean(image)}
      hint={
        profile.canUpload
          ? tField("sizeHint", {
              pixels: AVATAR_PIXELS,
              megabytes: AVATAR_INPUT_MAX_BYTES / (1024 * 1024),
            })
          : t("pictureUploadsArentSetUp")
      }
      onFile={onFile}
      onRemove={onRemove}
      picture={
        <Avatar email={profile.email} image={image} name={profile.name} />
      }
      shape="circle"
    />
  );
}

function NameField({ initialName }: { initialName: string }) {
  const t = useTranslations("app.settings.account.profileSection");
  const router = useRouter();
  const { refetch } = authClient.useSession();
  const [saved, setSaved] = useState(initialName);
  const [name, setName] = useState(initialName);
  const [pending, setPending] = useState(false);
  const trimmed = name.trim();
  const changed = trimmed !== saved.trim();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!changed || !trimmed) return;
    setPending(true);
    void updateProfileName({ name: trimmed })
      .then((result) => {
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setSaved(trimmed);
        setName(trimmed);
        toast.success(t("nameUpdated"));
        void refetch();
        router.refresh();
      })
      .catch(() => toast.error(t("somethingWentWrongPleaseTry")))
      .finally(() => setPending(false));
  };

  return (
    <form className="flex max-w-md gap-2" onSubmit={onSubmit}>
      <Input
        aria-describedby="profile-name-help"
        autoComplete="name"
        id="profile-name"
        maxLength={64}
        onChange={(event) => setName(event.target.value)}
        placeholder={t("yourName")}
        value={name}
      />
      <Button
        className="shrink-0"
        disabled={!changed || !trimmed || pending}
        type="submit"
        variant={changed && trimmed ? "default" : "outline"}
      >
        {pending && <ModuleOrbit aria-hidden />}
        {t("save")}
      </Button>
    </form>
  );
}

export function ProfileSection({ profile }: { profile: ProfileView }) {
  const t = useTranslations("app.settings.account.profileSection");
  return (
    <SettingsSection
      description={t("howYouAppearInQrdx")}
      id="profile"
      title={t("profile")}
    >
      <SettingsRow label={t("picture")}>
        <AvatarField profile={profile} />
      </SettingsRow>
      <SettingsRow
        description={
          <span id="profile-name-help">{t("yourNameOrTheName")}</span>
        }
        htmlFor="profile-name"
        label={t("name")}
      >
        <NameField initialName={profile.name} />
      </SettingsRow>
      <SettingsRow description={t("signInCodesAndTeam")} label={t("email")}>
        <EmailField profile={profile} />
      </SettingsRow>
    </SettingsSection>
  );
}

function EmailField({ profile }: { profile: ProfileView }) {
  const t = useTranslations("app.settings.account.profileSection");
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex max-w-md flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="text-sm font-medium break-all">{profile.email}</span>
          {profile.emailVerified ? (
            <StatusMark tone="ok">{t("verified")}</StatusMark>
          ) : (
            <StatusMark tone="warn">{t("notVerified")}</StatusMark>
          )}
        </div>
        {profile.canChangeEmail ? (
          <Button onClick={() => setOpen(true)} size="sm" variant="outline">
            {t("change")}
          </Button>
        ) : (
          <p className="text-muted-foreground basis-full text-xs text-pretty">
            {t("emailIsntSetUpOn")}
          </p>
        )}
      </div>
      <p className="text-muted-foreground mt-2 text-xs text-pretty">
        {t("memberSinceMembersince", { memberSince: profile.memberSince })}
      </p>
      {profile.canChangeEmail && (
        <ChangeEmailDialog
          currentEmail={profile.email}
          onOpenChange={setOpen}
          open={open}
        />
      )}
    </>
  );
}

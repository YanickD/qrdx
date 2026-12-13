"use client";

import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { updateWorkspace } from "@/actions/organizations";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { useRefreshTeams } from "@/components/org-switcher";
import { workspaceHref } from "@/lib/workspace-paths";
import {
  useWorkspaceSlugCheck,
  WorkspaceSlugField,
} from "./workspace-slug-field";

const FORM_ID = "workspace-general-form";

/**
 * The open workspace's card in Settings → General: its logo (`children`),
 * then its name and URL, which owners and admins can change; Save sits in
 * the card's footer.
 */
export function WorkspaceGeneralForm({
  name: savedName,
  slug: savedSlug,
  canEdit,
  title,
  description,
  note,
  children,
}: {
  name: string;
  slug: string;
  canEdit: boolean;
  title: ReactNode;
  description?: ReactNode;
  /** A short muted line at the left of the footer */
  note?: ReactNode;
  /** Above the fields: the logo */
  children?: ReactNode;
}) {
  const t = useTranslations("app.workspaces.workspaceGeneralForm");
  const router = useRouter();
  const refresh = useRefreshTeams();
  const [name, setName] = useState(savedName);
  const [slug, setSlug] = useState(savedSlug);
  const [isPending, startTransition] = useTransition();
  const status = useWorkspaceSlugCheck(slug, savedSlug);
  const changed = name.trim() !== savedName || slug.trim() !== savedSlug;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateWorkspace({
        name: name.trim() !== savedName ? name : undefined,
        slug: slug.trim() !== savedSlug ? slug : undefined,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(t("workspaceSaved"));
      if (result.data.slug && result.data.slug !== savedSlug) {
        router.replace(workspaceHref(result.data.slug, "/settings"));
      }
      refresh();
    });
  };

  return (
    <SettingsSection
      description={description}
      footer={
        canEdit && (
          <Button
            disabled={!changed || isPending || status.state === "blocked"}
            form={FORM_ID}
            type="submit"
          >
            {isPending ? t("saving") : t("save")}
          </Button>
        )
      }
      id="workspace"
      note={note}
      title={title}
    >
      {children && <div className="py-5">{children}</div>}
      <form className="space-y-4 py-5" id={FORM_ID} onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="workspace-name">{t("workspaceName")}</Label>
          <Input
            disabled={!canEdit}
            id="workspace-name"
            maxLength={50}
            minLength={2}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </div>
        <WorkspaceSlugField
          disabled={!canEdit}
          hint={
            slug !== savedSlug
              ? "Links to the old URL stop working. Printed codes don't change."
              : "Where this workspace lives in the dashboard."
          }
          id="workspace-slug"
          onChange={setSlug}
          status={status}
          value={slug}
        />
      </form>
    </SettingsSection>
  );
}

import { isOwnWorkspaceOf } from "@repo/auth/own-workspace-id";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DangerRow,
  SettingsStack,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import {
  DeleteTeamButton,
  LeaveTeamButton,
} from "@/app/(app)/dashboard/team/_components/danger-zone";
import {
  getTeam,
  listTeamMembers,
} from "@/app/(app)/dashboard/team/_lib/queries";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { WorkspaceAvatar } from "@/components/workspaces/workspace-avatar";
import { WorkspaceGeneralForm } from "@/components/workspaces/workspace-general-form";
import { WorkspaceLogoField } from "@/components/workspaces/workspace-logo-field";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { can, forbiddenMessage } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("workspaceSettings"),
    robots: { index: false, follow: false },
  };
}

const ONLY_OWNER =
  "You're the only owner. Make another member an owner before leaving, or delete the workspace.";

/** The open workspace's name, URL and logo, and leaving or deleting it. */
export default async function WorkspaceSettingsPage() {
  const t = await getAppTranslations("app.dashboard.settings.page");
  const scope = await requireDashboardScope();
  const [team, members] = await Promise.all([
    getTeam(scope.organizationId),
    listTeamMembers(scope.organizationId),
  ]);
  if (!team) notFound();
  const ownWorkspace = isOwnWorkspaceOf(team.id, scope.userId);
  const owners = members.filter((m) => m.role === "owner").length;
  const isOnlyOwner = scope.role === "owner" && owners <= 1;
  // Someone else's own workspace can't be deleted either.
  const someonesOwn = members.some((m) => isOwnWorkspaceOf(team.id, m.userId));
  const canEdit = can(scope.role, "workspace.update");

  const tDanger = await getAppTranslations("app.dashboard.team.dangerZone");
  const canDelete = can(scope.role, "workspace.delete") && !someonesOwn;

  return (
    <>
      <SettingsHeader
        description={t("theWorkspacesNameLogoAnd")}
        title={
          <span className="flex min-w-0 items-center gap-3">
            <WorkspaceAvatar logo={team.logo} name={team.name} size="md" />
            <span className="truncate">{t("general")}</span>
          </span>
        }
      />

      <SettingsStack>
        {/* The logo, name and URL; your own workspace says here how it ends. */}
        <WorkspaceGeneralForm
          canEdit={canEdit}
          description={
            canEdit
              ? undefined
              : forbiddenMessage(scope.role, "workspace.update")
          }
          name={team.name}
          note={
            ownWorkspace
              ? t.rich("thisIsYourOwnWorkspace", {
                  link: (chunks) => (
                    <Link className="underline" href="/settings/account">
                      {chunks}
                    </Link>
                  ),
                })
              : undefined
          }
          slug={team.slug}
          title={t("workspace")}
        >
          <WorkspaceLogoField
            canEdit={canEdit}
            logo={team.logo}
            name={team.name}
          />
        </WorkspaceGeneralForm>

        {/* Last, and only where there's something to do: what leaving and
        deleting do, their buttons in the card's faintly red footer. Your
        own workspace can't be left or deleted, so it has none. */}
        {!ownWorkspace && (
          <SettingsSection
            footer={
              (!isOnlyOwner || canDelete) && (
                <>
                  {!isOnlyOwner && (
                    <LeaveTeamButton
                      organizationId={team.id}
                      teamName={team.name}
                    />
                  )}
                  {canDelete && (
                    <DeleteTeamButton
                      organizationId={team.id}
                      teamName={team.name}
                      teamSlug={team.slug}
                    />
                  )}
                </>
              )
            }
            id="danger"
            title={t("dangerZone")}
            tone="danger"
          >
            <DangerRow
              description={
                <>
                  {tDanger("youLoseAccessToIts")}
                  {isOnlyOwner && (
                    <span className="text-foreground mt-2 block">
                      {ONLY_OWNER}
                    </span>
                  )}
                </>
              }
              title={tDanger("leaveWorkspace")}
            />
            {canDelete && (
              <DangerRow
                description={tDanger("thisRemovesTheWorkspaceIts")}
                title={tDanger("deleteWorkspace")}
              />
            )}
          </SettingsSection>
        )}
      </SettingsStack>
    </>
  );
}

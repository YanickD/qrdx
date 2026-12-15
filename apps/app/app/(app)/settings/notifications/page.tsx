import { auth } from "@repo/auth/server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { blogIsHere } from "@/lib/blog/posts";
import { blogReplyEmailsSetting } from "@/lib/blog/reply-settings";
import { isEmailConfigured } from "@/lib/email/send";
import { teamNotesSetting } from "@/lib/email/team-notes";
import { listNotificationWorkspaces } from "@/lib/events/notification-settings";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { signInPath } from "@/lib/safe-redirect";
import { SettingsHeader } from "../components/settings-header";
import { BlogRepliesCard } from "./_components/blog-replies";
import { TeamNotesCard } from "./_components/team-notes";
import {
  NotificationsFooter,
  WorkspaceNotifications,
} from "./_components/workspace-notifications";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("notifications"),
    robots: { index: false, follow: false },
  };
}

export default async function NotificationsPage() {
  const t = await getAppTranslations("app.settings.notifications.page");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(signInPath("/settings/notifications"));

  const blogReplies = blogIsHere();
  const [workspaces, teamNotes, blogReplyEmails] = await Promise.all([
    listNotificationWorkspaces(session.user.id),
    teamNotesSetting(session.user.id),
    blogReplies ? blogReplyEmailsSetting(session.user.id) : false,
  ]);

  // Adding a Slack or Discord webhook asks "Confirm it's you" first.
  return (
    <ConfirmIdentityProvider>
      <div className="qs space-y-6">
        <SettingsHeader
          description={t("chooseWhatQrdxTellsYou")}
          title={t("notifications")}
        />

        {!isEmailConfigured && (
          <p className="qs-note text-sm">
            {t.rich("emailIsntSetUpOn", {
              link: (chunks) => (
                <Link className="underline" href="/docs/notifications">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}

        {workspaces.map((workspace) => (
          <WorkspaceNotifications
            email={session.user.email}
            freeFirstScan={isFeatureAvailable("teamNotes")}
            key={workspace.organizationId ?? "personal"}
            workspace={workspace}
          />
        ))}

        {isFeatureAvailable("teamNotes") && (
          <TeamNotesCard initialOn={teamNotes} />
        )}

        {blogReplies && <BlogRepliesCard initialOn={blogReplyEmails} />}

        <NotificationsFooter />
      </div>
    </ConfirmIdentityProvider>
  );
}

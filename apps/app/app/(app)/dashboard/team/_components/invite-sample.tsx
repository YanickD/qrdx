import {
  SampleBar,
  SampleButton,
  SampleList,
} from "@/components/limits/gate-sample";

/**
 * What inviting people looks like, for the upgrade gate over it
 * (components/limits/upgrade-gate.tsx): the invite form under its real
 * labels, then pending invitations drawn as bars, so no address in it reads
 * as anyone the workspace knows.
 */
export function InviteSample({
  email,
  emailPlaceholder,
  role,
  createInviteLink,
  pendingInvitations,
}: {
  email: string;
  /** "teammate@company.com" */
  emailPlaceholder: string;
  role: string;
  createInviteLink: string;
  pendingInvitations: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-3 border-t py-6 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <p className="text-sm font-medium">{email}</p>
          <span className="border-input text-muted-foreground flex h-9 items-center rounded-md border px-3 text-sm">
            {emailPlaceholder}
          </span>
        </div>
        <div className="space-y-1.5 sm:w-36">
          <p className="text-sm font-medium">{role}</p>
          <span className="border-input flex h-9 items-center rounded-md border px-3">
            <SampleBar className="w-14" />
          </span>
        </div>
        <SampleButton>{createInviteLink}</SampleButton>
      </div>
      <div className="border-t pt-6">
        <p className="text-sm font-medium">{pendingInvitations}</p>
        <SampleList rows={["w-48", "w-40"]} />
      </div>
    </div>
  );
}

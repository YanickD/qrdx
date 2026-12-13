import { SampleBar, SampleList } from "@/components/limits/gate-sample";

/**
 * What the client portal settings look like, for the upgrade gate over them
 * (components/limits/upgrade-gate.tsx): the portal's address, then invited
 * clients drawn as bars with their folders as chips, so no client or folder
 * in it reads as the workspace's own.
 */
export function ClientPortalSample({
  portalAddress,
  clients,
}: {
  portalAddress: string;
  clients: string;
}) {
  return (
    <div className="space-y-2">
      <div className="space-y-2.5 border-t py-6">
        <p className="text-sm font-medium">{portalAddress}</p>
        <SampleBar className="h-2.5 w-72" />
      </div>
      <div className="border-t pt-6">
        <p className="text-sm font-medium">{clients}</p>
        <SampleList chips={2} rows={["w-48", "w-40", "w-56"]} />
      </div>
    </div>
  );
}

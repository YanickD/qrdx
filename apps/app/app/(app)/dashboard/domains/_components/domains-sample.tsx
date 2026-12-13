import { Add as Plus, Refresh2 as RefreshCw } from "iconsax-reactjs";
import { StatusMark } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { SampleBar, SampleButton } from "@/components/limits/gate-sample";

/** Bar widths of the sample's domains. */
const ROWS = ["w-44", "w-36"] as const;

/**
 * What the custom domains page looks like, for the upgrade gate over it
 * (components/limits/upgrade-gate.tsx): the add-a-domain field with its
 * example placeholder, then connected domains drawn as bars with their
 * status and Check DNS, so no address in it reads as the workspace's own.
 */
export function DomainsSample({
  addTitle,
  addHint,
  addDomain,
  verified,
  checkDns,
}: {
  /** "Add a domain" */
  addTitle: string;
  /** The sentence under it ("A subdomain such as go. …") */
  addHint: string;
  addDomain: string;
  verified: string;
  checkDns: string;
}) {
  return (
    <div className="space-y-2">
      <div className="grid gap-3 border-t py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-10">
        <div className="space-y-1">
          <p className="text-sm font-medium">{addTitle}</p>
          <p className="text-muted-foreground text-xs">{addHint}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <span className="border-input text-muted-foreground flex h-9 min-w-0 flex-1 items-center rounded-md border px-3 text-sm">
            go.yourbrand.com
          </span>
          <SampleButton>
            <Plus />
            {addDomain}
          </SampleButton>
        </div>
      </div>
      <ul className="qs-list">
        {ROWS.map((width) => (
          <li
            className="flex flex-wrap items-start justify-between gap-3 py-5"
            key={width}
          >
            <div className="min-w-0 space-y-2.5">
              <div className="flex items-center gap-2">
                <SampleBar className={`h-2.5 ${width}`} />
                <StatusMark tone="ok">{verified}</StatusMark>
              </div>
              <SampleBar className="w-64" />
            </div>
            <SampleButton variant="outline">
              <RefreshCw />
              {checkDns}
            </SampleButton>
          </li>
        ))}
      </ul>
    </div>
  );
}

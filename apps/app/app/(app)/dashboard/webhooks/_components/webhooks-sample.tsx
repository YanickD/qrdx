import { Add as Plus } from "iconsax-reactjs";
import {
  SampleButton,
  SampleList,
  SampleSwitch,
} from "@/components/limits/gate-sample";

/**
 * What the webhooks list looks like, for the upgrade gate over it
 * (components/limits/upgrade-gate.tsx): the row with Add endpoint, then
 * endpoints drawn as bars with their event chips and switches, so no
 * address in it reads as the workspace's own.
 */
export function WebhooksSample({
  lede,
  addEndpoint,
}: {
  /** The sentence above the list ("Events from this workspace are signed…") */
  lede: string;
  addEndpoint: string;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t py-6">
        <p className="text-muted-foreground text-sm">{lede}</p>
        <SampleButton>
          <Plus />
          {addEndpoint}
        </SampleButton>
      </div>
      <SampleList
        chips={3}
        end={<SampleSwitch />}
        rows={["w-64", "w-52", "w-72"]}
      />
    </div>
  );
}

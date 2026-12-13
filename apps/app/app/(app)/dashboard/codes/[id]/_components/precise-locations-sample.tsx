import { SampleBar, SampleTable } from "@/components/limits/gate-sample";

/** Bar widths of the sample's rows: location, scans, accuracy, last scan. */
const ROWS = [
  ["w-36", "w-6", "w-10", "w-16"],
  ["w-32", "w-5", "w-12", "w-14"],
  ["w-40", "w-4", "w-10", "w-20"],
  ["w-28", "w-6", "w-8", "w-16"],
] as const;

/**
 * What a code's precise locations look like, for the upgrade gate over them
 * (components/limits/upgrade-gate.tsx): the three figures and the table of
 * shared points under their real titles, with bars for every value, so
 * nothing in it reads as the code's own scans.
 */
export function PreciseLocationsSample({
  stats,
  columns,
}: {
  /** "Asked", "Shared", "Allowed" */
  stats: readonly [string, string, string];
  /** "Location", "Scans", "Accuracy", "Last scan" */
  columns: readonly [string, string, string, string];
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        {stats.map((label) => (
          <div className="space-y-2" key={label}>
            <p className="text-muted-foreground text-xs">{label}</p>
            <SampleBar className="h-5 w-12" />
          </div>
        ))}
      </div>
      <SampleTable
        columns={columns.map((title, index) => ({
          title,
          end: index > 0,
          className: index === 2 ? "hidden sm:table-cell" : undefined,
        }))}
        rows={ROWS}
      />
    </div>
  );
}

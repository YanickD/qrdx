import { buttonVariants } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";

/**
 * Stand-ins for the words and numbers in an upgrade gate's preview
 * (components/limits/upgrade-gate.tsx): a bar wherever a name, a count or a
 * date would be, so the sample shows the feature's shape under its real
 * headings and never reads as anyone's data.
 */
export function SampleBar({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-2 max-w-full rounded-full bg-foreground/15",
        className,
      )}
    />
  );
}

/**
 * A sample of a settings list (.qs-list, one hairline between rows): each
 * row a title bar, a line of chips or a shorter bar under it, and `end` (a
 * switch or a status) at the right.
 */
export function SampleList({
  rows,
  end,
  chips = 0,
}: {
  /** The title bar's width class for each row ("w-56") */
  rows: readonly string[];
  /** Drawn at the right of every row */
  end?: ReactNode;
  /** Chips under each title instead of a second bar */
  chips?: number;
}) {
  return (
    <ul className="qs-list">
      {rows.map((width) => (
        <li
          className="flex items-start justify-between gap-3 py-5"
          key={width}
        >
          <div className="min-w-0 flex-1 space-y-2.5">
            <SampleBar className={cn("h-2.5", width)} />
            <div className="flex flex-wrap gap-1.5">
              {chips > 0 ? (
                Array.from({ length: chips }, (_, chip) => (
                  <span
                    className="bg-secondary inline-block h-5 w-16 rounded-md"
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed sample chips
                    key={chip}
                  />
                ))
              ) : (
                <SampleBar className="w-24" />
              )}
            </div>
          </div>
          {end}
        </li>
      ))}
    </ul>
  );
}

/**
 * A button drawn with the real button's shape, with nothing to press:
 * outlined, so the gate's own Upgrade stays the only filled button.
 */
export function SampleButton({ children }: { children: ReactNode }) {
  return (
    <span className={cn(buttonVariants({ variant: "outline" }), "shrink-0")}>
      {children}
    </span>
  );
}

/** A switch drawn on: the shape of the real one, with nothing to press. */
export function SampleSwitch() {
  return (
    <span className="bg-primary/60 inline-flex h-5 w-9 shrink-0 items-center justify-end rounded-full p-0.5">
      <span className="bg-background size-4 rounded-full" />
    </span>
  );
}

/**
 * A sample of a table: the real column titles over rows of bars. `columns`
 * set each column's title and alignment, `rows` each cell's bar width.
 */
export function SampleTable({
  columns,
  rows,
}: {
  columns: readonly { title: string; end?: boolean; className?: string }[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-muted-foreground border-b text-xs">
          {columns.map((column, index) => (
            <th
              className={cn(
                "py-2 font-medium",
                index === 0 ? "pe-3" : "ps-3",
                column.end ? "text-end" : "text-start",
                column.className,
              )}
              key={column.title}
              scope="col"
            >
              {column.title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells) => (
          <tr className="border-b last:border-0" key={cells.join(" ")}>
            {cells.map((width, index) => (
              <td
                className={cn(
                  "py-3",
                  index === 0 ? "pe-3" : "ps-3",
                  columns[index]?.end && "text-end",
                  columns[index]?.className,
                )}
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed sample's cells
                key={index}
              >
                <SampleBar className={width} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import { useId } from "react";
import { PageSection } from "@/components/app-shell/page-section";

// The shape of a scans-per-day line, 0 (none) to 1 (the busiest day). Made
// up: the sample shows what the chart looks like, never anyone's scans.
const CURVE = [
  0.18, 0.22, 0.2, 0.3, 0.27, 0.36, 0.33, 0.42, 0.38, 0.5, 0.46, 0.44, 0.56,
  0.52, 0.62, 0.58, 0.55, 0.68, 0.64, 0.72, 0.66, 0.78, 0.74, 0.82,
];

const W = 640;
const H = 220;
const TOP = 12;
const GRID = [0, 0.25, 0.5, 0.75, 1];

/** Bar widths of each sample list, in percent: no labels, no counts. */
const ROWS = [
  [72, 46, 28],
  [64, 38, 20],
  [58, 42, 24],
];
const LABEL_WIDTHS = ["w-20", "w-14", "w-24"];

function SampleChart() {
  const fill = `sample-fill${useId().replace(/[^\w-]/g, "")}`;
  const y = (value: number) => TOP + (1 - value) * (H - TOP);
  const points = CURVE.map(
    (value, index) => `${(index / (CURVE.length - 1)) * W},${y(value)}`,
  );
  const line = `M${points.join("L")}`;
  return (
    <svg
      className="h-[220px] w-full"
      preserveAspectRatio="none"
      viewBox={`0 0 ${W} ${H}`}
    >
      <defs>
        <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
          <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
          <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
        </linearGradient>
      </defs>
      {GRID.map((value) => (
        <line
          key={value}
          stroke="var(--border)"
          vectorEffect="non-scaling-stroke"
          x1={0}
          x2={W}
          y1={y(value)}
          y2={y(value)}
        />
      ))}
      <path d={`${line}L${W},${H}L0,${H}Z`} fill={`url(#${fill})`} />
      <path
        d={line}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * What a code's Analytics tab looks like, drawn with made-up shapes for an
 * upgrade gate (components/limits/upgrade-gate.tsx): the scans chart and
 * three breakdowns under their real titles, with no numbers, dates or
 * labels, so nothing in it reads as the code's own scans.
 */
export function AnalyticsSample({
  chartTitle,
  breakdownTitles,
}: {
  chartTitle: string;
  /** Three breakdown titles ("Top countries", "Devices", "Browsers") */
  breakdownTitles: readonly [string, string, string];
}) {
  return (
    <div className="space-y-6">
      <PageSection title={chartTitle}>
        <SampleChart />
      </PageSection>
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
        {breakdownTitles.map((title, list) => (
          <PageSection key={title} size="sm" title={title}>
            <ul className="space-y-1.5">
              {(ROWS[list] ?? []).map((width, row) => (
                <li
                  className="relative flex items-center gap-2 overflow-hidden rounded-md px-2 py-1.5"
                  key={width}
                >
                  <span
                    className="absolute inset-y-0 inset-s-0 rounded-md bg-foreground/[0.07]"
                    style={{ width: `${width}%` }}
                  />
                  <span className="relative size-4 shrink-0 rounded-sm bg-foreground/15" />
                  <span
                    className={`relative h-2 rounded-full bg-foreground/15 ${LABEL_WIDTHS[row]}`}
                  />
                </li>
              ))}
            </ul>
          </PageSection>
        ))}
      </div>
    </div>
  );
}

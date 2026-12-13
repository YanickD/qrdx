import { SettingsTag } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { SampleBar } from "@/components/limits/gate-sample";
import { AUDIT_CATEGORY_LABELS } from "@/ee/audit-log/catalogue";

/** Each sample row: the sentence's bar width and its category. */
const ROWS = [
  ["w-56", "codes"],
  ["w-44", "team"],
  ["w-64", "codes"],
  ["w-40", "security"],
  ["w-52", "domains"],
] as const;

/**
 * What the audit log looks like, for the upgrade gate over it
 * (components/limits/upgrade-gate.tsx): its rows of time, person and what
 * they changed, drawn as bars with the real category tags, so no name or
 * time in it reads as the workspace's own.
 */
export function AuditLogSample() {
  return (
    <ul className="qs-list">
      {ROWS.map(([width, category]) => (
        <li className="py-3.5 sm:px-2" key={width}>
          <div className="grid min-w-0 gap-2 text-sm sm:grid-cols-[9.5rem_minmax(0,12rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
            <SampleBar className="w-20" />
            <span className="flex items-center gap-2">
              <span className="bg-foreground/15 size-5 shrink-0 rounded-full" />
              <SampleBar className="w-24" />
            </span>
            <span className="flex min-w-0 items-center gap-2">
              <SampleBar className={width} />
              <SettingsTag>{AUDIT_CATEGORY_LABELS[category]}</SettingsTag>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { PageSection } from "@/components/app-shell/page-section";

/**
 * A titled settings section as a card (styles/clean-settings-cards.css), on
 * every settings page, account and workspace alike: one hairline box with
 * the title, an optional status pill beside it and the description under
 * it; the rows under a hairline; and an optional footer strip on the sunken
 * grey with the section's one main action at the right and a short muted
 * note at the left (the button goes full width under the note on phones).
 * A section with no rows has no body. A destructive section
 * (`tone="danger"`) shows its title in the destructive colour, a red
 * hairline round the card and a faintly red footer strip with its
 * destructive button at the right.
 */
export function SettingsSection({
  id,
  title,
  description,
  status,
  action,
  footer,
  note,
  tone,
  className,
  children,
}: {
  /** The section's id (anchor links); made up when left out */
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  /** Beside the title: a SettingsPill with a state the code knows */
  status?: ReactNode;
  /** At the top right, for the rare section whose action isn't a footer's */
  action?: ReactNode;
  /** The section's main action, at the right of the footer strip */
  footer?: ReactNode;
  /** A short muted line at the left of the footer strip */
  note?: ReactNode;
  tone?: "danger";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <PageSection
      action={action}
      aside={status}
      className={cn("qs-card space-y-0", className)}
      description={description}
      id={id}
      title={title}
      tone={tone}
    >
      {children && (
        <div className="qs-rows qs-card-body divide-y">{children}</div>
      )}
      {(footer || note) && (
        <div className="qs-card-foot">
          {note && <p className="qs-card-note">{note}</p>}
          {footer && <div className="qs-card-acts">{footer}</div>}
        </div>
      )}
    </PageSection>
  );
}

/**
 * A section's state beside its title: a muted chip ("Off", "Hidden", "2
 * passkeys"), with a small blue square before the word when the state is on.
 * Only for states the code knows.
 */
export function SettingsPill({
  on,
  title,
  children,
}: {
  on?: boolean;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span className="qs-pill" data-on={on ? "" : undefined} title={title}>
      {children}
    </span>
  );
}

/**
 * Label and help on the left, the control at the right (from 1024 px; stacked
 * below). `end` pushes a control that is a single button or a short group to
 * the right edge; wider controls (fields, a list) fill the control column.
 */
export function SettingsRow({
  label,
  description,
  htmlFor,
  className,
  end,
  children,
}: {
  label: ReactNode;
  description?: ReactNode;
  /** Id of the control the label names */
  htmlFor?: string;
  className?: string;
  /** Sit the control against the right edge instead of filling its column */
  end?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "qs-row grid gap-3 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-10",
        className,
      )}
    >
      <div className="space-y-1">
        {htmlFor ? (
          <label className="qs-row-l text-sm font-medium" htmlFor={htmlFor}>
            {label}
          </label>
        ) : (
          <p className="qs-row-l text-sm font-medium">{label}</p>
        )}
        {description && (
          <p className="qs-row-d text-muted-foreground text-xs leading-relaxed text-pretty">
            {description}
          </p>
        )}
      </div>
      <div className={cn("min-w-0", end && "lg:flex lg:justify-end")}>
        {children}
      </div>
    </div>
  );
}

/**
 * A status: a small square and a word (the frame's .qa-status). `tone`
 * colours the square: ok (green), warn (amber), bad (red), blue, or the
 * default grey for "off".
 */
export function StatusMark({
  tone,
  children,
}: {
  tone?: "ok" | "warn" | "bad" | "blue";
  children: ReactNode;
}) {
  return (
    <span className="qa-status" data-tone={tone}>
      {children}
    </span>
  );
}

import type { ReactNode } from "react";

/**
 * The case lane's secondary action button. Lives here rather than at each call
 * site because the shared modal trigger (`@/components/modal`) deliberately
 * ships no default styling - every lane passes its own surface, and this is
 * the case lane's.
 */
export const ACTION_BUTTON_CLASS =
  "action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)] text-content-accent hover:bg-selectable-hover";

export interface SectionProps {
  title: string;
  /**
   * `primary` carries the work of the page (deciding, and the applicant's other
   * cases); `secondary` is reference material and stays quieter.
   */
  emphasis?: "primary" | "secondary";
  /** Right-aligned controls on the section header row. */
  actions?: ReactNode;
  children: ReactNode;
}

export function Section({
  title,
  emphasis = "secondary",
  actions,
  children,
}: SectionProps) {
  const primary = emphasis === "primary";
  return (
    <section
      className={
        primary
          ? "surface-panel flex flex-col gap-[var(--space-150)] border-t-2 border-t-[var(--content-primary)]"
          : "flex flex-col gap-[var(--space-100)] border border-[var(--separator-tertiary)] bg-surface-primary p-[var(--space-150)]"
      }
    >
      <div className="flex min-h-[var(--size-base)] items-center justify-between gap-[var(--space-200)]">
        {primary ? (
          <h2 className="text-h3">{title}</h2>
        ) : (
          <h2 className="notation text-content-secondary">{title}</h2>
        )}
        {actions ? (
          <div className="flex items-center gap-[var(--space-100)]">
            {actions}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export interface FieldProps {
  label: string;
  children: ReactNode;
}

export function Field({ label, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-[var(--space-25)]">
      <span className="label-text">{label}</span>
      <span className="break-words">{children}</span>
    </div>
  );
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-[var(--space-150)]">
      {children}
    </div>
  );
}

/**
 * Case metadata as one band rather than a grid of boxes: label above value,
 * pairs separated by a hairline, so the header reads in a single sweep.
 */
export function MetaStrip({ children }: { children: ReactNode }) {
  return (
    <dl className="flex flex-wrap items-stretch gap-x-[var(--space-300)] gap-y-[var(--space-100)] border-y border-y-[var(--separator-tertiary)] py-[var(--space-100)]">
      {children}
    </dl>
  );
}

export function MetaItem({ label, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-[var(--space-25)]">
      <dt className="notation text-content-secondary">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/**
 * Integration boundary marker: one quiet line naming the system that is not
 * connected. The detail of what would happen lives behind the panel's own
 * affordance, so the disclosure is honest without becoming a wall of grey.
 */
export function NotPlumbed({
  system,
  children,
}: {
  system: string;
  children: ReactNode;
}) {
  return (
    <p className="text-content-secondary" data-demo-note="">
      <span className="notation mr-[var(--space-100)] text-content-primary">
        {system} — not plumbed
      </span>
      {children}
    </p>
  );
}

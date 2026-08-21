import type { ReactNode } from "react";

export interface SectionProps {
  title: string;
  /** Right-aligned controls on the section header row. */
  actions?: ReactNode;
  children: ReactNode;
}

export function Section({ title, actions, children }: SectionProps) {
  return (
    <section className="surface-panel flex flex-col gap-[var(--space-150)]">
      <div className="flex min-h-[var(--size-base)] items-center justify-between gap-[var(--space-200)]">
        <h2 className="text-h3">{title}</h2>
        {actions ? <div className="flex items-center gap-[var(--space-100)]">{actions}</div> : null}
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
 * Integration boundary marker. Every upstream system the demo does not talk to
 * says so in these words rather than pretending.
 */
export function NotPlumbed({ system, children }: { system: string; children: ReactNode }) {
  return (
    <p className="border-l-2 border-l-[var(--neutral-base)] bg-surface-secondary px-[var(--space-150)] py-[var(--space-100)] text-content-secondary">
      <span className="notation mr-[var(--space-100)] text-content-primary">{system}</span>
      {children}
    </p>
  );
}

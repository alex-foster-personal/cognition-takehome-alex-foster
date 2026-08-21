"use client";

// TODO S2d: TEMPORARY. This is a placeholder implementation of MODAL CONTRACT
// v1, which S2d owns at `@/components/modal`; the shared component does not
// exist at this lane's base commit. The props below are that contract
// verbatim, so integration is an import swap:
//
//   -import { StubModalTrigger } from "@/components/case/stub-modal";
//   +import { StubModalTrigger } from "@/components/modal";
//
// then delete this file. Only the subset the case page calls is implemented
// (StubModalTrigger); the shell supplies the real eyebrow, chrome, and footer.

import { useRef, type ReactNode } from "react";

export type StubKind = "not-built" | "not-plumbed";

export interface StubModalTriggerProps {
  kind: StubKind;
  title: string;
  children: ReactNode;
  /** "not-plumbed" only, e.g. "VAULTHOUSE" | "BEACON" | "SENTRY". */
  system?: string;
  trigger: ReactNode;
  triggerClassName?: string;
}

const DEFAULT_TRIGGER_CLASS =
  "action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)] text-content-accent hover:bg-selectable-hover";

export function StubModalTrigger({
  kind,
  title,
  children,
  system,
  trigger,
  triggerClassName = DEFAULT_TRIGGER_CLASS,
}: StubModalTriggerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const eyebrow = kind === "not-plumbed" ? `${system ?? ""} — NOT PLUMBED`.trim() : "NOT BUILT FOR DEMO";

  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()} className={triggerClassName}>
        {trigger}
      </button>
      <dialog
        ref={dialogRef}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        // m-auto: Tailwind's preflight zeroes the UA `margin: auto` that centres
        // a native dialog, which would pin it to the top-left corner.
        className="m-auto w-[480px] max-w-[90vw] border border-[var(--separator-primary)] bg-surface-primary p-[var(--space-200)] text-content-primary backdrop:bg-black/40"
      >
        <div className="flex items-start justify-between gap-[var(--space-200)]">
          <div className="flex flex-col gap-[var(--space-50)]">
            <span className="notation text-content-secondary">{eyebrow}</span>
            <h2 className="text-h3">{title}</h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="action-text text-content-accent"
          >
            Close
          </button>
        </div>
        <div className="mt-[var(--space-150)] flex flex-col gap-[var(--space-100)]">{children}</div>
      </dialog>
    </>
  );
}

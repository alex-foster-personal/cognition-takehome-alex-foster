"use client";

// TODO S2d: TEMPORARY. contracts/ui.contract.md section 5 freezes the shared
// modal (<Modal open onClose title>) to the shell lane, which has not landed
// at this lane's base commit. This placeholder exists only so the case page
// can state its integration boundaries honestly; delete it at integration and
// swap the two call sites over to the shared component. Same behaviour on
// purpose - native <dialog>, Escape closes, backdrop click closes, focus goes
// to the panel - so the swap is a rename.

import { useRef, type ReactNode } from "react";

export interface StubModalProps {
  /** Uppercase action text for the trigger. */
  trigger: string;
  title: string;
  children: ReactNode;
}

export function StubModal({ trigger, title, children }: StubModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)] text-content-accent hover:bg-selectable-hover"
      >
        {trigger}
      </button>
      <dialog
        ref={dialogRef}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="w-[480px] max-w-[90vw] border border-[var(--separator-primary)] bg-surface-primary p-[var(--space-200)] text-content-primary backdrop:bg-black/40"
      >
        <div className="flex items-start justify-between gap-[var(--space-200)]">
          <h2 className="text-h3">{title}</h2>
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

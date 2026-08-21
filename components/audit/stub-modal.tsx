"use client";

// TODO S2d owns this. Temporary placeholder for the shared modal primitive
// (`components/modal/**`, S2d). It exists so this lane can ship the two named
// audit stubs without waiting for the shell lane, and so the trigger call
// sites already have the shape S2d will replace: one `<dialog>`, two kinds,
// no product copy inside the primitive. Delete this file at integration and
// point the triggers at the frozen modal path.

import { useEffect, useRef, type ReactNode } from "react";

export type StubModalKind = "not-plumbed" | "not-built";

const KIND_LABELS: Record<StubModalKind, string> = {
  "not-plumbed": "Not plumbed in this environment",
  "not-built": "Not built for demo",
};

export interface StubModalProps {
  kind: StubModalKind;
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function StubModal({ kind, title, open, onClose, children }: StubModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={`stub-modal-title-${kind}`}
      className="m-auto w-[520px] max-w-[90vw] border border-[var(--separator-primary)] bg-surface-primary p-0 text-content-primary backdrop:bg-[rgba(0,0,0,0.4)]"
    >
      <div className="border-b border-b-[var(--separator-secondary)] px-[var(--space-200)] py-[var(--space-150)]">
        <p className="notation text-content-secondary">{KIND_LABELS[kind]}</p>
        <h2 id={`stub-modal-title-${kind}`} className="mt-[var(--space-50)]">
          {title}
        </h2>
      </div>
      <div className="space-y-[var(--space-150)] px-[var(--space-200)] py-[var(--space-200)]">
        {children}
      </div>
      <div className="flex justify-end border-t border-t-[var(--separator-secondary)] px-[var(--space-200)] py-[var(--space-150)]">
        <button
          type="button"
          onClick={onClose}
          className="action-text border border-[var(--separator-secondary)] bg-surface-secondary px-[var(--space-200)] py-[var(--space-75)] transition-colors hover:bg-selectable-hover"
        >
          Close
        </button>
      </div>
    </dialog>
  );
}

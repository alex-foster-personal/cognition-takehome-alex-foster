"use client";

import { useEffect, useRef, type ReactNode } from "react";

// TODO S2d owns the shared modal system (`components/modal/**`, ui contract
// §1). It has not merged, so this is a deliberately minimal local placeholder
// for the two queue stubs only: it must be deleted at integration and its
// call sites re-pointed at the shared modal. It is not a second modal system —
// no portal, no stacking, no focus manager beyond what <dialog> gives free.

export type StubKind = "NOT BUILT FOR DEMO" | "NOT PLUMBED";

interface StubModalProps {
  open: boolean;
  onClose: () => void;
  kind: StubKind;
  title: string;
  children: ReactNode;
}

export function StubModal({ open, onClose, kind, title, children }: StubModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="stub-modal-title"
      className="m-auto w-[480px] max-w-[90vw] border border-[var(--separator-primary)] bg-surface-primary p-[var(--space-200)] text-content-primary shadow-lg backdrop:bg-black/30"
    >
      <p className="notation text-content-secondary">{kind}</p>
      <h2 id="stub-modal-title" className="mt-[var(--space-50)]">
        {title}
      </h2>
      <div className="mt-[var(--space-150)] flex flex-col gap-[var(--space-100)]">{children}</div>
      <div className="mt-[var(--space-200)] flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="action-text h-[var(--size-base)] border border-[var(--separator-secondary)] px-[var(--space-200)]"
        >
          Close
        </button>
      </div>
    </dialog>
  );
}

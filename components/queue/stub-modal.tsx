"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

// TODO S2d owns the shared modal system. MODAL CONTRACT v1 is published but
// its implementation has not merged into this branch, so this is a minimal
// local placeholder implementing that contract verbatim (same exports, same
// props) for the two queue stubs only. Integration is a one-line change per
// call site - swap `./stub-modal` for `@/components/modal` - and this file is
// deleted. It is not a second modal system: no portal, no stacking, no focus
// manager beyond what <dialog> gives free.

export type StubKind = "not-built" | "not-plumbed";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}

export function ModalDialog({ open, onClose, labelledBy, className, children }: ModalDialogProps) {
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
      aria-labelledby={labelledBy}
      className={`m-auto w-[480px] max-w-[90vw] border border-[var(--separator-primary)] bg-surface-primary p-[var(--space-200)] text-content-primary shadow-lg backdrop:bg-black/30 ${className ?? ""}`}
    >
      {children}
    </dialog>
  );
}

export interface StubModalProps {
  kind: StubKind;
  title: string;
  children: ReactNode;
  system?: string;
  open: boolean;
  onClose: () => void;
}

const EYEBROW: Record<StubKind, string> = {
  "not-built": "NOT BUILT FOR DEMO",
  "not-plumbed": "NOT PLUMBED",
};

export function StubModal({ kind, title, children, system, open, onClose }: StubModalProps) {
  const titleId = useId();

  return (
    <ModalDialog open={open} onClose={onClose} labelledBy={titleId}>
      <p className="notation text-content-secondary">
        {EYEBROW[kind]}
        {kind === "not-plumbed" && system ? ` · ${system}` : null}
      </p>
      <h2 id={titleId} className="mt-[var(--space-50)]">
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
    </ModalDialog>
  );
}

export interface StubModalTriggerProps extends Omit<StubModalProps, "open" | "onClose"> {
  trigger: ReactNode;
  triggerClassName?: string;
}

export function StubModalTrigger({ trigger, triggerClassName, ...modal }: StubModalTriggerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className={triggerClassName} onClick={() => setOpen(true)}>
        {trigger}
      </button>
      <StubModal {...modal} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

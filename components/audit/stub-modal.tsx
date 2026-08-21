"use client";

// TODO S2d owns this. Temporary stand-in for the frozen modal system at
// `@/components/modal` (`components/modal/**`, S2d). The exported names and
// props below are MODAL CONTRACT v1 verbatim, so removing this file at
// integration is an import swap at the two call sites in
// `components/audit/audit-stub-actions.tsx` and nothing else. Placeholder
// removal is an integration gate: do not extend this API.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type StubKind = "not-built" | "not-plumbed";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}

export interface StubModalProps {
  kind: StubKind;
  title: string;
  children: ReactNode;
  /** `not-plumbed` only: the estate system the control would call. */
  system?: string;
  open: boolean;
  onClose: () => void;
}

export interface StubModalTriggerProps extends Omit<StubModalProps, "open" | "onClose"> {
  trigger: ReactNode;
  triggerClassName?: string;
}

const KIND_LABELS: Record<StubKind, string> = {
  "not-plumbed": "Not plumbed in this environment",
  "not-built": "Not built for demo",
};

export function ModalDialog({ open, onClose, labelledBy, className, children }: ModalDialogProps) {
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
      aria-labelledby={labelledBy}
      className={[
        "m-auto w-[520px] max-w-[90vw] border border-[var(--separator-primary)]",
        "bg-surface-primary p-0 text-content-primary backdrop:bg-[rgba(0,0,0,0.4)]",
        className ?? "",
      ].join(" ")}
    >
      {children}
    </dialog>
  );
}

export function StubModal({ kind, title, children, system, open, onClose }: StubModalProps) {
  const labelId = useId();
  return (
    <ModalDialog open={open} onClose={onClose} labelledBy={labelId}>
      <div className="border-b border-b-[var(--separator-secondary)] px-[var(--space-200)] py-[var(--space-150)]">
        <p className="notation text-content-secondary">
          {KIND_LABELS[kind]}
          {kind === "not-plumbed" && system ? ` · ${system}` : ""}
        </p>
        <h2 id={labelId} className="mt-[var(--space-50)]">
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
    </ModalDialog>
  );
}

export function StubModalTrigger({
  trigger,
  triggerClassName,
  ...modal
}: StubModalTriggerProps) {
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

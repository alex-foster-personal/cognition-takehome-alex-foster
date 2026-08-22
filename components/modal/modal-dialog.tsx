"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Accessible modal primitive. One <dialog> for the whole app.
//
// Native <dialog>.showModal() is used rather than a hand-rolled overlay: it
// gives the top layer, the inert background, the focus trap, Escape-to-close
// and focus return to the opener for free, and those are exactly the four
// behaviours a hand-rolled div gets wrong.

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  /** id of the element naming the dialog, wired to aria-labelledby. */
  labelledBy: string;
  /**
   * Panel width in px. A prop, not a class, so it cannot collide with the base
   * width utility. Omitted, the dialog takes the reference stub-modal recipe:
   * min(34rem, calc(100vw - 3rem)).
   */
  width?: number;
  className?: string;
  children: ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  labelledBy,
  width,
  className,
  children,
}: ModalDialogProps) {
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
      aria-labelledby={labelledBy}
      // `cancel` fires on Escape; `close` covers every other close path.
      onCancel={onClose}
      onClose={onClose}
      // A click landing on the dialog element itself is a backdrop click: the
      // panel below stops propagation for clicks inside it.
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      style={{
        width:
          width !== undefined ? `${width}px` : "min(34rem, calc(100vw - 3rem))",
      }}
      className={`m-auto max-w-[calc(100vw-3rem)] border border-separator-secondary bg-surface-primary p-0 text-content-primary backdrop:bg-[rgba(0,0,0,0.40)] ${className ?? ""}`}
    >
      <div onClick={(event) => event.stopPropagation()}>{children}</div>
    </dialog>
  );
}

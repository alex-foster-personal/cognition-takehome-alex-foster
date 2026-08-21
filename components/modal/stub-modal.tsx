"use client";

import { useId, useState, type ReactNode } from "react";
import { useShellUi } from "@/components/shell/shell-ui-context";
import { ModalDialog } from "./modal-dialog";

// Two kinds, and the difference between them is the point.
//
//   not-built    the real product has this; it is out of scope for this
//                proof of concept. A scope statement.
//   not-plumbed  this app has it; the upstream Meridian system it needs is
//                not connected in this environment. A trust-boundary
//                statement.
//
// They are deliberately different chromes so a reviewer who opens two of them
// learns the distinction without being told it.

export type StubKind = "not-built" | "not-plumbed";

export interface StubModalProps {
  kind: StubKind;
  /** Dialog heading: the feature, named as the product would name it. */
  title: string;
  /**
   * The body. NOT-BUILT states what the real app does and which playbook
   * would build it. NOT-PLUMBED names the upstream system, what it would
   * return, and what this app does without it.
   */
  children: ReactNode;
  /** NOT-PLUMBED only: the upstream system this deep-links to, e.g. "BEACON". */
  system?: string;
  /**
   * NOT-BUILT only: the estate systems the real app would call, named as
   * contracts/external-systems.contract.md names them. One line maps a greyed
   * entry to the estate it would live in.
   */
  wouldCall?: readonly string[];
  open: boolean;
  onClose: () => void;
}

const EYEBROW: Record<StubKind, string> = {
  "not-built": "NOT BUILT FOR DEMO",
  "not-plumbed": "NOT PLUMBED IN THIS ENVIRONMENT",
};

export function StubModal({
  kind,
  title,
  children,
  system,
  wouldCall,
  open,
  onClose,
}: StubModalProps) {
  const headingId = useId();
  const shellUi = useShellUi();
  const isPlumbing = kind === "not-plumbed";

  // The kind is carried by the whole panel, not a header band: with colour
  // removed a tinted strip and a tinted strip are the same picture, and the
  // full-height left rule is what still reads.
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      labelledBy={headingId}
      className={
        isPlumbing ? "border-l-2 border-l-info-base bg-info-tint" : "bg-neutral-tint"
      }
    >
      <div className="flex items-baseline justify-between gap-[var(--space-200)] p-[var(--space-200)] pb-0">
        <p className={`notation ${isPlumbing ? "text-info-text" : "text-neutral-text"}`}>
          {EYEBROW[kind]}
        </p>
        <button type="button" className="notation text-content-secondary" onClick={onClose}>
          CLOSE
        </button>
      </div>

      <h2
        id={headingId}
        className={`px-[var(--space-200)] pt-[var(--space-50)] ${
          isPlumbing ? "text-info-text" : "text-neutral-text"
        }`}
      >
        {title}
      </h2>

      <div className="space-y-[var(--space-150)] p-[var(--space-200)]">{children}</div>

      {!isPlumbing && wouldCall && wouldCall.length > 0 ? (
        <p className="notation px-[var(--space-200)] pb-[var(--space-150)] text-content-secondary">
          WOULD CALL {wouldCall.join(", ")}
        </p>
      ) : null}

      <div className="border-t border-separator-tertiary p-[var(--space-200)]">
        {isPlumbing ? (
          <button
            type="button"
            className="text-content-accent underline underline-offset-2"
            onClick={() => {
              onClose();
              shellUi.openIntegrationStatus(system);
            }}
          >
            Integration status{system ? `: ${system}` : ""} &rarr;
          </button>
        ) : (
          <a
            href="https://github.com/alex-foster-personal/cognition-takehome-alex-foster/blob/main/docs/DECISIONS.md"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Key decisions &rarr; docs/DECISIONS.md
          </a>
        )}
      </div>
    </ModalDialog>
  );
}

export interface StubModalTriggerProps extends Omit<StubModalProps, "open" | "onClose"> {
  /** The control the user clicks. Rendered inside a button. */
  trigger: ReactNode;
  /** Classes for the trigger button, so a lane can match its own surface. */
  triggerClassName?: string;
}

/**
 * The API other lanes use: a control plus the modal it opens, with no local
 * open state to wire up.
 */
export function StubModalTrigger({ trigger, triggerClassName, ...modal }: StubModalTriggerProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      <StubModal {...modal} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

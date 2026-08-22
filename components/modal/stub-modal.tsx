"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { useShellUi } from "@/components/shell/shell-ui-context";
import type { ExternalSystem } from "@/components/shell/external-systems";
import { toSystemId } from "@/components/shell/system-id";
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

/*
 * The eyebrow is the modal's one classification signal, so it wears the house
 * badge treatment (tint + 1px same-hue border + strong same-hue text) rather
 * than bare tinted text - the two kinds must read as two different states at
 * a glance, not two shades of caption. The title below it stays ink.
 */
const EYEBROW_CHIP: Record<StubKind, string> = {
  "not-built": "border-neutral-base bg-neutral-tint text-neutral-text",
  "not-plumbed": "border-info-base bg-info-tint text-info-text",
};

function findSystem(
  systems: readonly ExternalSystem[],
  name: string | undefined,
): ExternalSystem | null {
  if (!name) return null;
  const id = toSystemId(name);
  return systems.find((candidate) => candidate.id === id) ?? null;
}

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
  const upstream = isPlumbing ? findSystem(shellUi.systems, system) : null;

  // The kind is carried by the whole panel, not a header band: with colour
  // removed a tinted strip and a tinted strip are the same picture, and the
  // full-height left rule is what still reads.
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      labelledBy={headingId}
      className={
        isPlumbing
          ? "border-l-2 border-l-info-base bg-info-tint"
          : "bg-neutral-tint"
      }
    >
      <div className="flex items-baseline justify-between gap-[var(--space-200)] p-[var(--space-200)] pb-0">
        <p
          className={`notation inline-block border px-[var(--space-75)] py-[var(--space-25)] ${EYEBROW_CHIP[kind]}`}
        >
          {EYEBROW[kind]}
        </p>
        <button
          type="button"
          className="notation text-content-secondary"
          onClick={onClose}
        >
          CLOSE
        </button>
      </div>

      <h2
        id={headingId}
        className="px-[var(--space-200)] pt-[var(--space-100)]"
      >
        {title}
      </h2>

      <div className="space-y-[var(--space-150)] p-[var(--space-200)]">
        {children}
      </div>

      {!isPlumbing && wouldCall && wouldCall.length > 0 ? (
        <p className="notation px-[var(--space-200)] pb-[var(--space-150)] text-content-secondary">
          WOULD CALL{" "}
          {/* Each bare system name expands on hover with its one-line contract
              description, so a first-time viewer never meets an unexplained
              acronym (contracts/external-systems.contract.md section 1). */}
          {wouldCall.map((name, index) => {
            const named = findSystem(shellUi.systems, name);
            return (
              <span key={name}>
                {index > 0 ? ", " : ""}
                <span
                  title={named?.what ?? undefined}
                  className={
                    named?.what
                      ? "cursor-help underline decoration-dotted underline-offset-2"
                      : undefined
                  }
                >
                  {name}
                </span>
              </span>
            );
          })}
        </p>
      ) : null}

      <div className="border-t border-separator-tertiary p-[var(--space-200)]">
        {isPlumbing ? (
          <>
            {upstream ? (
              <p className="text-content-secondary">
                <span className="notation mr-[var(--space-100)]">UPSTREAM</span>
                <span className="font-mono text-content-primary">
                  {upstream.name}
                </span>
                {upstream.what ? <> - {upstream.what}</> : null}
              </p>
            ) : null}
            <Link
              href={system ? `/integration#${system}` : "/integration"}
              onClick={onClose}
              className="mt-[var(--space-100)] inline-block text-content-accent underline underline-offset-2"
            >
              Integration status &rarr;
            </Link>
          </>
        ) : (
          <Link
            href="/docs?file=docs/DECISIONS.md"
            onClick={onClose}
            className="inline-block text-content-accent underline underline-offset-2"
          >
            Key decisions &rarr;
          </Link>
        )}
      </div>
    </ModalDialog>
  );
}

export interface StubModalTriggerProps extends Omit<
  StubModalProps,
  "open" | "onClose"
> {
  /** The control the user clicks. Rendered inside a button. */
  trigger: ReactNode;
  /** Classes for the trigger button, so a lane can match its own surface. */
  triggerClassName?: string;
}

/**
 * The API other lanes use: a control plus the modal it opens, with no local
 * open state to wire up.
 */
export function StubModalTrigger({
  trigger,
  triggerClassName,
  ...modal
}: StubModalTriggerProps) {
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

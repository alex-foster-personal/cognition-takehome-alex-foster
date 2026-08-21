"use client";

import { useEffect, useId, useRef } from "react";
import { Badge } from "@/components/badge";
import { ModalDialog } from "@/components/modal";
import type { ExternalSystem } from "./external-systems";
import { systemAnchorId } from "./shell-ui-context";

// Every NOT-PLUMBED modal in the app deep-links here. Without this panel the
// stubs are a dozen unrelated excuses; with it they are one documented
// boundary, rendered from the frozen contract that defines it.

export interface IntegrationStatusDialogProps {
  systems: readonly ExternalSystem[];
  open: boolean;
  /** System id to scroll to, e.g. "beacon". */
  focusSystemId?: string;
  onClose: () => void;
}

export function IntegrationStatusDialog({
  systems,
  open,
  focusSystemId,
  onClose,
}: IntegrationStatusDialogProps) {
  const headingId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !focusSystemId) return;
    const target = bodyRef.current?.querySelector(`#${CSS.escape(systemAnchorId(focusSystemId))}`);
    target?.scrollIntoView({ block: "center" });
  }, [open, focusSystemId]);

  return (
    <ModalDialog open={open} onClose={onClose} labelledBy={headingId} className="w-[720px]">
      <div className="border-b border-separator-tertiary p-[var(--space-200)]">
        <p className="notation text-content-secondary">INTEGRATION STATUS</p>
        <h2 id={headingId} className="mt-[var(--space-50)]">
          Meridian systems this environment talks to
        </h2>
        <p className="mt-[var(--space-100)]">
          None of them. Rendered from{" "}
          <code className="font-mono">contracts/external-systems.contract.md</code> section 3, which
          is the frozen source text for every not-plumbed modal in this app rather than a second
          copy of it.
        </p>
      </div>

      <div ref={bodyRef} className="max-h-[52vh] overflow-y-auto">
        {systems.length === 0 ? (
          <p className="p-[var(--space-200)]">
            The contract file could not be read in this environment, so no status is shown. An
            invented table here would be exactly the theatre this panel exists to prevent.
          </p>
        ) : (
          <ul>
            {systems.map((system) => (
              <li
                key={system.id}
                id={systemAnchorId(system.id)}
                className={`scroll-mt-[var(--space-200)] border-b border-separator-tertiary p-[var(--space-200)] last:border-b-0 ${
                  focusSystemId === system.id
                    ? "border-l-2 border-l-accent-500 bg-accent-100"
                    : "border-l-2 border-l-transparent"
                }`}
              >
                <div className="flex items-baseline gap-[var(--space-100)]">
                  <span className="notation">{system.name}</span>
                  {system.qualifier ? (
                    <span className="label-text font-normal">({system.qualifier})</span>
                  ) : null}
                  <span className="ml-auto">
                    <Badge tone={system.state === "not-plumbed" ? "info" : "neutral"}>
                      {system.state === "not-plumbed" ? "NOT PLUMBED" : "OUT OF SCOPE"}
                    </Badge>
                  </span>
                </div>
                <p className="mt-[var(--space-50)]">{stripEmphasis(system.status)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex justify-end border-t border-separator-tertiary p-[var(--space-200)]">
        <button
          type="button"
          className="action-text border border-separator-secondary bg-surface-primary px-[var(--space-150)] py-[var(--space-50)]"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </ModalDialog>
  );
}

function stripEmphasis(markdown: string): string {
  return markdown.replace(/\*\*/g, "").replace(/`/g, "");
}

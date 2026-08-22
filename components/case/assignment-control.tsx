"use client";

// Inline assignment on the header meta row (reference parity): a compact mono
// select that saves on change, with no Update button. The control is
// READ-ONLY for an analyst and REFUSED for an analyst - two different
// statements, and the app makes both: the read-only variant is the
// convenience, the rank check in app/actions.ts is the boundary.

import { useState, useTransition } from "react";
import { assignCaseAction } from "@/app/actions";
import { IDLE_RESULT } from "@/components/case/form-state";
import type { User } from "@/lib/data";
import { formatAssignee } from "@/lib/display";

export interface AssignmentControlProps {
  caseId: string;
  assignedTo: string | null;
  users: readonly User[];
  /** Supervisor-rank identities get the live select; others read only. */
  mayAssign: boolean;
  /** Set when no identity is established; the action refuses the same way. */
  blockedReason: string | null;
}

export function AssignmentControl({
  caseId,
  assignedTo,
  users,
  mayAssign,
  blockedReason,
}: AssignmentControlProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!mayAssign) {
    return (
      <span className="flex items-baseline gap-[var(--space-100)]">
        <span className="notation text-content-secondary">Assignee</span>
        <span className="font-mono">{formatAssignee(assignedTo)}</span>
        <span className="text-content-secondary">(supervisors reassign)</span>
      </span>
    );
  }

  function onChange(next: string) {
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("caseId", caseId);
      formData.set("assignedTo", next);
      const result = await assignCaseAction(IDLE_RESULT, formData);
      if (result.status === "error") setError(result.message);
    });
  }

  return (
    <span className="flex items-baseline gap-[var(--space-100)]">
      <span className="notation text-content-secondary">Assignee</span>
      <span className="relative inline-block">
        {/*
          Keyed on the committed assignee: React re-applies the pre-submit
          value when the action resolves, so without a remount the control
          keeps offering a value the case no longer holds.
        */}
        <select
          key={assignedTo ?? ""}
          defaultValue={assignedTo ?? ""}
          disabled={pending || blockedReason !== null}
          onChange={(event) => onChange(event.target.value)}
          aria-label="Assign this case"
          aria-busy={pending}
          title={blockedReason ?? undefined}
          className="h-[var(--size-base)] appearance-none border border-[var(--separator-secondary)] bg-surface-primary pl-[var(--space-100)] pr-[var(--space-300)] font-mono text-body disabled:text-neutral-text"
        >
          <option value="">Unassigned</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.id} - {user.name}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 10 6"
          aria-hidden="true"
          className="pointer-events-none absolute right-[var(--space-100)] top-1/2 h-1.5 w-2.5 -translate-y-1/2 text-content-secondary"
        >
          <polyline
            points="1,1 5,5 9,1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      </span>
      {pending ? (
        <span role="status" className="text-content-secondary">
          Saving...
        </span>
      ) : null}
      {error ? (
        <span
          role="alert"
          className="border border-negative-base bg-negative-tint px-[var(--space-75)] py-[var(--space-25)] text-negative-text"
        >
          {error}
        </span>
      ) : null}
    </span>
  );
}

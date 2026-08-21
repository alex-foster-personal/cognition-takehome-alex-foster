"use client";

import { useActionState, useState } from "react";
import { assignCaseAction } from "@/app/actions";
import { IDLE_RESULT } from "@/components/case/form-state";
import type { User } from "@/lib/data";
import { formatRole } from "@/lib/display";

export interface AssignmentControlProps {
  caseId: string;
  assignedTo: string | null;
  users: readonly User[];
  /** Set when no identity is established; the action refuses the same way. */
  blockedReason: string | null;
}

export function AssignmentControl({
  caseId,
  assignedTo,
  users,
  blockedReason,
}: AssignmentControlProps) {
  // Controlled, because Next resets an uncontrolled form after the action
  // resolves: the select would snap back to "Unassigned" while the case was
  // in fact assigned, and the next Update would submit that empty value.
  const [selected, setSelected] = useState(assignedTo ?? "");
  const [result, formAction, pending] = useActionState(assignCaseAction, IDLE_RESULT);
  const disabled = blockedReason !== null || pending;

  return (
    <form action={formAction} className="flex flex-col gap-[var(--space-100)]">
      <input type="hidden" name="caseId" value={caseId} />
      <fieldset disabled={disabled} className="flex items-end gap-[var(--space-100)] disabled:opacity-50">
        <label className="flex flex-col gap-[var(--space-50)]">
          <span className="label-text">Assigned to</span>
          <select
            name="assignedTo"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            className="h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-100)] text-body"
          >
            <option value="">Unassigned</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} — {formatRole(user.role)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)] text-content-accent hover:bg-selectable-hover"
        >
          {pending ? "Saving…" : "Update"}
        </button>
      </fieldset>

      {result.status === "idle" ? null : (
        <p
          role="status"
          className={result.status === "error" ? "text-negative-text" : "text-positive-text"}
        >
          {result.message}
        </p>
      )}
    </form>
  );
}

"use client";

import { useActionState, useState } from "react";
import { decideCaseAction } from "@/app/actions";
import { IDLE_RESULT, type ActionResult } from "@/components/case/form-state";
import type { DecisionAction } from "@/contracts/types";
import { formatAction } from "@/lib/display";

const ACTIONS: readonly DecisionAction[] = ["approve", "reject", "escalate"];

export interface DecisionPanelProps {
  caseId: string;
  /** Head of the decision chain when the page rendered; null if never decided. */
  renderedPriorDecisionId: string | null;
  /**
   * Set when the acting identity may not decide this case. The server action
   * re-derives the same judgement; this only explains the disabled state.
   */
  blockedReason: string | null;
}

export function DecisionPanel({
  caseId,
  renderedPriorDecisionId,
  blockedReason,
}: DecisionPanelProps) {
  // No outcome is pre-selected: a KYC decision is never a default, and an
  // operator who types a reason and submits must have chosen approve, reject
  // or escalate deliberately.
  //
  // Controlled, so a refusal (blank, stale, or out-of-rank) leaves the chosen
  // outcome and the typed reason on screen. React resets the form once the
  // action resolves, which would otherwise pair a preserved reason with a
  // silently re-selected outcome.
  const [selectedAction, setSelectedAction] = useState<DecisionAction | null>(
    null,
  );
  const [reason, setReason] = useState("");
  // React's form reset clears the radios in the DOM without changing state, so
  // the group is remounted on every attempt to put the rendered selection back
  // in step with the value that will actually be submitted.
  const [attempt, setAttempt] = useState(0);
  const [result, formAction, pending] = useActionState(
    async (previous: ActionResult, formData: FormData) => {
      const next = await decideCaseAction(previous, formData);
      if (next.status === "success") {
        setSelectedAction(null);
        setReason("");
      }
      setAttempt((count) => count + 1);
      return next;
    },
    IDLE_RESULT,
  );
  const disabled = blockedReason !== null || pending;
  // The server refuses an empty reason or a missing outcome; the button says so
  // before the click rather than after the commit.
  const incomplete = selectedAction === null || reason.trim().length === 0;

  return (
    <form action={formAction} className="flex flex-col gap-[var(--space-150)]">
      <input type="hidden" name="caseId" value={caseId} />
      <input
        type="hidden"
        name="renderedPriorDecisionId"
        value={renderedPriorDecisionId ?? ""}
      />

      <fieldset
        disabled={disabled}
        className="flex flex-col gap-[var(--space-150)] disabled:opacity-50"
      >
        <div className="flex flex-col gap-[var(--space-50)]">
          <span className="label-text">Decision</span>
          <div key={attempt} className="flex flex-wrap gap-[var(--space-200)]">
            {ACTIONS.map((action) => (
              <label
                key={action}
                className="flex items-center gap-[var(--space-75)]"
              >
                <input
                  type="radio"
                  name="action"
                  value={action}
                  required
                  checked={selectedAction === action}
                  onChange={() => setSelectedAction(action)}
                  className="accent-[var(--accent-500)]"
                />
                {formatAction(action)}
              </label>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-[var(--space-50)]">
          <span className="label-text">Reason (required)</span>
          <textarea
            name="reason"
            required
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why this outcome? Recorded verbatim in the audit trail."
            className="border border-[var(--separator-secondary)] bg-surface-primary p-[var(--space-100)] text-body"
          />
        </label>

        <div className="flex flex-wrap items-center gap-[var(--space-150)]">
          <button
            type="submit"
            disabled={incomplete}
            className="action-text h-[var(--size-base)] self-start border border-[var(--accent-500)] bg-[var(--accent-500)] px-[var(--space-200)] text-surface-primary hover:border-[var(--accent-600)] hover:bg-[var(--accent-600)] disabled:opacity-50"
          >
            {pending ? "Recording…" : "Record decision"}
          </button>
          {incomplete && blockedReason === null ? (
            <span className="text-content-secondary">
              {selectedAction === null
                ? "Choose an outcome and give a reason to record a decision."
                : "A reason is required; it is recorded verbatim in the audit trail."}
            </span>
          ) : null}
        </div>
      </fieldset>

      {blockedReason !== null ? (
        <p role="status" className="text-content-secondary">
          {blockedReason}
        </p>
      ) : null}

      {result.status === "idle" ? null : (
        <p
          role="status"
          className={
            result.status === "error"
              ? "border border-negative-base bg-negative-tint px-[var(--space-150)] py-[var(--space-100)] text-negative-text"
              : "border border-positive-base bg-positive-tint px-[var(--space-150)] py-[var(--space-100)] text-positive-text"
          }
        >
          {result.message}
        </p>
      )}
    </form>
  );
}

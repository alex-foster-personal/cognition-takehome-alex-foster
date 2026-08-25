"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { decideCaseAction } from "@/app/actions";
import { IDLE_RESULT, type ActionResult } from "@/components/case/form-state";
import { canOverride, roleWithArticle } from "@/app/case/_lib/policy";
import type { DecisionAction, Role } from "@/contracts/types";
import { formatAction, formatRole } from "@/lib/display";

const ACTIONS: readonly DecisionAction[] = ["approve", "reject", "escalate"];

export interface DecisionPanelProps {
  caseId: string;
  /** Head of the decision chain when the page rendered; null if never decided. */
  renderedPriorDecisionId: string | null;
  /** Role that made the standing decision; null when the case is undecided. */
  priorDecidedByRole: Role | null;
  /** The acting identity's role; null when no identity resolves. */
  actorRole: Role | null;
  /**
   * Set when no identity is established. The server action refuses the same
   * way; this only explains the disabled state.
   */
  blockedReason: string | null;
}

/**
 * Record-or-override panel (reference parity). A decided case renders locked:
 * the form dims behind an explicit "Override decision" step, and that step is
 * only offered to supervisor-rank identities. The unlock is presentation - the
 * rank policy is re-derived and enforced in app/actions.ts.
 */
export function DecisionPanel({
  caseId,
  renderedPriorDecisionId,
  priorDecidedByRole,
  actorRole,
  blockedReason,
}: DecisionPanelProps) {
  // No outcome is pre-selected: a KYC decision is never a default, and an
  // operator who types a reason and submits must have chosen approve, reject
  // or escalate deliberately.
  //
  // Controlled, so a refusal (blank, stale, or out-of-rank) leaves the chosen
  // outcome and the typed reason on screen.
  const [selectedAction, setSelectedAction] = useState<DecisionAction | null>(
    null,
  );
  const [reason, setReason] = useState("");
  const [overriding, setOverriding] = useState(false);
  const [result, formAction, pending] = useActionState(
    async (previous: ActionResult, formData: FormData) => {
      const next = await decideCaseAction(previous, formData);
      if (next.status === "success") {
        setSelectedAction(null);
        setReason("");
        setOverriding(false);
      }
      return next;
    },
    IDLE_RESULT,
  );

  const decided = priorDecidedByRole !== null;
  const mayOverride = actorRole !== null && canOverride(actorRole);
  const locked = decided && !overriding;
  const disabled = locked || blockedReason !== null || pending;
  // The server refuses an empty reason or a missing outcome; the button says
  // so before the click rather than after the commit.
  const incomplete = selectedAction === null || reason.trim().length === 0;
  const submittable = !incomplete && !disabled;

  return (
    <section className="border border-[var(--separator-secondary)] bg-surface-primary">
      <div className="border-b border-[var(--separator-secondary)] px-[var(--space-200)] py-[var(--space-100)]">
        <p className="notation text-content-secondary">Decision</p>
        <h2 className="mt-[var(--space-25)] text-h3">
          {decided ? "Override this decision" : "Record a decision"}
        </h2>
      </div>

      {decided ? (
        <div className="border-b border-[var(--separator-tertiary)] px-[var(--space-200)] py-[var(--space-150)]">
          <button
            type="button"
            disabled={!mayOverride || blockedReason !== null}
            onClick={() => setOverriding(true)}
            className={`action-text h-[var(--size-base)] w-full border px-[var(--space-100)] transition-colors ${
              !mayOverride || blockedReason !== null
                ? "cursor-not-allowed border-[var(--separator-tertiary)] text-neutral-text"
                : overriding
                  ? "border-[var(--accent-500)] bg-selectable-selected text-content-accent"
                  : "border-[var(--separator-secondary)] text-content-primary hover:bg-selectable-hover"
            }`}
          >
            {overriding ? "Override unlocked" : "Override decision"}
          </button>
          <p
            className="mt-[var(--space-100)] text-content-secondary"
            data-demo-note={mayOverride ? "" : undefined}
          >
            {actorRole === null
              ? blockedReason
              : mayOverride
                ? `Signed in as ${formatRole(actorRole).toLowerCase()}. An override writes a new decision that supersedes the one on the record; the original stays in the audit trail.`
                : `Signed in as ${formatRole(actorRole).toLowerCase()}. Overriding ${roleWithArticle(priorDecidedByRole)} decision is restricted to supervisors.`}
          </p>
        </div>
      ) : null}

      <form
        action={formAction}
        className="flex flex-col gap-[var(--space-150)] px-[var(--space-200)] py-[var(--space-150)]"
      >
        <input type="hidden" name="caseId" value={caseId} />
        <input
          type="hidden"
          name="renderedPriorDecisionId"
          value={renderedPriorDecisionId ?? ""}
        />
        <input type="hidden" name="action" value={selectedAction ?? ""} />

        {/*
          One dimming mechanism only: the fieldset's opacity. Nothing inside
          swaps to a fainter token when locked, so the two never compound.
        */}
        <fieldset
          disabled={disabled}
          className={`flex flex-col gap-[var(--space-150)] ${locked ? "opacity-60" : ""}`}
        >
          <div className="flex flex-col gap-[var(--space-50)]">
            <span className="label-text">Action</span>
            <div className="flex border border-[var(--separator-secondary)]">
              {ACTIONS.map((action) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => setSelectedAction(action)}
                  aria-pressed={selectedAction === action}
                  className={`action-text flex-1 px-[var(--space-100)] py-[var(--space-75)] transition-colors ${
                    selectedAction === action
                      ? "bg-[var(--accent-500)] text-surface-primary"
                      : "text-content-secondary hover:bg-selectable-hover hover:text-content-primary"
                  }`}
                >
                  {formatAction(action)}
                </button>
              ))}
            </div>
          </div>

          {/*
            An escalation that notifies nobody and lands in no queue is the
            sort of thing an ops lead notices in the first minute, so the app
            says where it stops - but only once Escalate is the selected
            outcome, not as a standing banner.
          */}
          {selectedAction === "escalate" ? (
            <div
              className="border border-[var(--separator-secondary)] border-l-2 border-l-info-base bg-info-tint px-[var(--space-100)] py-[var(--space-75)]"
              data-demo-note=""
            >
              <p className="notation text-info-text">
                Not plumbed in this environment
              </p>
              <p className="mt-[var(--space-50)]">
                Escalating sets this case&apos;s status and writes the audit
                row. It does not reach the financial crime queue and notifies
                nobody: BEACON handles that fan-out and this environment holds
                no subscriptions.{" "}
                <Link
                  href="/integration#BEACON"
                  className="text-content-accent underline underline-offset-2"
                >
                  Integration status &rarr;
                </Link>
              </p>
            </div>
          ) : null}

          <label className="flex flex-col gap-[var(--space-50)]">
            <span className="label-text">Reason (required)</span>
            <textarea
              name="reason"
              required
              rows={5}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="What did you check, and what did it show?"
              className="border border-[var(--separator-secondary)] bg-surface-primary p-[var(--space-100)] text-body"
            />
            <span className="text-content-secondary">
              Written verbatim to the audit trail.{" "}
              <span data-demo-note="">
                Submit stays disabled until it is non-empty.
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={incomplete}
            aria-busy={pending}
            className={`action-text w-full px-[var(--space-100)] py-[var(--space-100)] transition-colors ${
              submittable
                ? "bg-[var(--accent-500)] text-surface-primary hover:bg-[var(--accent-600)]"
                : "cursor-not-allowed bg-neutral-tint text-neutral-text"
            }`}
          >
            {pending
              ? "Submitting…"
              : decided
                ? "Submit override"
                : "Submit decision"}
          </button>
        </fieldset>

        {blockedReason !== null && !decided ? (
          <p role="status" className="text-content-secondary">
            {blockedReason}
          </p>
        ) : null}

        {result.status === "idle" ? null : result.status === "error" ? (
          <p
            role="alert"
            className="border border-negative-base border-l-2 bg-negative-tint px-[var(--space-100)] py-[var(--space-75)]"
          >
            <span className="notation text-negative-text">Refused</span>
            <br />
            {result.message}
          </p>
        ) : (
          <p
            role="status"
            className="border border-positive-base bg-positive-tint px-[var(--space-150)] py-[var(--space-100)] text-positive-text"
          >
            {result.message}
          </p>
        )}
      </form>
    </section>
  );
}

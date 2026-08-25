"use client";

// The approval tray: every refund above the checker threshold that is waiting
// for a second pair of eyes.
//
// The maker's own refund renders with the control DISABLED and the reason
// written on it, rather than hidden. A hidden control teaches an operator
// nothing; a disabled one with "Dual control: you raised this refund" on it
// teaches them the rule. Neither is the enforcement - lib/refunds.ts refuses
// the same write inside the transaction whatever this component renders.

import { useActionState } from "react";
import { decideRefundAction } from "@/app/refunds/actions";
import { Badge } from "@/components/badge";
import { IDLE_RESULT, type ActionResult } from "@/components/case/form-state";
import { formatDateTime, formatRole, instantTitle } from "@/lib/display";
import {
  REFUND_REASON_LABELS,
  formatMoneyMinor,
  type RefundView,
  type Role,
} from "@/lib/refunds-types";

export interface ApprovalTrayProps {
  rows: readonly RefundView[];
  /** The signed-in identity, or null when the session has none. */
  actorUserId: string | null;
  actorRole: Role | null;
}

const DUAL_CONTROL_REASON = "Dual control: you raised this refund";
const RANK_REASON = "Approving refunds is restricted to supervisors and admins";
const NO_IDENTITY_REASON = "No demo identity is set on this session";

/** Why this checker cannot act on this row, or null when they can. */
function blockedReason(
  row: RefundView,
  actorUserId: string | null,
  actorRole: Role | null,
): string | null {
  if (actorUserId === null || actorRole === null) return NO_IDENTITY_REASON;
  if (actorRole === "analyst") return RANK_REASON;
  if (row.refund.makerUserId === actorUserId) return DUAL_CONTROL_REASON;
  return null;
}

export function ApprovalTray({
  rows,
  actorUserId,
  actorRole,
}: ApprovalTrayProps) {
  const [result, formAction, pending] = useActionState(
    decideRefundAction,
    IDLE_RESULT,
  );

  return (
    <section className="border border-[var(--separator-secondary)] bg-surface-primary">
      <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-100)] border-b border-[var(--separator-secondary)] px-[var(--space-200)] py-[var(--space-100)]">
        <div>
          <p className="notation text-content-secondary">Approval tray</p>
          <h2 className="mt-[var(--space-25)] text-h3">Awaiting checker</h2>
        </div>
        <p className="numeric text-[11px] text-content-secondary">
          <span className="text-[var(--content-accent)]">{rows.length}</span>{" "}
          refund{rows.length === 1 ? "" : "s"} held
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="px-[var(--space-200)] py-[var(--space-150)] text-content-secondary">
          Nothing is waiting for a checker.
        </p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((row) => {
            const blocked = blockedReason(row, actorUserId, actorRole);
            return (
              <li
                key={row.refund.id}
                className="flex flex-wrap items-start justify-between gap-[var(--space-200)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-200)] py-[var(--space-150)] last:border-b-0"
              >
                <div className="min-w-[18rem] flex-1">
                  <div className="flex flex-wrap items-center gap-[var(--space-100)]">
                    <span className="numeric text-[18px] leading-none text-content-primary">
                      {formatMoneyMinor(
                        row.refund.amountMinor,
                        row.payment.currency,
                      )}
                    </span>
                    <Badge
                      tone="warning"
                      title="Above the checker threshold, so it needs a second pair of eyes."
                    >
                      {REFUND_REASON_LABELS[row.refund.reasonCode]}
                    </Badge>
                  </div>
                  <p className="mt-[var(--space-75)] break-words">
                    {row.refund.note}
                  </p>
                  <p className="mt-[var(--space-75)] text-content-secondary">
                    <span className="font-mono">{row.payment.id}</span> ·{" "}
                    {row.payment.customerName} · of{" "}
                    <span className="font-mono">
                      {formatMoneyMinor(
                        row.payment.amountMinor,
                        row.payment.currency,
                      )}
                    </span>
                  </p>
                  <p className="mt-[var(--space-50)] text-content-secondary">
                    Raised by{" "}
                    <span className="font-mono">{row.refund.makerUserId}</span>{" "}
                    ({formatRole(row.refund.makerRole).toLowerCase()}) ·{" "}
                    <span title={instantTitle(row.refund.createdAt)}>
                      {formatDateTime(row.refund.createdAt)}
                    </span>
                  </p>
                </div>

                <form
                  action={formAction}
                  className="flex flex-col items-end gap-[var(--space-75)]"
                >
                  <input type="hidden" name="refundId" value={row.refund.id} />
                  <div className="flex gap-[var(--space-75)]">
                    <DecisionButton
                      decision="approve"
                      blocked={blocked}
                      pending={pending}
                    />
                    <DecisionButton
                      decision="reject"
                      blocked={blocked}
                      pending={pending}
                    />
                  </div>
                  {blocked === null ? null : (
                    <p className="notation max-w-[16rem] text-right text-content-secondary">
                      {blocked}
                    </p>
                  )}
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <ResultNotice result={result} />
    </section>
  );
}

function DecisionButton({
  decision,
  blocked,
  pending,
}: {
  decision: "approve" | "reject";
  blocked: string | null;
  pending: boolean;
}) {
  const disabled = blocked !== null || pending;
  const label = decision === "approve" ? "Approve" : "Reject";
  return (
    <button
      type="submit"
      name="decision"
      value={decision}
      disabled={disabled}
      aria-busy={pending}
      title={blocked ?? `${label} this refund as checker.`}
      className={`action-text border px-[var(--space-150)] py-[var(--space-75)] transition-colors ${
        disabled
          ? "cursor-not-allowed border-[var(--separator-tertiary)] text-neutral-text"
          : decision === "approve"
            ? "border-positive-base bg-positive-tint text-positive-text hover:bg-selectable-hover"
            : "border-negative-base bg-negative-tint text-negative-text hover:bg-selectable-hover"
      }`}
    >
      {label}
    </button>
  );
}

function ResultNotice({ result }: { result: ActionResult }) {
  if (result.status === "idle") return null;
  return result.status === "error" ? (
    <p
      role="alert"
      className="m-[var(--space-200)] border border-negative-base border-l-2 bg-negative-tint px-[var(--space-100)] py-[var(--space-75)]"
    >
      <span className="notation text-negative-text">Refused</span>
      <br />
      {result.message}
    </p>
  ) : (
    <p
      role="status"
      className="m-[var(--space-200)] border border-positive-base bg-positive-tint px-[var(--space-150)] py-[var(--space-100)] text-positive-text"
    >
      {result.message}
    </p>
  );
}

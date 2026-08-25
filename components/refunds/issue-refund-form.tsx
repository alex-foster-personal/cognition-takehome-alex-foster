"use client";

// Issue a refund against a settled payment.
//
// The payment select carries the refundable balance in its own label, because
// "how much is left on this payment" is the one number that decides whether
// this form can be submitted at all, and making the operator open another
// screen to find it is how over-refund attempts get made in good faith.
//
// Every check here is a courtesy repeated server-side: lib/refunds.ts re-reads
// the balance inside the transaction, so what this form shows can be stale
// without being dangerous.

import { useActionState, useState } from "react";
import { issueRefundAction } from "@/app/refunds/actions";
import { IDLE_RESULT, type ActionResult } from "@/components/case/form-state";
import {
  REFUND_CHECKER_THRESHOLD_MINOR,
  REFUND_REASON_CODES,
  REFUND_REASON_LABELS,
  formatMoneyMinor,
  type PaymentBalance,
} from "@/lib/refunds-types";

export interface IssueRefundFormProps {
  payments: readonly PaymentBalance[];
  /** Set when no identity is established; the server action refuses the same way. */
  blockedReason: string | null;
}

const FIELD_CLASS =
  "border border-[var(--separator-secondary)] bg-surface-primary p-[var(--space-100)] text-body";

export function IssueRefundForm({
  payments,
  blockedReason,
}: IssueRefundFormProps) {
  const refundable = payments.filter((row) => row.refundableMinor > 0);
  const [paymentId, setPaymentId] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [result, formAction, pending] = useActionState(
    async (previous: ActionResult, formData: FormData) => {
      const next = await issueRefundAction(previous, formData);
      if (next.status === "success") {
        setPaymentId("");
        setAmount("");
      }
      return next;
    },
    IDLE_RESULT,
  );

  const selected =
    refundable.find((row) => row.payment.id === paymentId) ?? null;
  const incomplete = paymentId === "" || amount.trim() === "";
  const disabled = blockedReason !== null || pending;

  return (
    <section className="border border-[var(--separator-secondary)] bg-surface-primary">
      <div className="border-b border-[var(--separator-secondary)] px-[var(--space-200)] py-[var(--space-100)]">
        <p className="notation text-content-secondary">Issue</p>
        <h2 className="mt-[var(--space-25)] text-h3">Refund a payment</h2>
      </div>

      <form
        action={formAction}
        className="flex flex-col gap-[var(--space-150)] px-[var(--space-200)] py-[var(--space-150)]"
      >
        <fieldset
          disabled={disabled}
          className="flex flex-col gap-[var(--space-150)]"
        >
          <label className="flex flex-col gap-[var(--space-50)]">
            <span className="label-text">Payment</span>
            <select
              name="paymentId"
              required
              value={paymentId}
              onChange={(event) => setPaymentId(event.target.value)}
              className={FIELD_CLASS}
            >
              <option value="">Choose a settled payment</option>
              {refundable.map((row) => (
                <option key={row.payment.id} value={row.payment.id}>
                  {row.payment.id} · {row.payment.customerName} ·{" "}
                  {formatMoneyMinor(row.refundableMinor, row.payment.currency)}{" "}
                  refundable
                </option>
              ))}
            </select>
            <span className="text-content-secondary">
              {selected === null
                ? `${refundable.length} payment${refundable.length === 1 ? "" : "s"} still have a refundable balance.`
                : `Settled ${formatMoneyMinor(selected.payment.amountMinor, selected.payment.currency)} by ${selected.payment.method}; ${formatMoneyMinor(selected.refundedMinor, selected.payment.currency)} already refunded.`}
            </span>
          </label>

          <label className="flex flex-col gap-[var(--space-50)]">
            <span className="label-text">Amount</span>
            <input
              name="amount"
              required
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={`${FIELD_CLASS} numeric`}
            />
            <span className="text-content-secondary">
              Major units, at most two decimal places. Over{" "}
              {formatMoneyMinor(
                REFUND_CHECKER_THRESHOLD_MINOR,
                selected?.payment.currency ?? "",
              ).trim()}{" "}
              this refund is held for a checker.
            </span>
          </label>

          <label className="flex flex-col gap-[var(--space-50)]">
            <span className="label-text">Reason code</span>
            <select name="reasonCode" required className={FIELD_CLASS}>
              {REFUND_REASON_CODES.map((code) => (
                <option key={code} value={code}>
                  {REFUND_REASON_LABELS[code]}
                </option>
              ))}
            </select>
            <span className="text-content-secondary">
              The code the ledger reconciles against.
            </span>
          </label>

          <label className="flex flex-col gap-[var(--space-50)]">
            <span className="label-text">Note (required)</span>
            <textarea
              name="note"
              required
              rows={3}
              placeholder="What happened, and what did you check?"
              className={FIELD_CLASS}
            />
            <span className="text-content-secondary">
              Written verbatim to the append-only refund audit trail.
            </span>
          </label>

          <button
            type="submit"
            disabled={incomplete}
            aria-busy={pending}
            className={`action-text w-full px-[var(--space-100)] py-[var(--space-100)] transition-colors ${
              incomplete || disabled
                ? "cursor-not-allowed bg-neutral-tint text-neutral-text"
                : "bg-[var(--accent-500)] text-surface-primary hover:bg-[var(--accent-600)]"
            }`}
          >
            {pending ? "Submitting…" : "Issue refund"}
          </button>
        </fieldset>

        {blockedReason === null ? null : (
          <p role="status" className="text-content-secondary">
            {blockedReason}
          </p>
        )}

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

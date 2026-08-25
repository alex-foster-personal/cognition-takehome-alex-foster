"use client";

// One decision card in the dual-control approval tray.
//
// An approval is a judgement, and a judgement needs the amount, the balance
// left after posting, the reason code with its GL account, and the maker
// legible at once - so the card states all of them. The distinctive detail is
// the segregation-of-duties lockout stamped in place: the item the signed-in
// checker raised themselves stays in the tray, greyed, approve disabled, the
// reason and the routed-to approver printed on the card. Hiding the row would
// teach the operator nothing; the visible lock teaches the control every time
// it is seen. Neither is the enforcement - lib/refunds.ts refuses the same
// write inside the transaction whatever this component renders.

import Link from "next/link";
import { useActionState } from "react";
import { decideRefundAction } from "@/app/refunds/actions";
import { Badge } from "@/components/badge";
import { IDLE_RESULT, type ActionResult } from "@/components/case/form-state";
import { StubModalTrigger } from "@/components/modal";
import { formatDateTime, instantTitle, type Tone } from "@/lib/display";
import {
  REFUND_CHECKER_THRESHOLD_MINOR,
  REFUND_REASON_DISPLAY,
  REFUND_ROUTES_ABOVE_LIMIT_TO,
  formatDayDate,
  formatMinutesSpan,
  formatMoneyMinor,
  type RefundCardContext,
} from "@/lib/refunds-types";

export interface ApprovalCardData {
  /** Refund + payment + refunded-to-date + balance-after + audit count. */
  context: RefundCardContext;
  /** Display name resolved server-side, e.g. "R. Adeyemi". */
  makerName: string;
  /** True when the signed-in user raised this refund (dual-control lockout). */
  locked: boolean;
  /** Non-null disables Approve/Reject and becomes their title text. */
  blockedReason: string | null;
  /** Whole minutes; negative = breached. */
  slaRemainingMinutes: number;
}

const ACT = "action-text h-[var(--size-base)] border px-[var(--space-150)]";
const INERT =
  "border-separator-tertiary bg-surface-inert text-content-secondary cursor-not-allowed";
const BTN =
  "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";

/** Tone and text for the SLA badge; the title explains what the clock is. */
function slaBadge(m: number): { tone: Tone; text: string } {
  const span = formatMinutesSpan(m);
  if (m < 0) return { tone: "negative", text: `SLA breached ${span}` };
  if (m < 15) return { tone: "negative", text: `SLA ${span}` };
  if (m < 60) return { tone: "warning", text: `SLA ${span}` };
  return { tone: "neutral", text: `SLA ${span}` };
}

export function ApprovalCard({ card }: { card: ApprovalCardData }) {
  const { context, makerName, locked, blockedReason, slaRemainingMinutes } =
    card;
  const { refund, payment } = context;
  const currency = payment.currency;
  const reason = REFUND_REASON_DISPLAY[refund.reasonCode];
  const sla = slaBadge(slaRemainingMinutes);
  const [result, formAction, pending] = useActionState(
    decideRefundAction,
    IDLE_RESULT,
  );
  const disabled = blockedReason !== null || pending;

  const balances: readonly {
    label: string;
    minor: number;
    hi?: boolean;
  }[] = [
    { label: "Original payment", minor: payment.amountMinor },
    { label: "Refunded to date", minor: context.refundedToDateMinor },
    { label: "This refund", minor: refund.amountMinor },
    { label: "Balance after", minor: context.balanceAfterMinor, hi: true },
  ];

  return (
    <article
      className={`border border-l-2 ${locked ? "border-separator-tertiary border-l-neutral-base bg-surface-secondary text-content-secondary" : "border-separator-secondary border-l-accent-500 bg-surface-primary"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-[var(--space-150)] p-[var(--space-150)]">
        <div className="flex min-w-0 flex-col gap-[var(--space-50)]">
          <div className="flex flex-wrap items-baseline gap-[var(--space-50)]">
            <span className="numeric text-left text-h4">{refund.id}</span>
            <span className="text-content-secondary">against</span>
            <span className="numeric text-left text-content-accent">
              {payment.id}
            </span>
          </div>
          <span className="font-semibold text-content-primary">
            {payment.customerName}
          </span>
          <span className="text-content-secondary">
            {payment.method} / settled {formatDayDate(payment.settledAt)}
          </span>
        </div>
        <div className="flex flex-col items-end gap-[var(--space-50)]">
          <div className="flex items-baseline gap-[var(--space-50)]">
            <span className="notation text-content-secondary">{currency}</span>
            <span
              className={`numeric text-h2 ${locked ? "text-content-secondary" : "text-content-primary"}`}
            >
              {formatMoneyMinor(refund.amountMinor, "").trim()}
            </span>
          </div>
          <div className="flex items-center gap-[var(--space-50)]">
            {locked ? (
              <Badge
                tone="neutral"
                title="Segregation of duties: you raised this item"
              >
                Self-raised
              </Badge>
            ) : (
              <Badge tone="info">Awaiting checker</Badge>
            )}
            <Badge tone={sla.tone} title="Time left on the approval SLA">
              {sla.text}
            </Badge>
          </div>
        </div>
      </div>

      <dl className="flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]">
        {balances.map((b) => (
          <div key={b.label} className="flex flex-col gap-[var(--space-25)]">
            <dt className="notation text-content-secondary">{b.label}</dt>
            <dd
              className={`numeric text-left ${b.hi && !locked ? "font-semibold text-content-primary" : ""}`}
            >
              {formatMoneyMinor(b.minor, currency)}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-[var(--space-25)] border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]">
        <span className="font-semibold text-content-primary">
          {reason.label}
        </span>
        <span className="notation text-content-secondary">
          {reason.gl} / recon bucket {reason.bucket}
        </span>
      </div>

      <div className="flex flex-col gap-[var(--space-50)] border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]">
        <span className="text-content-secondary">
          Raised by{" "}
          <span className="font-semibold text-content-primary">
            {makerName}
          </span>{" "}
          at{" "}
          <span title={instantTitle(refund.createdAt)}>
            {formatDateTime(refund.createdAt)}
          </span>{" "}
          / KEYSTONE id{" "}
          <span className="numeric text-left">{refund.makerUserId}</span>
        </span>
        <p className="border-l-2 border-l-[var(--separator-tertiary)] pl-[var(--space-100)]">
          {refund.note}
        </p>
      </div>

      {locked ? (
        <p className="flex flex-col gap-[var(--space-25)] border-t border-t-[var(--separator-secondary)] bg-neutral-tint px-[var(--space-150)] py-[var(--space-100)] text-neutral-text">
          <span className="notation text-content-primary">
            Dual control lock
          </span>
          <span>
            You raised this refund, so you cannot approve it. Routed to{" "}
            <span className="font-semibold text-content-primary">
              {REFUND_ROUTES_ABOVE_LIMIT_TO.name}
            </span>{" "}
            ({REFUND_ROUTES_ABOVE_LIMIT_TO.role}). It stays in your tray so the
            item is not lost from view.
          </span>
        </p>
      ) : (
        <p className="border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-75)]">
          <span className="notation text-content-secondary">
            Above {formatMoneyMinor(REFUND_CHECKER_THRESHOLD_MINOR, currency)} -
            second signature required
          </span>
        </p>
      )}

      <form
        action={formAction}
        className="flex flex-wrap items-center gap-[var(--space-100)] border-t border-t-[var(--separator-secondary)] px-[var(--space-150)] py-[var(--space-100)]"
      >
        <input type="hidden" name="refundId" value={refund.id} />
        <button
          type="submit"
          name="decision"
          value="approve"
          disabled={disabled}
          aria-busy={pending}
          title={
            blockedReason ?? "Approves and queues the posting to LEDGERCORE"
          }
          className={`${ACT} ${disabled ? INERT : "border-accent-600 bg-accent-600 text-surface-primary"}`}
        >
          Approve and post
        </button>
        <button
          type="submit"
          name="decision"
          value="reject"
          disabled={disabled}
          aria-busy={pending}
          title={blockedReason ?? "Rejects and releases the hold"}
          className={`${ACT} ${disabled ? INERT : "border-negative-base bg-surface-primary text-negative-text"}`}
        >
          Reject
        </button>
        <StubModalTrigger
          kind="not-built"
          title="Ledger posting preview"
          triggerClassName={BTN}
          trigger="Ledger preview"
        >
          <p>
            The real product previews the exact GL posting lines this refund
            writes - debit and credit accounts, amounts, and the recon bucket -
            read back from the ledger before the checker approves.
          </p>
          <p>
            This environment has no ledger connection, so there is nothing
            truthful to preview here.
          </p>
        </StubModalTrigger>
        <Link
          href={`/refunds/${refund.id}`}
          className="notation ml-auto text-content-accent"
        >
          Audit trail ({context.auditCount})
        </Link>
      </form>

      <ResultNotice result={result} />
    </article>
  );
}

function ResultNotice({ result }: { result: ActionResult }) {
  if (result.status === "idle") return null;
  return result.status === "error" ? (
    <p
      role="alert"
      className="m-[var(--space-150)] mt-0 border border-negative-base border-l-2 bg-negative-tint px-[var(--space-100)] py-[var(--space-75)]"
    >
      <span className="notation text-negative-text">Refused</span>
      <br />
      {result.message}
    </p>
  ) : (
    <p
      role="status"
      className="m-[var(--space-150)] mt-0 border border-positive-base bg-positive-tint px-[var(--space-100)] py-[var(--space-75)] text-positive-text"
    >
      {result.message}
    </p>
  );
}

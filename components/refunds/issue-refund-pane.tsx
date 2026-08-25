// components/refunds/issue-refund-pane.tsx
// The right-hand "Issue a refund" pane of the refunds console.
//
// Server component: the payment lookup is a plain GET form back to /refunds,
// so resolving a payment is a full server round trip and the resolved card
// below renders from data the page already read. Only the lower form block
// (IssueRefundFields) is a client component, because only it needs state.

import Link from "next/link";
import { Badge } from "@/components/badge";
import {
  formatDayDate,
  formatMoneyMinor,
  type PaymentRefundContext,
} from "@/lib/refunds-types";
import { IssueRefundFields } from "./issue-refund-fields";

const PANEL = "border border-separator-secondary bg-surface-primary";
const HEAD =
  "flex items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]";
const BTN =
  "action-text h-[var(--size-base)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] text-content-accent";
const FIELD =
  "h-[var(--size-base)] w-full border border-separator-secondary bg-surface-primary px-[var(--space-75)]";
const ROW = "border-b border-b-[var(--separator-tertiary)]";

export interface IssueRefundPaneProps {
  /** The ?payment= id resolved server-side; null when nothing resolved. */
  resolved: PaymentRefundContext | null;
  /** Raw ?payment= value ("" when absent). */
  lookupValue: string;
  /** True when lookupValue is nonempty but resolved is null. */
  unknownPayment: boolean;
  /** Suggestions for the datalist and the Recent line (already capped). */
  recentPaymentIds: readonly string[];
  /** Current ?queue= value, preserved across the resolve round trip. */
  activeQueue: string | null;
  actorUserId: string | null;
  /** No-identity message; null when an identity exists. */
  blockedReason: string | null;
}

function Labelled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-[var(--space-25)]">
      <span className="notation text-content-secondary">{label}</span>
      {children}
    </label>
  );
}

function ResolvedCard({ resolved }: { resolved: PaymentRefundContext }) {
  const { payment } = resolved;
  const money = (minor: number) => formatMoneyMinor(minor, payment.currency);
  const rows: readonly (readonly [string, string])[] = [
    ["Original amount", money(payment.amountMinor)],
    ["Refunded to date", money(resolved.refundedToDateMinor)],
    ["Pending approval", money(resolved.pendingApprovalMinor)],
    ["Holds or blocks", "None"],
  ];
  return (
    <div
      className={`${ROW} flex flex-col gap-[var(--space-75)] bg-surface-tertiary p-[var(--space-150)]`}
    >
      <div className="flex items-center gap-[var(--space-50)]">
        <span className="numeric text-left text-h4">{payment.id}</span>
        <Badge tone="positive">Settled</Badge>
        <Badge tone="neutral">{payment.method}</Badge>
      </div>
      <span className="font-semibold">{payment.customerName}</span>
      <span className="text-content-secondary">
        settled {formatDayDate(payment.settledAt)}
      </span>
      <dl className="flex flex-col gap-[var(--space-25)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-75)]">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-[var(--space-100)]"
          >
            <dt className="text-content-secondary">{label}</dt>
            <dd className="numeric">{value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-[var(--space-100)] border-t border-t-[var(--separator-secondary)] pt-[var(--space-50)]">
          <dt className="label-text">Refundable balance</dt>
          <dd className="numeric text-h3">{money(resolved.refundableMinor)}</dd>
        </div>
      </dl>
      <span className="notation text-content-secondary">
        {resolved.pendingApprovalMinor > 0
          ? `Source LEDGERCORE. Excludes the ${money(resolved.pendingApprovalMinor)} already pending approval.`
          : "Source LEDGERCORE. Nothing is pending approval against this payment."}
      </span>
    </div>
  );
}

export function IssueRefundPane({
  resolved,
  lookupValue,
  unknownPayment,
  recentPaymentIds,
  activeQueue,
  actorUserId,
  blockedReason,
}: IssueRefundPaneProps) {
  const queueSuffix =
    activeQueue === null ? "" : `&queue=${encodeURIComponent(activeQueue)}`;
  return (
    <aside className={PANEL}>
      <div className={HEAD}>
        <h2 className="text-h4">Issue a refund</h2>
        <Badge tone="neutral">Maker</Badge>
      </div>

      <div
        className={`${ROW} flex flex-col gap-[var(--space-50)] p-[var(--space-150)]`}
      >
        <form action="/refunds">
          <Labelled label="Payment lookup">
            <div className="flex gap-[var(--space-50)]">
              <input
                name="payment"
                defaultValue={lookupValue}
                list="refund-payment-lookup"
                spellCheck={false}
                className={`${FIELD} numeric text-left`}
              />
              <button type="submit" className={BTN}>
                Resolve
              </button>
            </div>
          </Labelled>
          <datalist id="refund-payment-lookup">
            {recentPaymentIds.map((id) => (
              <option key={id} value={id} />
            ))}
          </datalist>
          {activeQueue === null ? null : (
            <input type="hidden" name="queue" value={activeQueue} />
          )}
        </form>
        <span className="text-content-secondary">
          Recent:{" "}
          {recentPaymentIds.map((id, index) => (
            <span key={id}>
              {index > 0 ? " / " : null}
              <Link
                href={`/refunds?payment=${encodeURIComponent(id)}${queueSuffix}`}
                className="numeric text-left"
              >
                {id}
              </Link>
            </span>
          ))}
        </span>
        {unknownPayment ? (
          <p className="border border-negative-base bg-negative-tint px-[var(--space-100)] py-[var(--space-75)] text-negative-text">
            No payment with id{" "}
            <span className="numeric text-left">{lookupValue}</span>. Nothing
            was resolved.
          </p>
        ) : null}
      </div>

      {resolved === null ? null : <ResolvedCard resolved={resolved} />}

      {resolved === null ? (
        <p className="p-[var(--space-150)] text-content-secondary">
          Resolve a payment to issue a refund against its live refundable
          balance.
        </p>
      ) : resolved.refundableMinor <= 0 ? (
        <p className="p-[var(--space-150)] text-content-secondary">
          Nothing is left to refund on this payment.
        </p>
      ) : (
        <IssueRefundFields
          paymentId={resolved.payment.id}
          currency={resolved.payment.currency}
          refundableMinor={resolved.refundableMinor}
          actorUserId={actorUserId}
          blockedReason={blockedReason}
        />
      )}
    </aside>
  );
}

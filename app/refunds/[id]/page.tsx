// /refunds/[id]: one refund, in full, by URL.
//
// The tray's approval card is where decisions happen; this page is the same
// context made addressable - the agent-native parity surface. Everything the
// card states (the money arithmetic, the reason and its posting, the maker's
// note verbatim, the audit trail, the payment's wider refund history) is
// reachable here with nothing but an id, so a script or a reviewer can cite a
// refund by link rather than by "third card down". Read-only on purpose:
// decisions happen in the tray, and a read-only page has no dead buttons.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import { RefundsGrid } from "@/components/refunds/refunds-grid";
import { listUsers } from "@/lib/data";
import {
  formatDateTime,
  formatRole,
  instantTitle,
  type Tone,
} from "@/lib/display";
import { listRefundAuditEvents } from "@/lib/refunds";
import {
  getPaymentRefundContext,
  getRefundCardContext,
  listRefundsForPayment,
} from "@/lib/refunds-views";
import {
  REFUND_EVENT_LABELS,
  REFUND_QUEUE_IDS,
  REFUND_REASON_DISPLAY,
  REFUND_STATE_EXPLANATION,
  formatDayDate,
  formatMoneyMinor,
  formatRefundState,
  refundStateTone,
  type RefundAuditEvent,
  type RefundEventType,
} from "@/lib/refunds-types";

export const dynamic = "force-dynamic";

const PANEL = "border border-separator-secondary bg-surface-primary";
const HEAD =
  "flex flex-wrap items-baseline justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]";

const EVENT_TONES: Record<RefundEventType, Tone> = {
  refund_requested: "info",
  refund_auto_approved: "positive",
  refund_approved: "positive",
  refund_rejected: "negative",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return { title: `Refund ${id} - Meridian` };
}

export default async function RefundDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ queue?: string }>;
}) {
  const [{ id }, { queue }] = await Promise.all([params, searchParams]);

  const context = await getRefundCardContext(id);
  if (context === null) notFound();
  const { refund, payment } = context;

  const [events, paymentContext, paymentRefunds, users] = await Promise.all([
    listRefundAuditEvents(refund.id),
    getPaymentRefundContext(refund.paymentId),
    listRefundsForPayment(refund.paymentId),
    listUsers(),
  ]);
  if (paymentContext === null) {
    // The refund row joined this payment a moment ago; a missing payment now
    // is corruption, not a 404.
    throw new Error(
      `[refunds] refund ${refund.id} references payment ${refund.paymentId}, which does not exist.`,
    );
  }

  const nameById = new Map(users.map((user) => [user.id, user.name]));
  const displayName = (userId: string): string => {
    const name = nameById.get(userId);
    return name === undefined ? userId : `${name} (${userId})`;
  };

  const validQueue =
    queue !== undefined &&
    (REFUND_QUEUE_IDS as readonly string[]).includes(queue);
  const backHref = validQueue ? `/refunds?queue=${queue}` : "/refunds";
  const linkSuffix = validQueue ? `?queue=${queue}` : "";

  const reason = REFUND_REASON_DISPLAY[refund.reasonCode];
  const [amountText, currencyText] = formatMoneyMinor(
    refund.amountMinor,
    payment.currency,
  ).split(" ");

  const auditColumns: readonly DataGridColumn<RefundAuditEvent>[] = [
    {
      key: "event",
      header: "Event",
      width: "150px",
      render: (event) => (
        <Badge tone={EVENT_TONES[event.eventType]}>
          {REFUND_EVENT_LABELS[event.eventType]}
        </Badge>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      width: "210px",
      render: (event) => (
        <span>
          {nameById.get(event.actorUserId) ?? event.actorUserId}{" "}
          <span className="font-mono text-content-secondary">
            {event.actorUserId}
          </span>{" "}
          <span className="text-content-secondary">
            {formatRole(event.actorRole)}
          </span>
        </span>
      ),
    },
    {
      key: "when",
      header: "When (UTC)",
      width: "160px",
      render: (event) => (
        <span className="font-mono" title={instantTitle(event.createdAt)}>
          {formatDateTime(event.createdAt)}
        </span>
      ),
    },
    {
      key: "detail",
      header: "Detail",
      // Rendered VERBATIM; the record variant wraps by design, so a long
      // note-bearing detail is never truncated.
      render: (event) => event.detail,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-[var(--space-100)] p-[var(--space-300)]">
      <Link
        href={backHref}
        className="action-text self-start text-content-accent"
      >
        &larr; Back to the refunds queue
      </Link>

      <header className={PANEL}>
        <div className="flex flex-wrap items-start justify-between gap-[var(--space-150)] p-[var(--space-150)]">
          <div className="flex min-w-0 flex-col gap-[var(--space-50)]">
            <p className="notation text-content-secondary">Refund</p>
            <h1 className="font-mono">{refund.id}</h1>
            <span className="text-content-secondary">
              against <span className="font-mono">{payment.id}</span> /{" "}
              {payment.customerName}
            </span>
          </div>
          <div className="flex flex-col items-end gap-[var(--space-50)]">
            <div className="flex items-baseline gap-[var(--space-50)]">
              <span className="notation text-content-secondary">
                {currencyText}
              </span>
              <span className="numeric text-h2">{amountText}</span>
            </div>
            <Badge
              tone={refundStateTone(refund.state)}
              title={REFUND_STATE_EXPLANATION[refund.state]}
            >
              {formatRefundState(refund.state)}
            </Badge>
          </div>
        </div>
      </header>

      <section className={PANEL}>
        <div className={HEAD}>
          <h2 className="text-h4">Decision context</h2>
          <span className="notation text-content-secondary">
            Audit trail ({context.auditCount})
          </span>
        </div>

        <dl className="flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] px-[var(--space-150)] py-[var(--space-100)]">
          <MoneyField
            label="Original payment"
            value={formatMoneyMinor(payment.amountMinor, payment.currency)}
          />
          <MoneyField
            label="Refunded to date"
            value={formatMoneyMinor(
              context.refundedToDateMinor,
              payment.currency,
            )}
          />
          <MoneyField
            label="This refund"
            value={formatMoneyMinor(refund.amountMinor, payment.currency)}
          />
          <MoneyField
            label="Balance after"
            value={formatMoneyMinor(
              context.balanceAfterMinor,
              payment.currency,
            )}
            hi
          />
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
              {displayName(refund.makerUserId)}
            </span>{" "}
            ({formatRole(refund.makerRole)}),{" "}
            <span title={instantTitle(refund.createdAt)}>
              {formatDateTime(refund.createdAt)}
            </span>
          </span>
          <blockquote className="border-l-2 border-l-[var(--separator-tertiary)] pl-[var(--space-100)]">
            {refund.note}
          </blockquote>
          {refund.decidedAt !== null ? (
            <span className="text-content-secondary">
              Decided by{" "}
              <span className="font-semibold text-content-primary">
                {refund.checkerUserId === null
                  ? "auto-approved at or below threshold"
                  : displayName(refund.checkerUserId)}
              </span>
              ,{" "}
              <span title={instantTitle(refund.decidedAt)}>
                {formatDateTime(refund.decidedAt)}
              </span>
            </span>
          ) : null}
        </div>
      </section>

      <section className={PANEL}>
        <div className={HEAD}>
          <h2 className="text-h4">Audit trail ({events.length})</h2>
          <span className="notation text-content-secondary">
            Append-only, ascending
          </span>
        </div>
        <DataGrid
          variant="record"
          columns={auditColumns}
          rows={events}
          rowKey={(event) => event.id}
          emptyMessage="No audit events for this refund."
        />
      </section>

      <section className={PANEL}>
        <div className={HEAD}>
          <div className="flex flex-wrap items-baseline gap-[var(--space-100)]">
            <h2 className="text-h4">Payment context</h2>
            <span className="font-mono">{payment.id}</span>
            <span>{payment.customerName}</span>
          </div>
          <span className="notation text-content-secondary">
            {payment.method} / settled {formatDayDate(payment.settledAt)}
          </span>
        </div>

        <dl className="flex flex-wrap gap-x-[var(--space-300)] gap-y-[var(--space-100)] px-[var(--space-150)] py-[var(--space-100)]">
          <MoneyField
            label="Original amount"
            value={formatMoneyMinor(payment.amountMinor, payment.currency)}
          />
          <MoneyField
            label="Refunded to date"
            value={formatMoneyMinor(
              paymentContext.refundedToDateMinor,
              payment.currency,
            )}
          />
          <MoneyField
            label="Pending approval"
            value={formatMoneyMinor(
              paymentContext.pendingApprovalMinor,
              payment.currency,
            )}
          />
          <MoneyField
            label="Refundable balance"
            value={formatMoneyMinor(
              paymentContext.refundableMinor,
              payment.currency,
            )}
            hi
          />
        </dl>

        <p className="label-text border-t border-t-[var(--separator-tertiary)] px-[var(--space-150)] py-[var(--space-100)]">
          Every refund raised against this payment
        </p>
        <RefundsGrid
          rows={paymentRefunds}
          linkSuffix={linkSuffix}
          hideCounterparty
        />
      </section>
    </div>
  );
}

function MoneyField({
  label,
  value,
  hi,
}: {
  label: string;
  value: string;
  hi?: boolean;
}) {
  return (
    <div className="flex flex-col gap-[var(--space-25)]">
      <dt className="notation text-content-secondary">{label}</dt>
      <dd
        className={`numeric text-left ${hi ? "font-semibold text-content-primary" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}

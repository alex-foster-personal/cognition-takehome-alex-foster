// In-flight refunds. Shared DataGrid in `grid` mode - the same table the queue
// and the audit log use, unmodified, which is the whole argument for having
// frozen it: the second app's list view cost a column definition, not a table.
//
// Columns: Refund | Counterparty | Reason | Amount | Maker -> checker | State
// | Raised (UTC). "Maker -> checker" is one column rather than two because
// dual control is one fact about a row, and splitting it lets a reader skim
// past the half that matters. The Refund id is the row's link to its detail
// page; `linkSuffix` carries the active queue so the back link can return to
// it.
//
// The footer restates the listed rows as aggregates - count, per-currency
// gross, rejected, awaiting - computed here from `rows` so the line can never
// disagree with the table above it.

import Link from "next/link";

import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import { formatDateTime, formatRole, instantTitle } from "@/lib/display";
import {
  REFUND_REASON_DISPLAY,
  REFUND_STATE_EXPLANATION,
  formatMoneyMinor,
  formatRefundState,
  refundStateTone,
  type RefundView,
} from "@/lib/refunds-types";

const AUTO_APPROVED_NOTE =
  "At or below the checker threshold, so it was approved on the spot with no checker.";

function buildColumns(
  linkSuffix: string,
  hideCounterparty: boolean,
): readonly DataGridColumn<RefundView>[] {
  const counterparty: DataGridColumn<RefundView> = {
    key: "counterparty",
    header: "Counterparty",
    render: (row) => (
      <span title={`${row.payment.id} / ${row.payment.method}`}>
        {row.payment.customerName}
      </span>
    ),
  };
  return [
    {
      key: "id",
      header: "Refund",
      width: hideCounterparty ? undefined : "140px",
      render: (row) => (
        <Link
          className="font-mono text-content-accent"
          href={`/refunds/${row.refund.id}${linkSuffix}`}
        >
          {row.refund.id}
        </Link>
      ),
    },
    ...(hideCounterparty ? [] : [counterparty]),
    {
      key: "reason",
      header: "Reason",
      width: "150px",
      render: (row) => (
        <span title={row.refund.note}>
          {REFUND_REASON_DISPLAY[row.refund.reasonCode].label}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      width: "130px",
      align: "right",
      render: (row) =>
        formatMoneyMinor(row.refund.amountMinor, row.payment.currency),
    },
    {
      key: "control",
      header: "Maker / checker",
      width: "210px",
      render: (row) => (
        <span
          className="font-mono"
          title={`Raised by ${formatRole(row.refund.makerRole)}`}
        >
          {row.refund.makerUserId}
          <span className="text-content-secondary">
            {" -> "}
            {row.refund.checkerUserId ?? "auto"}
          </span>
        </span>
      ),
    },
    {
      key: "state",
      header: "State",
      width: "150px",
      render: (row) => (
        <Badge
          tone={refundStateTone(row.refund.state)}
          title={
            row.refund.state === "approved" && row.refund.checkerUserId === null
              ? AUTO_APPROVED_NOTE
              : REFUND_STATE_EXPLANATION[row.refund.state]
          }
        >
          {formatRefundState(row.refund.state)}
        </Badge>
      ),
    },
    {
      key: "when",
      header: "Raised (UTC)",
      width: "160px",
      render: (row) => (
        <span className="font-mono" title={instantTitle(row.refund.createdAt)}>
          {formatDateTime(row.refund.createdAt)}
        </span>
      ),
    },
  ];
}

/** `412,880.15 GBP + 1,204.00 EUR`: per-currency totals, currencies in
 * alphabetical order so the line is deterministic. `0` when nothing listed. */
function formatGross(rows: readonly RefundView[]): string {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const currency = row.payment.currency;
    totals.set(currency, (totals.get(currency) ?? 0) + row.refund.amountMinor);
  }
  const parts = [...totals.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([currency, minor]) => formatMoneyMinor(minor, currency));
  return parts.length > 0 ? parts.join(" + ") : "0";
}

export interface RefundsGridProps {
  rows: readonly RefundView[];
  /** Query/hash suffix for each row's detail link, e.g. "?queue=awaiting-mine". Empty string for none. */
  linkSuffix?: string;
  /**
   * The detail page's per-payment grid sets this: every row there shares one
   * counterparty already named by the section header, and the narrower panel
   * cannot spare the column.
   */
  hideCounterparty?: boolean;
}

export function RefundsGrid({
  rows,
  linkSuffix = "",
  hideCounterparty = false,
}: RefundsGridProps) {
  const rejected = rows.filter((row) => row.refund.state === "rejected").length;
  const awaiting = rows.filter(
    (row) => row.refund.state === "awaiting_checker",
  ).length;

  return (
    <div>
      <DataGrid
        columns={buildColumns(linkSuffix, hideCounterparty)}
        rows={rows}
        rowKey={(row) => row.refund.id}
        rowTone={(row) =>
          row.refund.state === "awaiting_checker" ? "warning" : null
        }
        emptyMessage="No refunds match this queue today."
      />
      <p className="label-text border-t border-t-[var(--separator-secondary)] px-[var(--space-150)] py-[var(--space-100)] font-normal">
        {rows.length} refunds / gross {formatGross(rows)} / {rejected} rejected
        / {awaiting} awaiting
      </p>
    </div>
  );
}

// Recent refunds. Shared DataGrid in `grid` mode - the same table the queue
// and the audit log use, unmodified, which is the whole argument for having
// frozen it: the second app's list view cost a column definition, not a table.
//
// Columns: Refund | Payment | Amount | Reason | Maker -> checker | State | When.
// "Maker -> checker" is one column rather than two because dual control is one
// fact about a row, and splitting it lets a reader skim past the half that
// matters.

import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import { formatDateTime, formatRole, instantTitle } from "@/lib/display";
import {
  REFUND_REASON_LABELS,
  REFUND_STATE_EXPLANATION,
  formatMoneyMinor,
  formatRefundState,
  refundStateTone,
  type RefundView,
} from "@/lib/refunds-types";

const AUTO_APPROVED_NOTE =
  "At or below the checker threshold, so it was approved on the spot with no checker.";

const columns: readonly DataGridColumn<RefundView>[] = [
  {
    key: "id",
    header: "Refund",
    width: "140px",
    render: (row) => <span className="font-mono">{row.refund.id}</span>,
  },
  {
    key: "payment",
    header: "Payment",
    width: "190px",
    render: (row) => (
      <span
        title={`${row.payment.customerName} · settled by ${row.payment.method}`}
      >
        <span className="font-mono">{row.payment.id}</span>{" "}
        <span className="text-content-secondary">
          {row.payment.customerName}
        </span>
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
    key: "reason",
    header: "Reason",
    width: "150px",
    render: (row) => (
      <span title={row.refund.note}>
        {REFUND_REASON_LABELS[row.refund.reasonCode]}
      </span>
    ),
  },
  {
    key: "control",
    header: "Maker -> checker",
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

export function RefundsGrid({ rows }: { rows: readonly RefundView[] }) {
  return (
    <DataGrid
      columns={columns}
      rows={rows}
      rowKey={(row) => row.refund.id}
      rowTone={(row) =>
        row.refund.state === "awaiting_checker" ? "warning" : null
      }
      emptyMessage="No refunds have been raised."
    />
  );
}

// The audit grid. Shared DataGrid in `grid` mode: 36px rows, monospaced ids
// and timestamps, one line per event with ellipsis truncation on the detail
// column. Rows are rendered in the order the seam returns them (ascending by
// `createdAt`, criterion 10); this component never re-sorts or filters.
//
// The sort claim rides in the grid's own caption slot rather than in page
// prose, so the statement and the rows it describes cannot drift apart.

import Link from "next/link";
import type { AuditEvent } from "@/contracts/types";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import { formatEventType, formatTimestamp } from "@/lib/display";

const columns: readonly DataGridColumn<AuditEvent>[] = [
  {
    key: "createdAt",
    header: "Timestamp",
    width: "180px",
    render: (event) => <span className="font-mono">{formatTimestamp(event.createdAt)}</span>,
  },
  {
    key: "caseId",
    header: "Case",
    width: "200px",
    render: (event) => (
      // Reading the log and opening the case is the next move; linking saves
      // retyping an id. `/case/[id]` is the frozen route (contracts/CONTRACT.md).
      <Link href={`/case/${event.caseId}`} className="font-mono">
        {event.caseId}
      </Link>
    ),
  },
  {
    key: "actorUserId",
    header: "Actor",
    width: "150px",
    render: (event) => <span className="font-mono">{event.actorUserId}</span>,
  },
  {
    key: "detail",
    header: "Event",
    // Activity kind is a quiet grey label prefixing the sentence, not a tinted
    // badge on every row: with `decision_made` on most rows a badge column
    // reads as decoration and outshouts the detail it labels.
    render: (event) => (
      <>
        <span className="notation text-content-secondary">{formatEventType(event.eventType)}</span>
        <span className="text-content-secondary"> · </span>
        {event.detail}
      </>
    ),
  },
];

export function AuditGrid({
  events,
  page,
  pageCount,
}: {
  events: readonly AuditEvent[];
  page: number;
  pageCount: number;
}) {
  return (
    <DataGrid
      variant="grid"
      columns={columns}
      rows={events}
      rowKey={(event) => event.id}
      emptyMessage="No audit events match this filter."
      caption={
        pageCount > 1
          ? `Oldest first by event time (UTC). Page ${page} of ${pageCount}; page 1 is the most recent events.`
          : "Oldest first by event time (UTC)."
      }
    />
  );
}

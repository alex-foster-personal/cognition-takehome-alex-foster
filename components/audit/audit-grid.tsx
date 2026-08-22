// The audit grid. Shared DataGrid in `grid` mode: 36px rows, monospaced ids
// and timestamps, one line per event with ellipsis truncation on the detail
// column. Rows are rendered in the order the caller passes them (the page
// paginates newest-first); this component never re-sorts or filters.
//
// Columns follow the reference build: When (UTC) | User | Role | Case |
// Activity. Role is a quiet eyebrow, the case id is the link (reading the log
// and opening the case is the next move), and the activity kind is a grey
// label prefixing the detail sentence rather than a tinted badge on every row.

import Link from "next/link";
import type { AuditEvent } from "@/contracts/types";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import {
  EVENT_TYPE_EXPLANATION,
  formatDateTime,
  formatEventType,
  formatRole,
  instantTitle,
} from "@/lib/display";

const columns: readonly DataGridColumn<AuditEvent>[] = [
  {
    key: "createdAt",
    header: "When (UTC)",
    width: "160px",
    render: (event) => (
      // The grid truncates long values; the title carries the exact instant
      // one hover away, per the instantTitle convention.
      <span className="font-mono" title={instantTitle(event.createdAt)}>
        {formatDateTime(event.createdAt)}
      </span>
    ),
  },
  {
    key: "actorUserId",
    header: "User",
    width: "130px",
    render: (event) => <span className="font-mono">{event.actorUserId}</span>,
  },
  {
    key: "actorRole",
    header: "Role",
    width: "100px",
    render: (event) => (
      <span className="notation text-content-secondary">
        {formatRole(event.actorRole)}
      </span>
    ),
  },
  {
    key: "caseId",
    header: "Case",
    width: "180px",
    render: (event) => (
      // `/case/[id]` is the frozen route (contracts/CONTRACT.md).
      <Link href={`/case/${event.caseId}`} className="font-mono">
        {event.caseId}
      </Link>
    ),
  },
  {
    key: "detail",
    header: "Activity",
    render: (event) => (
      <span title={event.detail}>
        <span
          className="notation mr-[var(--space-100)] text-content-secondary"
          title={EVENT_TYPE_EXPLANATION[event.eventType]}
        >
          {formatEventType(event.eventType)}
        </span>
        {event.detail}
      </span>
    ),
  },
];

export function AuditGrid({ events }: { events: readonly AuditEvent[] }) {
  return (
    <DataGrid
      variant="grid"
      columns={columns}
      rows={events}
      rowKey={(event) => event.id}
      emptyMessage="No audit events match this user."
    />
  );
}

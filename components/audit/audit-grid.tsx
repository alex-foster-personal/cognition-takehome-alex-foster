// The audit grid. Shared DataGrid in `grid` mode: 36px rows, monospaced ids
// and timestamps, one line per event with ellipsis truncation on the detail
// column. Rows are rendered in the order the seam returns them (ascending by
// `createdAt`, criterion 10); this component never re-sorts or filters.

import type { AuditEvent } from "@/contracts/types";
import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import { formatEventType, formatTimestamp, type Tone } from "@/lib/display";

const EVENT_TONES: Record<AuditEvent["eventType"], Tone> = {
  decision_made: "info",
  case_assigned: "neutral",
  case_viewed: "neutral",
  role_switched: "neutral",
};

const columns: readonly DataGridColumn<AuditEvent>[] = [
  {
    key: "createdAt",
    header: "Timestamp",
    width: "180px",
    render: (event) => <span className="font-mono">{formatTimestamp(event.createdAt)}</span>,
  },
  {
    key: "eventType",
    header: "Event",
    width: "140px",
    render: (event) => (
      <Badge tone={EVENT_TONES[event.eventType]}>{formatEventType(event.eventType)}</Badge>
    ),
  },
  {
    key: "caseId",
    header: "Case",
    width: "200px",
    render: (event) => <span className="font-mono">{event.caseId}</span>,
  },
  {
    key: "actorUserId",
    header: "Actor",
    width: "150px",
    render: (event) => <span className="font-mono">{event.actorUserId}</span>,
  },
  {
    key: "detail",
    header: "Detail",
    render: (event) => event.detail,
  },
];

export function AuditGrid({ events }: { events: readonly AuditEvent[] }) {
  return (
    <DataGrid
      variant="grid"
      columns={columns}
      rows={events}
      rowKey={(event) => event.id}
      emptyMessage="No audit events match this filter."
    />
  );
}

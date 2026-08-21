import type { AuditEvent } from "@/contracts/types";
import { DataGrid } from "@/components/data-grid";
import { formatEventType, formatRole, formatTimestamp } from "@/lib/display";

// Record mode, so a reason wraps instead of truncating: the audit trail is the
// full decision history for this case and nothing in it may be hidden.

export function AuditTrail({ events }: { events: readonly AuditEvent[] }) {
  return (
    <DataGrid<AuditEvent>
      variant="record"
      rows={events}
      rowKey={(event) => event.id}
      emptyMessage="No audit events recorded for this case."
      columns={[
        {
          key: "createdAt",
          header: "When",
          width: "150px",
          render: (event) => <span className="font-mono">{formatTimestamp(event.createdAt)}</span>,
        },
        {
          key: "eventType",
          header: "Event",
          width: "120px",
          render: (event) => formatEventType(event.eventType),
        },
        {
          key: "actor",
          header: "Actor",
          width: "160px",
          render: (event) => (
            <>
              <span className="font-mono">{event.actorUserId}</span>
              <span className="text-content-secondary"> · {formatRole(event.actorRole)}</span>
            </>
          ),
        },
        { key: "detail", header: "Detail", render: (event) => event.detail },
      ]}
    />
  );
}

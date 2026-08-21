import Link from "next/link";
import type { KycCase } from "@/contracts/types";
import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import type { CaseSortField } from "@/lib/data";
import {
  formatAssignee,
  formatRisk,
  formatStatus,
  formatTimestamp,
  isStale,
  riskTone,
  statusTone,
  type Tone,
} from "@/lib/display";
import { queueHref, type QueueQuery } from "./query";

// The queue grid. Sorting is a link per sortable header, so a sorted view is a
// URL somebody can paste into a ticket; nothing here is client state.

interface QueueTableProps {
  rows: readonly KycCase[];
  query: QueueQuery;
  /** User id to display name, so the grid shows people rather than ids. */
  userNames: ReadonlyMap<string, string>;
  now: Date;
  emptyMessage: React.ReactNode;
}

function SortHeader({
  label,
  field,
  query,
}: {
  label: string;
  field: CaseSortField;
  query: QueueQuery;
}) {
  const active = query.sort.field === field;
  const direction = active && query.sort.direction === "asc" ? "desc" : "asc";
  const marker = active ? (query.sort.direction === "asc" ? "\u2191" : "\u2193") : "";
  return (
    <Link
      href={queueHref(query, { sort: { field, direction }, page: 1 })}
      aria-sort={active ? (query.sort.direction === "asc" ? "ascending" : "descending") : "none"}
      className="label-text no-underline hover:text-content-accent"
    >
      {label}
      {marker ? <span aria-hidden="true"> {marker}</span> : null}
      {active ? (
        <span className="sr-only">
          {query.sort.direction === "asc" ? " (sorted ascending)" : " (sorted descending)"}
        </span>
      ) : null}
    </Link>
  );
}

export function QueueTable({ rows, query, userNames, now, emptyMessage }: QueueTableProps) {
  const columns: readonly DataGridColumn<KycCase>[] = [
    {
      key: "id",
      header: <SortHeader label="Case" field="id" query={query} />,
      width: "200px",
      render: (row) => (
        <Link href={`/case/${row.id}`} className="font-mono">
          {row.id}
        </Link>
      ),
    },
    {
      key: "status",
      header: <SortHeader label="Status" field="status" query={query} />,
      width: "120px",
      render: (row) => <Badge tone={statusTone(row.status)}>{formatStatus(row.status)}</Badge>,
    },
    {
      key: "risk",
      header: <SortHeader label="Risk" field="riskLevel" query={query} />,
      width: "100px",
      render: (row) => <Badge tone={riskTone(row.riskLevel)}>{formatRisk(row.riskLevel)}</Badge>,
    },
    {
      key: "assignee",
      header: "Assignee",
      width: "160px",
      render: (row) =>
        row.assignedTo === null ? (
          <span className="text-content-secondary">{formatAssignee(null)}</span>
        ) : (
          (userNames.get(row.assignedTo) ?? row.assignedTo)
        ),
    },
    {
      key: "documents",
      header: "Docs",
      width: "70px",
      align: "right",
      render: (row) => row.documentCount,
    },
    {
      key: "createdAt",
      header: <SortHeader label="Created" field="createdAt" query={query} />,
      width: "170px",
      align: "right",
      render: (row) => formatTimestamp(row.createdAt),
    },
    {
      key: "updatedAt",
      header: <SortHeader label="Updated" field="updatedAt" query={query} />,
      width: "170px",
      align: "right",
      render: (row) => formatTimestamp(row.updatedAt),
    },
    {
      key: "slaDueAt",
      header: <SortHeader label="SLA due" field="slaDueAt" query={query} />,
      width: "190px",
      align: "right",
      render: (row) =>
        isStale(row, now) ? (
          <span className="text-content-attention">{formatTimestamp(row.slaDueAt)}</span>
        ) : (
          formatTimestamp(row.slaDueAt)
        ),
    },
  ];

  // Only live high-risk work is tinted. A decided case is not a call to
  // action, and tinting every tier turns the grid into a colour chart.
  const rowTone = (row: KycCase): Tone | null =>
    row.riskLevel === "high" && (row.status === "open" || row.status === "in_review")
      ? "negative"
      : null;

  return (
    <DataGrid
      variant="grid"
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      rowTone={rowTone}
      emptyMessage={emptyMessage}
    />
  );
}

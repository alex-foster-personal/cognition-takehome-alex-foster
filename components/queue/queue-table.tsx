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
  riskTone,
  statusTone,
  type Tone,
} from "@/lib/display";
import { caseAge } from "./age";
import { queueHref, type QueueQuery } from "./query";

// The queue grid. Sorting is a link per sortable header, so a sorted view is a
// URL somebody can paste into a ticket; nothing here is client state.
//
// Column order follows how a case is triaged: which case, who it is about,
// where it stands, how risky, whose it is, and how late. The applicant is the
// widest column because a name is the one value an analyst reads to recognise
// work - and the one the search box promises to match.

interface QueueTableProps {
  rows: readonly KycCase[];
  query: QueueQuery;
  /** User id to display name, so the grid shows people rather than ids. */
  userNames: ReadonlyMap<string, string>;
  /** Applicant id to full name, for the rows on this page. */
  applicantNames: ReadonlyMap<string, string>;
  now: Date;
  emptyMessage: React.ReactNode;
}

// Headers are the eyebrow register - uppercase, tracked, secondary ink - so
// the data is the only thing in the grid competing for attention.
const HEADER = "notation text-content-secondary no-underline";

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
      className={`${HEADER} hover:text-content-accent`}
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

function PlainHeader({ label }: { label: string }) {
  return <span className={HEADER}>{label}</span>;
}

export function QueueTable({
  rows,
  query,
  userNames,
  applicantNames,
  now,
  emptyMessage,
}: QueueTableProps) {
  const columns: readonly DataGridColumn<KycCase>[] = [
    {
      key: "id",
      header: <SortHeader label="Case" field="id" query={query} />,
      width: "170px",
      // Ids are ink, not links: forty saturated blue strings per screen is a
      // page of links with a grid behind it. The applicant name navigates.
      render: (row) => <span className="numeric text-left">{row.id}</span>,
    },
    {
      key: "applicant",
      header: <PlainHeader label="Applicant" />,
      render: (row) => (
        <Link
          href={`/case/${row.id}`}
          className="text-content-primary no-underline hover:text-content-accent hover:underline"
        >
          {applicantNames.get(row.applicantId) ?? row.applicantId}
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
      header: <PlainHeader label="Assignee" />,
      width: "150px",
      render: (row) =>
        row.assignedTo === null ? (
          <span className="text-content-secondary">{formatAssignee(null)}</span>
        ) : (
          (userNames.get(row.assignedTo) ?? row.assignedTo)
        ),
    },
    {
      key: "documents",
      header: <PlainHeader label="Docs" />,
      width: "60px",
      align: "right",
      render: (row) => row.documentCount,
    },
    {
      key: "slaDueAt",
      header: <SortHeader label="Age" field="slaDueAt" query={query} />,
      width: "150px",
      align: "right",
      render: (row) => {
        const age = caseAge(row, now);
        return (
          <span
            title={formatTimestamp(age.iso)}
            className={
              age.urgency === "overdue"
                ? "font-semibold text-content-attention"
                : age.urgency === "settled"
                  ? "text-content-secondary"
                  : undefined
            }
          >
            {age.label}
          </span>
        );
      },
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

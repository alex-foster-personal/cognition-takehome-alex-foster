import Link from "next/link";
import type { KycCase } from "@/contracts/types";
import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import {
  formatAge,
  formatCount,
  formatDate,
  formatRisk,
  formatStatus,
  instantTitle,
  isStale,
  RISK_EXPLANATION,
  riskTone,
  SLA_DAYS,
  SLA_EXPLANATION,
  STATUS_EXPLANATION,
  statusTone,
  type Tone,
} from "@/lib/display";
import { QueueRow } from "./queue-row";
import { queueHref, type QueueQuery, type SortField } from "./query";

// The queue grid. Sorting is a link per header, so a sorted view is a URL
// somebody can paste into a ticket; nothing here is client state. Every row
// is one click into its case file (a plain left click anywhere on the row
// navigates; the applicant name stays a real anchor for keyboard and
// new-tab use), and hovering a row for 400ms opens the triage preview.

interface QueueTableProps {
  rows: readonly KycCase[];
  query: QueueQuery;
  /** Applicant id to full name, for the rows on this page. */
  applicantNames: ReadonlyMap<string, string>;
  /** Pre-rendered "Decision made · 2d ago · analyst-1" line per case id. */
  lastEventLines: ReadonlyMap<string, string | null>;
  now: Date;
}

// Headers are the eyebrow register - uppercase, tracked, secondary ink - so
// the data is the only thing in the grid competing for attention.
const HEADER = "notation text-content-secondary no-underline";

/**
 * First-time-viewer hover copy per column. "Sort by X" alone would waste the
 * hover; the sort affordance is already the caret.
 */
const COLUMN_TITLE: Record<SortField, string> = {
  case: "Case id, assigned at intake. Click to sort.",
  applicant: "The person or entity under review. Click to sort.",
  docs: "Documents on file for the case - metadata only in this environment; contents live in VAULTHOUSE. Click to sort.",
  status:
    "Where the case sits in the review lifecycle. Hover a badge for what each state means. Click to sort.",
  risk: "Seeded three-level client risk rating (low / medium / high) driving due-diligence depth. Hover a badge for the scale. Click to sort.",
  age: `Days since the case was opened. The review SLA is ${SLA_DAYS} days; a red SLA marker means it has passed. Click to sort.`,
  assignee:
    "The analyst or supervisor who owns the case, or unassigned. Click to sort.",
};

function SortHeader({
  label,
  field,
  query,
  align,
}: {
  label: string;
  field: SortField;
  query: QueueQuery;
  align?: "right";
}) {
  const active = query.sort.field === field;
  // Clicking the active column flips direction; clicking a new one starts
  // ascending. Paging resets, because page 4 of the old order is meaningless
  // in the new one.
  const direction = active && query.sort.direction === "asc" ? "desc" : "asc";
  return (
    <Link
      href={queueHref(query, { sort: { field, direction }, page: 1 })}
      title={COLUMN_TITLE[field]}
      aria-sort={
        active
          ? query.sort.direction === "asc"
            ? "ascending"
            : "descending"
          : "none"
      }
      className={`${HEADER} flex items-center gap-[var(--space-50)] transition-colors hover:text-content-primary ${
        align === "right" ? "justify-end" : ""
      } ${active ? "text-[var(--content-accent)]" : ""}`}
    >
      {label}
      {/* Drawn caret, same stroke as every other caret in the app - a unicode
          arrow would be one glyph standing in for the icon system. */}
      <svg
        viewBox="0 0 10 6"
        aria-hidden="true"
        className={`h-1.5 w-2.5 shrink-0 ${active ? "" : "opacity-0"} ${
          active && query.sort.direction === "asc" ? "rotate-180" : ""
        }`}
      >
        <polyline
          points="1,1 5,5 9,1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </svg>
      {active ? (
        <span className="sr-only">
          {query.sort.direction === "asc"
            ? " (sorted ascending)"
            : " (sorted descending)"}
        </span>
      ) : null}
    </Link>
  );
}

export function QueueTable({
  rows,
  query,
  applicantNames,
  lastEventLines,
  now,
}: QueueTableProps) {
  const columns: readonly DataGridColumn<KycCase>[] = [
    {
      key: "case",
      header: <SortHeader label="Case" field="case" query={query} />,
      width: "120px",
      render: (row) => <span className="numeric">{row.id}</span>,
    },
    {
      key: "applicant",
      header: <SortHeader label="Applicant" field="applicant" query={query} />,
      render: (row) => {
        const name = applicantNames.get(row.applicantId) ?? row.applicantId;
        return (
          <Link
            href={`/case/${row.id}`}
            title={name}
            className="text-content-primary no-underline hover:text-content-accent hover:underline"
          >
            {name}
          </Link>
        );
      },
    },
    {
      key: "docs",
      header: (
        <SortHeader
          label="Documents"
          field="docs"
          query={query}
          align="right"
        />
      ),
      width: "96px",
      align: "right",
      render: (row) => formatCount(row.documentCount),
    },
    {
      key: "status",
      header: <SortHeader label="Status" field="status" query={query} />,
      width: "112px",
      render: (row) => (
        <Badge
          tone={statusTone(row.status)}
          title={STATUS_EXPLANATION[row.status]}
        >
          {formatStatus(row.status)}
        </Badge>
      ),
    },
    {
      key: "risk",
      header: <SortHeader label="Risk" field="risk" query={query} />,
      width: "96px",
      render: (row) => (
        <Badge
          tone={riskTone(row.riskLevel)}
          title={RISK_EXPLANATION[row.riskLevel]}
        >
          {formatRisk(row.riskLevel)}
        </Badge>
      ),
    },
    {
      key: "age",
      header: (
        <SortHeader label="Age" field="age" query={query} align="right" />
      ),
      width: "104px",
      align: "right",
      // The SLA marker sits BEFORE the age so the right-aligned ages stay
      // flush down the column - a trailing marker pushed every stale row's
      // number out of line with its neighbours.
      render: (row) => (
        <span className="numeric">
          {isStale(row, now) ? (
            <span
              className="mr-1 font-semibold text-[var(--content-attention)]"
              title={`${SLA_EXPLANATION} This case was due ${formatDate(row.slaDueAt)}.`}
            >
              Overdue
            </span>
          ) : null}
          <span title={`Opened ${instantTitle(row.createdAt)}`}>
            {formatAge(row.createdAt, now)}
          </span>
        </span>
      ),
    },
    {
      key: "assignee",
      header: <SortHeader label="Assignee" field="assignee" query={query} />,
      width: "120px",
      // Raw user ids, mono and secondary: the id is what the assignee
      // dropdown offers and what the audit log records, so the column and
      // the controls speak one identifier.
      render: (row) => (
        <span
          className="numeric text-content-secondary"
          title={row.assignedTo ?? undefined}
        >
          {row.assignedTo ?? "Unassigned"}
        </span>
      ),
    },
  ];

  // Only live high-risk work is tinted. A decided case is not a call to
  // action, and tinting every tier turns the grid into a colour chart.
  // "Live" includes escalated: an escalation is still awaiting a decision.
  const rowTone = (row: KycCase): Tone | null =>
    row.riskLevel === "high" &&
    (row.status === "open" ||
      row.status === "in_review" ||
      row.status === "escalated")
      ? "negative"
      : null;

  return (
    <DataGrid
      variant="grid"
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      rowTone={rowTone}
      emptyMessage={
        <span className="block py-[var(--space-400)] text-center">
          No cases match this filter.{" "}
          <Link
            href="/queue"
            className="text-[var(--content-accent)] underline underline-offset-2"
          >
            Clear filters
          </Link>
        </span>
      }
      renderRow={(row, cells, className) => {
        const stale = isStale(row, now);
        return (
          <QueueRow
            href={`/case/${row.id}`}
            className={className}
            preview={{
              caseId: row.id,
              applicantName:
                applicantNames.get(row.applicantId) ?? row.applicantId,
              status: row.status,
              riskLevel: row.riskLevel,
              slaLine: stale
                ? `Breached - was due ${formatDate(row.slaDueAt)}`
                : `Due ${formatDate(row.slaDueAt)}`,
              slaBreached: stale,
              lastEventLine: lastEventLines.get(row.id) ?? null,
              documentCount: row.documentCount,
              assignedTo: row.assignedTo,
            }}
          >
            {cells}
          </QueueRow>
        );
      }}
    />
  );
}

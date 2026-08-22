import Link from "next/link";
import type { KycCase } from "@/contracts/types";
import { FilterPanel } from "@/components/queue/filter-panel";
import { QueuePagination } from "@/components/queue/pagination";
import { pastSlaHref, QueuePresets } from "@/components/queue/presets";
import { QueueActions } from "@/components/queue/queue-actions";
import { QueueTable } from "@/components/queue/queue-table";
import {
  PAGE_SIZE,
  parseQueueQuery,
  queueHref,
  toCaseFilters,
  UNASSIGNED,
  type RawSearchParams,
} from "@/components/queue/query";
import { getApplicantContext, listCases, listUsers } from "@/lib/data";
import { isStale } from "@/lib/display";

// /queue - the work queue.
//
// Every control is a URL parameter read on the server: filters and sort go
// into `listCases` itself (contracts/ui.contract.md §6), and the two
// predicates the frozen filter shape cannot express - "past SLA" and "assigned
// to nobody" - are applied here over the COMPLETE result, never over a page
// slice. Pagination then slices that complete result and shows the range and
// the total, so nothing is silently truncated (CONTRACT.md criterion 6).

export const dynamic = "force-dynamic";

const SORT_LABELS: Record<string, string> = {
  id: "case id",
  status: "status",
  riskLevel: "risk",
  createdAt: "created",
  updatedAt: "last updated",
  slaDueAt: "SLA due",
};

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const query = parseQueueQuery(await searchParams);
  const now = new Date();

  const [matching, everyCase, users] = await Promise.all([
    listCases(toCaseFilters(query), query.sort),
    listCases({}),
    listUsers(),
  ]);

  const filtered = matching.filter((kycCase: KycCase) => {
    if (query.pastSla && !isStale(kycCase, now)) return false;
    if (query.assignee === UNASSIGNED && kycCase.assignedTo !== null)
      return false;
    return true;
  });

  const total = filtered.length;
  const grandTotal = everyCase.length;
  const pastSlaTotal = everyCase.filter((kycCase) =>
    isStale(kycCase, now),
  ).length;

  const pageCount = Math.ceil(total / PAGE_SIZE);
  const page = pageCount === 0 ? 1 : Math.min(query.page, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const rows = filtered.slice(start, start + PAGE_SIZE);

  // Applicant names for the rows on screen only. The frozen read seam resolves
  // applicants one at a time, so this is one call per distinct applicant on the
  // page - bounded by PAGE_SIZE, and cheap against the in-memory fixture.
  // TODO S2a: once `listCases` is SQL-backed this wants a batch lookup (or the
  // name joined into the row) rather than N round trips.
  const applicantIds = [...new Set(rows.map((row) => row.applicantId))];
  const applicants = await Promise.all(
    applicantIds.map((id) => getApplicantContext(id)),
  );
  const applicantNames = new Map(
    applicantIds.map((id, index) => [
      id,
      applicants[index].applicant?.fullName ?? id,
    ]),
  );

  const userNames = new Map(users.map((user) => [user.id, user.name]));
  // Derived from the QUERY, not from a count comparison: a filter that
  // happens to match every row is still a filtered view and must offer Clear.
  const isFiltered =
    query.status.length > 0 ||
    query.riskLevel.length > 0 ||
    query.assignee !== null ||
    query.query !== "" ||
    query.pastSla;
  const clearedHref = queueHref(query, {
    status: [],
    riskLevel: [],
    assignee: null,
    query: "",
    pastSla: false,
    page: 1,
  });

  return (
    // The shell owns the single <main> landmark, so this page contributes a
    // plain wrapper rather than nesting a second one.
    //
    // The page reads top to bottom as one composition: what this screen is and
    // what is on fire, then the controls that narrow it, then the count of what
    // survived, then the grid. One gutter, one rhythm.
    <div className="mx-auto w-full max-w-[1180px] flex flex-col gap-[var(--space-300)] p-[var(--space-300)]">
      <header className="flex items-start justify-between gap-[var(--space-300)] border-b border-b-[var(--separator-secondary)] pb-[var(--space-200)]">
        <div>
          <h1>Case queue</h1>
          <p className="label-text mt-[var(--space-50)] font-normal">
            Cases awaiting review across the book. Decisions are logged and
            irreversible.
          </p>
        </div>
        <div className="flex items-start gap-[var(--space-300)]">
          {/* The urgency anchor: the one number that decides what to work
              next, and a link straight into the view that lists it. */}
          <Link
            href={pastSlaHref(query)}
            className="flex flex-col items-end no-underline"
            aria-label={`${pastSlaTotal} cases past SLA`}
          >
            <span className="numeric text-[24px] leading-none text-content-attention">
              {pastSlaTotal}
            </span>
            <span className="notation mt-[var(--space-50)] text-content-secondary">
              Past SLA
            </span>
          </Link>
          <QueueActions />
        </div>
      </header>

      <div className="flex flex-col gap-[var(--space-100)]">
        <QueuePresets query={query} />
        <FilterPanel query={query} users={users} />
      </div>

      <div className="flex flex-col gap-[var(--space-100)]">
        {/* The count sits directly above the grid it describes, and always
            states the full population, so a filtered view can never read as
            though the book shrank. */}
        <p className="label-text">
          <span className="numeric">{total}</span> of{" "}
          <span className="numeric">{grandTotal}</span> cases
          {isFiltered ? (
            <>
              {" · filtered · "}
              <Link href={clearedHref}>Clear</Link>
            </>
          ) : null}
          {" · sorted by "}
          {SORT_LABELS[query.sort.field] ?? query.sort.field}{" "}
          {query.sort.direction === "asc" ? "ascending" : "descending"}
        </p>

        <section className="border border-[var(--separator-secondary)] bg-surface-primary">
          <QueueTable
            rows={rows}
            query={query}
            userNames={userNames}
            applicantNames={applicantNames}
            now={now}
            emptyMessage={
              <span className="flex flex-col items-start gap-[var(--space-50)] py-[var(--space-200)]">
                <span className="text-content-primary">
                  No cases match these filters.
                </span>
                <span>
                  All <span className="numeric">{grandTotal}</span> cases are
                  still here. <Link href={clearedHref}>Clear filters</Link> to
                  see them.
                </span>
              </span>
            }
          />
          <QueuePagination
            query={query}
            page={page}
            from={total === 0 ? 0 : start + 1}
            to={start + rows.length}
            total={total}
            pageCount={pageCount}
          />
        </section>
      </div>
    </div>
  );
}

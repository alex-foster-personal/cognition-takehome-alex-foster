import Link from "next/link";
import type { AuditEvent, KycCase } from "@/contracts/types";
import { resolveActor } from "@/app/case/_lib/identity";
import { FilterPanel } from "@/components/queue/filter-panel";
import { QueuePagination } from "@/components/queue/pagination";
import { QueueQuickViews } from "@/components/queue/presets";
import { QueueActions } from "@/components/queue/queue-actions";
import { QueueTable } from "@/components/queue/queue-table";
import {
  PAGE_SIZE,
  parseQueueQuery,
  toCaseFilters,
  toCaseSort,
  type RawSearchParams,
} from "@/components/queue/query";
import {
  getApplicantContext,
  listAuditEvents,
  listCases,
  listUsers,
} from "@/lib/data";
import {
  formatCount,
  formatEventType,
  formatRelative,
  isStale,
  SLA_EXPLANATION,
} from "@/lib/display";

// /queue - the work queue.
//
// Every control is a URL parameter read on the server: filters and the four
// seam-expressible sorts go into `listCases` itself (contracts/ui.contract.md
// section 6), while the two predicates the frozen filter shape cannot express
// - "overdue" and "assigned to nobody" - plus the three presentation-layer
// sorts are applied here over the COMPLETE result, never over a page slice.
// Pagination then slices that complete result and shows the range and the
// total, so nothing is silently truncated (CONTRACT.md criterion 6).

export const dynamic = "force-dynamic";

/** Applicant display names for the given rows, one lookup per distinct id. */
async function applicantNamesFor(
  rows: readonly KycCase[],
): Promise<Map<string, string>> {
  const ids = [...new Set(rows.map((row) => row.applicantId))];
  const contexts = await Promise.all(ids.map((id) => getApplicantContext(id)));
  return new Map(
    ids.map((id, index) => [id, contexts[index].applicant?.fullName ?? id]),
  );
}

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const query = parseQueueQuery(await searchParams);
  const now = new Date();
  const seamSort = toCaseSort(query.sort);

  const [cases, everyCase, users, events, actor] = await Promise.all([
    listCases(toCaseFilters(query), seamSort),
    listCases({}),
    listUsers(),
    listAuditEvents(),
    resolveActor(),
  ]);

  const grandTotal = everyCase.length;

  // Staleness is computed once, against one `now`, and reused for the
  // headline count, the Overdue view and the per-row marker - so the number
  // and the rows it links to can never disagree. The count is WITHIN the
  // current filter: it answers "how much of what I am looking at is late".
  const stale = (kycCase: KycCase) => isStale(kycCase, now);
  const staleCount = cases.filter(stale).length;

  const viewed =
    query.view === "sla"
      ? cases.filter(stale)
      : query.view === "unassigned"
        ? cases.filter((kycCase) => kycCase.assignedTo === null)
        : cases;

  // The three presentation-layer sorts (the seam already ordered the rest).
  // Sorting by applicant needs a name for every matched row, so that one
  // resolves names up front; the other paths only name the rows on screen.
  let sorted: KycCase[];
  let allNames: Map<string, string> | null = null;
  if (query.sort.field === "applicant") {
    allNames = await applicantNamesFor(viewed);
    const names = allNames;
    sorted = [...viewed].sort((a, b) =>
      (names.get(a.applicantId) ?? "").localeCompare(
        names.get(b.applicantId) ?? "",
      ),
    );
  } else if (query.sort.field === "docs") {
    sorted = [...viewed].sort((a, b) => a.documentCount - b.documentCount);
  } else if (query.sort.field === "assignee") {
    // Unassigned sorts last ascending, which is where an eye looks for it.
    sorted = [...viewed].sort((a, b) =>
      (a.assignedTo ?? "￿").localeCompare(b.assignedTo ?? "￿"),
    );
  } else {
    sorted = [...viewed];
  }
  if (seamSort === undefined && query.sort.direction === "desc") {
    sorted.reverse();
  }

  const matched = sorted.length;
  const pageCount = Math.max(1, Math.ceil(matched / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const rows = sorted.slice(start, start + PAGE_SIZE);

  const applicantNames = allNames ?? (await applicantNamesFor(rows));

  // Latest audit event per case, for the row hover preview. One pass over
  // the (ascending, criterion 10) audit log rather than a query per row:
  // last write wins.
  const lastEventByCase = new Map<string, AuditEvent>();
  for (const event of events) lastEventByCase.set(event.caseId, event);
  const lastEventLines = new Map<string, string | null>(
    rows.map((row) => {
      const event = lastEventByCase.get(row.id);
      return [
        row.id,
        event
          ? `${formatEventType(event.eventType)} · ${formatRelative(
              event.createdAt,
              now,
            )} · ${event.actorUserId}`
          : null,
      ];
    }),
  );

  const assignees = users.map((user) => user.id).sort();

  return (
    // The shell owns the single <main> landmark, so this page contributes a
    // plain wrapper rather than nesting a second one.
    <div className="mx-auto w-full max-w-[1180px] p-[var(--space-300)]">
      <header className="mb-[var(--space-200)] flex flex-wrap items-end justify-between gap-[var(--space-200)]">
        <div>
          <p className="notation mb-[var(--space-50)] text-content-secondary">
            Review queue
          </p>
          <h1>Case queue</h1>
          <p
            className="label-text mt-[var(--space-100)] max-w-xl font-normal"
            data-demo-note=""
          >
            Every case matching the current filter, counted in full.
          </p>
        </div>
        {/*
          The headline stat is a filter, not a dashboard tile. A prominent
          number with nowhere to click is the tell that a work tool has been
          decorated with something from a reporting deck.
        */}
        <Link
          href="/queue?view=sla"
          title={SLA_EXPLANATION}
          aria-label={`${formatCount(staleCount)} cases overdue in the current filter`}
          className="group flex flex-col items-end text-[12px] text-content-secondary no-underline transition-colors hover:text-content-primary"
        >
          <span className="numeric text-[24px] leading-none text-content-primary group-hover:text-[var(--content-accent)]">
            {formatCount(staleCount)}
          </span>
          <span className="underline underline-offset-2">Overdue</span>
        </Link>
      </header>

      {/*
        Quick views and the filter facets are one panel and one grid: both
        answer "which cases am I looking at", and two stacked cards answering
        one question spend the fold on a border and two paddings. The preset
        row is server-rendered here and slotted into the client grid as its
        first row.
      */}
      <section className="border border-[var(--separator-secondary)] bg-surface-primary p-[var(--space-200)]">
        <FilterPanel
          query={query}
          assignees={assignees}
          quickViews={
            <QueueQuickViews query={query} myUserId={actor?.userId ?? null} />
          }
        />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-[var(--space-200)] py-[var(--space-100)]">
        <p className="numeric text-[11px] text-content-secondary">
          <span className="text-[var(--content-accent)]">
            {formatCount(matched)}
          </span>{" "}
          of {formatCount(grandTotal)} cases
          {matched > PAGE_SIZE ? (
            <>
              {" · showing "}
              {formatCount(start + 1)}-
              {formatCount(Math.min(start + PAGE_SIZE, matched))}
            </>
          ) : null}
          {query.view ? (
            <>
              {" · "}
              <span className="text-content-primary">
                {query.view === "sla" ? "Overdue" : "Unassigned"}
              </span>
            </>
          ) : null}
        </p>
        <QueueActions />
      </div>

      <section className="border border-[var(--separator-secondary)] bg-surface-primary">
        <QueueTable
          rows={rows}
          query={query}
          applicantNames={applicantNames}
          lastEventLines={lastEventLines}
          now={now}
        />
      </section>

      {pageCount > 1 ? (
        <div className="mt-[var(--space-100)]">
          <QueuePagination
            query={query}
            page={page}
            from={start + 1}
            to={Math.min(start + PAGE_SIZE, matched)}
            matched={matched}
            pageCount={pageCount}
          />
        </div>
      ) : null}
    </div>
  );
}

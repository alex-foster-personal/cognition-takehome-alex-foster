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
import { listCases, listUsers } from "@/lib/data";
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
    if (query.assignee === UNASSIGNED && kycCase.assignedTo !== null) return false;
    return true;
  });

  const total = filtered.length;
  const grandTotal = everyCase.length;
  const pastSlaTotal = everyCase.filter((kycCase) => isStale(kycCase, now)).length;

  const pageCount = Math.ceil(total / PAGE_SIZE);
  const page = pageCount === 0 ? 1 : Math.min(query.page, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const rows = filtered.slice(start, start + PAGE_SIZE);

  const userNames = new Map(users.map((user) => [user.id, user.name]));
  const isFiltered = total !== grandTotal;

  return (
    <main className="flex flex-col gap-[var(--space-200)] p-[var(--space-300)]">
      <header className="flex items-end justify-between gap-[var(--space-200)]">
        <div>
          <h1>Case queue</h1>
          <p className="label-text mt-[var(--space-50)]">
            <span className="numeric">{rows.length}</span> of{" "}
            <span className="numeric">{total}</span> cases
            {isFiltered ? (
              <>
                {" "}
                · filtered from <span className="numeric">{grandTotal}</span>
              </>
            ) : null}{" "}
            ·{" "}
            <Link href={pastSlaHref(query)}>
              <span className="numeric">{pastSlaTotal}</span> past SLA
            </Link>
          </p>
        </div>
        <QueueActions />
      </header>

      <QueuePresets query={query} />

      <FilterPanel query={query} users={users} />

      <section className="border border-[var(--separator-secondary)] bg-surface-primary">
        <QueueTable
          rows={rows}
          query={query}
          userNames={userNames}
          now={now}
          emptyMessage={
            <span>
              No cases match these filters.{" "}
              <Link href={queueHref(query, { status: [], riskLevel: [], assignee: null, query: "", pastSla: false, page: 1 })}>
                Clear filters
              </Link>{" "}
              to see all <span className="numeric">{grandTotal}</span> cases.
            </span>
          }
        />
        <QueuePagination
          query={query}
          from={total === 0 ? 0 : start + 1}
          to={start + rows.length}
          total={total}
          pageCount={pageCount}
        />
      </section>
    </main>
  );
}

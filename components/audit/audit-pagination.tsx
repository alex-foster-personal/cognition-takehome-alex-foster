// Pagination over the complete result the seam returned. The page slices; the
// seam never truncates (contracts/CONTRACT.md criterion 6), so the range and
// the total are computed from the full list, not from the visible rows.
//
// The page renders newest-first, so "Previous"/"Next" are unambiguous: page 1
// is the current state of the log and Next walks back into history.

import Link from "next/link";

export interface AuditPaginationProps {
  page: number;
  pageCount: number;
  pageSize: number;
  actorUserId: string | null;
}

function href(page: number, actorUserId: string | null): string {
  const params = new URLSearchParams();
  if (actorUserId) params.set("actor", actorUserId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/audit?${query}` : "/audit";
}

export function AuditPagination({
  page,
  pageCount,
  pageSize,
  actorUserId,
}: AuditPaginationProps) {
  if (pageCount <= 1) return null;

  const linkClasses =
    "action-text border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] transition-colors hover:bg-selectable-hover";
  const disabledClasses =
    "action-text cursor-not-allowed border border-[var(--separator-tertiary)] bg-surface-secondary px-[var(--space-150)] py-[var(--space-50)] text-content-secondary";

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-[var(--space-200)] border border-separator-secondary bg-surface-primary px-[var(--space-200)] py-[var(--space-100)]"
    >
      <p className="label-text whitespace-nowrap font-normal">
        Page <span className="numeric text-content-primary">{page}</span> of{" "}
        <span className="numeric">{pageCount}</span> &middot; {pageSize} per
        page
      </p>
      <div className="flex items-center gap-[var(--space-100)]">
        {page > 1 ? (
          <Link
            href={href(page - 1, actorUserId)}
            className={linkClasses}
            rel="prev"
          >
            Previous
          </Link>
        ) : (
          <span className={disabledClasses} aria-disabled="true">
            Previous
          </span>
        )}
        {page < pageCount ? (
          <Link
            href={href(page + 1, actorUserId)}
            className={linkClasses}
            rel="next"
          >
            Next
          </Link>
        ) : (
          <span className={disabledClasses} aria-disabled="true">
            Next
          </span>
        )}
      </div>
    </nav>
  );
}

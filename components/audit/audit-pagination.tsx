// Pagination over the complete result the seam returned. The page slices; the
// seam never truncates (contracts/CONTRACT.md criterion 6), so the range and
// the total below are computed from the full list, not from the visible rows.
//
// The window walks backwards from the newest event, so page 1 is the current
// state of the log. The controls say "newer"/"older" rather than
// "previous"/"next", which would be ambiguous against an ascending sort.

import Link from "next/link";

export interface AuditPaginationProps {
  page: number;
  pageCount: number;
  actorUserId: string | null;
}

function href(page: number, actorUserId: string | null): string {
  const params = new URLSearchParams();
  if (actorUserId) params.set("actor", actorUserId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/audit?${query}` : "/audit";
}

export function AuditPagination({ page, pageCount, actorUserId }: AuditPaginationProps) {
  if (pageCount <= 1) return null;

  const linkClasses =
    "action-text border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] transition-colors hover:bg-selectable-hover";
  const disabledClasses =
    "action-text border border-[var(--separator-tertiary)] bg-surface-secondary px-[var(--space-150)] py-[var(--space-50)] text-content-secondary";

  return (
    <nav aria-label="Audit log pages" className="flex items-center gap-[var(--space-150)]">
      {page > 1 ? (
        <Link href={href(page - 1, actorUserId)} className={linkClasses} rel="prev">
          Newer
        </Link>
      ) : (
        <span className={disabledClasses} aria-disabled="true">
          Newer
        </span>
      )}
      <span className="label-text whitespace-nowrap">
        Page <span className="numeric">{page}</span> of <span className="numeric">{pageCount}</span>
      </span>
      {page < pageCount ? (
        <Link href={href(page + 1, actorUserId)} className={linkClasses} rel="next">
          Older
        </Link>
      ) : (
        <span className={disabledClasses} aria-disabled="true">
          Older
        </span>
      )}
    </nav>
  );
}

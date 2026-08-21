import Link from "next/link";
import { queueHref, type QueueQuery } from "./query";

// Pagination slices the COMPLETE `listCases` result in the page component.
// The seam is never asked for a top-N (contracts/CONTRACT.md criterion 6), and
// the range and the total are both on screen so the slice is visible rather
// than implied.

interface PaginationProps {
  query: QueueQuery;
  /** The page actually rendered, which the page component clamps to `pageCount`. */
  page: number;
  /** 1-based index of the first row on this page; 0 when there are none. */
  from: number;
  to: number;
  total: number;
  pageCount: number;
}

const linkClass =
  "border border-[var(--separator-tertiary)] px-[var(--space-100)] py-[var(--space-25)] no-underline hover:bg-selectable-hover";

export function QueuePagination({ query, page, from, to, total, pageCount }: PaginationProps) {
  return (
    <div className="flex items-center justify-between border-t border-t-[var(--separator-tertiary)] bg-surface-primary px-[var(--space-100)] py-[var(--space-100)]">
      <p className="label-text">
        {total === 0 ? "showing 0 of 0" : `showing ${from}-${to} of ${total}`}
      </p>
      <nav aria-label="Pagination" className="flex items-center gap-[var(--space-100)]">
        <span className="label-text">
          page {page} of {Math.max(pageCount, 1)}
        </span>
        {page > 1 ? (
          <Link href={queueHref(query, { page: page - 1 })} className={linkClass} rel="prev">
            Previous
          </Link>
        ) : (
          <span className={`${linkClass} text-content-secondary opacity-50`} aria-disabled="true">
            Previous
          </span>
        )}
        {page < pageCount ? (
          <Link href={queueHref(query, { page: page + 1 })} className={linkClass} rel="next">
            Next
          </Link>
        ) : (
          <span className={`${linkClass} text-content-secondary opacity-50`} aria-disabled="true">
            Next
          </span>
        )}
      </nav>
    </div>
  );
}

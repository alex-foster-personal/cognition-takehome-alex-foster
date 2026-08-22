import Link from "next/link";
import { formatCount } from "@/lib/display";
import { queueHref, type QueueQuery } from "./query";

// Pagination slices the COMPLETE `listCases` result in the page component.
// The seam is never asked for a top-N (contracts/CONTRACT.md criterion 6), and
// the range and the total are both on screen so the slice is visible rather
// than implied. The page renders this bar only when there is more than one
// page: a single-page result needs no navigation chrome.

interface PaginationProps {
  query: QueueQuery;
  /** The page actually rendered, which the page component clamps to `pageCount`. */
  page: number;
  /** 1-based index of the first row on this page. */
  from: number;
  to: number;
  /** Rows matching the current filter and view, across all pages. */
  matched: number;
  pageCount: number;
}

export function QueuePagination({
  query,
  page,
  from,
  to,
  matched,
  pageCount,
}: PaginationProps) {
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-[var(--space-200)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-200)] py-[var(--space-100)]"
    >
      <p className="numeric text-[11px] text-content-secondary">
        <span className="text-content-primary">
          {formatCount(from)}-{formatCount(to)}
        </span>{" "}
        of {formatCount(matched)} {"· page "}
        {page} of {pageCount}
      </p>
      <div className="flex items-center gap-[var(--space-100)]">
        <PageLink
          href={queueHref(query, { page: page - 1 })}
          label="Previous"
          rel="prev"
          disabled={page === 1}
        />
        <PageLink
          href={queueHref(query, { page: page + 1 })}
          label="Next"
          rel="next"
          disabled={page === pageCount}
        />
      </div>
    </nav>
  );
}

function PageLink({
  href,
  label,
  rel,
  disabled,
}: {
  href: string;
  label: string;
  rel: "prev" | "next";
  disabled: boolean;
}) {
  if (disabled) {
    return (
      <span
        aria-disabled="true"
        className="action-text cursor-not-allowed border border-[var(--separator-tertiary)] px-[var(--space-100)] py-[var(--space-25)] text-content-secondary"
      >
        {label}
      </span>
    );
  }
  return (
    <Link
      href={href}
      rel={rel}
      className="action-text border border-[var(--separator-secondary)] px-[var(--space-100)] py-[var(--space-25)] text-content-primary no-underline transition-colors hover:bg-selectable-hover"
    >
      {label}
    </Link>
  );
}

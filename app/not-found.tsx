import type { Metadata } from "next";
import Link from "next/link";

// `notFound()` on an unknown case id lands here rather than on the framework
// default, which is framework chrome in the middle of a bank tool - a
// needless risk during a live walkthrough, and a one-file fix.

export const metadata: Metadata = { title: "Not found - Meridian" };

export default function NotFound() {
  return (
    <div className="p-[var(--space-300)]">
      <div className="surface-panel max-w-[640px]">
        <p className="notation text-content-secondary">404</p>
        <h1 className="mt-[var(--space-100)]">
          No such case<span data-demo-note=""> in this environment</span>
        </h1>
        <p className="label-text mt-[var(--space-150)] font-normal">
          The case id in the address does not match a row in the seeded
          database. In production the queue is a view onto CASEWORKS, so an id
          that is missing here may simply be one this environment was never
          seeded with.
        </p>
        <Link
          href="/queue"
          className="action-text mt-[var(--space-200)] inline-block border border-separator-secondary bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] text-content-primary no-underline transition-colors hover:bg-selectable-hover"
        >
          Back to the queue
        </Link>
      </div>
    </div>
  );
}

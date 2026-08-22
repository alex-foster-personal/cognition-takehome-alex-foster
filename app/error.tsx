"use client";

import { useEffect } from "react";

// The error boundary stays loud - negative left-rule panel, no generic
// apology - but the raw exception text goes to the console rather than the
// screen. An operator needs "your changes were not saved" and a reference id
// to quote at support; the stack string is for the person reading the logs,
// and rendering it verbatim in user chrome is how internals leak into
// screenshots. Fail-fast is unchanged: the boundary still fires on any
// unhandled error and console.error carries the full detail.

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="p-[var(--space-300)]">
      <div className="surface-panel max-w-[640px] border-l-2 border-l-negative-base">
        <p className="notation text-negative-text">ERROR</p>
        <h1 className="mt-[var(--space-100)]">This page could not load</h1>
        <p className="mt-[var(--space-150)]">Your changes were not saved.</p>
        <p className="label-text mt-[var(--space-50)] font-normal">
          The technical detail has been logged to the browser console.
        </p>
        {error.digest ? (
          <p className="mt-[var(--space-50)] font-mono text-[11px] text-content-secondary">
            Reference ID: {error.digest}
          </p>
        ) : null}
        <button
          type="button"
          onClick={reset}
          className="action-text mt-[var(--space-200)] border border-separator-secondary bg-surface-primary px-[var(--space-150)] py-[var(--space-50)] transition-colors hover:bg-selectable-hover"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

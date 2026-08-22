"use client";

import { useEffect } from "react";

// Styled failure page. A white screen or the framework's default error chrome
// during a live walkthrough is a needless risk, and an internal tool that
// fails without naming the support channel is not finished.

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The estate would collect this centrally; here it goes to the server log
    // the demo is running in, which is the honest local equivalent.
    console.error(error);
  }, [error]);

  return (
    <div className="p-[var(--space-300)]">
      <div className="surface-panel max-w-[640px] border-l-2 border-l-negative-base">
        <p className="notation text-negative-text">UNEXPECTED ERROR</p>
        <h1 className="mt-[var(--space-100)]">This screen failed to render</h1>
        <p className="mt-[var(--space-150)]">
          The case data was not loaded, so nothing shown before this point
          should be treated as current. No case was modified: every write in
          this app is a single transaction that either commits with its audit
          event or leaves the record untouched.
        </p>
        {error.digest ? (
          <p className="mt-[var(--space-150)]">
            <span className="label-text">Reference</span>{" "}
            <span className="font-mono">{error.digest}</span>
          </p>
        ) : null}
        <div className="mt-[var(--space-200)] flex items-center gap-[var(--space-150)]">
          <button
            type="button"
            onClick={reset}
            className="action-text border border-accent-500 bg-accent-500 px-[var(--space-150)] py-[var(--space-50)] text-surface-primary hover:border-accent-600 hover:bg-accent-600"
          >
            Try again
          </button>
          <a href="/queue">Back to the review queue</a>
        </div>
        <p className="label-text mt-[var(--space-200)] font-normal">
          Persisting? Raise it in #kyc-tooling with the reference above.
        </p>
      </div>
    </div>
  );
}

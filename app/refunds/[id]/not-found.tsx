import Link from "next/link";

export default function RefundNotFound() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-[var(--space-150)] p-[var(--space-300)]">
      <div className="surface-panel flex flex-col gap-[var(--space-100)]">
        <span className="notation text-content-secondary">HTTP 404</span>
        <h1>Refund not found</h1>
        <p className="text-content-secondary">
          No refund with that id exists
          <span data-demo-note=""> in this environment</span>. Check the id, or
          return to the refunds queue.
        </p>
        <Link href="/refunds" className="action-text self-start">
          Back to refunds
        </Link>
      </div>
    </div>
  );
}

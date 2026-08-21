import Link from "next/link";

export default function CaseNotFound() {
  return (
    <main className="mx-auto flex max-w-[560px] flex-col gap-[var(--space-150)] p-[var(--space-300)]">
      <div className="surface-panel flex flex-col gap-[var(--space-100)]">
        <span className="notation text-content-secondary">HTTP 404</span>
        <h1>Case not found</h1>
        <p className="text-content-secondary">
          No case with that id exists in this environment. Check the id, or return to the queue.
        </p>
        <Link href="/queue" className="action-text self-start">
          Back to queue
        </Link>
      </div>
    </main>
  );
}

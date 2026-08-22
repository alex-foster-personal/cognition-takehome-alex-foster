import Link from "next/link";

// `notFound()` on an unknown case id lands here rather than on the framework
// default. A bad id is an ordinary event in a queue people paste links around
// in, so it gets a page that says which thing was not found and where to go.

export default function NotFound() {
  return (
    <div className="p-[var(--space-300)]">
      <div className="surface-panel max-w-[640px]">
        <p className="notation text-content-secondary">NOT FOUND</p>
        <h1 className="mt-[var(--space-100)]">No such page or case</h1>
        <p className="mt-[var(--space-150)]">
          The address does not match a route in this app, or the case id in it
          is not in this environment&apos;s data. Case ids are not reused, so a
          link that worked before and fails now points at a case that was never
          seeded here rather than one that was deleted - nothing in this app
          deletes a case.
        </p>
        <div className="mt-[var(--space-200)] flex items-center gap-[var(--space-150)]">
          <Link
            href="/queue"
            className="action-text border border-accent-500 bg-accent-500 px-[var(--space-150)] py-[var(--space-50)] text-surface-primary hover:border-accent-600 hover:bg-accent-600"
          >
            Back to the review queue
          </Link>
        </div>
        <p className="label-text mt-[var(--space-200)] font-normal">
          Expected the case to exist? Raise it in #kyc-tooling with the link you
          followed.
        </p>
      </div>
    </div>
  );
}

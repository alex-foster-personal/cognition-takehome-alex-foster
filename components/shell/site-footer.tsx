import Link from "next/link";
import type { ReactNode } from "react";
import { BUILD_STAMP } from "./build-info";

// Classification, owner, retention, support channel - plus the honesty links:
// what is not plumbed, what each role may do, the audit log, and the docs the
// build was written against. Every clause is true of this build; a footer
// that claims something stale is worse than no footer.

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="text-content-accent underline underline-offset-2"
    >
      {children}
    </Link>
  );
}

export function SiteFooter({ notPlumbedCount }: { notPlumbedCount: number }) {
  // Rendered per request (the shell reads cookies above this), so this is
  // never a static build-time year baked into a cached HTML shell.
  const copyrightYear = new Date().getFullYear();

  return (
    <footer className="shrink-0 border-t border-separator-secondary bg-surface-primary px-[var(--space-200)] py-[var(--space-100)]">
      <div className="flex flex-wrap items-center justify-between gap-x-[var(--space-300)] gap-y-[var(--space-50)] font-mono text-[11px] text-content-secondary">
        <p className="flex flex-wrap items-center gap-x-[var(--space-100)] gap-y-[var(--space-50)]">
          <span
            title="Every environment badge in the estate is this loud on purpose: an analyst must never mistake a demo for production."
            className="notation border border-warning-base bg-warning-tint px-[var(--space-50)] py-[var(--space-25)] text-warning-text"
          >
            DEMO
          </span>
          <span>
            <span className="font-semibold text-content-primary">
              Internal
              <span data-demo-note=""> - contains synthetic data only</span>
            </span>{" "}
            &middot; &copy; {copyrightYear} Meridian Financial Group &middot;
            audit records retained per policy &middot; Support: #kyc-tooling
          </span>
        </p>
        <p className="flex flex-wrap items-center gap-x-[var(--space-100)] gap-y-[var(--space-50)]">
          <span title="git commit / commit date of the running build">
            build {BUILD_STAMP}
          </span>
          <span className="contents" data-demo-note="">
            <span aria-hidden="true">&middot;</span>
            <span>1,200-case deterministic seed, SQLite</span>
          </span>
          <span aria-hidden="true">&middot;</span>
          <FooterLink href="/integration">
            {notPlumbedCount > 0 ? (
              <>
                <span data-demo-note="">
                  {`${notPlumbedCount} systems not plumbed`}
                </span>
                <span data-demo-note-alt="">Integration status</span>
              </>
            ) : (
              "Integration status"
            )}
          </FooterLink>
          <span aria-hidden="true">&middot;</span>
          <FooterLink href="/access">Access</FooterLink>
          <span aria-hidden="true">&middot;</span>
          <FooterLink href="/audit">Audit log</FooterLink>
          <span aria-hidden="true">&middot;</span>
          <FooterLink href="/docs">Docs</FooterLink>
        </p>
      </div>
    </footer>
  );
}

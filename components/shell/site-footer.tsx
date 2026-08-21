// Classification, owner, retention, support channel. One line, and every
// clause in it is true of this build: banding and marking a non-production
// environment is what the genre does, and a footer that claims something
// stale is worse than no footer.

export function SiteFooter() {
  return (
    <footer className="shrink-0 border-t border-separator-secondary bg-surface-primary px-[var(--space-200)] py-[var(--space-100)]">
      <p className="label-text font-normal">
        INTERNAL - CONFIDENTIAL / Meridian Financial / audit events retained per policy /
        #kyc-tooling
      </p>
    </footer>
  );
}

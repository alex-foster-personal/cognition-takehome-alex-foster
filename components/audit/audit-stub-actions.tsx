"use client";

// The two named cuts on /audit: controlled egress (NOT PLUMBED) and
// tamper-evidence (NOT BUILT). Both are stated on the screen where an auditor
// looks for them rather than only in the README.
//
// Call sites are written against MODAL CONTRACT v1. The import below is the
// only line that changes when S2d's `@/components/modal` lands and the
// placeholder is deleted.
import { StubModalTrigger } from "./stub-modal";

const TRIGGER_CLASSES =
  "action-text border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-200)] py-[var(--space-75)] transition-colors hover:bg-selectable-hover";

export function AuditStubActions() {
  return (
    <div className="flex gap-[var(--space-100)]">
      <StubModalTrigger
        kind="not-plumbed"
        system="STRATA"
        title="Export audit log"
        trigger="Export audit log"
        triggerClassName={TRIGGER_CLASSES}
      >
        <p>
          An audit export leaves the application boundary carrying case ids, actor identities and
          decision reasons, so it is controlled egress rather than a download button. In the
          Meridian estate the extract is produced as a STRATA data product, and the request is
          issued through AGORA rather than point-to-point from this app.
        </p>
        <p>
          The plumbed path is: a supervisor raises the export, a second approver in the financial
          crime team releases it, STRATA watermarks the distribution with the requester and the
          justification, and the export request is itself an audited event. None of those upstream
          systems are connected in this environment, so the button states the boundary instead of
          writing an unwatermarked CSV that no one approved.
        </p>
      </StubModalTrigger>

      <StubModalTrigger
        kind="not-built"
        title="Verify integrity"
        trigger="Verify integrity"
        triggerClassName={TRIGGER_CLASSES}
      >
        <p>
          What this build does guarantee: the <code className="font-mono">audit_events</code> table
          carries BEFORE UPDATE and BEFORE DELETE triggers that abort the statement, so no code path
          in the application — and no ad-hoc statement through the same connection — can edit or
          remove an event that has been written. Append-only is a database property here, not a
          convention the server actions promise to honour.
        </p>
        <p>
          What it does not guarantee: anyone holding the database file can drop the triggers and
          rewrite history undetectably. A hash chain would close that gap — each event committing
          the hash of its predecessor, with periodic heads countersigned outside the box — turning
          silent tampering into a broken chain that this button would verify and report. That chain
          is a real build with real key custody, and it is deliberately not faked here.
        </p>
      </StubModalTrigger>
    </div>
  );
}

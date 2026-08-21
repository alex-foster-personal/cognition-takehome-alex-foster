"use client";

// The two named cuts on /audit: controlled egress (NOT PLUMBED) and
// tamper-evidence (NOT BUILT). Both are stated on the screen where an auditor
// looks for them rather than only in the README.

import { useState } from "react";
import { StubModal } from "./stub-modal";

type OpenStub = "export" | "verify" | null;

export function AuditStubActions() {
  const [open, setOpen] = useState<OpenStub>(null);
  const close = () => setOpen(null);
  const triggerClasses =
    "action-text border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-200)] py-[var(--space-75)] transition-colors hover:bg-selectable-hover";

  return (
    <div className="flex gap-[var(--space-100)]">
      <button type="button" className={triggerClasses} onClick={() => setOpen("export")}>
        Export audit log
      </button>
      <button type="button" className={triggerClasses} onClick={() => setOpen("verify")}>
        Verify integrity
      </button>

      <StubModal
        kind="not-plumbed"
        title="Export audit log"
        open={open === "export"}
        onClose={close}
      >
        <p>
          An audit export leaves the application boundary carrying case ids, actor identities and
          decision reasons, so it is controlled egress rather than a download button. In the
          Meridian estate the file is produced by STRATA, the regulated data platform, and the
          request is issued through AGORA rather than point-to-point from this app.
        </p>
        <p>
          The plumbed path is: a supervisor raises the export, a second approver in the financial
          crime team releases it, STRATA watermarks the extract with the requester and the
          justification, and the export request is itself an audited event. None of those upstream
          systems are connected in this environment, so the button states the boundary instead of
          writing an unwatermarked CSV that no one approved.
        </p>
      </StubModal>

      <StubModal
        kind="not-built"
        title="Verify integrity"
        open={open === "verify"}
        onClose={close}
      >
        <p>
          What this build does guarantee: the <code className="font-mono">audit_events</code> table
          carries BEFORE UPDATE and BEFORE DELETE
          triggers that abort the statement, so no code path in the application — and no ad-hoc
          statement through the same connection — can edit or remove an event that has been
          written. Append-only is a database property here, not a convention the server actions
          promise to honour.
        </p>
        <p>
          What it does not guarantee: anyone holding the database file can drop the triggers and
          rewrite history undetectably. A hash chain would close that gap — each event committing
          the hash of its predecessor, with periodic heads countersigned outside the box — turning
          silent tampering into a broken chain that this button would verify and report. That
          chain is a real build with real key custody, and it is deliberately not faked here.
        </p>
      </StubModal>
    </div>
  );
}

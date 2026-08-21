"use client";

import { useState } from "react";
import { StubModal } from "./stub-modal";

// The two controls a real queue has and this build deliberately does not.
// Neither pretends: there is no checkbox column behind `Bulk actions`, because
// checkboxes that select rows and then refuse to act on them are worse than no
// checkboxes, and `Export CSV` states the control an export from a KYC system
// would have to pass rather than producing an unlogged file.

type OpenModal = "bulk" | "export" | null;

const buttonClass =
  "action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-200)]";

export function QueueActions() {
  const [open, setOpen] = useState<OpenModal>(null);
  const close = () => setOpen(null);

  return (
    <div className="flex gap-[var(--space-100)]">
      <button type="button" className={buttonClass} onClick={() => setOpen("bulk")}>
        Bulk actions
      </button>
      <button type="button" className={buttonClass} onClick={() => setOpen("export")}>
        Export CSV
      </button>

      <StubModal
        open={open === "bulk"}
        onClose={close}
        kind="NOT BUILT FOR DEMO"
        title="Bulk actions"
      >
        <p>
          Multi-select and bulk assignment, bulk escalation, and bulk decisioning are not built in
          this environment.
        </p>
        <p>
          Bulk decisioning is also a policy question, not only a UI one: every decision here writes
          exactly one audit row with a mandatory reason, and a bulk path needs an answer for whether
          one reason may stand for fifty cases before it is worth building.
        </p>
      </StubModal>

      <StubModal
        open={open === "export"}
        onClose={close}
        kind="NOT PLUMBED"
        title="Export CSV"
      >
        <p>
          Case exports are served by STRATA, the firm data-mesh catalog, through the AGORA gateway.
          Neither is connected in this environment, so no file is produced here.
        </p>
        <p>
          An export of KYC case data is a controlled egress rather than a download button: it needs
          an approved purpose recorded against the requester, a watermarked distribution tied to
          that approval, and an egress log entry the data-protection team can review afterwards.
        </p>
      </StubModal>
    </div>
  );
}

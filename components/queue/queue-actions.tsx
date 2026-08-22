"use client";

import { StubModalTrigger } from "@/components/modal";

// The two controls a real queue has and this build deliberately does not.
// Neither pretends: there is no checkbox column behind `Bulk actions`, and
// `Export` states the controlled egress an export from a KYC system has to
// pass rather than producing an unlogged file.

const buttonClass =
  "action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-200)]";

export function QueueActions() {
  return (
    <div className="flex items-center gap-[var(--space-100)]">
      <StubModalTrigger
        kind="not-built"
        title="Bulk actions"
        trigger="Bulk actions"
        triggerClassName={buttonClass}
      >
        <p>
          Reassigning a batch of cases to another analyst, or bulk-closing a
          cohort after a policy change, is a real and frequently used capability
          in a queue this size.
        </p>
        <p>
          It is not built here because a decision in this app requires a
          rationale, and a rationale that applies verbatim to fifty different
          clients is not a rationale. Bulk approval in a KYC tool is a control
          question before it is a feature question, and answering it properly is
          more than a prototype should attempt.
        </p>
        <p className="text-content-secondary">
          Note what is deliberately absent: there is no checkbox column.
          Half-live checkboxes that select rows and then refuse to act on them
          are more irritating than no checkboxes at all.
        </p>
      </StubModalTrigger>

      <StubModalTrigger
        kind="not-plumbed"
        system="STRATA"
        title="Export"
        trigger="Export"
        triggerClassName={buttonClass}
      >
        <p>
          There is no download here, and that is the design rather than a gap.
          Data leaving a KYC tool is a controlled egress: it carries customer
          PII and screening outcomes, so it goes out as a governed data product
          through STRATA and AGORA, with an approving entitlement, watermarking
          and an egress record.
        </p>
        <p>
          A browser download would route around every one of those controls,
          which is exactly why a bank does not put one on this screen. The same
          applies to the case-pack export a regulator requests and to the audit
          extract - one controlled path, three call sites.
        </p>
        <p className="text-content-secondary">
          This environment publishes no data product and mints no grant, so
          nothing can be exported from it at all.
        </p>
      </StubModalTrigger>
    </div>
  );
}

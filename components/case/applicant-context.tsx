import Link from "next/link";
import type { KycCase } from "@/contracts/types";
import { Badge } from "@/components/badge";
import { ACTION_BUTTON_CLASS, NotPlumbed } from "@/components/case/section";
import { StubModalTrigger } from "@/components/modal";
import {
  RISK_EXPLANATION,
  STATUS_EXPLANATION,
  formatDate,
  formatRisk,
  formatStatus,
  riskTone,
  statusTone,
} from "@/lib/display";

export interface ApplicantContextPanelProps {
  currentCaseId: string;
  /** Every case linked to this applicant, current one included. */
  cases: readonly KycCase[];
}

export function ApplicantContextPanel({
  currentCaseId,
  cases,
}: ApplicantContextPanelProps) {
  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      <p>
        <span className="font-mono text-h3">{cases.length}</span>{" "}
        <span className="text-content-secondary">
          case{cases.length === 1 ? "" : "s"} linked to this applicant, this one
          included.
        </span>
      </p>

      <ul className="max-h-[220px] overflow-y-auto border border-[var(--separator-tertiary)]">
        {cases.map((linked) => (
          <li
            key={linked.id}
            className="flex items-center justify-between gap-[var(--space-100)] border-b border-b-[var(--separator-tertiary)] px-[var(--space-100)] py-[var(--space-75)] last:border-b-0"
          >
            <span className="flex items-center gap-[var(--space-100)]">
              {linked.id === currentCaseId ? (
                <span className="font-mono">{linked.id}</span>
              ) : (
                <Link href={`/case/${linked.id}`} className="font-mono">
                  {linked.id}
                </Link>
              )}
              <span className="notation text-content-secondary">
                {formatDate(linked.createdAt)}
              </span>
            </span>
            <span className="flex items-center gap-[var(--space-75)]">
              <Badge
                tone={riskTone(linked.riskLevel)}
                title={RISK_EXPLANATION[linked.riskLevel]}
              >
                {formatRisk(linked.riskLevel)}
              </Badge>
              <Badge
                tone={statusTone(linked.status)}
                title={STATUS_EXPLANATION[linked.status]}
              >
                {formatStatus(linked.status)}
              </Badge>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-baseline gap-[var(--space-100)]">
        <NotPlumbed system="PARTYVIEW">
          Cases are linked by applicant id only; no duplicate judgement is made
          here.
        </NotPlumbed>
        <StubModalTrigger
          kind="not-plumbed"
          system="PARTYVIEW"
          title="Possible duplicate applicants"
          trigger="Check for duplicate identity"
          triggerClassName={ACTION_BUTTON_CLASS}
        >
          <p>
            Duplicate-applicant detection lives in PARTYVIEW, the firm&apos;s
            identity resolution service, which is NOT PLUMBED in this
            environment. Meridian links cases by applicant id only, so two
            records for the same human under different ids read as two
            applicants.
          </p>
          <p className="text-content-secondary">
            Nothing on this page asserts that any two applicants are, or are
            not, the same person. The linked-case list above is exactly what the
            applicant id joins, and nothing more.
          </p>
        </StubModalTrigger>
      </div>
    </div>
  );
}

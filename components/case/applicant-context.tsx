import Link from "next/link";
import type { KycCase } from "@/contracts/types";
import { Badge } from "@/components/badge";
import { NotPlumbed } from "@/components/case/section";
import { formatDate, formatRisk, formatStatus, riskTone, statusTone } from "@/lib/display";

export interface ApplicantContextPanelProps {
  currentCaseId: string;
  /** Every case linked to this applicant, current one included. */
  cases: readonly KycCase[];
}

export function ApplicantContextPanel({ currentCaseId, cases }: ApplicantContextPanelProps) {
  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      <p>
        <span className="font-mono text-h3">{cases.length}</span>{" "}
        <span className="text-content-secondary">
          case{cases.length === 1 ? "" : "s"} linked to this applicant, this one included.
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
              <Badge tone={riskTone(linked.riskLevel)}>{formatRisk(linked.riskLevel)}</Badge>
              <Badge tone={statusTone(linked.status)}>{formatStatus(linked.status)}</Badge>
            </span>
          </li>
        ))}
      </ul>

      <NotPlumbed system="PARTYVIEW">
        Duplicate-applicant detection lives in PARTYVIEW, the firm&apos;s identity resolution
        service, and is NOT PLUMBED here. Meridian links cases by applicant id only, so two records
        for the same human with different ids read as two applicants. Nothing on this page asserts
        that they are, or are not, the same person.
      </NotPlumbed>
    </div>
  );
}

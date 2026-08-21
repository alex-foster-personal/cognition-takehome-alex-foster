import { notFound } from "next/navigation";
import { Badge } from "@/components/badge";
import { ApplicantContextPanel } from "@/components/case/applicant-context";
import { AssignmentControl } from "@/components/case/assignment-control";
import { AuditTrail } from "@/components/case/audit-trail";
import { DecisionPanel } from "@/components/case/decision-panel";
import { PriorDecision } from "@/components/case/prior-decision";
import { ScreeningPanel } from "@/components/case/screening-panel";
import { Field, FieldGrid, NotPlumbed, Section } from "@/components/case/section";
import { StubModalTrigger } from "@/components/case/stub-modal";
import { resolveActor } from "@/app/case/_lib/identity";
import { canSupersede, capitalise, roleWithArticle } from "@/app/case/_lib/policy";
import {
  getApplicantContext,
  getCase,
  getLatestDecision,
  listAuditEvents,
  listUsers,
} from "@/lib/data";
import {
  formatAssignee,
  formatDate,
  formatRisk,
  formatRole,
  formatStatus,
  formatTimestamp,
  isStale,
  riskTone,
  statusTone,
} from "@/lib/display";
import { screenApplicant } from "@/lib/screening";

const NO_IDENTITY_NOTICE =
  "No demo identity is set on this session. Pick a role to act on this case; the server refuses writes without one.";

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kycCase = await getCase(id);
  if (kycCase === null) notFound();

  const [actor, priorDecision, context, events, users, screening] = await Promise.all([
    resolveActor(),
    getLatestDecision(kycCase.id),
    getApplicantContext(kycCase.applicantId),
    listAuditEvents({ caseId: kycCase.id }),
    listUsers(),
    screenApplicant(kycCase.applicantId),
  ]);

  const applicant = context.applicant;
  const stale = isStale(kycCase, new Date());
  // An assignee id that is not in the directory renders as the raw id rather
  // than being hidden; the case row is real either way.
  const assignee = users.find((user) => user.id === kycCase.assignedTo) ?? null;

  // The same judgement the server action makes; rendered here only so the
  // disabled panel says why. Authorisation happens in app/actions.ts.
  const rankBlocked =
    actor !== null && priorDecision !== null && !canSupersede(actor.role, priorDecision.decidedByRole);
  const decisionBlockedReason =
    actor === null
      ? NO_IDENTITY_NOTICE
      : rankBlocked && priorDecision !== null
        ? `This case was last decided by ${roleWithArticle(priorDecision.decidedByRole)}. ${capitalise(
            roleWithArticle(actor.role),
          )} cannot supersede that decision, and the server rejects the attempt.`
        : null;

  return (
    <main className="flex flex-col gap-[var(--space-150)] p-[var(--space-200)]">
      <header className="surface-panel flex flex-wrap items-start justify-between gap-[var(--space-200)]">
        <div className="flex flex-col gap-[var(--space-100)]">
          <div className="flex items-center gap-[var(--space-100)]">
            <h1 className="font-mono">{kycCase.id}</h1>
            <Badge tone={statusTone(kycCase.status)}>{formatStatus(kycCase.status)}</Badge>
            <Badge tone={riskTone(kycCase.riskLevel)}>{formatRisk(kycCase.riskLevel)} risk</Badge>
            {stale ? <Badge tone="warning">Past SLA</Badge> : null}
          </div>
          <FieldGrid>
            <Field label="Opened">
              <span className="font-mono">{formatTimestamp(kycCase.createdAt)}</span>
            </Field>
            <Field label="Last updated">
              <span className="font-mono">{formatTimestamp(kycCase.updatedAt)}</span>
            </Field>
            <Field label="SLA due">
              <span className="font-mono">{formatTimestamp(kycCase.slaDueAt)}</span>
            </Field>
            <Field label="Currently assigned">
              {assignee === null ? (
                <span className="font-mono">{formatAssignee(kycCase.assignedTo)}</span>
              ) : (
                <>
                  {assignee.name}
                  <span className="text-content-secondary"> · </span>
                  <span className="font-mono">{assignee.id}</span>
                </>
              )}
            </Field>
            <Field label="Acting as">
              {actor === null ? (
                <span className="text-content-secondary">No identity</span>
              ) : (
                <>
                  {actor.name}
                  <span className="text-content-secondary"> · {formatRole(actor.role)}</span>
                </>
              )}
            </Field>
          </FieldGrid>
        </div>
        <AssignmentControl
          caseId={kycCase.id}
          assignedTo={kycCase.assignedTo}
          users={users}
          blockedReason={actor === null ? NO_IDENTITY_NOTICE : null}
        />
      </header>

      <div className="grid grid-cols-1 items-start gap-[var(--space-150)] lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-[var(--space-150)]">
          <Section title="Applicant">
            {applicant === null ? (
              <p className="text-content-secondary">
                No applicant record is linked to this case in this environment.
              </p>
            ) : (
              <FieldGrid>
                <Field label="Name">{applicant.fullName}</Field>
                <Field label="Applicant id">
                  <span className="font-mono">{applicant.id}</span>
                </Field>
                <Field label="Date of birth">
                  <span className="font-mono">{formatDate(applicant.dateOfBirth)}</span>
                </Field>
                <Field label="Nationality">
                  <span className="font-mono">{applicant.nationality}</span>
                </Field>
                <Field label="Email">{applicant.email}</Field>
              </FieldGrid>
            )}
          </Section>

          <Section title="Decision">
            <PriorDecision decision={priorDecision} />
            <DecisionPanel
              caseId={kycCase.id}
              renderedPriorDecisionId={priorDecision?.id ?? null}
              blockedReason={decisionBlockedReason}
            />
            <NotPlumbed system="BEACON">
              Escalation records the outcome on this case and in the audit trail. Handoff to
              BEACON&apos;s financial-crime queue is NOT PLUMBED: no referral is created there and
              no investigator is notified.
            </NotPlumbed>
          </Section>

          <Section title="Audit trail">
            <AuditTrail events={events} />
          </Section>
        </div>

        <div className="flex flex-col gap-[var(--space-150)]">
          <Section
            title="Documents"
            actions={
              <StubModalTrigger
                kind="not-plumbed"
                system="VAULTHOUSE"
                title="Case documents"
                trigger="View documents"
              >
                <p>
                  This case carries a document count of{" "}
                  <span className="font-mono">{kycCase.documentCount}</span>. The files themselves
                  live in VAULTHOUSE, the firm&apos;s document vault, which is NOT PLUMBED in this
                  environment.
                </p>
                <p className="text-content-secondary">
                  Meridian stores the count and nothing else — no file names, types, upload dates,
                  or previews exist to show, and none are invented here.
                </p>
              </StubModalTrigger>
            }
          >
            <Field label="Documents on file">
              <span className="font-mono">{kycCase.documentCount}</span>
            </Field>
          </Section>

          <Section title="Screening">
            <ScreeningPanel result={screening} />
          </Section>

          <Section title="Applicant context">
            <ApplicantContextPanel currentCaseId={kycCase.id} cases={context.cases} />
          </Section>

          <Section
            title="Case notes"
            actions={
              <StubModalTrigger kind="not-built" title="Add a case note" trigger="Add note">
                <p>
                  Free-text reviewer notes are NOT BUILT FOR DEMO. There is no notes table in this
                  build, so nothing can be written or read here.
                </p>
                <p className="text-content-secondary">
                  Decision reasons, captured in the audit trail below, are the only narrative record
                  this environment keeps.
                </p>
              </StubModalTrigger>
            }
          >
            <p className="text-content-secondary">
              <span className="notation mr-[var(--space-100)] text-content-primary">
                NOT BUILT FOR DEMO
              </span>
              No notes exist for this case, and none can be added. Decision reasons in the audit
              trail are the narrative record.
            </p>
          </Section>
        </div>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/badge";
import { ApplicantContextPanel } from "@/components/case/applicant-context";
import { AssignmentControl } from "@/components/case/assignment-control";
import { AuditTrail } from "@/components/case/audit-trail";
import { DecisionPanel } from "@/components/case/decision-panel";
import { PriorDecision } from "@/components/case/prior-decision";
import { ScreeningPanel } from "@/components/screening/screening-panel";
import { Section } from "@/components/case/section";
import { StubModalTrigger } from "@/components/modal";
import { resolveActor } from "@/app/case/_lib/identity";
import { canOverride } from "@/app/case/_lib/policy";
import {
  getApplicantContext,
  getCase,
  getLatestDecision,
  listAuditEvents,
  listUsers,
} from "@/lib/data";
import {
  RISK_EXPLANATION,
  SLA_EXPLANATION,
  STATUS_EXPLANATION,
  formatAge,
  formatCount,
  formatDate,
  formatRisk,
  formatStatus,
  instantTitle,
  isStale,
  riskTone,
  statusTone,
} from "@/lib/display";
import { screenApplicant } from "@/lib/screening";

const NO_IDENTITY_NOTICE =
  "No demo identity is set on this session. Pick a role to act on this case; the server refuses writes without one.";

/** One shared trigger style so the actions rail reads as a set, not a pile. */
const ACTION_TILE_CLASS =
  "action-text w-full border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-100)] py-[var(--space-75)] text-content-secondary transition-colors hover:bg-selectable-hover hover:text-content-primary";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const kycCase = await getCase(id);
  if (kycCase === null) return { title: "Case not found - Meridian" };
  const context = await getApplicantContext(kycCase.applicantId);
  const who = context.applicant?.fullName ?? "Unknown applicant";
  return { title: `${who} · ${id} - Meridian` };
}

export default async function CasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const kycCase = await getCase(id);
  if (kycCase === null) notFound();

  const [actor, priorDecision, context, events, users, screening] =
    await Promise.all([
      resolveActor(),
      getLatestDecision(kycCase.id),
      getApplicantContext(kycCase.applicantId),
      listAuditEvents({ caseId: kycCase.id }),
      listUsers(),
      screenApplicant(kycCase.applicantId),
    ]);

  const applicant = context.applicant;
  const now = new Date();
  const stale = isStale(kycCase, now);
  const linkedCases = context.cases.length;
  // The rank gate is presentation here; app/actions.ts re-derives and
  // enforces the same judgement server-side.
  const maySupervise = actor !== null && canOverride(actor.role);
  const blockedReason = actor === null ? NO_IDENTITY_NOTICE : null;

  return (
    <div className="mx-auto w-full max-w-[1180px] flex flex-col gap-[var(--space-100)] p-[var(--space-200)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-200)]">
        <Link href="/queue" className="action-text text-content-accent">
          &larr; Queue
        </Link>
        <StubModalTrigger
          kind="not-plumbed"
          system="STRATA"
          title="Export case pack"
          trigger="Export case pack"
          triggerClassName={ACTION_TILE_CLASS + " w-auto"}
        >
          <p>
            Regulators request case packs, and assembling one is a real
            obligation rather than a convenience. It is still not a browser
            download: the pack carries customer PII, document references and
            screening outcomes, so it leaves as a governed data product through
            STRATA, with an approving entitlement, watermarking and an egress
            record against the person who requested it.
          </p>
          <p className="text-content-secondary">
            This environment publishes no data product and mints no access
            grant, so no pack can be assembled here at all.
          </p>
        </StubModalTrigger>
      </div>

      <header className="surface-panel">
        <p className="notation mb-[var(--space-50)] text-content-secondary">
          Case file
        </p>
        <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-200)]">
          <h1>{applicant?.fullName ?? "Unknown applicant"}</h1>
          <span className="font-mono text-content-secondary">{kycCase.id}</span>
        </div>
        <div className="mt-[var(--space-150)] flex flex-wrap items-center gap-x-[var(--space-300)] gap-y-[var(--space-100)]">
          <Badge
            tone={statusTone(kycCase.status)}
            title={STATUS_EXPLANATION[kycCase.status]}
          >
            {formatStatus(kycCase.status)}
          </Badge>
          <Badge
            tone={riskTone(kycCase.riskLevel)}
            title={RISK_EXPLANATION[kycCase.riskLevel]}
          >
            {formatRisk(kycCase.riskLevel)} risk
          </Badge>
          <Meta
            label="Opened"
            value={formatDate(kycCase.createdAt)}
            title={instantTitle(kycCase.createdAt)}
          />
          <Meta
            label="Updated"
            value={formatDate(kycCase.updatedAt)}
            title={instantTitle(kycCase.updatedAt)}
          />
          <Meta
            label="SLA due"
            value={formatDate(kycCase.slaDueAt)}
            title={
              stale
                ? `${SLA_EXPLANATION} Due ${instantTitle(kycCase.slaDueAt)}.`
                : `Review due date, set at opening. ${instantTitle(kycCase.slaDueAt)}`
            }
            tone={stale ? "text-negative-text font-semibold" : undefined}
          />
          <Meta
            label="Age"
            value={formatAge(kycCase.createdAt, now)}
            title="Days since the case was opened."
          />
          <AssignmentControl
            caseId={kycCase.id}
            assignedTo={kycCase.assignedTo}
            users={users}
            mayAssign={maySupervise}
            blockedReason={blockedReason}
          />
        </div>

        {/*
          Applicant context strip. The linked-case count is a query over this
          app's own rows, so it renders as live data; duplicate-identity
          detection is PARTYVIEW's job, so it renders as a not-plumbed
          affordance in the kept panel below. The split is the point.
        */}
        <div className="mt-[var(--space-150)] flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-100)] border-t border-t-[var(--separator-tertiary)] pt-[var(--space-150)]">
          <span className="notation text-content-secondary">
            Applicant context
          </span>
          {linkedCases > 1 ? (
            <Link
              href={`/queue?q=${encodeURIComponent(applicant?.fullName ?? "")}`}
              className="border border-warning-base bg-warning-tint px-[var(--space-75)] py-[var(--space-25)] text-warning-text underline underline-offset-2"
            >
              <span className="font-mono font-semibold">
                {formatCount(linkedCases)}
              </span>{" "}
              linked cases for this applicant
            </Link>
          ) : (
            <span className="text-content-secondary">
              No other case<span data-demo-note=""> in this environment</span>{" "}
              shares this applicant.
            </span>
          )}
        </div>
      </header>

      <PriorDecision decision={priorDecision} users={users} />

      <div className="grid grid-cols-1 gap-[var(--space-100)] lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex flex-col gap-[var(--space-100)]">
          <Section title="Applicant">
            <dl className="grid grid-cols-2 gap-x-[var(--space-400)] gap-y-[var(--space-150)]">
              <Field label="Full name" value={applicant?.fullName ?? "-"} />
              <Field
                label="Date of birth"
                value={applicant ? formatDate(applicant.dateOfBirth) : "-"}
                mono
              />
              <Field
                label="Nationality"
                value={applicant?.nationality ?? "-"}
              />
              <Field label="Email" value={applicant?.email ?? "-"} mono />
              <Field label="Applicant id" value={kycCase.applicantId} mono />
              <Field label="Case id" value={kycCase.id} mono />
            </dl>
          </Section>

          <Section title="Applicant context">
            <ApplicantContextPanel
              currentCaseId={kycCase.id}
              cases={context.cases}
            />
          </Section>

          <Section
            title="Documents"
            actions={
              <StubModalTrigger
                kind="not-plumbed"
                system="VAULTHOUSE"
                title="Document store"
                trigger={`View documents (${formatCount(kycCase.documentCount)})`}
                triggerClassName={ACTION_TILE_CLASS + " w-auto"}
              >
                <p>
                  The passports, certificates of incorporation and ownership
                  charts this case was built on live in VAULTHOUSE. It returns
                  metadata freely and releases content only under a short-lived
                  signed grant, which this environment cannot mint.
                </p>
                <p>
                  That two-step split is not an inconvenience to work around:
                  listing a case&apos;s evidence must not constitute accessing
                  its contents, because the difference between those two acts is
                  precisely what an audit of a KYC file asks about.
                </p>
                <p className="text-content-secondary">
                  There is no document list on this page for the same reason
                  there is no invented screening result: the count is real, and
                  everything a list would show beyond it would have to be
                  invented.
                </p>
              </StubModalTrigger>
            }
          >
            <p className="text-content-secondary">
              <span className="font-mono text-[24px] leading-none text-content-primary">
                {formatCount(kycCase.documentCount)}
              </span>{" "}
              document{kycCase.documentCount === 1 ? "" : "s"} on file.{" "}
              <span data-demo-note="">
                Metadata only: file contents are not held in this system.
              </span>
            </p>
          </Section>

          <ScreeningPanel result={screening} />

          <Section title="Case timeline">
            <AuditTrail
              events={events}
              users={users}
              caseCreatedAt={kycCase.createdAt}
              slaDueAt={kycCase.slaDueAt}
              now={now}
            />
          </Section>
        </div>

        <div className="flex flex-col gap-[var(--space-100)] lg:sticky lg:top-[var(--space-200)] lg:self-start">
          {/*
            The actions rail: decide, override and assign are live; the rest
            of a working KYC tool's action surface is here as honest stubs,
            each wearing the chrome for WHY it does nothing. The standalone
            case-notes card folded into this rail - one place to look for
            "what can I do to this case".
          */}
          <section className="surface-panel">
            <p className="notation mb-[var(--space-100)] text-content-secondary">
              Case actions
            </p>
            <div className="grid grid-cols-2 gap-[var(--space-75)]">
              <StubModalTrigger
                kind="not-plumbed"
                system="CONDUIT"
                title="Request information"
                trigger="Request information"
                triggerClassName={ACTION_TILE_CLASS}
              >
                <p>
                  When the file is missing something - an updated ownership
                  chart, a source-of-funds explanation - the analyst raises a
                  request for information against the case and the clock pauses
                  on the client, not on the reviewer.
                </p>
                <p>
                  That request is a published event: it goes onto CONDUIT, and
                  BEACON fans it out to the relationship manager who actually
                  holds the client conversation. The response comes back as
                  documents landing in VAULTHOUSE, not as an email thread.
                </p>
                <p className="text-content-secondary">
                  This environment publishes nothing to the bus, so a request
                  raised here would notify no one and wait forever.
                </p>
              </StubModalTrigger>

              <StubModalTrigger
                kind="not-built"
                title="Escalate to Financial Crime"
                trigger="Escalate to Financial Crime"
                triggerClassName={ACTION_TILE_CLASS}
              >
                <p>
                  The live escalate decision on this page sends a case up the
                  review chain - analyst to supervisor. A financial-crime
                  referral is a different act: it hands the case out of this
                  team into a separate, tightly controlled investigation
                  workflow with its own case object and its own audit
                  obligations.
                </p>
                <p>
                  That workflow ends in SAR territory, and
                  contracts/external-systems.contract.md rules it out of scope
                  entirely: a rejection in this demo ends at a database row. A
                  demo that pretended to start a suspicious-activity referral
                  would be claiming the one workflow it must not fake.
                </p>
              </StubModalTrigger>

              <StubModalTrigger
                kind="not-built"
                title="Case notes"
                trigger="Add note"
                triggerClassName={ACTION_TILE_CLASS}
              >
                <p>
                  A working note is not a decision rationale. An analyst wants
                  somewhere to record &quot;chased the client for the updated
                  ownership chart on Tuesday&quot; without that text becoming
                  the permanent justification attached to an approval.
                </p>
                <p>
                  Both are built in the real product and they are separate
                  objects with different retention. This build has the one that
                  carries regulatory weight - the mandatory decision rationale,
                  written verbatim into an append-only trail - and cut the one
                  that does not.
                </p>
              </StubModalTrigger>

              <StubModalTrigger
                kind="not-plumbed"
                system="SENTRY"
                title="Order re-screening"
                trigger="Order re-screening"
                triggerClassName={ACTION_TILE_CLASS}
              >
                <p>
                  Ordering a re-screen asks SENTRY for a fresh pass over the
                  sanctions, PEP and adverse-media lists ahead of its own
                  schedule - what an analyst does when a file has sat long
                  enough that yesterday&apos;s no-hit is stale, or when the
                  press suggests the lists may have moved.
                </p>
                <p>
                  The screening panel says it plainly when nothing has run
                  against this applicant in this environment: there is nothing
                  to re-screen and no result for a fresh pass to supersede.
                </p>
              </StubModalTrigger>
            </div>
            <p
              className="mt-[var(--space-100)] text-label text-content-secondary"
              data-demo-note=""
            >
              Decide, override and assign are live on this page. Everything
              above routes to the estate and says so.
            </p>
          </section>

          <DecisionPanel
            caseId={kycCase.id}
            renderedPriorDecisionId={priorDecision?.id ?? null}
            priorDecidedByRole={priorDecision?.decidedByRole ?? null}
            actorRole={actor?.role ?? null}
            blockedReason={blockedReason}
          />
        </div>
      </div>
    </div>
  );
}

function Meta({
  label,
  value,
  tone,
  title,
}: {
  label: string;
  value: string;
  tone?: string;
  /** Hover copy; the exact instant lives here, one hover away. */
  title?: string;
}) {
  return (
    <span className="flex items-baseline gap-[var(--space-100)]">
      <span className="notation text-content-secondary">{label}</span>
      <span
        className={`font-mono ${tone ?? "text-content-primary"}`}
        title={title}
      >
        {value}
      </span>
    </span>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="label-text mb-[var(--space-25)]">{label}</dt>
      <dd className={mono ? "font-mono break-words" : "break-words"}>
        {value}
      </dd>
    </div>
  );
}

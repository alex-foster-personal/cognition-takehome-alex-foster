import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/badge";
import {
  listExternalSystems,
  type ExternalSystem,
} from "@/components/shell/external-systems";

// The registry every NOT-PLUMBED modal points at. Without it the stubs are a
// dozen unrelated excuses; with it they are one documented boundary that a
// reviewer can read end to end.
//
// The rows are parsed live from contracts/external-systems.contract.md by
// components/shell/external-systems.ts. The contract is frozen; this page
// renders it rather than maintaining a second copy that would drift.

export const metadata: Metadata = { title: "Integration status - Meridian" };

export default async function IntegrationPage() {
  const systems = await readSystems();
  const touched = systems.filter((system) => system.touchedByThisApp);
  const platform = systems.filter(
    (system) => !system.touchedByThisApp && system.state === "not-plumbed",
  );
  const outOfScope = systems.filter(
    (system) => system.state === "out-of-scope",
  );
  const stubbedCount = systems.filter(
    (system) => system.state === "not-plumbed",
  ).length;

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-4">
      <header className="mb-[var(--space-200)]">
        <p className="notation text-content-secondary">ENVIRONMENT</p>
        <h1 className="mt-[var(--space-50)]">Integration status</h1>
        <p className="label-text mt-[var(--space-100)] max-w-2xl font-normal">
          Which upstream Meridian systems this deployment talks to, and what it
          does without them. The interface to each is frozen in{" "}
          <Link
            href="/docs?file=contracts/external-systems.contract.md"
            className="text-content-accent underline underline-offset-2"
          >
            contracts/external-systems.contract.md
          </Link>
          ; this page renders that file rather than restating it.
        </p>
      </header>

      {systems.length === 0 ? (
        <section className="surface-panel">
          <p>
            The contract file could not be read in this environment, so no
            status is shown. An invented table here would be exactly the theatre
            this page exists to prevent.
          </p>
        </section>
      ) : (
        <>
          <section className="surface-panel">
            <div className="flex flex-wrap items-baseline gap-x-[var(--space-400)] gap-y-[var(--space-100)]">
              <Stat value="0" label="connected" tone="text-content-primary" />
              <Stat
                value={String(stubbedCount)}
                label="stubbed"
                tone="text-warning-text"
              />
              <Stat
                value={String(touched.length)}
                label="this app would call"
                tone="text-content-primary"
              />
            </div>
            <p className="label-text mt-[var(--space-150)] max-w-3xl font-normal">
              Nothing here is connected, and the honest version of that sentence
              is the point. A demo that claimed a live sanctions feed would be
              lying about the one thing a bank checks first. What this
              environment does instead is reimplement the case state machine
              locally over a deterministic seed, which is enough to prove the
              interaction design and nothing more.
            </p>
          </section>

          <SystemSection
            title="Systems this application would call"
            note="Four, per section 1.1 of the contract: the case system of record, the party golden source, screening, and the evidence store."
            systems={touched}
          />
          <SystemSection
            title="Platform and downstream"
            note="Systems the tool rides on invisibly or publishes to. Their absence is why a decision made here changes nothing anywhere else."
            systems={platform}
          />
          <SystemSection
            title="Out of scope entirely"
            note="Listed so nobody later assumes they were forgotten."
            systems={outOfScope}
          />
        </>
      )}
    </div>
  );
}

// A missing or unreadable contract file must not take the page down; the
// empty state above says so in place of inventing a status table.
async function readSystems(): Promise<ExternalSystem[]> {
  try {
    return await listExternalSystems();
  } catch {
    return [];
  }
}

function SystemSection({
  title,
  note,
  systems,
}: {
  title: string;
  note: string;
  systems: readonly ExternalSystem[];
}) {
  return (
    <section className="surface-panel mt-[var(--space-100)]">
      <div className="mb-[var(--space-150)] border-b border-separator-secondary pb-[var(--space-100)]">
        <h2 className="text-[14px]">{title}</h2>
      </div>
      <p className="label-text mb-[var(--space-150)] max-w-3xl font-normal">
        {note}
      </p>

      {/* An inventory, not a memo: name column, description column, status
          column, every row the same shape. Anchor ids carry the system NAME
          (e.g. #KEYSTONE) because that is what other surfaces deep-link. */}
      <ul className="border-t border-separator-tertiary">
        {systems.map((system) => (
          <li
            key={system.id}
            id={system.name}
            className="grid scroll-mt-[var(--space-200)] grid-cols-[10rem_minmax(0,1fr)_auto] items-start gap-x-[var(--space-300)] border-b border-separator-tertiary py-[var(--space-100)] target:bg-selectable-hover"
          >
            <span className="font-mono font-semibold leading-[1.3]">
              {system.name}
              {system.qualifier ? (
                <span className="label-text block font-sans font-normal">
                  ({system.qualifier})
                </span>
              ) : null}
            </span>
            <span>
              {system.what ? <p>{system.what}</p> : null}
              <p
                className={
                  system.what
                    ? "label-text mt-[var(--space-25)] font-normal"
                    : undefined
                }
              >
                {stripEmphasis(system.status)}
              </p>
            </span>
            <span>
              <Badge
                tone={system.state === "not-plumbed" ? "warning" : "neutral"}
                title={
                  system.state === "not-plumbed"
                    ? "Stubbed: the interface to this system is frozen in the contract, but this environment never calls it."
                    : "Out of scope: a production deployment of this app would not call this system at all."
                }
              >
                {system.state === "not-plumbed" ? "STUBBED" : "OUT OF SCOPE"}
              </Badge>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stat({
  value,
  label,
  tone,
}: {
  value: string;
  label: string;
  tone: string;
}) {
  return (
    <span className="flex items-baseline gap-[var(--space-100)]">
      <span className={`font-mono text-[24px] leading-none ${tone}`}>
        {value}
      </span>
      <span className="notation text-content-secondary">{label}</span>
    </span>
  );
}

function stripEmphasis(markdown: string): string {
  return markdown.replace(/\*\*/g, "").replace(/`/g, "");
}

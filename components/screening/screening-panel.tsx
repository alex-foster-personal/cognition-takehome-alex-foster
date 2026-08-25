import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import { StubModalTrigger } from "@/components/modal";
import { formatTimestamp } from "@/lib/display";
import type { ScreeningHit, ScreeningResult } from "@/lib/screening";

// Presentational renderer for the SENTRY screening seam. Owned by S2f; the
// case lane decides where it sits on the page.
//
// It shows exactly what `screenApplicant` returned. There is no derived
// confidence, no "likely false positive", and no adjudication control: SENTRY
// owns match/no-match adjudication (contracts/external-systems.contract.md
// section 2.4) and this demo does not write it, so offering the control would
// imply a write that goes nowhere.

const STATUS_COPY: Record<
  ScreeningResult["status"],
  { label: string; tone: "positive" | "negative" | "neutral" }
> = {
  not_run: { label: "Not screened", tone: "neutral" },
  clear: { label: "No matches", tone: "positive" },
  hit: { label: "Potential match", tone: "negative" },
};

// Two aliases of one designation can share name, list and score, so position
// in the returned order is the only unique key available.
interface HitRow {
  ordinal: number;
  hit: ScreeningHit;
}

const columns: readonly DataGridColumn<HitRow>[] = [
  {
    key: "matchedName",
    header: "Matched name",
    render: ({ hit }) => hit.matchedName,
  },
  {
    key: "sourceList",
    header: "Source list",
    width: "8rem",
    render: ({ hit }) => hit.sourceList,
  },
  {
    key: "program",
    header: "Programme",
    width: "10rem",
    // Watchman does not always supply a programme; an em dash says so rather
    // than leaving the analyst to guess whether the field was lost.
    render: ({ hit }) => hit.program ?? "—",
  },
  {
    key: "score",
    header: "Score",
    width: "6rem",
    align: "right",
    // Watchman's own 0.0-1.0 similarity score, shown to three places. Not a
    // probability and not a confidence, both of which it would be read as if
    // rendered as a percentage.
    render: ({ hit }) => (
      <span className="numeric">{hit.score.toFixed(3)}</span>
    ),
  },
];

export function ScreeningPanel({ result }: { result: ScreeningResult }) {
  const status = STATUS_COPY[result.status];

  return (
    <section className="surface-panel flex flex-col gap-[var(--space-100)] p-[var(--space-150)]">
      <header className="flex items-center gap-[var(--space-100)]">
        <span className="label-text">
          Sanctions &amp;{" "}
          <span
            title="PEP: politically exposed person."
            className="cursor-help underline decoration-dotted underline-offset-2"
          >
            PEP
          </span>{" "}
          screening
        </span>
        <Badge tone={status.tone}>{status.label}</Badge>
        <span className="notation text-neutral-text">
          SENTRY<span data-demo-note=""> · OFAC SDN via Moov Watchman</span>
        </span>
      </header>

      {result.status === "not_run" ? (
        <div className="border border-[var(--separator-secondary)] border-l-2 border-l-info-base bg-info-tint p-[var(--space-150)]">
          <p className="notation text-info-text">
            Screening not run<span data-demo-note=""> in this environment</span>
          </p>
          <p className="mt-[var(--space-50)] max-w-3xl" data-demo-note="">
            No sanctions, PEP or adverse-media check has been performed against
            this applicant. There is no result to show, no match to adjudicate,
            and nothing will rescreen this party when a watchlist publishes a
            change.
          </p>
          <div className="mt-[var(--space-150)] flex flex-wrap items-center gap-[var(--space-150)]">
            <StubModalTrigger
              kind="not-plumbed"
              system="SENTRY"
              title="Run screening"
              trigger="Run screening"
              triggerClassName="action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-100)] text-content-secondary transition-colors hover:bg-selectable-hover hover:text-content-primary"
            >
              <p>
                Screening is a call to SENTRY, which wraps bought watchlist data
                and returns sanctions, PEP and adverse-media hits against a
                party, then holds the match/no-match adjudication state for each
                one.
              </p>
              <p>
                The part that matters is what happens afterwards. SENTRY
                rescreens continuously and publishes when a list refresh
                produces a new hit on an existing party, which is how a closed
                case gets reopened without anyone polling for it. A one-shot
                check at onboarding is not screening.
              </p>
              <p className="text-content-secondary">
                Some seeded decision reasons in this database refer to sanctions
                hits cleared by the financial crime team. Those are fixture
                text, not screening results - which is exactly why this panel
                exists rather than a green tick.
              </p>
            </StubModalTrigger>
            <span className="text-label text-content-secondary" data-demo-note="">
              Adjudication history would appear here once a screening result
              exists.
            </span>
          </div>
        </div>
      ) : (
        <>
          <p className="notation text-neutral-text">
            Screened {formatTimestamp(result.screenedAt ?? "")}
          </p>
          {result.status === "hit" ? (
            <DataGrid
              columns={columns}
              rows={result.hits.map((hit, ordinal) => ({ ordinal, hit }))}
              rowKey={({ ordinal }) => String(ordinal)}
              emptyMessage="No matches above the screening threshold."
            />
          ) : (
            <p className="text-sm">
              Watchman returned no match above the screening threshold for this
              name.
            </p>
          )}
        </>
      )}
    </section>
  );
}

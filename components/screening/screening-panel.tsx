import { Badge } from "@/components/badge";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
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

const STATUS_COPY: Record<ScreeningResult["status"], { label: string; tone: "positive" | "negative" | "neutral" }> = {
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
  { key: "matchedName", header: "Matched name", render: ({ hit }) => hit.matchedName },
  { key: "sourceList", header: "Source list", width: "8rem", render: ({ hit }) => hit.sourceList },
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
    render: ({ hit }) => <span className="numeric">{hit.score.toFixed(3)}</span>,
  },
];

export function ScreeningPanel({ result }: { result: ScreeningResult }) {
  const status = STATUS_COPY[result.status];

  return (
    <section className="surface-panel flex flex-col gap-[var(--space-100)] p-[var(--space-150)]">
      <header className="flex items-center gap-[var(--space-100)]">
        <span className="label-text">Sanctions screening</span>
        <Badge tone={status.tone}>{status.label}</Badge>
        <span className="notation text-neutral-text">SENTRY · OFAC SDN via Moov Watchman</span>
      </header>

      {result.status === "not_run" ? (
        <p className="text-sm">
          No screening has run for this applicant. Nothing here says the applicant is clear — it says
          nobody has looked.
        </p>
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
              Watchman returned no match above the screening threshold for this name.
            </p>
          )}
        </>
      )}
    </section>
  );
}

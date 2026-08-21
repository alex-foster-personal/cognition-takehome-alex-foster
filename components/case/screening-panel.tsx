// TODO S2f: this is the case page's local screening surface. S2f owns the
// canonical components/screening/screening-panel.tsx; at integration this file
// is deleted and the case page renders S2f's component instead. Nothing else
// imports it, so the swap is a one-line change in app/case/[id]/page.tsx.

import { Badge } from "@/components/badge";
import { NotPlumbed } from "@/components/case/section";
import { StubModalTrigger } from "@/components/case/stub-modal";
import { formatTimestamp, type Tone } from "@/lib/display";
import type { ScreeningResult } from "@/lib/screening";

const STATUS_TONES: Record<ScreeningResult["status"], Tone> = {
  not_run: "neutral",
  clear: "positive",
  hit: "negative",
};

const STATUS_LABELS: Record<ScreeningResult["status"], string> = {
  not_run: "Not run",
  clear: "Clear",
  hit: "Hit",
};

export function ScreeningPanel({ result }: { result: ScreeningResult }) {
  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      <div className="flex items-center gap-[var(--space-100)]">
        <Badge tone={STATUS_TONES[result.status]}>{STATUS_LABELS[result.status]}</Badge>
        {result.screenedAt ? (
          <span className="text-content-secondary">
            Screened <span className="font-mono">{formatTimestamp(result.screenedAt)}</span>
          </span>
        ) : null}
      </div>

      {result.status === "not_run" ? (
        <div className="flex flex-wrap items-baseline gap-[var(--space-100)]">
          <NotPlumbed system="SENTRY">
            Nothing has been checked for this applicant, so no hits means no search.
          </NotPlumbed>
          <StubModalTrigger kind="not-plumbed" system="SENTRY" title="Run screening" trigger="Run screening">
            <p>
              Sanctions, PEP, and adverse-media screening runs in SENTRY, the firm&apos;s watchlist
              service, which is NOT PLUMBED in this environment. Running screening would call the
              SENTRY API with the applicant&apos;s name, date of birth, and nationality, and write
              the returned hits back onto the case.
            </p>
            <p className="text-content-secondary">
              Nothing was requested and nothing was written. The screening seam returns{" "}
              <span className="font-mono">not_run</span> for every applicant, so the absence of hits
              on this case means nothing was checked - not that the applicant is clear.
            </p>
          </StubModalTrigger>
        </div>
      ) : result.hits.length === 0 ? (
        <p className="text-content-secondary">SENTRY returned no matches for this applicant.</p>
      ) : (
        <ul className="flex flex-col gap-[var(--space-75)]">
          {result.hits.map((hit) => (
            <li key={`${hit.sourceList}:${hit.matchedName}`} className="flex flex-wrap gap-[var(--space-100)]">
              <span>{hit.matchedName}</span>
              <span className="text-content-secondary">
                {hit.sourceList}
                {hit.program ? ` · ${hit.program}` : ""}
              </span>
              <span className="font-mono">{hit.score}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

// Clickable queue row plus its hover preview, ported from the reference
// build's queue-row-preview and adapted to the table-rendered DataGrid: the
// row is a <tr>, so the preview panel mounts through a portal rather than as
// a sibling element, and navigation is a row-level click handler on top of
// the applicant cell's real link (which keeps keyboard and new-tab behaviour
// on an actual anchor).
//
// Preview discipline, in order of importance:
//   - No layout shift: the panel is position:fixed and measured off the
//     row's rect, so nothing in the grid moves when it appears.
//   - Hover only, and shy: a 400ms intent delay, gone on mouseleave and on
//     the first scroll or wheel tick. Keyboard users lose nothing - every
//     fact in the panel is on the row, the case page, or a title attribute.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { CaseStatus, RiskLevel } from "@/contracts/types";
import { Badge } from "@/components/badge";
import {
  formatRisk,
  formatStatus,
  RISK_EXPLANATION,
  riskTone,
  STATUS_EXPLANATION,
  statusTone,
} from "@/lib/display";

const HOVER_INTENT_MS = 400;
const PANEL_WIDTH_PX = 320;
const PANEL_EST_HEIGHT_PX = 190;

export interface CasePreview {
  caseId: string;
  applicantName: string;
  status: CaseStatus;
  riskLevel: RiskLevel;
  /** Pre-rendered SLA line, tone decided server-side where `now` lives. */
  slaLine: string;
  slaBreached: boolean;
  /** Pre-rendered "Decision made · 2d ago · analyst-1" line, or null. */
  lastEventLine: string | null;
  documentCount: number;
  assignedTo: string | null;
}

export function QueueRow({
  href,
  className,
  preview,
  children,
}: {
  href: string;
  className: string;
  preview: CasePreview;
  children: ReactNode;
}) {
  const router = useRouter();
  const [position, setPosition] = useState<{ x: number; y: number } | null>(
    null,
  );
  const rowRef = useRef<HTMLTableRowElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setPosition(null);
  }, []);

  const scheduleShow = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const rect = rowRef.current?.getBoundingClientRect();
      if (!rect) return;
      // Below the row, clamped into the viewport; above it when the row
      // sits in the bottom band where "below" would clip.
      const x = Math.min(
        Math.max(8, rect.left + 24),
        window.innerWidth - PANEL_WIDTH_PX - 8,
      );
      const below = rect.bottom + 4;
      const y =
        below + PANEL_EST_HEIGHT_PX > window.innerHeight
          ? rect.top - PANEL_EST_HEIGHT_PX - 4
          : below;
      setPosition({ x, y });
    }, HOVER_INTENT_MS);
  }, []);

  // A preview pinned to a row that has scrolled out from under it is worse
  // than none: first scroll/wheel tick dismisses, for as long as it is open.
  useEffect(() => {
    if (!position) return;
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    window.addEventListener("wheel", hide, { passive: true });
    return () => {
      window.removeEventListener("scroll", hide, { capture: true });
      window.removeEventListener("wheel", hide);
    };
  }, [position, hide]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // The whole row navigates, but only on a plain left click that did not land
  // on a real control: modified clicks (new tab) and the applicant anchor
  // keep their native behaviour.
  const onClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const target = event.target as HTMLElement;
    if (target.closest("a, button")) return;
    router.push(href);
  };

  return (
    <>
      <tr
        ref={rowRef}
        onClick={onClick}
        onMouseEnter={scheduleShow}
        onMouseLeave={hide}
        className={`${className} cursor-pointer`}
      >
        {children}
      </tr>
      {position
        ? createPortal(
            <div
              role="tooltip"
              className="fixed z-20 border border-[var(--separator-primary)] bg-surface-primary p-[var(--space-150)] shadow-[0_2px_8px_#00000033]"
              style={{
                left: position.x,
                top: position.y,
                width: PANEL_WIDTH_PX,
              }}
            >
              <div className="flex items-baseline justify-between gap-[var(--space-150)]">
                <p className="truncate text-[13px] font-semibold text-content-primary">
                  {preview.applicantName}
                </p>
                <span className="numeric shrink-0 text-[11px] text-content-secondary">
                  {preview.caseId}
                </span>
              </div>

              <div className="mt-[var(--space-100)] flex flex-wrap items-center gap-[var(--space-75)]">
                <Badge
                  tone={statusTone(preview.status)}
                  title={STATUS_EXPLANATION[preview.status]}
                >
                  {formatStatus(preview.status)}
                </Badge>
                <Badge
                  tone={riskTone(preview.riskLevel)}
                  title={RISK_EXPLANATION[preview.riskLevel]}
                >
                  {formatRisk(preview.riskLevel)} risk
                </Badge>
              </div>

              <dl className="mt-[var(--space-100)] space-y-[var(--space-50)] text-[11px]">
                <PreviewLine label="SLA">
                  <span
                    className={
                      preview.slaBreached
                        ? "font-semibold text-[var(--content-attention)]"
                        : "text-content-primary"
                    }
                  >
                    {preview.slaLine}
                  </span>
                </PreviewLine>
                <PreviewLine label="Screening">
                  <span className="text-content-secondary">
                    SENTRY sanctions screening runs on the case file
                  </span>
                </PreviewLine>
                <PreviewLine label="Last event">
                  <span className="text-content-primary">
                    {preview.lastEventLine ?? "No audit events yet"}
                  </span>
                </PreviewLine>
                <PreviewLine label="Docs / owner">
                  <span className="numeric text-content-primary">
                    {preview.documentCount}
                  </span>{" "}
                  <span className="numeric text-content-secondary">
                    {"· "}
                    {preview.assignedTo ?? "unassigned"}
                  </span>
                </PreviewLine>
              </dl>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function PreviewLine({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-[var(--space-100)]">
      <dt className="notation text-content-secondary">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

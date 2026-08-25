// app/apps/[slug]/page.tsx
// Mocked first screen for each estate application this build does not ship.
// One template, twelve config entries (mock-data.ts). The page exists to make
// the estate argument concrete - what each app's landing page would be, built
// from the live app's own grid, tokens and layout - while remaining honest:
// a permanent MOCKUP badge (visible in both explainer states, like ENV:
// DEMO), static hand-written data, and not one wired control.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DataGrid, type DataGridColumn } from "@/components/data-grid";
import {
  NAV_ENTRIES,
  NAV_STATUS_LABEL,
} from "@/components/shell/nav-data";
import { MOCK_APP_PAGES, type MockCell, type MockKpi } from "./mock-data";

const KPI_TONE_CLASSES: Record<string, string> = {
  positive: "text-positive-text",
  negative: "text-negative-text",
  warning: "text-warning-text",
  info: "text-info-text",
};

const CELL_TONE_CLASSES: Record<string, string> = {
  positive: "border-positive-base bg-positive-tint text-positive-text",
  negative: "border-negative-base bg-negative-tint text-negative-text",
  warning: "border-warning-base bg-warning-tint text-warning-text",
  info: "border-info-base bg-info-tint text-info-text",
  neutral: "border-neutral-base bg-neutral-tint text-neutral-text",
};

function renderCell(cell: MockCell) {
  if (typeof cell === "string") return cell;
  return (
    <span
      className={`notation border px-[var(--space-50)] ${CELL_TONE_CLASSES[cell.tone]}`}
    >
      {cell.text}
    </span>
  );
}

function KpiCard({ kpi }: { kpi: MockKpi }) {
  return (
    <div className="flex min-w-[160px] flex-1 flex-col gap-[var(--space-25)] border border-separator-secondary bg-surface-primary p-[var(--space-150)]">
      <span className="notation text-content-secondary">{kpi.label}</span>
      <span
        className={`font-mono text-[24px] leading-none ${
          kpi.tone ? KPI_TONE_CLASSES[kpi.tone] : "text-content-primary"
        }`}
      >
        {kpi.value}
      </span>
      {kpi.hint ? (
        <span className="text-[11px] text-content-secondary">{kpi.hint}</span>
      ) : null}
    </div>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = MOCK_APP_PAGES[slug];
  return { title: page ? `${page.title} - Meridian` : "Meridian" };
}

export default async function MockAppPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = MOCK_APP_PAGES[slug];
  const entry = NAV_ENTRIES.find((candidate) => candidate.id === slug);
  if (!page || !entry || entry.status === "live") notFound();

  type Row = { key: string; cells: readonly MockCell[] };
  const rows: Row[] = page.rows.map((cells, index) => ({
    key: `row-${index}`,
    cells,
  }));
  const columns: DataGridColumn<Row>[] = page.columns.map((column, index) => ({
    key: column.key,
    header: column.header,
    align: column.align,
    width: column.width,
    render: (row: Row) => renderCell(row.cells[index]),
  }));

  return (
    <div className="mx-auto w-full max-w-[1180px] p-[var(--space-300)]">
      <header className="mb-[var(--space-200)]">
        <div className="flex items-center gap-[var(--space-100)]">
          <p className="notation text-content-secondary">
            {NAV_STATUS_LABEL[entry.status]}
          </p>
          <span
            title="Static illustration of this application's first screen. Nothing on this page is wired: no database, no actions, no live data."
            className="notation border border-warning-base bg-warning-tint px-[var(--space-50)] py-[var(--space-25)] text-warning-text"
          >
            MOCKUP
          </span>
        </div>
        <h1 className="mt-[var(--space-50)]">{page.title}</h1>
        <p className="label-text mt-[var(--space-100)] max-w-2xl font-normal">
          {page.subtitle}
        </p>
      </header>

      <div className="mb-[var(--space-200)] flex flex-wrap gap-[var(--space-100)]">
        {page.kpis.map((kpi) => (
          <KpiCard key={kpi.label} kpi={kpi} />
        ))}
      </div>

      <DataGrid
        variant="grid"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.key}
        caption={page.tableCaption}
      />

      {entry.modal ? (
        <section
          className="mt-[var(--space-200)] border border-separator-secondary border-l-2 border-l-info-base bg-info-tint p-[var(--space-200)]"
          data-demo-note=""
        >
          <p className="notation text-info-text">WHAT THIS APP WOULD BE</p>
          <p className="mt-[var(--space-50)] max-w-3xl">{entry.modal.whatItIs}</p>
          {entry.modal.wouldCall ? (
            <p className="mt-[var(--space-100)] flex flex-wrap items-baseline gap-[var(--space-50)]">
              <span className="notation text-content-secondary">
                Would call
              </span>
              {entry.modal.wouldCall.map((system) => (
                <span
                  key={system}
                  className="notation border border-separator-secondary bg-surface-primary px-[var(--space-50)]"
                >
                  {system}
                </span>
              ))}
            </p>
          ) : null}
          {entry.modal.migration ? (
            <p className="label-text mt-[var(--space-100)] max-w-3xl font-normal">
              {entry.modal.migration}
            </p>
          ) : null}
          {entry.modal.build ? (
            <p className="label-text mt-[var(--space-100)] max-w-3xl font-normal">
              {entry.modal.build}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

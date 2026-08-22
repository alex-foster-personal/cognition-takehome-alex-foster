import { Fragment, type ReactNode } from "react";
import type { Tone } from "@/lib/display";

// Shared data grid. FROZEN after S1, with one disclosed additive extension:
// the optional `renderRow` prop (integration pass) - the default row path is
// unchanged, so existing consumers render byte-for-byte as before.
//
// Two variants, one component, because the queue table and the case-detail
// record table must not drift into two different tables:
//
//   grid   - the queue. Cells truncate with an ellipsis, one line per row.
//   record - case detail. Cells wrap naturally; nothing is ever truncated,
//            because a truncated applicant name or reason is a compliance
//            problem, not a layout preference.
//
// Both variants: 36px header and 36px body rows, header background identical
// to the body with secondary-ink header text, 1px half-height vertical column
// separators, hairline row separators, no zebra striping, hover and selected
// tints from the accent ramp. Numeric columns are right-aligned and set in the
// mono face by passing `align: "right"`.

export interface DataGridColumn<Row> {
  /** Stable key; also the React key for the cell. */
  key: string;
  header: ReactNode;
  /** Any CSS width, e.g. `"120px"` or `"20%"`. Omit for auto. */
  width?: string;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
}

export interface DataGridProps<Row> {
  variant?: "grid" | "record";
  columns: readonly DataGridColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  /** Whole-row tint; must agree with the row's status badge. */
  rowTone?: (row: Row) => Tone | null;
  selectedRowKey?: string | null;
  onRowClick?: (row: Row) => void;
  emptyMessage?: ReactNode;
  caption?: ReactNode;
  /**
   * ADDITIVE: replaces the default `<tr>` for each row. Receives the rendered
   * cells and the row className DataGrid would have applied; must render a
   * `<tr>` (plus, at most, portalled chrome). The queue uses this for its
   * clickable rows with hover previews; callers that omit it (audit) get the
   * default row unchanged.
   */
  renderRow?: (row: Row, cells: ReactNode, className: string) => ReactNode;
}

const ROW_TONE_CLASSES: Record<Tone, string> = {
  positive: "bg-positive-tint",
  negative: "bg-negative-tint",
  warning: "bg-warning-tint",
  info: "bg-info-tint",
  neutral: "",
};

export function DataGrid<Row>({
  variant = "grid",
  columns,
  rows,
  rowKey,
  rowTone,
  selectedRowKey = null,
  onRowClick,
  emptyMessage = "No rows.",
  caption,
  renderRow,
}: DataGridProps<Row>) {
  const cellBase =
    "px-[var(--space-100)] align-middle border-b border-b-[var(--separator-tertiary)]";
  const cellVariant =
    variant === "grid"
      ? "h-[var(--size-row)] whitespace-nowrap overflow-hidden text-ellipsis"
      : "py-[var(--space-100)] align-top whitespace-normal break-words";

  return (
    <table className="w-full border-collapse bg-surface-primary text-left table-fixed">
      {caption ? (
        <caption className="label-text text-left pb-[var(--space-100)]">
          {caption}
        </caption>
      ) : null}
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th
              key={column.key}
              scope="col"
              style={column.width ? { width: column.width } : undefined}
              className={[
                "label-text relative h-[var(--size-row)] px-[var(--space-100)] font-semibold uppercase tracking-[0.08em] text-[10px]",
                "border-b border-b-[var(--separator-secondary)] bg-surface-primary",
                column.align === "right" ? "text-right" : "text-left",
                // Half-height, vertically centred column separator - the
                // characteristic detail. First column has no leading rule.
                index > 0
                  ? "before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-[var(--separator-tertiary)] before:content-['']"
                  : "",
              ].join(" ")}
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td
              colSpan={columns.length}
              className={`${cellBase} h-[var(--size-row)] text-content-secondary`}
            >
              {emptyMessage}
            </td>
          </tr>
        ) : (
          rows.map((row) => {
            const key = rowKey(row);
            const tone = rowTone?.(row) ?? null;
            const isSelected =
              selectedRowKey !== null && selectedRowKey === key;
            const rowClassName = [
              // Selection outranks the tone tint: two background utilities
              // on one row resolve by stylesheet order, not by intent, so
              // the tone class is dropped while the row is selected.
              tone && !isSelected ? ROW_TONE_CLASSES[tone] : "",
              // Every row reserves the selection border so selecting one
              // recolours 2px rather than adding it and nudging the grid.
              "border-y",
              isSelected
                ? "bg-selectable-selected border-y-[var(--accent-500)]"
                : "border-y-transparent hover:bg-selectable-hover",
              onRowClick ? "cursor-pointer" : "",
            ].join(" ");
            const cells = columns.map((column) => (
              <td
                key={column.key}
                className={[
                  cellBase,
                  cellVariant,
                  column.align === "right" ? "numeric" : "",
                ].join(" ")}
              >
                {column.render(row)}
              </td>
            ));
            if (renderRow) {
              return (
                <Fragment key={key}>
                  {renderRow(row, cells, rowClassName)}
                </Fragment>
              );
            }
            return (
              <tr
                key={key}
                aria-selected={isSelected || undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={rowClassName}
              >
                {cells}
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
}

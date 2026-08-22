// URL state for /queue. The URL is the only place queue state lives: every
// filter, the derived view, the sort, and the page number are shareable, and
// the page re-reads them on the server rather than mirroring them into
// component state.
//
// URL scheme (reference parity):
//
//   status=open,in_review   comma-joined; the explicit sentinel `status=all`
//                           means "no status constraint". An absent param
//                           applies the landing default (open + in_review) -
//                           a review queue opens on the cases that need
//                           working, not on two years of decided history.
//   view=sla|unassigned     the two predicates the frozen `CaseFilters` shape
//                           cannot express (contracts/ui.contract.md section
//                           6): staleness is derived from `slaDueAt` plus the
//                           clock, and `assignedTo` is a `string`, so it can
//                           name an assignee but cannot express the absence
//                           of one. Both are applied in the page over the
//                           COMPLETE `listCases` result, never a page slice.
//   sort=age&dir=desc       presentation sort; defaults omitted from hrefs.
//
// Older forms are still ACCEPTED on read so bookmarks keep working: repeated
// `status` params, `sla=past`, `assignee=unassigned`, and the previous seam
// field names in `sort`.

import type { CaseFilters, CaseStatus, RiskLevel } from "@/contracts/types";
import type { CaseSort } from "@/lib/data";

export const PAGE_SIZE = 50;

/** Legacy unassigned sentinel, read as `view=unassigned`; not a user id. */
export const UNASSIGNED = "unassigned";

/** The `status=all` sentinel: an explicit "no status constraint". */
export const ALL_STATUSES = "all";

/** Landing default: live work. Applied only when the URL has no status param. */
export const DEFAULT_STATUS: readonly CaseStatus[] = ["open", "in_review"];

const STATUSES: readonly CaseStatus[] = [
  "open",
  "in_review",
  "approved",
  "rejected",
  "escalated",
];

const RISKS: readonly RiskLevel[] = ["low", "medium", "high"];

//----------------------------------------------------------------------
// sorting
//----------------------------------------------------------------------

// One sort field per visible column. Four of them the frozen data seam can
// order in SQL (`toCaseSort`); the other three are presentation-layer sorts
// the page applies over the returned rows, because widening `listCases` for a
// display concern would spend the contract freeze.
export const SORT_FIELDS = [
  "case",
  "applicant",
  "docs",
  "status",
  "risk",
  "age",
  "assignee",
] as const;

export type SortField = (typeof SORT_FIELDS)[number];

export interface QueueSort {
  field: SortField;
  direction: "asc" | "desc";
}

/** Age descending: the oldest open work first. */
export const DEFAULT_SORT: QueueSort = { field: "age", direction: "desc" };

/** Previous URL forms used the seam's field names; keep those links alive. */
const LEGACY_SORT_FIELDS: Record<string, SortField> = {
  id: "case",
  riskLevel: "risk",
  createdAt: "age",
  updatedAt: "age",
  slaDueAt: "age",
};

/**
 * The seam-expressible half of a queue sort, or undefined for the three
 * presentation-layer fields. "Age" descends as `createdAt` ascends, so the
 * direction flips at this boundary and nowhere else.
 */
export function toCaseSort(sort: QueueSort): CaseSort | undefined {
  switch (sort.field) {
    case "case":
      return { field: "id", direction: sort.direction };
    case "status":
      return { field: "status", direction: sort.direction };
    case "risk":
      return { field: "riskLevel", direction: sort.direction };
    case "age":
      return {
        field: "createdAt",
        direction: sort.direction === "desc" ? "asc" : "desc",
      };
    case "applicant":
    case "docs":
    case "assignee":
      return undefined;
    default: {
      const exhaustive: never = sort.field;
      throw new Error(`toCaseSort: unhandled sort field ${exhaustive}`);
    }
  }
}

//----------------------------------------------------------------------
// parsing
//----------------------------------------------------------------------

/** Next passes repeated params as arrays and single ones as strings. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

export type QueueView = "sla" | "unassigned";

export interface QueueQuery {
  /** Resolved statuses: the landing default when the URL carries no param. */
  status: CaseStatus[];
  /** True when the URL carried an explicit status param (incl. `all`). */
  statusExplicit: boolean;
  riskLevel: RiskLevel[];
  /** A user id, or null for "any assignee". */
  assignee: string | null;
  query: string;
  view: QueueView | null;
  sort: QueueSort;
  page: number;
}

function values(raw: string | string[] | undefined): string[] {
  if (raw === undefined) return [];
  const list = Array.isArray(raw) ? raw : [raw];
  return list
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function first(raw: string | string[] | undefined): string {
  return values(raw)[0] ?? "";
}

/** Free text is taken whole: unlike the enum params it may contain commas. */
function text(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value?.trim() ?? "";
}

export function parseQueueQuery(params: RawSearchParams): QueueQuery {
  const statusExplicit = params.status !== undefined;
  const statusValues = values(params.status);
  const status = !statusExplicit
    ? [...DEFAULT_STATUS]
    : statusValues.includes(ALL_STATUSES)
      ? []
      : statusValues.filter((value): value is CaseStatus =>
          (STATUSES as readonly string[]).includes(value),
        );

  const riskLevel = values(params.risk).filter((value): value is RiskLevel =>
    (RISKS as readonly string[]).includes(value),
  );

  const rawAssignee = first(params.assignee);
  const rawView = first(params.view);
  const view: QueueView | null =
    rawView === "sla" || rawView === "unassigned"
      ? rawView
      : first(params.sla) === "past"
        ? "sla"
        : rawAssignee === UNASSIGNED
          ? "unassigned"
          : null;
  const assignee =
    rawAssignee && rawAssignee !== UNASSIGNED ? rawAssignee : null;

  const rawSort = first(params.sort);
  const field: SortField = (SORT_FIELDS as readonly string[]).includes(rawSort)
    ? (rawSort as SortField)
    : (LEGACY_SORT_FIELDS[rawSort] ?? DEFAULT_SORT.field);
  const direction = first(params.dir) === "asc" ? "asc" : "desc";

  const pageNumber = Number.parseInt(first(params.page), 10);
  const page = Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  return {
    status,
    statusExplicit,
    riskLevel,
    assignee,
    query: text(params.q),
    view,
    sort: { field, direction },
    page,
  };
}

/** The subset of the query the frozen seam can express. */
export function toCaseFilters(query: QueueQuery): CaseFilters {
  const filters: CaseFilters = {};
  if (query.status.length > 0) filters.status = query.status;
  if (query.riskLevel.length > 0) filters.riskLevel = query.riskLevel;
  if (query.assignee !== null) filters.assignedTo = query.assignee;
  if (query.query.length > 0) filters.query = query.query;
  return filters;
}

/** True when any control differs from the untouched landing URL. */
export function isFiltered(query: QueueQuery): boolean {
  return (
    query.statusExplicit ||
    query.riskLevel.length > 0 ||
    query.assignee !== null ||
    query.query !== "" ||
    query.view !== null
  );
}

export interface QueryOverrides {
  status?: readonly CaseStatus[];
  riskLevel?: readonly RiskLevel[];
  assignee?: string | null;
  query?: string;
  view?: QueueView | null;
  sort?: QueueSort;
  page?: number;
}

/**
 * Rebuilds `/queue?...` from the current query plus the given overrides.
 * Status is always stated explicitly (comma-joined, or the `all` sentinel) so
 * a link built from any state reproduces that state rather than snapping back
 * to the landing default.
 */
export function queueHref(
  query: QueueQuery,
  overrides: QueryOverrides = {},
): string {
  const next = {
    ...query,
    ...overrides,
    status: [...(overrides.status ?? query.status)],
    riskLevel: [...(overrides.riskLevel ?? query.riskLevel)],
  };
  const params = new URLSearchParams();
  params.set(
    "status",
    next.status.length > 0 ? next.status.join(",") : ALL_STATUSES,
  );
  if (next.riskLevel.length > 0) params.set("risk", next.riskLevel.join(","));
  if (next.assignee) params.set("assignee", next.assignee);
  if (next.query) params.set("q", next.query);
  if (next.view) params.set("view", next.view);
  if (
    next.sort.field !== DEFAULT_SORT.field ||
    next.sort.direction !== DEFAULT_SORT.direction
  ) {
    params.set("sort", next.sort.field);
    if (next.sort.direction !== DEFAULT_SORT.direction) {
      params.set("dir", next.sort.direction);
    }
  }
  if (next.page > 1) params.set("page", String(next.page));
  return `/queue?${params.toString()}`;
}

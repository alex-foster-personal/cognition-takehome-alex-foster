// URL state for /queue. The URL is the only place queue state lives: every
// filter, the sort, and the page number are shareable, and the page re-reads
// them on the server rather than mirroring them into component state.
//
// Two of the queue's controls cannot be expressed through the frozen
// `CaseFilters` shape (contracts/ui.contract.md §6) and are therefore applied
// on the server, over the COMPLETE `listCases` result, never over a page slice:
//
//   - `sla=past`   - staleness is derived from `slaDueAt` plus the clock and
//                    has no filter member.
//   - `assignee=unassigned` - `CaseFilters.assignedTo` is `string | undefined`,
//                    so "assigned to nobody" is not expressible; passing `""`
//                    would match no row rather than the null ones.
//
// Both are reported to the orchestrator as data-seam gaps rather than fixed by
// widening the frozen contract.

import type { CaseFilters, CaseStatus, RiskLevel } from "@/contracts/types";
import type { CaseSort, CaseSortField } from "@/lib/data";

export const PAGE_SIZE = 25;

/** The unassigned sentinel the assignee parameter uses; not a user id. */
export const UNASSIGNED = "unassigned";

export const SORT_FIELDS: readonly CaseSortField[] = [
  "id",
  "status",
  "riskLevel",
  "createdAt",
  "updatedAt",
  "slaDueAt",
];

const STATUSES: readonly CaseStatus[] = [
  "open",
  "in_review",
  "approved",
  "rejected",
  "escalated",
];

const RISKS: readonly RiskLevel[] = ["low", "medium", "high"];

export const DEFAULT_SORT: CaseSort = { field: "updatedAt", direction: "desc" };

/** Next passes repeated params as arrays and single ones as strings. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface QueueQuery {
  status: CaseStatus[];
  riskLevel: RiskLevel[];
  /** A user id, the `unassigned` sentinel, or null for "any". */
  assignee: string | null;
  query: string;
  /** True when the view is restricted to live cases past their SLA. */
  pastSla: boolean;
  sort: CaseSort;
  page: number;
}

function values(raw: string | string[] | undefined): string[] {
  if (raw === undefined) return [];
  const list = Array.isArray(raw) ? raw : [raw];
  return list.flatMap((entry) => entry.split(",")).map((entry) => entry.trim()).filter(Boolean);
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
  const status = values(params.status).filter((value): value is CaseStatus =>
    (STATUSES as readonly string[]).includes(value),
  );
  const riskLevel = values(params.risk).filter((value): value is RiskLevel =>
    (RISKS as readonly string[]).includes(value),
  );
  const assignee = first(params.assignee) || null;
  const query = text(params.q);

  const sortField = first(params.sort);
  const direction = first(params.dir) === "asc" ? "asc" : "desc";
  const sort: CaseSort = (SORT_FIELDS as readonly string[]).includes(sortField)
    ? { field: sortField as CaseSortField, direction }
    : DEFAULT_SORT;

  const pageNumber = Number.parseInt(first(params.page), 10);
  const page = Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  return {
    status,
    riskLevel,
    assignee,
    query,
    pastSla: first(params.sla) === "past",
    sort,
    page,
  };
}

/** The subset of the query the frozen seam can express. */
export function toCaseFilters(query: QueueQuery): CaseFilters {
  const filters: CaseFilters = {};
  if (query.status.length > 0) filters.status = query.status;
  if (query.riskLevel.length > 0) filters.riskLevel = query.riskLevel;
  if (query.assignee !== null && query.assignee !== UNASSIGNED) {
    filters.assignedTo = query.assignee;
  }
  if (query.query.length > 0) filters.query = query.query;
  return filters;
}

export function isDefaultSort(sort: CaseSort): boolean {
  return sort.field === DEFAULT_SORT.field && sort.direction === DEFAULT_SORT.direction;
}

export interface QueryOverrides {
  status?: readonly CaseStatus[];
  riskLevel?: readonly RiskLevel[];
  assignee?: string | null;
  query?: string;
  pastSla?: boolean;
  sort?: CaseSort;
  page?: number;
}

/** Rebuilds `/queue?...` from the current query plus the given overrides. */
export function queueHref(query: QueueQuery, overrides: QueryOverrides = {}): string {
  const next: QueueQuery = {
    ...query,
    ...overrides,
    status: [...(overrides.status ?? query.status)],
    riskLevel: [...(overrides.riskLevel ?? query.riskLevel)],
  };
  const params = new URLSearchParams();
  for (const status of next.status) params.append("status", status);
  for (const risk of next.riskLevel) params.append("risk", risk);
  if (next.assignee) params.set("assignee", next.assignee);
  if (next.query) params.set("q", next.query);
  if (next.pastSla) params.set("sla", "past");
  if (!isDefaultSort(next.sort)) {
    params.set("sort", next.sort.field);
    params.set("dir", next.sort.direction);
  }
  if (next.page > 1) params.set("page", String(next.page));
  const search = params.toString();
  return search ? `/queue?${search}` : "/queue";
}

// seed/oddities.ts
// The named hazards from seed/ODDITIES.md, as data. They are pinned here
// rather than left to chance in the generator: every id quoted in
// ODDITIES.md is a promise the seed keeps on every run, and a test or a demo
// script may target any of them directly.

/** Unicode and RTL applicant names, 14 rows (ODDITIES row 1). */
export const UNICODE_APPLICANTS: readonly {
  id: string;
  fullName: string;
  nationality: string;
}[] = [
  { id: "app-0113", fullName: "محمد الفهد", nationality: "AE" },
  { id: "app-0163", fullName: "דוד בן־יהודה", nationality: "IL" },
  { id: "app-0317", fullName: "陈静", nationality: "CN" },
  { id: "app-0406", fullName: "田中さくら", nationality: "JP" },
  { id: "app-0459", fullName: "김민준", nationality: "KR" },
  { id: "app-0575", fullName: "Дмитрий Волков", nationality: "RU" },
  { id: "app-0758", fullName: "Παναγιώτης Δημητρίου", nationality: "GR" },
  { id: "app-0792", fullName: "अनिका शर्मा", nationality: "IN" },
  { id: "app-0795", fullName: "สมชาย ใจดี", nationality: "TH" },
  { id: "app-0812", fullName: "Nguyễn Thị Hương", nationality: "VN" },
  { id: "app-0832", fullName: "გიორგი მამულაშვილი", nationality: "GE" },
  { id: "app-0854", fullName: "Արամ Հարությունյան", nationality: "AM" },
  { id: "app-1113", fullName: "አበበ ተስፋዬ", nationality: "ET" },
  { id: "app-1138", fullName: "முருகன் ராஜா", nationality: "LK" },
];

/**
 * Duplicate applicants with conflicting DOBs, 4 pairs (ODDITIES row 2). The
 * shared identity is generated once per pair, before the applicant loop, so
 * the two rows cannot drift apart: only the DOB differs, by one day.
 */
export const DUPLICATE_PAIRS: readonly {
  ids: readonly [string, string];
  fullName: string;
  nationality: string;
  dateOfBirth: readonly [string, string];
}[] = [
  {
    ids: ["app-0050", "app-0051"],
    fullName: "David Berg",
    nationality: "DE",
    dateOfBirth: ["1962-07-07", "1962-07-08"],
  },
  {
    ids: ["app-0300", "app-0301"],
    fullName: "Chiara Kovac",
    nationality: "HR",
    dateOfBirth: ["1990-01-16", "1990-01-17"],
  },
  {
    ids: ["app-0700", "app-0701"],
    fullName: "Miguel Delgado",
    nationality: "ES",
    dateOfBirth: ["1978-09-18", "1978-09-19"],
  },
  {
    ids: ["app-0900", "app-0901"],
    fullName: "Adrian Nwosu",
    nationality: "NG",
    dateOfBirth: ["2003-11-11", "2003-11-12"],
  },
];

/** The applicant holding 40 linked cases: case-1161..case-1200 (ODDITIES row 3). */
export const MULTI_CASE_APPLICANT = {
  id: "app-1161",
  fullName: "Chidinma Okafor",
  nationality: "NG",
  dateOfBirth: "1981-02-19",
  caseCount: 40,
} as const;

/**
 * Reinforced stale `in_review` cases, past SLA (ODDITIES row 4). Many more
 * rows are organically stale; these 20 are guaranteed, so a test can target
 * them by id.
 */
export const STALE_IN_REVIEW_CASES: readonly string[] = [
  "case-0012",
  "case-0022",
  "case-0063",
  "case-0091",
  "case-0203",
  "case-0231",
  "case-0378",
  "case-0485",
  "case-0535",
  "case-0597",
  "case-0631",
  "case-0675",
  "case-0706",
  "case-0745",
  "case-0812",
  "case-0864",
  "case-0916",
  "case-0957",
  "case-0966",
  "case-1141",
];

/** `in_review` rows whose SLA has elapsed at BASE_NOW (ODDITIES row 4 note). */
export const STALE_IN_REVIEW_TOTAL = 263;

/** Total `in_review` rows, stale and not. */
export const IN_REVIEW_TOTAL = 288;

/**
 * Cases whose (single) decision predates the mandatory-reason rule and
 * therefore stores `reason = ''` with `is_legacy_missing_reason = 1`
 * (ODDITIES row 5). ODDITIES names four case/decision pairs; the decision id
 * is a function of how many decisions precede the case, which the generator
 * pins with LEGACY_DECISION_CHECKPOINTS below.
 */
export const LEGACY_NAMED_CASES: readonly {
  caseId: string;
  decisionId: string;
  action: "approve" | "reject";
}[] = [
  { caseId: "case-0001", decisionId: "dec-00001", action: "reject" },
  { caseId: "case-0058", decisionId: "dec-00035", action: "approve" },
  { caseId: "case-0194", decisionId: "dec-00122", action: "reject" },
  { caseId: "case-1195", decisionId: "dec-00756", action: "approve" },
];

export const LEGACY_MISSING_REASON_TOTAL = 30;

/**
 * Decision ids are allocated in case order, so ODDITIES' named
 * case/decision pairs only hold if an exact number of decisions precede each
 * named case. `decisionsBefore` is the count of decision rows belonging to
 * cases with a lower index than `caseNumber`.
 */
export const LEGACY_DECISION_CHECKPOINTS: readonly {
  caseNumber: number;
  decisionsBefore: number;
}[] = [
  { caseNumber: 1, decisionsBefore: 0 },
  { caseNumber: 58, decisionsBefore: 34 },
  { caseNumber: 194, decisionsBefore: 121 },
  { caseNumber: 1195, decisionsBefore: 755 },
];

/**
 * Timezone-boundary timestamps, 20 rows with a non-`Z`, and mostly
 * non-whole-hour, UTC offset (ODDITIES row 6). The four rows ODDITIES quotes
 * verbatim carry their exact literal; the rest are pinned here so the total
 * is exactly 20 and every one of them is reproducible.
 */
export const TZ_BOUNDARY_ROWS: readonly {
  caseId: string;
  field: "createdAt" | "updatedAt" | "slaDueAt";
  /** Rendered literal. The instant is `Date.parse(literal)`. */
  literal: string;
}[] = [
  {
    caseId: "case-0448",
    field: "updatedAt",
    literal: "2026-03-22T08:00:00.000+05:45",
  },
  {
    caseId: "case-0678",
    field: "slaDueAt",
    literal: "2026-05-10T09:00:00.000+14:00",
  },
  {
    caseId: "case-0119",
    field: "createdAt",
    literal: "2026-06-23T18:00:00.000-12:00",
  },
  {
    caseId: "case-0289",
    field: "createdAt",
    literal: "2026-06-04T08:00:00.000-03:30",
  },
  {
    caseId: "case-0037",
    field: "createdAt",
    literal: "2025-11-14T07:30:00.000+05:30",
  },
  {
    caseId: "case-0142",
    field: "updatedAt",
    literal: "2026-01-09T16:45:00.000+08:45",
  },
  {
    caseId: "case-0221",
    field: "slaDueAt",
    literal: "2026-02-18T11:00:00.000+10:30",
  },
  {
    caseId: "case-0333",
    field: "createdAt",
    literal: "2025-09-02T06:15:00.000-09:30",
  },
  {
    caseId: "case-0407",
    field: "updatedAt",
    literal: "2026-04-01T13:20:00.000+04:30",
  },
  {
    caseId: "case-0512",
    field: "slaDueAt",
    literal: "2026-05-27T10:00:00.000+13:45",
  },
  {
    caseId: "case-0604",
    field: "createdAt",
    literal: "2025-12-11T21:10:00.000+12:45",
  },
  {
    caseId: "case-0733",
    field: "updatedAt",
    literal: "2026-06-30T09:05:00.000-02:30",
  },
  {
    caseId: "case-0818",
    field: "slaDueAt",
    literal: "2026-07-14T15:00:00.000+03:30",
  },
  {
    caseId: "case-0871",
    field: "createdAt",
    literal: "2025-10-08T04:40:00.000+06:30",
  },
  {
    caseId: "case-0940",
    field: "updatedAt",
    literal: "2026-02-02T19:25:00.000-04:30",
  },
  {
    caseId: "case-1005",
    field: "slaDueAt",
    literal: "2026-08-01T08:00:00.000+09:30",
  },
  {
    caseId: "case-1064",
    field: "createdAt",
    literal: "2026-01-27T23:55:00.000+11:30",
  },
  {
    caseId: "case-1102",
    field: "updatedAt",
    literal: "2026-03-05T05:35:00.000-11:00",
  },
  {
    caseId: "case-1150",
    field: "slaDueAt",
    literal: "2026-08-12T12:00:00.000+05:45",
  },
  {
    caseId: "case-1177",
    field: "createdAt",
    literal: "2026-04-19T17:50:00.000-12:00",
  },
];

/**
 * Cases carrying two decisions, analyst first and supervisor second
 * (ODDITIES row 7). ODDITIES names five; the remaining 24 are pinned here so
 * the total is exactly 29 on every run.
 */
export const SUPERSEDED_CASES: readonly string[] = [
  // Named in ODDITIES.
  "case-0048",
  "case-0112",
  "case-0154",
  "case-0244",
  "case-0285",
  // The rest of the 29.
  "case-0316",
  "case-0349",
  "case-0392",
  "case-0421",
  "case-0466",
  "case-0503",
  "case-0548",
  "case-0576",
  "case-0619",
  "case-0654",
  "case-0688",
  "case-0721",
  "case-0769",
  "case-0803",
  "case-0847",
  "case-0885",
  "case-0921",
  "case-0958",
  "case-0994",
  "case-1032",
  "case-1078",
  "case-1124",
  "case-1198",
  "case-1199",
];

/**
 * Total cases carrying exactly two decisions, on every run: the 29
 * SUPERSEDED_CASES above (analyst then supervisor, pinned by id) plus
 * organic ones the history-padding pass in seed/generate.ts adds to other
 * eligible single-decision terminal cases (first decision role always
 * outranked by the final decision's role - see seed/verify.ts). A real
 * number taken from a live `npm run db:reset` run, like EXPECTED_COUNTS.
 */
export const TOTAL_TWO_DECISION_CASES = 194;

/** Expected row counts, asserted by the seed itself (ODDITIES "Row counts"). */
export const EXPECTED_COUNTS = {
  users: 9,
  applicants: 1161,
  kyc_cases: 1200,
  decisions: 926,
  audit_events: 3968,
} as const;

/**
 * Frozen audit sentinels (contracts/ui.contract.md §6). These exact
 * substrings must be reachable through `listAuditEvents({ caseId })` for the
 * two anchors below, so they are carried by the anchors' `case_assigned` row.
 */
export const AUDIT_SENTINELS = {
  "case-supervisor-decided": "high-risk exposure, needs a second look",
  "case-analyst-decided": "adverse-media hit flagged for supervisor review",
} as const;

/** The six ids the acceptance oracle addresses by name. */
export const ANCHOR_CASE_IDS = [
  "case-fresh-open",
  "case-supervisor-decided",
  "case-analyst-decided",
  "case-admin-decided",
  "case-approved-1",
  "case-query-target",
] as const;

/** Applicant name the queue oracle's `query: "Testperson"` filter matches. */
export const ANCHOR_QUERY_APPLICANT_NAME = "Ingrid Testperson";

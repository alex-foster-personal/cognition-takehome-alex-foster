// seed/generate.ts
// The deterministic generator behind seed/seed.ts. It produces plain row
// objects and never touches the database, so the same output can be asserted
// in isolation and inserted inside a single transaction by the caller.
//
// Determinism rules (contracts/ui.contract.md §10, seed/ODDITIES.md):
//   - one seeded PRNG (SEED), no `Math.random`;
//   - one fixed clock (BASE_NOW), no `Date.now`;
//   - every id quoted in seed/ODDITIES.md is pinned in seed/oddities.ts and
//     placed by construction, not left to the RNG.

import { createPrng, type Prng } from "@/seed/prng";
import {
  ANCHOR_QUERY_APPLICANT_NAME,
  AUDIT_SENTINELS,
  DUPLICATE_PAIRS,
  EXPECTED_COUNTS,
  IN_REVIEW_TOTAL,
  LEGACY_DECISION_CHECKPOINTS,
  LEGACY_MISSING_REASON_TOTAL,
  LEGACY_NAMED_CASES,
  MULTI_CASE_APPLICANT,
  STALE_IN_REVIEW_CASES,
  STALE_IN_REVIEW_TOTAL,
  SUPERSEDED_CASES,
  TZ_BOUNDARY_ROWS,
  UNICODE_APPLICANTS,
} from "@/seed/oddities";
import type {
  CaseStatus,
  DecisionAction,
  RiskLevel,
  Role,
} from "@/contracts/types";

export const SEED = 20260819;
export const BASE_NOW = "2026-08-19T12:00:00.000Z";

const BASE_NOW_MS = Date.parse(BASE_NOW);
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** Oldest case creation instant: the seeded history spans ~19 months. */
const HISTORY_START_MS = Date.parse("2025-01-01T09:00:00.000Z");
/** Decisions taken before this instant predate the mandatory-reason rule. */
const MANDATORY_REASON_RULE_MS = Date.parse("2025-07-01T00:00:00.000Z");

const TERMINAL_STATUS_TARGETS: readonly {
  status: CaseStatus;
  count: number;
}[] = [
  { status: "approved", count: 380 },
  { status: "rejected", count: 250 },
  { status: "escalated", count: 102 },
];

/**
 * Cases carrying an initial `case_assigned` row (the pre-padding baseline,
 * unchanged since the padding pass below is strictly additive - see the
 * comment at its call site).
 */
const INITIAL_ASSIGNMENT_COUNT = 1047;

/**
 * The exact `decisions` row count the ORIGINAL (pre-padding) algorithm
 * produces: `planStatuses` below allocates terminal cases against this
 * fixed budget so the four LEGACY_DECISION_CHECKPOINTS - and therefore
 * `dec-00035` etc - land on the same cases every run. EXPECTED_COUNTS.decisions
 * is the different (larger) number generateSeedData's self-check asserts at
 * the very end, once the history-padding pass has added its own rows on top
 * of this baseline.
 */
const BASELINE_DECISION_COUNT = 761;

// --- history-padding rates ---------------------------------------------
// Case-page timelines used to carry, on average, only the synthetic
// "created" node plus one audit event. These rates drive a padding pass
// (below the main per-case loop) that gives most cases a small, plausible
// event history - an occasional reassignment, and sometimes an earlier
// decision a supervisor overrode - without touching a single id, count, or
// RNG draw the main loop and seed/ODDITIES.md already pin.
/** Chance of a 1st, 2nd, 3rd... reassignment on top of an existing assignment. */
const REASSIGN_CONTINUE_RATES: readonly number[] = [
  0.86, 0.68, 0.5, 0.32, 0.16,
];
/** Share of eligible single-decision terminal cases that gain an earlier,
 * superseded decision (analyst/supervisor first, matching the pinned
 * SUPERSEDED_CASES shape) beyond the 29 seed/ODDITIES.md names by id. */
const ORGANIC_SUPERSEDE_RATE = 0.82;
/** Share of still-unassigned cases that get backfilled with a first
 * assignment (cases with neither an assignment nor a decision always are -
 * see assertEveryCaseHasHistory). */
const BACKFILL_ASSIGNMENT_RATE = 0.92;

/** "reject" + "d" is "rejectd"; audit detail is user-visible prose. */
const ACTION_PAST_TENSE: Record<DecisionAction, string> = {
  approve: "approved",
  reject: "rejected",
  escalate: "escalated",
};

const ACTION_FOR_STATUS: Partial<Record<CaseStatus, DecisionAction>> = {
  approved: "approve",
  rejected: "reject",
  escalated: "escalate",
};

// ---------------------------------------------------------------------------
// Row shapes (mirror db/schema.ts, without importing drizzle here)
// ---------------------------------------------------------------------------

export interface UserSeedRow {
  id: string;
  name: string;
  role: Role;
  email: string;
}

export interface ApplicantSeedRow {
  id: string;
  fullName: string;
  dateOfBirth: string;
  nationality: string;
  email: string;
}

export interface CaseSeedRow {
  id: string;
  applicantId: string;
  status: CaseStatus;
  riskLevel: RiskLevel;
  assignedTo: string | null;
  documentCount: number;
  createdAt: string;
  updatedAt: string;
  slaDueAt: string;
}

export interface DecisionSeedRow {
  id: string;
  caseId: string;
  action: DecisionAction;
  reason: string;
  decidedByUserId: string;
  decidedByRole: Role;
  createdAt: string;
  isLegacyMissingReason: boolean;
}

export interface AuditSeedRow {
  id: string;
  caseId: string;
  actorUserId: string;
  actorRole: Role;
  eventType: "decision_made" | "case_assigned";
  detail: string;
  createdAt: string;
}

export interface SeedData {
  users: UserSeedRow[];
  applicants: ApplicantSeedRow[];
  cases: CaseSeedRow[];
  decisions: DecisionSeedRow[];
  auditEvents: AuditSeedRow[];
}

// ---------------------------------------------------------------------------
// Static pools
// ---------------------------------------------------------------------------

export const SEED_USERS: readonly UserSeedRow[] = [
  {
    id: "analyst-1",
    name: "R. Adeyemi",
    role: "analyst",
    email: "r.adeyemi@meridian.example",
  },
  {
    id: "analyst-2",
    name: "P. Lindqvist",
    role: "analyst",
    email: "p.lindqvist@meridian.example",
  },
  {
    id: "analyst-3",
    name: "M. Okonkwo",
    role: "analyst",
    email: "m.okonkwo@meridian.example",
  },
  {
    id: "analyst-4",
    name: "J. Halvorsen",
    role: "analyst",
    email: "j.halvorsen@meridian.example",
  },
  {
    id: "analyst-5",
    name: "T. Nakamura",
    role: "analyst",
    email: "t.nakamura@meridian.example",
  },
  {
    id: "supervisor-1",
    name: "K. Duarte",
    role: "supervisor",
    email: "k.duarte@meridian.example",
  },
  {
    id: "supervisor-2",
    name: "H. Bergstrom",
    role: "supervisor",
    email: "h.bergstrom@meridian.example",
  },
  {
    id: "admin-1",
    name: "S. Whitfield",
    role: "admin",
    email: "s.whitfield@meridian.example",
  },
  {
    id: "admin-2",
    name: "L. Aguilar",
    role: "admin",
    email: "l.aguilar@meridian.example",
  },
];

const ANALYST_IDS = [
  "analyst-1",
  "analyst-2",
  "analyst-3",
  "analyst-4",
  "analyst-5",
] as const;
const SUPERVISOR_IDS = ["supervisor-1", "supervisor-2"] as const;
const ADMIN_IDS = ["admin-1", "admin-2"] as const;
const ASSIGNABLE_IDS = [...ANALYST_IDS, ...SUPERVISOR_IDS] as const;

const GIVEN_NAMES: readonly string[] = [
  "Ingrid",
  "Tomas",
  "Elena",
  "Johan",
  "Aisha",
  "Rahul",
  "Marta",
  "Pieter",
  "Sofia",
  "Andres",
  "Lucia",
  "Mateo",
  "Hanna",
  "Oskar",
  "Nadia",
  "Karim",
  "Freya",
  "Bruno",
  "Clara",
  "Diego",
  "Emeka",
  "Fatima",
  "Gustav",
  "Helena",
  "Ivan",
  "Julia",
  "Kwame",
  "Liam",
  "Maya",
  "Niels",
  "Olga",
  "Paulo",
  "Rosa",
  "Stefan",
  "Tara",
  "Ulrich",
  "Vera",
  "Wiktor",
  "Yusuf",
  "Zara",
];

const FAMILY_NAMES: readonly string[] = [
  "Marchetti",
  "Ruzicka",
  "Rahman",
  "Van Dijk",
  "Ortega",
  "Lindgren",
  "Bauer",
  "Novak",
  "Silva",
  "Haddad",
  "Petrov",
  "Andersen",
  "Kowalski",
  "Moreau",
  "Castillo",
  "Fischer",
  "Larsen",
  "Costa",
  "Dubois",
  "Weber",
  "Jansen",
  "Vargas",
  "Nilsson",
  "Barros",
  "Keller",
  "Molnar",
  "Ibrahim",
  "Ferreira",
  "Sorensen",
  "Riera",
  "Lombardi",
  "Bakker",
  "Egan",
  "Farkas",
  "Grimaldi",
  "Hollan",
  "Iversen",
  "Jelinek",
  "Kaur",
  "Lucic",
];

const NATIONALITIES: readonly string[] = [
  "GB",
  "DE",
  "FR",
  "ES",
  "IT",
  "NL",
  "SE",
  "NO",
  "DK",
  "PL",
  "PT",
  "IE",
  "US",
  "CA",
  "BR",
  "ZA",
  "NG",
  "KE",
  "AE",
  "SG",
];

/** Notes for a case's first `case_assigned` row. */
const INITIAL_ASSIGNMENT_NOTES: readonly string[] = [
  "routine intake review",
  "document set incomplete on first pass",
  "risk tier raised after screening",
];

/** Notes for a `case_assigned` row that changes an existing assignee. */
const REASSIGNMENT_NOTES: readonly string[] = [
  "reassigned during analyst leave cover",
  "picked up from the unassigned backlog",
  "second reviewer requested by the first",
  "handed over ahead of a scheduled rotation",
];

const REASON_TEMPLATES: Record<DecisionAction, readonly string[]> = {
  approve: [
    "Identity documents verified against the submitted address history.",
    "Source of funds evidenced; no adverse media on file.",
    "All outstanding document requests satisfied on the second pass.",
  ],
  reject: [
    "Identity documents could not be verified after two requests.",
    "Sanctions exposure confirmed on secondary review.",
    "Submitted address history contradicts the supporting documents.",
  ],
  escalate: [
    "Beneficial-ownership chain needs financial-crime review.",
    "Politically exposed person match requires supervisor sign-off.",
    "Document tampering suspected; referred for forensic review.",
  ],
};

const ANALYST_FIRST_PASS_REASON =
  "Initial review inconclusive, referring upward.";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function caseId(index: number): string {
  return `case-${pad(index, 4)}`;
}

function applicantId(index: number): string {
  return `app-${pad(index, 4)}`;
}

function isoZ(ms: number): string {
  return new Date(ms).toISOString();
}

/**
 * Bumps a case's `updatedAt` forward when the history-padding pass touches
 * it later than its current `updatedAt` - mirroring `updateAssignment` and
 * `insertDecision` in lib/backend-sqlite.ts, which both stamp `updatedAt` on
 * every write. A `updatedAt` TZ-boundary row (seed/ODDITIES.md row 6) keeps
 * its pinned literal untouched.
 */
function touchUpdatedAt(
  row: CaseSeedRow,
  ms: number,
  tz: (typeof TZ_BOUNDARY_ROWS)[number] | undefined,
): void {
  if (tz?.field === "updatedAt") return;
  if (ms > Date.parse(row.updatedAt)) row.updatedAt = isoZ(ms);
}

/**
 * Deterministic exact-count allocator: marks `trueCount` of `size` slots,
 * honouring forced true/false slots, spreading the rest with the PRNG. Used
 * for terminal-vs-open status and for assignment, both of which must hit an
 * exact total (seed/ODDITIES.md row counts) while still looking irregular.
 */
function allocate(
  prng: Prng,
  members: readonly number[],
  trueCount: number,
  forcedTrue: ReadonlySet<number>,
  forcedFalse: ReadonlySet<number>,
): Set<number> {
  const chosen = new Set<number>();
  for (const member of members) {
    if (forcedTrue.has(member)) chosen.add(member);
  }
  if (chosen.size > trueCount) {
    throw new Error(
      `[seed] cannot allocate ${trueCount} slots: ${chosen.size} are forced true already.`,
    );
  }
  const free = prng.shuffle(
    members.filter(
      (member) => !forcedTrue.has(member) && !forcedFalse.has(member),
    ),
  );
  if (chosen.size + free.length < trueCount) {
    throw new Error(
      `[seed] cannot allocate ${trueCount} slots from ${members.length} members: too many are forced false.`,
    );
  }
  for (const member of free) {
    if (chosen.size >= trueCount) break;
    chosen.add(member);
  }
  return chosen;
}

// ---------------------------------------------------------------------------
// Applicants
// ---------------------------------------------------------------------------

function buildApplicants(prng: Prng): ApplicantSeedRow[] {
  const forced = new Map<string, Omit<ApplicantSeedRow, "email">>();

  for (const row of UNICODE_APPLICANTS) {
    forced.set(row.id, {
      id: row.id,
      fullName: row.fullName,
      nationality: row.nationality,
      // Placeholder; the real DOB is drawn below so the RNG stream is
      // identical for forced and generated rows.
      dateOfBirth: "",
    });
  }

  // R4: the shared identity of each duplicate pair is generated ONCE, before
  // the row loop. Drawing it twice inside the loop is the bug this guards
  // against - it silently perturbs every downstream draw and produces two
  // unrelated applicants where the oddity needs one identity with two DOBs.
  for (const pair of DUPLICATE_PAIRS) {
    pair.ids.forEach((id, side) => {
      forced.set(id, {
        id,
        fullName: pair.fullName,
        nationality: pair.nationality,
        dateOfBirth: pair.dateOfBirth[side],
      });
    });
  }

  forced.set(MULTI_CASE_APPLICANT.id, {
    id: MULTI_CASE_APPLICANT.id,
    fullName: MULTI_CASE_APPLICANT.fullName,
    nationality: MULTI_CASE_APPLICANT.nationality,
    dateOfBirth: MULTI_CASE_APPLICANT.dateOfBirth,
  });

  const applicants: ApplicantSeedRow[] = [];
  for (let index = 1; index <= EXPECTED_COUNTS.applicants; index += 1) {
    const id = applicantId(index);
    const generatedName = `${prng.pick(GIVEN_NAMES)} ${prng.pick(FAMILY_NAMES)}`;
    const generatedNationality = prng.pick(NATIONALITIES);
    const generatedDob = `${prng.int(1950, 2005)}-${pad(prng.int(1, 12), 2)}-${pad(prng.int(1, 28), 2)}`;

    const override = forced.get(id);
    applicants.push({
      id,
      fullName: override?.fullName ?? generatedName,
      nationality: override?.nationality ?? generatedNationality,
      dateOfBirth:
        override && override.dateOfBirth !== ""
          ? override.dateOfBirth
          : generatedDob,
      email: `${id}@applicants.example`,
    });
  }
  return applicants;
}

// ---------------------------------------------------------------------------
// Case status allocation
// ---------------------------------------------------------------------------

interface StatusPlan {
  /** Case numbers (1-based) that carry at least one decision. */
  terminal: Set<number>;
  statusByCase: Map<number, CaseStatus>;
}

/**
 * Decision ids are allocated in case order, so ODDITIES' named
 * case/decision pairs (`case-0058` / `dec-00035`) only survive if an exact
 * number of decisions precede each named case. The allocator therefore works
 * segment by segment between those checkpoints, hitting each segment's
 * decision budget exactly.
 */
function planStatuses(
  prng: Prng,
  supersededByCase: ReadonlySet<number>,
): StatusPlan {
  const totalCases = EXPECTED_COUNTS.kyc_cases;
  const staleForced = new Set(
    STALE_IN_REVIEW_CASES.map((id) =>
      Number.parseInt(id.slice("case-".length), 10),
    ),
  );

  const terminal = new Set<number>();
  for (const checkpoint of LEGACY_DECISION_CHECKPOINTS)
    terminal.add(checkpoint.caseNumber);

  const checkpointNumbers = LEGACY_DECISION_CHECKPOINTS.map(
    (c) => c.caseNumber,
  );
  const boundaries = [
    ...LEGACY_DECISION_CHECKPOINTS.map((checkpoint, index) => {
      const previous = LEGACY_DECISION_CHECKPOINTS[index - 1];
      const start = previous ? previous.caseNumber + 1 : 1;
      const end = checkpoint.caseNumber - 1;
      const decisionsBudget =
        checkpoint.decisionsBefore -
        (previous ? previous.decisionsBefore + 1 : 0);
      return { start, end, decisionsBudget };
    }),
    {
      start: checkpointNumbers[checkpointNumbers.length - 1] + 1,
      end: totalCases,
      decisionsBudget:
        BASELINE_DECISION_COUNT -
        (LEGACY_DECISION_CHECKPOINTS[LEGACY_DECISION_CHECKPOINTS.length - 1]
          .decisionsBefore +
          1),
    },
  ];

  for (const segment of boundaries) {
    const members: number[] = [];
    for (let index = segment.start; index <= segment.end; index += 1)
      members.push(index);
    if (members.length === 0) {
      if (segment.decisionsBudget !== 0) {
        throw new Error("[seed] empty segment cannot carry decisions.");
      }
      continue;
    }
    const doubles = members.filter((member) =>
      supersededByCase.has(member),
    ).length;
    const terminalCount = segment.decisionsBudget - doubles;
    const chosen = allocate(
      prng,
      members,
      terminalCount,
      new Set(members.filter((member) => supersededByCase.has(member))),
      staleForced,
    );
    for (const member of chosen) terminal.add(member);
  }

  if (terminal.size !== BASELINE_DECISION_COUNT - SUPERSEDED_CASES.length) {
    throw new Error(
      `[seed] terminal case allocation produced ${terminal.size} cases; expected ${
        BASELINE_DECISION_COUNT - SUPERSEDED_CASES.length
      }.`,
    );
  }

  // Terminal cases split into the three closed statuses, with ODDITIES'
  // named legacy rows pinned to the action ODDITIES quotes for them.
  const statusByCase = new Map<number, CaseStatus>();
  const legacyStatus = new Map<number, CaseStatus>();
  for (const legacy of LEGACY_NAMED_CASES) {
    legacyStatus.set(
      Number.parseInt(legacy.caseId.slice("case-".length), 10),
      legacy.action === "approve" ? "approved" : "rejected",
    );
  }

  const terminalMembers = [...terminal].sort((a, b) => a - b);
  let remaining = terminalMembers.filter((member) => !legacyStatus.has(member));
  for (const [member, status] of legacyStatus) statusByCase.set(member, status);

  for (const target of TERMINAL_STATUS_TARGETS) {
    const alreadyPinned = [...legacyStatus.values()].filter(
      (s) => s === target.status,
    ).length;
    const need = target.count - alreadyPinned;
    const chosen = allocate(prng, remaining, need, new Set(), new Set());
    for (const member of chosen) statusByCase.set(member, target.status);
    remaining = remaining.filter((member) => !chosen.has(member));
  }
  if (remaining.length !== 0) {
    throw new Error(
      `[seed] ${remaining.length} terminal cases left without a closed status.`,
    );
  }

  // Non-terminal cases split into open and in_review, with the 20 reinforced
  // stale ids pinned to in_review.
  const nonTerminal: number[] = [];
  for (let index = 1; index <= totalCases; index += 1) {
    if (!terminal.has(index)) nonTerminal.push(index);
  }
  const inReview = allocate(
    prng,
    nonTerminal,
    IN_REVIEW_TOTAL,
    staleForced,
    new Set(),
  );
  for (const member of nonTerminal) {
    statusByCase.set(member, inReview.has(member) ? "in_review" : "open");
  }

  return { terminal, statusByCase };
}

// ---------------------------------------------------------------------------
// Full generation
// ---------------------------------------------------------------------------

export function generateSeedData(includeAcceptanceAnchors: boolean): SeedData {
  const prng = createPrng(SEED);
  const applicants = buildApplicants(prng);

  const supersededByCase = new Set(
    SUPERSEDED_CASES.map((id) => Number.parseInt(id.slice("case-".length), 10)),
  );
  const staleForced = new Set(
    STALE_IN_REVIEW_CASES.map((id) =>
      Number.parseInt(id.slice("case-".length), 10),
    ),
  );
  const tzByCase = new Map(TZ_BOUNDARY_ROWS.map((row) => [row.caseId, row]));

  const { terminal, statusByCase } = planStatuses(prng, supersededByCase);

  const totalCases = EXPECTED_COUNTS.kyc_cases;
  const allCaseNumbers: number[] = [];
  for (let index = 1; index <= totalCases; index += 1)
    allCaseNumbers.push(index);

  // Exactly one initial `case_assigned` audit row per assigned case. This
  // count is a fixed baseline (not derived from EXPECTED_COUNTS.audit_events,
  // which now also counts the history-padding rows added further down) so
  // the main per-case loop below - and therefore every pinned oddity that
  // depends on its RNG stream - stays byte-identical to the pre-padding
  // generator.
  const assignedCount = INITIAL_ASSIGNMENT_COUNT;
  const assigned = allocate(
    prng,
    allCaseNumbers,
    assignedCount,
    new Set(),
    new Set(),
  );

  const cases: CaseSeedRow[] = [];
  const decisions: DecisionSeedRow[] = [];
  const auditEvents: AuditSeedRow[] = [];

  interface PendingDecision {
    caseNumber: number;
    action: DecisionAction;
    role: Role;
    userId: string;
    createdAtMs: number;
    createdAt: string;
  }
  const pendingByCase = new Map<number, PendingDecision[]>();
  const createdAtMsByCase = new Map<number, number>();

  for (const index of allCaseNumbers) {
    const id = caseId(index);
    const status = statusByCase.get(index)!;
    const tz = tzByCase.get(id);

    // --- createdAt --------------------------------------------------------
    let createdAtMs: number;
    if (index === 1) {
      // ODDITIES pins case-0001's decision to 2025-01-03.
      createdAtMs = HISTORY_START_MS;
    } else if (tz?.field === "createdAt") {
      createdAtMs = Date.parse(tz.literal);
    } else if (staleForced.has(index)) {
      // Reinforced stale: SLA elapsed 1-45 days before BASE_NOW.
      createdAtMs = BASE_NOW_MS - (prng.int(1, 45) + 3) * DAY_MS;
    } else {
      createdAtMs =
        HISTORY_START_MS + prng.int(0, BASE_NOW_MS - HISTORY_START_MS - DAY_MS);
    }
    createdAtMsByCase.set(index, createdAtMs);

    // --- decisions --------------------------------------------------------
    const isTerminal = terminal.has(index);
    const isSuperseded = supersededByCase.has(index);
    const caseDecisions: PendingDecision[] = [];
    if (isTerminal) {
      const finalAction = ACTION_FOR_STATUS[status];
      if (!finalAction) {
        throw new Error(
          `[seed] ${id} is terminal but carries status ${status}.`,
        );
      }
      const window = Math.max(
        HOUR_MS,
        Math.min(25 * DAY_MS, BASE_NOW_MS - createdAtMs - HOUR_MS),
      );
      const finalMs =
        createdAtMs +
        prng.int(Math.floor(HOUR_MS / 1000), Math.floor(window / 1000)) * 1000;

      if (isSuperseded) {
        // ODDITIES row 7: analyst first, supervisor second (the final one).
        const firstMs =
          createdAtMs +
          Math.max(HOUR_MS, Math.floor((finalMs - createdAtMs) / 2));
        caseDecisions.push({
          caseNumber: index,
          action: "escalate",
          role: "analyst",
          userId: prng.pick(ANALYST_IDS),
          createdAtMs: firstMs,
          createdAt: isoZ(firstMs),
        });
        caseDecisions.push({
          caseNumber: index,
          action: finalAction,
          role: "supervisor",
          userId: prng.pick(SUPERVISOR_IDS),
          createdAtMs: finalMs,
          createdAt: isoZ(finalMs),
        });
      } else {
        const roll = prng.next();
        const role: Role =
          roll < 0.7 ? "analyst" : roll < 0.92 ? "supervisor" : "admin";
        const userId =
          role === "analyst"
            ? prng.pick(ANALYST_IDS)
            : role === "supervisor"
              ? prng.pick(SUPERVISOR_IDS)
              : prng.pick(ADMIN_IDS);
        caseDecisions.push({
          caseNumber: index,
          action: finalAction,
          role,
          userId,
          createdAtMs: finalMs,
          createdAt: isoZ(finalMs),
        });
      }
    }
    pendingByCase.set(index, caseDecisions);

    // --- slaDueAt and updatedAt -------------------------------------------
    const slaMs =
      tz?.field === "slaDueAt"
        ? Date.parse(tz.literal)
        : createdAtMs + 3 * DAY_MS;
    const lastDecision = caseDecisions[caseDecisions.length - 1];
    const updatedAtMs =
      tz?.field === "updatedAt"
        ? Date.parse(tz.literal)
        : lastDecision
          ? lastDecision.createdAtMs
          : Math.min(
              BASE_NOW_MS - HOUR_MS,
              createdAtMs + prng.int(0, 3) * DAY_MS,
            );

    const applicantIndex =
      index <= totalCases - MULTI_CASE_APPLICANT.caseCount
        ? index
        : EXPECTED_COUNTS.applicants;

    cases.push({
      id,
      applicantId: applicantId(applicantIndex),
      status,
      riskLevel: (["low", "medium", "high"] as const)[
        prng.int(0, 2)
      ] as RiskLevel,
      assignedTo: assigned.has(index) ? prng.pick(ASSIGNABLE_IDS) : null,
      documentCount: prng.int(1, 9),
      createdAt: tz?.field === "createdAt" ? tz.literal : isoZ(createdAtMs),
      updatedAt: tz?.field === "updatedAt" ? tz.literal : isoZ(updatedAtMs),
      slaDueAt: tz?.field === "slaDueAt" ? tz.literal : isoZ(slaMs),
    });
  }

  // --- exactly STALE_IN_REVIEW_TOTAL stale in_review rows -------------------
  // Everything else about the in_review cohort is organic; this pass only
  // pushes the surplus rows' SLA into the future so the number ODDITIES
  // quotes is reproducible rather than incidental.
  const inReviewCases = cases.filter((row) => row.status === "in_review");
  const staleNow = inReviewCases.filter(
    (row) => Date.parse(row.slaDueAt) < BASE_NOW_MS,
  );
  const surplus = staleNow.length - STALE_IN_REVIEW_TOTAL;
  if (surplus < 0) {
    throw new Error(
      `[seed] only ${staleNow.length} stale in_review rows; ODDITIES promises ${STALE_IN_REVIEW_TOTAL}.`,
    );
  }
  const extendable = staleNow.filter(
    (row) => !STALE_IN_REVIEW_CASES.includes(row.id) && !tzByCase.has(row.id),
  );
  for (const row of prng.shuffle([...extendable]).slice(0, surplus)) {
    // Realistic story: the SLA clock was reset when the applicant was asked
    // for a further document.
    row.slaDueAt = isoZ(BASE_NOW_MS + prng.int(1, 30) * DAY_MS);
  }

  // --- decision and audit rows, in case order ------------------------------
  // Decision ids are sequential in case order: seed/ODDITIES.md quotes
  // `case-0058` / `dec-00035`, so the numbering is part of the contract.
  const legacyCandidates: number[] = [];
  let decisionNumber = 0;
  let auditNumber = 0;

  for (const index of allCaseNumbers) {
    const row = cases[index - 1];
    const caseDecisions = pendingByCase.get(index)!;

    if (row.assignedTo) {
      auditNumber += 1;
      const createdAtMs =
        createdAtMsByCase.get(index)! + prng.int(1, 12) * HOUR_MS;
      auditEvents.push({
        id: `aud-${pad(auditNumber, 5)}`,
        caseId: row.id,
        actorUserId: prng.pick(SUPERVISOR_IDS),
        actorRole: "supervisor",
        eventType: "case_assigned",
        detail: `assigned to ${row.assignedTo}: ${prng.pick(INITIAL_ASSIGNMENT_NOTES)}`,
        createdAt: isoZ(createdAtMs),
      });
    }

    for (const [position, pending] of caseDecisions.entries()) {
      decisionNumber += 1;
      const isFinal = position === caseDecisions.length - 1;
      const reason = isFinal
        ? prng.pick(REASON_TEMPLATES[pending.action])
        : ANALYST_FIRST_PASS_REASON;
      decisions.push({
        id: `dec-${pad(decisionNumber, 5)}`,
        caseId: row.id,
        action: pending.action,
        reason,
        decidedByUserId: pending.userId,
        decidedByRole: pending.role,
        createdAt: pending.createdAt,
        isLegacyMissingReason: false,
      });
      auditNumber += 1;
      auditEvents.push({
        id: `aud-${pad(auditNumber, 5)}`,
        caseId: row.id,
        actorUserId: pending.userId,
        actorRole: pending.role,
        eventType: "decision_made",
        detail: `${ACTION_PAST_TENSE[pending.action]} with reason: ${reason}`,
        createdAt: pending.createdAt,
      });
      if (
        isFinal &&
        caseDecisions.length === 1 &&
        pending.createdAtMs < MANDATORY_REASON_RULE_MS
      ) {
        legacyCandidates.push(decisions.length - 1);
      }
    }
  }

  // --- 30 legacy decisions with an empty reason ----------------------------
  const decisionIndexById = new Map(
    decisions.map((row, position) => [row.id, position]),
  );
  const legacyIndexes = new Set<number>();
  for (const named of LEGACY_NAMED_CASES) {
    const position = decisionIndexById.get(named.decisionId);
    if (position === undefined || decisions[position].caseId !== named.caseId) {
      throw new Error(
        `[seed] ODDITIES pins ${named.decisionId} to ${named.caseId}, but the generator produced ` +
          `${position === undefined ? "no such decision" : decisions[position].caseId}.`,
      );
    }
    legacyIndexes.add(position);
  }
  for (const position of prng.shuffle(
    legacyCandidates.filter((position) => !legacyIndexes.has(position)),
  )) {
    if (legacyIndexes.size >= LEGACY_MISSING_REASON_TOTAL) break;
    legacyIndexes.add(position);
  }
  if (legacyIndexes.size !== LEGACY_MISSING_REASON_TOTAL) {
    throw new Error(
      `[seed] only ${legacyIndexes.size} legacy empty-reason decisions available; need ${LEGACY_MISSING_REASON_TOTAL}.`,
    );
  }
  const auditIndexByDecision = new Map<string, number>();
  auditEvents.forEach((event, position) => {
    if (event.eventType === "decision_made") {
      auditIndexByDecision.set(`${event.caseId}|${event.createdAt}`, position);
    }
  });
  for (const position of legacyIndexes) {
    const decision = decisions[position];
    decision.reason = "";
    decision.isLegacyMissingReason = true;
    const auditPosition = auditIndexByDecision.get(
      `${decision.caseId}|${decision.createdAt}`,
    );
    if (auditPosition === undefined) {
      throw new Error(
        `[seed] no audit row found for legacy decision ${decision.id}.`,
      );
    }
    auditEvents[auditPosition].detail =
      `${ACTION_PAST_TENSE[decision.action]} (legacy record, decided before the mandatory-reason rule)`;
  }

  // --- history padding: reassignments, organic supersedes, backfill --------
  // Everything above this point is the original generator, untouched: every
  // pinned id (checkpoints, the 29 named SUPERSEDED_CASES, the 30 legacy
  // empty-reason rows, the RNG stream that produces them) is already fixed
  // by construction. This pass only APPENDS new decision/audit rows with
  // ids that continue the existing sequences, and otherwise only flips
  // `assignedTo` / bumps `updatedAt` on rows already built above - so
  // nothing pinned above can be disturbed by what happens here.
  for (const index of allCaseNumbers) {
    const row = cases[index - 1];
    if (!row.assignedTo) continue;
    const tz = tzByCase.get(row.id);
    const caseDecisions = pendingByCase.get(index)!;
    const finalDecision = caseDecisions[caseDecisions.length - 1];
    const ceilingMs = finalDecision
      ? finalDecision.createdAtMs
      : BASE_NOW_MS - HOUR_MS;
    const initialAssignment = auditEvents.find(
      (event) => event.caseId === row.id && event.eventType === "case_assigned",
    );
    if (!initialAssignment) continue;

    let lastMs = Date.parse(initialAssignment.createdAt);
    let lastAssignee = row.assignedTo;
    for (const continueRate of REASSIGN_CONTINUE_RATES) {
      if (lastMs >= ceilingMs - HOUR_MS) break;
      if (prng.next() >= continueRate) break;

      const pool = ASSIGNABLE_IDS.filter(
        (candidate) => candidate !== lastAssignee,
      );
      const nextAssignee = prng.pick(pool);
      const windowHours = Math.max(
        1,
        Math.floor((ceilingMs - lastMs) / HOUR_MS),
      );
      const nextMs = Math.min(
        ceilingMs,
        lastMs + prng.int(1, windowHours) * HOUR_MS,
      );

      auditNumber += 1;
      auditEvents.push({
        id: `aud-${pad(auditNumber, 5)}`,
        caseId: row.id,
        actorUserId: prng.pick(SUPERVISOR_IDS),
        actorRole: "supervisor",
        eventType: "case_assigned",
        detail: `assigned to ${nextAssignee}: ${prng.pick(REASSIGNMENT_NOTES)}`,
        createdAt: isoZ(nextMs),
      });
      row.assignedTo = nextAssignee;
      touchUpdatedAt(row, nextMs, tz);
      lastAssignee = nextAssignee;
      lastMs = nextMs;
    }
  }

  // Extra "analyst decided, supervisor/admin overrode" pairs, beyond the 29
  // seed/ODDITIES.md names by id. Restricted to cases whose only decision
  // outranks "analyst" (so a lower-ranked first decision is a valid prior
  // step) and that are not one of the 30 legacy empty-reason rows.
  const decisionsByCaseId = new Map<string, DecisionSeedRow[]>();
  for (const decision of decisions) {
    const list = decisionsByCaseId.get(decision.caseId) ?? [];
    list.push(decision);
    decisionsByCaseId.set(decision.caseId, list);
  }
  for (const index of allCaseNumbers) {
    if (!terminal.has(index)) continue;
    const row = cases[index - 1];
    const existing = decisionsByCaseId.get(row.id) ?? [];
    if (existing.length !== 1) continue;
    const only = existing[0];
    if (only.isLegacyMissingReason) continue;
    if (only.decidedByRole !== "supervisor" && only.decidedByRole !== "admin")
      continue;
    if (prng.next() >= ORGANIC_SUPERSEDE_RATE) continue;

    const createdAtMs = createdAtMsByCase.get(index)!;
    const finalMs = Date.parse(only.createdAt);
    // Guarantees firstMs strictly precedes finalMs (see the comment on
    // assertSupersedeOrdering below for why a tie would be unsafe here).
    if (finalMs - createdAtMs <= HOUR_MS) continue;
    const firstMs =
      createdAtMs + Math.max(HOUR_MS, Math.floor((finalMs - createdAtMs) / 2));
    const firstRole: Role =
      only.decidedByRole === "admin"
        ? prng.pick(["analyst", "supervisor"] as const)
        : "analyst";
    const firstUserId =
      firstRole === "analyst"
        ? prng.pick(ANALYST_IDS)
        : prng.pick(SUPERVISOR_IDS);

    decisionNumber += 1;
    decisions.push({
      id: `dec-${pad(decisionNumber, 5)}`,
      caseId: row.id,
      action: "escalate",
      reason: ANALYST_FIRST_PASS_REASON,
      decidedByUserId: firstUserId,
      decidedByRole: firstRole,
      createdAt: isoZ(firstMs),
      isLegacyMissingReason: false,
    });
    auditNumber += 1;
    auditEvents.push({
      id: `aud-${pad(auditNumber, 5)}`,
      caseId: row.id,
      actorUserId: firstUserId,
      actorRole: firstRole,
      eventType: "decision_made",
      detail: `${ACTION_PAST_TENSE.escalate} with reason: ${ANALYST_FIRST_PASS_REASON}`,
      createdAt: isoZ(firstMs),
    });
  }

  // First-time assignment backfill. A case with neither an assignment nor a
  // decision is forced (guarantees assertEveryCaseHasHistory below); the
  // rest are backfilled at BACKFILL_ASSIGNMENT_RATE.
  for (const index of allCaseNumbers) {
    const row = cases[index - 1];
    if (row.assignedTo) continue;
    const tz = tzByCase.get(row.id);
    const caseDecisions = pendingByCase.get(index)!;
    const hasDecision = caseDecisions.length > 0;
    const forceAssign = !hasDecision;
    if (!forceAssign && prng.next() >= BACKFILL_ASSIGNMENT_RATE) continue;

    const createdAtMs = createdAtMsByCase.get(index)!;
    const ceilingMs = hasDecision
      ? caseDecisions[caseDecisions.length - 1].createdAtMs
      : BASE_NOW_MS - HOUR_MS;
    if (createdAtMs >= ceilingMs - HOUR_MS) continue;
    const windowHours = Math.max(
      1,
      Math.floor((ceilingMs - createdAtMs) / HOUR_MS),
    );
    const assignMs = createdAtMs + prng.int(1, windowHours) * HOUR_MS;
    const assignee = prng.pick(ASSIGNABLE_IDS);

    auditNumber += 1;
    auditEvents.push({
      id: `aud-${pad(auditNumber, 5)}`,
      caseId: row.id,
      actorUserId: prng.pick(SUPERVISOR_IDS),
      actorRole: "supervisor",
      eventType: "case_assigned",
      detail: `assigned to ${assignee}: ${prng.pick(INITIAL_ASSIGNMENT_NOTES)}`,
      createdAt: isoZ(assignMs),
    });
    row.assignedTo = assignee;
    touchUpdatedAt(row, assignMs, tz);
  }

  const data: SeedData = {
    users: SEED_USERS.map((user) => ({ ...user })),
    applicants,
    cases,
    decisions,
    auditEvents,
  };

  if (includeAcceptanceAnchors) applyAcceptanceAnchors(data);
  assertCounts(data);
  assertEveryCaseHasHistory(data);
  return data;
}

// ---------------------------------------------------------------------------
// Acceptance anchors
// ---------------------------------------------------------------------------

/**
 * R5: repurpose six already-generated cases as the ids the acceptance oracle
 * addresses by name, before the insert transaction. No row is added or
 * removed, so every count in seed/ODDITIES.md is unchanged; the dev and demo
 * seeds run with anchors off and keep the generated ids.
 */
function applyAcceptanceAnchors(data: SeedData): void {
  const decisionsByCase = new Map<string, DecisionSeedRow[]>();
  for (const decision of data.decisions) {
    const list = decisionsByCase.get(decision.caseId) ?? [];
    list.push(decision);
    decisionsByCase.set(decision.caseId, list);
  }
  // Chronological, so `list[list.length - 1]` is always the STANDING decision.
  // data.decisions is in generation order, and the organic-supersede pass
  // appends the EARLIER decision, so those cases arrive here as
  // [final, prior]. The anchor predicates below read the latest decision by
  // position; without this sort `case-supervisor-decided` could be claimed by
  // an admin-decided case whose prior decider happened to be a supervisor, and
  // criterion 2 would then test admin-versus-analyst instead of the
  // supervisor-versus-analyst boundary it names.
  for (const list of decisionsByCase.values()) {
    list.sort((a, b) =>
      a.createdAt === b.createdAt
        ? a.id.localeCompare(b.id)
        : a.createdAt.localeCompare(b.createdAt),
    );
  }
  const auditByCase = new Map<string, AuditSeedRow[]>();
  for (const event of data.auditEvents) {
    const list = auditByCase.get(event.caseId) ?? [];
    list.push(event);
    auditByCase.set(event.caseId, list);
  }
  const caseCountByApplicant = new Map<string, number>();
  for (const row of data.cases) {
    caseCountByApplicant.set(
      row.applicantId,
      (caseCountByApplicant.get(row.applicantId) ?? 0) + 1,
    );
  }

  // Never repurpose a case seed/ODDITIES.md quotes by id.
  const reserved = new Set<string>([
    ...STALE_IN_REVIEW_CASES,
    ...SUPERSEDED_CASES.slice(0, 5),
    ...LEGACY_NAMED_CASES.map((row) => row.caseId),
    ...TZ_BOUNDARY_ROWS.map((row) => row.caseId),
  ]);
  for (let index = 1161; index <= 1200; index += 1) reserved.add(caseId(index));
  for (const decision of data.decisions) {
    if (decision.isLegacyMissingReason) reserved.add(decision.caseId);
  }

  const used = new Set<string>();
  function claim(
    anchorId: string,
    predicate: (row: CaseSeedRow) => boolean,
  ): CaseSeedRow {
    const found = data.cases.find(
      (row) => !reserved.has(row.id) && !used.has(row.id) && predicate(row),
    );
    if (!found)
      throw new Error(
        `[seed] no generated case can be repurposed as ${anchorId}.`,
      );
    used.add(found.id);
    return found;
  }

  const hasAssignmentAudit = (row: CaseSeedRow): boolean =>
    (auditByCase.get(row.id) ?? []).some(
      (event) => event.eventType === "case_assigned",
    );

  const anchors: { anchorId: string; row: CaseSeedRow }[] = [
    {
      anchorId: "case-supervisor-decided",
      row: claim("case-supervisor-decided", (row) => {
        const list = decisionsByCase.get(row.id) ?? [];
        return (
          list.length === 2 &&
          list[1].decidedByRole === "supervisor" &&
          hasAssignmentAudit(row)
        );
      }),
    },
    {
      anchorId: "case-analyst-decided",
      row: claim("case-analyst-decided", (row) => {
        const list = decisionsByCase.get(row.id) ?? [];
        return (
          list.length === 1 &&
          list[0].decidedByRole === "analyst" &&
          hasAssignmentAudit(row)
        );
      }),
    },
    {
      anchorId: "case-admin-decided",
      row: claim("case-admin-decided", (row) => {
        const list = decisionsByCase.get(row.id) ?? [];
        return list.length === 1 && list[0].decidedByRole === "admin";
      }),
    },
    {
      anchorId: "case-approved-1",
      row: claim("case-approved-1", (row) => row.status === "approved"),
    },
    {
      anchorId: "case-fresh-open",
      row: claim(
        "case-fresh-open",
        (row) =>
          row.status === "open" &&
          (decisionsByCase.get(row.id) ?? []).length === 0,
      ),
    },
    {
      anchorId: "case-query-target",
      // The queue oracle filters open + high + query "Testperson" and expects
      // exactly this case, so its applicant must hold no other case.
      row: claim(
        "case-query-target",
        (row) =>
          row.status === "open" &&
          row.riskLevel === "high" &&
          (decisionsByCase.get(row.id) ?? []).length === 0 &&
          caseCountByApplicant.get(row.applicantId) === 1,
      ),
    },
  ];

  for (const { anchorId, row } of anchors) {
    const previousId = row.id;
    row.id = anchorId;
    for (const decision of decisionsByCase.get(previousId) ?? [])
      decision.caseId = anchorId;
    for (const event of auditByCase.get(previousId) ?? [])
      event.caseId = anchorId;
  }

  // Frozen audit sentinels (contracts/ui.contract.md §6).
  for (const [anchorId, sentinel] of Object.entries(AUDIT_SENTINELS)) {
    const event = data.auditEvents.find(
      (candidate) =>
        candidate.caseId === anchorId &&
        candidate.eventType === "case_assigned",
    );
    if (!event)
      throw new Error(
        `[seed] ${anchorId} has no case_assigned row to carry a sentinel.`,
      );
    event.detail = `${event.detail.split(":")[0]}: ${sentinel}`;
  }

  // The only applicant matching the oracle's `query: "Testperson"`.
  const queryTarget = data.cases.find((row) => row.id === "case-query-target")!;
  const applicant = data.applicants.find(
    (row) => row.id === queryTarget.applicantId,
  )!;
  applicant.fullName = ANCHOR_QUERY_APPLICANT_NAME;
  const collisions = data.applicants.filter((row) =>
    row.fullName.toLowerCase().includes("testperson"),
  );
  if (collisions.length !== 1) {
    throw new Error(
      `[seed] "Testperson" matches ${collisions.length} applicants; expected 1.`,
    );
  }
}

// ---------------------------------------------------------------------------
// Self-assertions
// ---------------------------------------------------------------------------

function assertCounts(data: SeedData): void {
  const actual = {
    users: data.users.length,
    applicants: data.applicants.length,
    kyc_cases: data.cases.length,
    decisions: data.decisions.length,
    audit_events: data.auditEvents.length,
  };
  for (const [table, expected] of Object.entries(EXPECTED_COUNTS)) {
    const count = actual[table as keyof typeof actual];
    if (count !== expected) {
      throw new Error(
        `[seed] ${table}: generated ${count} rows, seed/ODDITIES.md promises ${expected}.`,
      );
    }
  }
}

/**
 * Every case-page timeline must show at least one real audit event on top of
 * the UI's synthetic "created" node. The history-padding pass above is built
 * to guarantee this (every case gets a decision, an assignment, or both);
 * this is the fail-fast check that the guarantee actually held.
 */
function assertEveryCaseHasHistory(data: SeedData): void {
  const covered = new Set(data.auditEvents.map((event) => event.caseId));
  const missing = data.cases.filter((row) => !covered.has(row.id));
  if (missing.length > 0) {
    throw new Error(
      `[seed] ${missing.length} case(s) have zero audit events, e.g. ${missing[0].id}.`,
    );
  }
}

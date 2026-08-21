// contracts/harness.ts
// Abstract test harness for the KYC review queue. This is the ORACLE
// interface (BUILD-PLAN.md section 2, GATE A note): tests/acceptance/*.test.ts
// import ONLY from this file and contracts/types.ts - never from app
// internals - so the same suite can run unchanged against any implementation
// that satisfies KycBackend. Signatures below are copied exactly from
// CONTRACT.md "Server-action signatures" - do not drift the two files apart.

import type {
  KycCase,
  CaseFilters,
  Decision,
  DecisionAction,
  AuditEvent,
  Role,
} from "./types";

export interface DecideCaseInput {
  caseId: string;
  action: DecisionAction;
  reason: string;
  actingUserId: string;
  actingRole: Role;
}

export interface KycBackend {
  // Returns ALL rows matching filters - callers must not silently truncate.
  listCases(filters: CaseFilters): Promise<KycCase[]>;

  getCase(caseId: string): Promise<KycCase | null>;

  // Writes exactly one Decision row and exactly one AuditEvent row, or
  // throws and writes neither (no partial mutation). Rejects a role that is
  // not permitted to act, per CONTRACT.md acceptance criteria 1-3, 7.
  decideCase(input: DecideCaseInput): Promise<Decision>;

  listAuditEvents(filters?: { caseId?: string; actorUserId?: string }): Promise<AuditEvent[]>;

  // Optional capability, present only on implementations with raw DB access
  // (e.g. a SQLite-backed backend with the append-only trigger from
  // BUILD-PLAN.md section 2). Attempts a raw UPDATE or DELETE against
  // audit_events and MUST reject if the append-only guarantee holds.
  // Implementations without raw DB access (this suite's in-memory reference
  // backend) omit this method entirely; the acceptance test that exercises
  // it skips itself when the capability is absent (see
  // tests/acceptance/audit.test.ts, clearly labelled there).
  attemptRawAuditMutation?(): Promise<never>;
}

// ---------------------------------------------------------------------------
// registerBackend() hook
// ---------------------------------------------------------------------------
// An implementation calls registerBackend(backend) once, from
// contracts/harness-resolver.ts (BUILD-PLAN.md section 5-P2b: "pointing the
// oracle at a DIFFERENT implementation later is a one-file change"). Tests
// never call registerBackend() themselves - they only read the resolved
// backend via getRegisteredBackend().

let registeredBackend: KycBackend | null = null;

export function registerBackend(backend: KycBackend): void {
  registeredBackend = backend;
}

export function getRegisteredBackend(): KycBackend {
  if (!registeredBackend) {
    throw new Error(
      "contracts/harness.ts: no KycBackend registered. " +
        "contracts/harness-resolver.ts must call registerBackend() before " +
        "any acceptance test runs.",
    );
  }
  return registeredBackend;
}

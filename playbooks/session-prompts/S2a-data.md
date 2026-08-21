---
node: S2a-data
lane: data
branch: s2a-data
target: main
depends_on: [S1-scaffold]
max_acu: 15
owns: ["db/**", "seed/**", "lib/db.ts", "lib/backend-sqlite.ts", "lib/data.ts", "drizzle.config.test.ts", "vitest.config.mts TODO S2a block"]
review:
  - name: self-verify
    criteria: "db:reset prints row counts matching ODDITIES.md exactly, both trigger attacks throw, and SQL confirms each seeded oddity in stored rows rather than only in generator code."
  - name: oracle dry-run
    criteria: "Flip contracts/harness-resolver.ts to SQLite locally, run test:acceptance, match the clean-main baseline recorded by S1 including both raw audit attacks, then restore the resolver before committing."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S2a: data layer and adversarial seed

## GOAL

Replace the scaffold fixture with a deterministic SQLite data layer that preserves every frozen read and write signature and satisfies the acceptance oracle.

## CONTEXT

Seven feature lanes are working in parallel. Contract-only preparation is allowed while S1 is in flight, but product implementation must use the merged S1 base. Other lanes depend on `lib/data.ts` without opening the database directly.

The seed is test data, not filler. Its named oddities are designed to expose naive implementations. The run is agent-built and orchestrated; describe that accurately.

## START CONDITIONS AND INPUTS

- Start on `s2a-data` and target `main`.
- Read `contracts/ui.contract.md`, `contracts/harness.ts`, `tests/setup/global-setup.ts`, and `seed/ODDITIES.md`.
- Before expensive work, report the actual repo state, whether S1 is present, the frozen baseline, owned files, and intended plan. Then continue.
- If S1 has not merged, prepare deterministic seed and query contracts only inside owned paths. Rebase onto the frozen S1 commit before implementing product code.

## OWNERSHIP

- You own `db/**`, `seed/**`, `lib/db.ts`, `lib/backend-sqlite.ts`, `lib/data.ts`, `drizzle.config.test.ts`, and only the marked `TODO S2a` activation block in `vitest.config.mts`.
- You do not own contracts, tests, package files, pages, or components.
- Preserve every frozen `lib/data.ts` signature, including `getLatestDecision`, `commitDecision`, and `commitAssignment`.

## REQUIREMENTS

### Deterministic seed

- R1. Use `SEED = 20260819`, `BASE_NOW = 2026-08-19T12:00:00Z`, and a seeded PRNG. Do not use `Math.random` or `Date.now`.
- R2. Produce exactly 9 users, 1,161 applicants, 1,200 KYC cases, 761 decisions, and 1,808 audit events.
- R3. Preserve every id and oddity in `seed/ODDITIES.md`: 14 Unicode and RTL names, four duplicate-applicant pairs with conflicting DOBs, `app-1161` with 40 cases, 20 reinforced stale in-review cases, 30 legacy empty reasons, 20 non-Z offset timestamps including `+14:00` and `-12:00`, and 29 two-decision cases ordered analyst then supervisor.
- R4. Generate shared duplicate identity once per pair before the row loop. Prove duplicates by SQL after the first run.
- R5. Add `includeAcceptanceAnchors` that repurposes six generated rows before the single insert transaction for `case-fresh-open`, `case-supervisor-decided`, `case-analyst-decided`, `case-admin-decided`, `case-approved-1`, and `case-query-target`. Keep total cases unchanged. Dev and demo seeds run with anchors off.

### Seed API and test setup

- R6. Export `runSeed({ db, sqlite, includeAcceptanceAnchors })` with an async result containing `{ counts: { kyc_cases: number, ... } }`, exactly as `tests/setup/global-setup.ts` consumes it.
- R7. Implement `drizzle.config.test.ts` because `tests/setup/global-setup.ts` invokes that exact filename.
- R8. Remove the S1 `TODO S2a` marker and wire `globalSetup` in `vitest.config.mts` without renaming the config. Include `tests/setup/**` in type checking when the seed exists.
- R9. Use `TEST_DB_PATH` for the pristine oracle database and preserve `DB_PATH` for development.

### Reset and append-only proof

- R10. `db:reset` removes database files, not the `data/` directory, then pushes schema, applies triggers, seeds, and prints table counts.
- R11. Count both audit triggers in `sqlite_master`, then prove enforcement by attempting a real update and delete against `audit_events` and asserting both throw.
- R12. Wrap `tsx` scripts in `async function main()` with a rejecting `.catch`; do not use top-level await in the CommonJS-transpiled path.

### Database and read seam

- R13. Keep `lib/db.ts` as a connection factory and set `busy_timeout` on open so concurrent Next build workers retry WAL contention.
- R14. Checkpoint the pristine test database with `wal_checkpoint(TRUNCATE)` before copying or closing it.
- R15. Implement `KycBackend`, including optional `attemptRawAuditMutation()`, in `lib/backend-sqlite.ts`.
- R16. Replace every frozen `lib/data.ts` read body with SQL. Filter and sort in SQL; return all matching rows with no hidden limit.
- R17. `getApplicantContext` computes linked case count from stored rows and returns the local possible-duplicate heuristic without presenting it as upstream PARTYVIEW data.

### Write seam

- R18. Implement `getLatestDecision`, `commitDecision`, `commitAssignment`, and the frozen `WriteError` union exactly as specified in `contracts/ui.contract.md`.
- R19. Keep the `DecisionAction` to `CaseStatus` mapping inside the write seam so decision and case status cannot diverge.
- R20. `commitDecision` and `commitAssignment` each run in one SQLite transaction. A successful write appends exactly one audit event; any thrown error leaves every affected table unchanged.
- R21. Re-read the latest decision inside `commitDecision` and reject stale `expectedPriorDecisionId` values.

## STEPS

1. Report the cheap checkpoint and confirm the frozen S1 base before implementation.
2. Implement the deterministic generator and query each oddity immediately after the first seed.
3. Implement the test config, exact `runSeed` API, reset path, trigger proofs, connection factory, backend, reads, and writes.
4. Run `db:reset` twice and compare stored rows for determinism.
5. Run the normal suite and match S1's recorded clean-main baseline.
6. Flip the resolver locally, run the acceptance oracle, then restore it before committing.
7. Open a PR, run Analyze, and fix P0 and P1 findings for at most two passes.

## ACCEPTANCE CRITERIA

- AC1. `db:reset` prints the exact five table counts in R2 and both raw audit mutations fail.
- AC2. SQL proves every named oddity in R3, including duplicate names with one-day DOB differences and `app-1161` with 40 cases.
- AC3. Two clean reset runs produce byte-identical logical rows with no nondeterministic timestamp or random source.
- AC4. `runSeed` accepts the exact object used by global setup and returns `summary.counts.kyc_cases`.
- AC5. `vitest.config.mts` runs `tests/setup/global-setup.ts`, which successfully invokes `drizzle.config.test.ts` and creates isolated seeded test databases.
- AC6. Lint, type check, normal tests, and build pass; the normal test result matches S1's clean-main baseline.
- AC7. The local SQLite oracle run matches the recorded baseline and executes the raw update and delete attacks instead of skipping them.
- AC8. The committed resolver still points at the reference backend and no unowned file is changed.
- AC9. A transaction test proves each decision or assignment writes exactly one audit event and rolls back all changes on error.

## VERIFICATION

```text
npm run db:reset
npm run lint
npx tsc --noEmit
npm test
npm run build
npm run test:acceptance
```

Paste real output, the S1 baseline comparison, SQL results for each oddity, two trigger attack failures, transaction counts, and confirmation that the resolver was restored.

## CONSTRAINTS

- Do not edit `contracts/**`, tests, package files, or any path outside ownership.
- Do not install a dependency or change a frozen signature.
- Do not commit the resolver in SQLite mode.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message. Verify high-risk generator assumptions early.

## BLOCKERS

- If S1 is missing, draft the seed, query, or write contract half needed inside owned paths before stopping. Do not implement against an unfrozen replacement seam.
- If `ODDITIES.md` conflicts with frozen types, report exact locations and follow the frozen contract until directed otherwise.
- If an oracle assertion appears wrong, report the exact assertion and diagnosis. Do not edit the test.
- If a package is missing, report it instead of changing the manifest.

## HANDOFF

Provide the PR URL, commit SHA, frozen S1 base SHA, exact count and oddity evidence, baseline comparison, oracle result, transaction proof, Analyze findings, and any unverified item.

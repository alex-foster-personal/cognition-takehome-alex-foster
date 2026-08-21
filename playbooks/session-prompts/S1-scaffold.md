---
node: S1-scaffold
lane: scaffold
branch: s1-scaffold
target: main
depends_on: [S0-bundle]
max_acu: 12
blocks:
  [
    S2a-data,
    S2b-queue-ui,
    S2c-case-ui,
    S2d-shell,
    S2e-audit-ui,
    S2f-sentry,
    S2g-docs,
  ]
review:
  - name: self-verify
    criteria: "Run the full verification list and paste verbatim output. tsc must be clean on a fresh clone with no prior build. sqlite_master must report both audit triggers. Record the clean-main npm test baseline for later lanes."
  - name: seam freeze gate
    criteria: "Alex reads contracts/ui.contract.md before merge. Ownership, grid variants, shell, read, write, role-gate, and screening contracts are complete and frozen when this PR merges."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S1: scaffold and freeze the seams

## GOAL

Create the complete application scaffold and freeze every shared seam needed by the seven parallel feature lanes.

## CONTEXT

The repository contains only the S0 bundle. No prior application implementation is available by design. Feature lanes may prepare contracts while this work is in flight, but no product implementation may proceed until this branch is merged and used as their frozen base.

The run is supported by a state-of-the-art model and orchestration harness. Report that accurately in the PR and do not imply the implementation was completed manually.

## START CONDITIONS AND INPUTS

- Work from the S0 seed commit on branch `s1-scaffold` and target `main`.
- Read `contracts/CONTRACT.md`, `contracts/types.ts`, `contracts/external-systems.contract.md`, `tests/acceptance/**`, `tests/setup/global-setup.ts`, `seed/ODDITIES.md`, `specs/adversarial-review-r1.md`, and `docs/design-brief.md`.
- Before expensive work, report the actual repository state, Node version, detected input files, and intended plan. Then continue.

## OWNERSHIP

- You own the scaffold, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.mts`, `lib/config.ts`, the initial database shape, shared components, shared fixture implementations, and new `contracts/ui.contract.md`.
- You may add `contracts/ui.contract.md`. Do not edit any other contract file.
- S2a owns `db/**`, `seed/**`, `lib/db.ts`, `lib/backend-sqlite.ts`, and `lib/data.ts` after this branch merges. S2d owns later changes to `app/globals.css` and the shell.

## REQUIREMENTS

### Toolchain and scaffold

- R1. Require Node `>=20.9.0` in `engines`, use npm, and fail loudly on an older runtime.
- R2. Scaffold Next.js 16 with TypeScript, Tailwind, App Router, and ESLint from a temporary empty directory. Preserve the repository's existing docs and agent files.
- R3. Set `agentRules: false`, `devIndicators: false`, and `output: "standalone"` in `next.config.ts`.
- R4. Install `drizzle-orm`, `better-sqlite3`, `drizzle-kit`, `tsx`, `vitest`, `@playwright/test`, and `@types/better-sqlite3` once. No later lane may edit the manifest or lockfile.
- R5. Add scripts named `dev`, `build`, `start`, `lint`, `test`, `test:acceptance`, `db:push`, `db:seed`, and `db:reset`.
- R6. Use `vitest.config.mts`, not `.ts`, because Node 20 can load the `.ts` form through CommonJS and fail inside ESM dependencies. Glob `tests/**/*.test.ts` and mirror the `@/*` alias from `tsconfig.json`.
- R7. Leave `globalSetup` wired but commented with an explicit `TODO S2a` marker until `seed/seed.ts` exists. Keep `tests/setup/**` excluded from TypeScript under the same marker if needed.

### Database shape and configuration

- R8. `lib/config.ts` must export both `DB_PATH` and `TEST_DB_PATH`, with all database paths derived from one directory definition.
- R9. `lib/db.ts` must expose a cheap connection factory, never a module-level singleton.
- R10. `db/schema.ts` must define `users`, `applicants`, `kyc_cases`, `decisions`, and `audit_events` with shapes compatible with `contracts/types.ts`. Add seed-only `decisions.is_legacy_missing_reason` without changing contract types.
- R11. `db/triggers.sql` must add `BEFORE UPDATE` and `BEFORE DELETE` triggers on `audit_events` that abort mutations. Apply them with `sqlite.exec()`, count them in `sqlite_master`, and throw when the count is wrong.
- R12. Create the database parent directory before `drizzle-kit push`. Do not write the seed.

### Design system

- R13. Copy the full design token set from `docs/design-brief.md` into `app/globals.css` using `:root` variables and Tailwind v4 `@theme inline` mappings.
- R14. Name font tokens `--font-sans`, `--font-serif`, and `--font-mono`; keep handwritten component rules inside `@layer components`; account for `transition-colors` when verifying focus color.
- R15. Self-host fonts through `next/font/local`. Do not use `next/font/google`.
- R16. Set global `border-radius: 0`, with only the shell avatar allowed to opt into a circle.

### Frozen ownership and shared components

- R17. Write `contracts/ui.contract.md` with one owner for every lane path, `contracts/**` frozen after this session, integration owning only the resolver swap, and shared files read-only after S1.
- R18. Assign `drizzle.config.test.ts` and the marked `TODO S2a` global-setup activation block in `vitest.config.mts` to S2a alongside `db/**`, `seed/**`, `lib/db.ts`, `lib/backend-sqlite.ts`, and `lib/data.ts`. Keep `drizzle.config.ts`, every other part of `vitest.config.mts`, and `lib/config.ts` frozen after S1.
- R19. Define and implement shared `components/badge.tsx`, `components/data-grid.tsx`, and `lib/display.ts`. The grid must provide `grid` and `record` variants, 36px header and grid rows, no zebra striping, half-height separators, truncation only in `grid`, and natural wrapping in `record`.
- R20. Define `AppShell({ children }: { children: ReactNode })` in `components/shell/app-shell.tsx` as a pass-through with `TODO S2d`. Pages render content only.
- R21. Define and implement `RestrictedView({ allowed }: { allowed: readonly Role[] }): ReactNode` in shared `components/role-gate.tsx`. It is presentational only: it does not read cookies, decide access, accept children, or fetch protected data.

### Frozen read seam

- R22. Freeze these `lib/data.ts` reads: `listCases(filters, sort?)`, `getCase(caseId)`, `getLatestDecision(caseId)`, `getApplicantContext(applicantId)`, `listAuditEvents(filters?)`, and `listUsers()`.
- R23. `listCases` returns every matching row with no hidden limit. `getLatestDecision` returns the latest decision by `createdAt` or `null`.
- R24. Implement the reads against a 40-row in-memory fixture containing all six acceptance anchor ids: `case-fresh-open`, `case-supervisor-decided`, `case-analyst-decided`, `case-admin-decided`, `case-approved-1`, and `case-query-target`.

### Frozen write seam

- R25. Put `DecisionWrite`, `AssignmentWrite`, `WriteErrorCode`, `WriteError`, `commitDecision`, and `commitAssignment` in `lib/data.ts`. S1 implements fixture behavior; S2a later replaces only the bodies.
- R26. `DecisionWrite` contains `caseId`, `action`, trimmed non-empty `reason`, server-derived `actorUserId`, server-derived `actorRole`, `auditDetail`, and `expectedPriorDecisionId`.
- R27. `AssignmentWrite` contains `caseId`, `assignedTo`, server-derived `actorUserId`, server-derived `actorRole`, and `auditDetail`.
- R28. `WriteErrorCode` is exactly `"case_not_found" | "empty_reason" | "stale_prior_decision" | "unknown_assignee"`. Both writes throw `WriteError` after rollback.
- R29. `commitDecision` performs one transaction: insert one decision, map `approve`, `reject`, and `escalate` to `approved`, `rejected`, and `escalated` inside the seam, update the case, and append one `decision_made` audit event. It re-reads the latest decision inside the transaction and rejects a stale `expectedPriorDecisionId`.
- R30. `commitAssignment` performs one transaction: update `assignedTo` and `updatedAt`, then append one `case_assigned` audit event. Each successful write appends exactly one audit row; any error leaves every table unchanged.
- R31. Generate decision ids, audit ids, and timestamps inside the seam. The caller owns rank policy and `revalidatePath`; the seam owns action-to-status consistency and transactionality.

### Screening and oracle

- R32. Freeze `screenApplicant(applicantId): Promise<ScreeningResult>` where status is `not_run`, `clear`, or `hit`. Return `not_run` with no hits and no timestamp from the initial stub.
- R33. Keep `contracts/harness-resolver.ts` on the reference backend. Run the oracle and record the exact clean-main test baseline in `contracts/ui.contract.md`; later lanes must match that baseline rather than a prose test total.
- R34. Add `.next/`, `node_modules/`, `data/*.db*`, and `next-env.d.ts` to `.gitignore`. Type page and layout props explicitly so fresh-clone type checking does not depend on generated `.next/types`.

## STEPS

1. Report the cheap checkpoint, then scaffold and install the complete toolchain.
2. Implement configuration, database shape, triggers, tokens, shared components, and fixture seams.
3. Write `contracts/ui.contract.md` with every signature and ownership rule before freezing it.
4. Run the oracle against the reference backend and record its exact clean-main baseline.
5. Run the complete verification pass from a clean state.
6. Open a PR, request the seam freeze review, run Analyze, and fix P0 and P1 findings for at most two passes.

## ACCEPTANCE CRITERIA

- AC1. `node -v` satisfies `>=20.9.0`; lint, fresh-clone type check, build, and the development server all pass.
- AC2. `npm run db:push` creates the configured database and `sqlite_master` reports both append-only audit triggers.
- AC3. `npm test` passes on the reference backend and its exact clean-main baseline is recorded in `contracts/ui.contract.md`.
- AC4. `curl /` returns HTTP 200 from the development server.
- AC5. `contracts/ui.contract.md` contains the complete ownership, grid, shell, role-gate, read, write, transaction, screening, and baseline contracts.
- AC6. `lib/data.ts` returns 40 fixture cases including all six anchor ids and implements both writes with the declared errors and atomic behavior.
- AC7. `lib/config.ts` exports `DB_PATH` and `TEST_DB_PATH`; `vitest.config.mts` contains the explicit `TODO S2a` global-setup wiring point.
- AC8. No file other than `contracts/ui.contract.md` changes under `contracts/`.

## VERIFICATION

```text
node -v
npm run lint
npx tsc --noEmit
npm run db:push
npm test
npm run build
npm run dev
curl -s -o /dev/null -w "%{http_code}" localhost:3000/
```

Paste actual output. Also show the trigger query, the six fixture ids, the frozen baseline, and a source-level check for `vitest.config.mts`, both database path exports, and the commented `TODO S2a` global setup.

## CONSTRAINTS

- Do not build a product page, route, seed, or external integration.
- Do not add auth libraries, Postgres, or another service.
- Do not edit existing contract files.
- Do not spend time on screen polish; ship the complete token and component contracts.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message. If completion is at risk, report the remaining work before exhaustion.

## BLOCKERS

- If an input contract contradicts this prompt, report exact file and line references. Do not edit the input contract.
- If a dependency fails to install, report the exact error instead of substituting a package.
- If a shared contract is incomplete, draft the missing half inside `contracts/ui.contract.md` before stopping so dependent lanes can review a concrete proposal.

## HANDOFF

Provide the PR URL, commit SHA, clean-main test baseline, full verification output, frozen seam summary, unresolved findings, and explicit confirmation that feature branches must rebase onto this merged base before product implementation proceeds.

---
node: S-integration
lane: integration
branch: s3-integration
target: main
depends_on:
  [
    S2a-data,
    S2b-queue-ui,
    S2c-case-ui,
    S2d-shell,
    S2e-audit-ui,
    S2f-sentry,
    S2g-docs,
  ]
max_acu: 20
owns: ["everything, by merge"]
review:
  - name: self-verify
    criteria: "lint, tsc, tests, build, and db:reset pass on the merged branch and match the recorded clean-main baseline. Temporary modal placeholders are gone. Contracts differ from S0 only at ui.contract.md and the resolver swap."
  - name: ORACLE GATE
    criteria: "The resolver points at lib/backend-sqlite.ts. test:acceptance matches the clean-main baseline and executes both raw audit mutation attacks. No other result closes the run."
  - name: "blinded design review, fix loop <=2"
    criteria: "A reviewer unfamiliar with the build checks all three screens at 1280x720 against the design brief and R1 before reading PRs. Fix P0 and P1 findings for at most two passes."
sol-variant: complete
---

# S-integration: merge, verify, and open the release PR

## GOAL

Converge the seven feature branches, switch the oracle to SQLite, prove the complete application against the frozen baseline, and open one ready PR to `main`.

## CONTEXT

The acceptance suite was written against a reference implementation unavailable to the build lanes. Passing it with the independent SQLite implementation is the core evidence. Integration may resolve ownership-boundary conflicts but must not invent missing product features.

The work is agent-built and orchestrated. Preserve that disclosure and do not imply manual implementation.

## START CONDITIONS AND INPUTS

- Start `s3-integration` from current clean `main` only after all seven lane PRs exist.
- Read `contracts/ui.contract.md`, `contracts/CONTRACT.md`, each lane PR body, each lane handoff, and S1's recorded clean-main baseline.
- Before expensive work, report actual repo and PR state, clean working-tree status, lane head SHAs, unverified claims, expected merge order, and intended plan. Then continue.

## OWNERSHIP

- You may resolve files across lane boundaries during merge, using `contracts/ui.contract.md` to choose the authoritative owner.
- You alone may switch `contracts/harness-resolver.ts` from the reference backend to `lib/backend-sqlite.ts`.
- Do not edit any test or any other frozen contract. Do not merge or approve the final PR.

## REQUIREMENTS

### Merge discipline

- R1. Merge in this order: data, shell, queue, case, audit, screening, docs.
- R2. Require a clean `git status` before every merge. Resolve conflicts by hand, read the resolution, and commit only after inspection.
- R3. When two lanes changed the same file, use the ownership table's owner version and report the collision and offending lane.
- R4. Read every PR's blockers and unverified claims and carry each into the integration checklist.

### Required convergence changes

- R5. Switch `contracts/harness-resolver.ts` to the SQLite backend while preserving per-test-file isolated copies of the pristine test database.
- R6. Remove every `TODO S2d owns this` placeholder and use the shell lane's modal implementation.
- R7. Confirm screening returns `hit` and `clear` through the existing case-page call site without changing that call site's seam.
- R8. Confirm `contracts/` is byte-identical to S0 except for added `ui.contract.md` and the resolver registration change.

### Test isolation and oracle

- R9. Confirm each acceptance test file receives its own `copyFileSync` copy of the pristine seeded database and global teardown removes copies.
- R10. Confirm the pristine builder runs `wal_checkpoint(TRUNCATE)` before close so copied databases contain committed WAL rows.
- R11. Confirm global setup uses `TEST_DB_PATH`, invokes `drizzle.config.test.ts`, and calls the exact `runSeed({ db, sqlite, includeAcceptanceAnchors: true })` API.
- R12. Confirm all six anchor case ids exist only in the opt-in oracle seed while the dev and demo seed remains the original 1,200-row data set.
- R13. Run the normal suite three consecutive times and require each result to match S1's recorded clean-main baseline.
- R14. Run the acceptance suite with SQLite and require the same baseline, including real update and delete attacks against `audit_events` rather than skipped capability checks.
- R15. Treat any failing acceptance as an implementation defect until proven otherwise. Never edit a test or add a one-assertion special case.

### Product verification

- R16. Reset the database and confirm 1,200 cases plus both append-only trigger attacks.
- R17. Confirm `/queue` returns 200 and displays a complete `N of TOTAL cases` count.
- R18. Confirm an unknown case id returns 404 through the styled not-found page.
- R19. Confirm unauthenticated `/audit` contains no case or actor ids and a supervisor response contains the full trail; record both byte sizes.
- R20. Confirm a forged admin body with an analyst cookie does not gain admin authority.
- R21. Confirm a browser decision appends exactly one audit event by SQL before and after.
- R22. Confirm all 13 sidebar entries use the correct destination or modal kind and one NOT-PLUMBED modal deep-links to its system status.
- R23. Confirm `app-1161` shows 40 linked cases and legacy empty reasons render the policy marker.
- R24. Capture the complete screen set at 1280x720 after waiting 450ms following interactions.

## STEPS

1. Report the cheap checkpoint and prepare the claim and collision checklist.
2. Merge in the required order with a clean status and inspected conflict resolution at each step.
3. Apply only the resolver swap and placeholder cleanup required for convergence.
4. Verify test isolation, seed anchors, triggers, and the frozen baseline.
5. Run the normal suite three times, then run the SQLite oracle gate.
6. Walk every product verification and perform the blinded 720p review.
7. Open one ready PR to `main`, run Analyze or the specified blinded review loop, and fix P0 and P1 findings for at most two passes.

## ACCEPTANCE CRITERIA

- AC1. Lint, type check, database reset, build, and three consecutive normal test runs pass and match S1's recorded baseline.
- AC2. The SQLite acceptance run matches the recorded baseline and executes both append-only attacks.
- AC3. The resolver is the only modified S0 contract file and points at `lib/backend-sqlite.ts`; `ui.contract.md` is the only added contract.
- AC4. No `TODO S2d owns this` placeholder remains.
- AC5. Every lane PR is represented in the merge history and every conflict is documented with its ownership resolution.
- AC6. Queue, not-found, audit access, forged identity, transaction count, sidebar, deep-link, applicant-context, and legacy-reason checks in R17 through R23 pass with evidence.
- AC7. Screening displays fixture-backed `hit` and `clear` through the unchanged seam.
- AC8. The 1280x720 blinded review has no unresolved P0 or P1 after at most two fix passes.
- AC9. One ready PR targets `main`, lists merged branches, conflicts, baseline results, verification status, remaining findings, and orchestration disclosure.
- AC10. The session neither merges nor approves its own PR.

## VERIFICATION

```text
npm run lint
npx tsc --noEmit
npm run db:reset
npm test
npm test
npm test
npm run test:acceptance
npm run build
npm run dev
```

Paste all output, baseline comparisons, contract diff, placeholder search, response sizes, SQL mutation counts, sidebar matrix, screenshots, and PR checklist.

## CONSTRAINTS

- Do not edit tests or frozen contracts other than the resolver swap.
- Do not install dependencies or add product features.
- Do not use scripted conflict resolution that commits before inspection.
- Do not merge or approve the final PR.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message. A truthful red result with diagnosis is preferable to changing the oracle.

## BLOCKERS

- If two lanes collide, use the declared owner, record the collision, and continue when safe.
- If the oracle appears wrong, report the exact assertion, evidence, and diagnosis, then wait. Do not edit it.
- If completion is not possible within the session limit, leave a clean branch and report exact failing assertions and next actions.
- If an expected contract is missing, draft the integration-side request or diagnosis before stopping rather than sending a bare blocker.

## HANDOFF

Provide the ready PR URL, integration commit SHA, merge and conflict log, baseline and oracle evidence, product verification matrix, screenshots, unresolved findings, and explicit confirmation that the PR was neither merged nor approved.

---
node: S2c-case-ui
lane: case-ui
branch: s2c-case-ui
target: main
depends_on: [S1-scaffold]
max_acu: 14
owns: ["app/case/**", "app/actions.ts", "components/case/**"]
review:
  - name: self-verify
    criteria: "lint, tsc, tests, and build match the clean-main baseline. A browser decision and assignment each append exactly one audit event. Unknown id returns 404. Forged role input is rejected server-side."
  - name: 720p screenshot check
    criteria: "Capture the case page at 1280x720. Disabled states use one dimming mechanism and hover remains visible. Wait 450ms after interaction before capture."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S2c: case page and decision path

## GOAL

Build `/case/[id]` and its server actions with server-derived identity, rank enforcement, atomic decisions and assignments, and honest upstream stubs.

## CONTEXT

This is the only product lane that mutates data. It uses the frozen S1 read and write seams and must not open SQLite directly. Contract-only preparation may run while S1 is in flight, but product code must rebase onto the merged S1 base.

The work is agent-built and orchestrated. Disclose that accurately in the PR.

## START CONDITIONS AND INPUTS

- Read `contracts/CONTRACT.md` criteria 1 through 5 and 8, `contracts/ui.contract.md`, `specs/adversarial-review-r1.md` section 3.3, `docs/design-brief.md`, and `seed/ODDITIES.md`.
- Before expensive work, report repo state, whether S1 is present, the frozen write seam, owned paths, and intended plan. Then continue.
- If S1 has not merged, draft the case-side policy and seam consumer types inside owned paths. Rebase before implementation.

## OWNERSHIP

- You own `app/case/**`, `app/actions.ts`, and `components/case/**`.
- S2a owns all data seam implementations. S2d owns shell and modal code. S2f owns screening client internals.
- You own the rank policy and mapping write errors to page results. The data seam owns `DecisionAction` to `CaseStatus` mapping, optimistic staleness guard, ids, timestamps, and transactionality.

## REQUIREMENTS

### Case page

- R1. Render applicant details, document metadata, decision panel, assignment control, prior decision, screening, applicant context, and per-case audit trail.
- R2. Call `notFound()` when `getCase` returns `null`; an unknown id must return 404.
- R3. Use shared `DataGrid` in `record` mode for the case audit trail so reasons wrap and are never truncated.
- R4. Render `no reason on record (pre-policy decision)` for legacy empty reasons.
- R5. Render live linked-case count from `getApplicantContext`. Present possible duplicate as NOT-PLUMBED PARTYVIEW functionality.

### Decisions and identity

- R6. Support approve, reject, and escalate with a mandatory trimmed reason validated on the server and re-asserted by the write seam.
- R7. Read `demo-role` through server-side `cookies()` inside the public server action. Never accept `actingUserId` or `actingRole` from the client action signature.
- R8. Resolve the server-side demo role to its configured user id. Reject absent, unknown, or disallowed identities.
- R9. Allow a supervisor to supersede an analyst decision. Reject an analyst attempting to supersede a supervisor decision in the server action, not only in UI state.
- R10. Call `getLatestDecision`, apply rank policy, and pass its id as `expectedPriorDecisionId` to `commitDecision`. Map stale or other `WriteError` values to explicit form results.
- R11. A successful decision writes one decision, updates case status through the seam-owned action mapping, and appends exactly one audit event in one transaction.

### Assignment

- R12. Populate assignment from `listUsers` and write through `commitAssignment`.
- R13. Each assignment or unassignment appends exactly one audit event in the same transaction as the case update.

### Integrations and explicit cuts

- R14. `View documents` opens a NOT-PLUMBED VAULTHOUSE modal describing metadata and short-lived signed content grants. Do not invent document records.
- R15. Render `screenApplicant` states `not_run`, `clear`, and `hit`. The `not_run` state opens a NOT-PLUMBED SENTRY modal.
- R16. Add an escalation note naming BEACON and its financial-crime queue as NOT-PLUMBED.
- R17. Add `Case notes` as a NOT-BUILT-FOR-DEMO modal.
- R18. Use only the frozen modal API or an explicitly marked `TODO S2d owns this` placeholder during contract-only prep.

### UI behavior

- R19. Do not synchronize props into local state with `useEffect` under the React 19 lint rules.
- R20. Use only one dimming mechanism for disabled controls.
- R21. Exclude fabricated document lists, extra decision-history surfaces, SLA countdowns, build caveats, and grader-facing copy.

## STEPS

1. Report the cheap checkpoint and confirm the frozen S1 write contract.
2. Implement policy helpers, server-derived identity, decision and assignment actions, and explicit error results.
3. Implement the case page and all honest integration states.
4. Verify transaction counts and forged-role rejection through direct requests and SQL.
5. Run the full suite, capture 720p evidence, open a PR, and run the review loop.

## ACCEPTANCE CRITERIA

- AC1. Lint, type check, tests, and build pass and match S1's clean-main baseline.
- AC2. An unknown case id returns HTTP 404 through the styled not-found flow.
- AC3. Empty or whitespace-only reasons are rejected with no decision, case, or audit mutation.
- AC4. A valid browser decision appends exactly one audit event and produces the mapped case status in one transaction.
- AC5. A supervisor supersedes an analyst; an analyst cannot supersede a supervisor.
- AC6. A forged body claiming admin while the cookie says analyst does not gain admin authority.
- AC7. An assignment change appends exactly one audit event and rolls back on error.
- AC8. `app-1161` displays 40 linked cases and a legacy empty reason displays the marker.
- AC9. Document, duplicate, screening, escalation, and notes affordances use the correct live or modal states without fabricated data.
- AC10. A 1280x720 capture shows readable enabled and disabled states with one dimming mechanism.

## VERIFICATION

```text
npm run lint
npx tsc --noEmit
npm test
npm run build
curl -s -o /dev/null -w "%{http_code}" localhost:3000/case/does-not-exist
```

Paste output, the clean-main comparison, SQL before and after each mutation, forged request evidence, rank-policy outcomes, legacy and linked-case evidence, and the 720p capture.

## CONSTRAINTS

- Do not edit contracts, data or screening implementations, layout, global styles, packages, or any unowned file.
- Do not open a database connection from page or action code.
- Do not invent contract entities or operator-facing build commentary.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message.

## BLOCKERS

- If S1 is missing or the write seam is incomplete, draft the case-side half inside owned paths before stopping.
- If an acceptance criterion requires a contract change, report the exact criterion and seam mismatch. Do not widen the contract.
- If a modal module is absent, use only the named temporary placeholder and report it for integration deletion.

## HANDOFF

Provide the PR URL, base SHA, transaction and forged-role evidence, baseline comparison, screenshot, placeholders, Analyze findings, and unresolved security or contract issues.

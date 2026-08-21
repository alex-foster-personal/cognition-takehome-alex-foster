---
node: S2e-audit-ui
lane: audit-ui
branch: s2e-audit-ui
target: main
depends_on: [S1-scaffold]
max_acu: 10
owns: ["app/audit/**", "components/audit/**"]
review:
  - name: self-verify
    criteria: "lint, tsc, tests, and build match the clean-main baseline. An unauthenticated curl contains no case or actor ids; a supervisor curl returns the trail. Report both byte sizes."
  - name: 720p screenshot check
    criteria: "Capture allowed and restricted /audit states at 1280x720. Hover and actor-filter selection remain legible. Wait 450ms after interaction before capture."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S2e: audit page

## GOAL

Build `/audit` as a supervisor-and-admin append-only event log whose authorization gate runs before protected data is fetched.

## CONTEXT

The reference build leaked the full audit trail in the React Server Component payload behind a client-only gate. The visible DOM looked restricted while unauthenticated responses contained actor ids and reasons. This lane fixes the fetch order, not only the render.

Contract-only preparation may run while S1 is in flight, but product code must use the merged frozen S1 base. The build is agent-built and orchestrated; report that accurately.

## START CONDITIONS AND INPUTS

- Read `contracts/CONTRACT.md` criteria 5 and 10, `contracts/ui.contract.md`, `docs/design-brief.md`, and `specs/adversarial-review-r1.md` section 3.4.
- Before expensive work, report actual repo state, whether S1 and `RestrictedView` exist, the frozen baseline, owned files, and intended plan. Then continue.
- If S1 has not merged, draft the audit-side access and component contract inside owned paths. Rebase before implementation.

## OWNERSHIP

- You own `app/audit/**` and `components/audit/**`.
- You consume the frozen data grid, `RestrictedView`, modal path, role cookie contract, and `listAuditEvents` without editing them.

## REQUIREMENTS

### Authorization boundary

- R1. Read `demo-role` server-side at the top of the page. Treat absent or unknown cookie values as unauthorized.
- R2. Allow only supervisor and admin roles.
- R3. Return `RestrictedView({ allowed: ["supervisor", "admin"] })` before calling `listAuditEvents` for a disallowed role.
- R4. Never pass protected children into a client gate and never fetch before authorization. The restricted response must contain no case ids, actor ids, or decision reasons.

### Event log

- R5. Use shared `DataGrid` in `grid` mode with 36px rows, monospaced ids and timestamps, and ellipsis truncation for long detail text.
- R6. Order events by `createdAt` ascending.
- R7. Show `N of TOTAL events` using the complete result before page slicing.
- R8. Filter actors through `listAuditEvents({ actorUserId })`, not client-side narrowing.
- R9. Paginate the complete result in the page without changing the frozen seam.

### Explicit stubs and cuts

- R10. `Export audit log` opens a NOT-PLUMBED STRATA-via-AGORA modal describing controlled egress, approval, watermarking, and logging.
- R11. `Verify integrity` opens a NOT-BUILT-FOR-DEMO modal explaining current SQLite update/delete triggers and what a hash chain would add.
- R12. Use the frozen modal path or a temporary `TODO S2d owns this` placeholder during contract-only prep.
- R13. Do not add date-range or event-type filters, which would widen the frozen filter surface.

## STEPS

1. Report the cheap checkpoint and confirm the frozen S1 access contract.
2. Implement the server authorization branch before any event fetch.
3. Implement the grid, count, actor filter, pagination, and two stubs.
4. Compare restricted and supervisor response bodies with `curl`.
5. Run verification, capture both 720p states, open a PR, and run the review loop.

## ACCEPTANCE CRITERIA

- AC1. Lint, type check, tests, and build pass and match S1's clean-main baseline.
- AC2. An unauthenticated `/audit` response is page-sized and contains zero case ids, actor ids, and decision reasons.
- AC3. A supervisor cookie returns the full event trail; an analyst sees `RestrictedView` without a data fetch.
- AC4. Events render in ascending time order through the shared grid.
- AC5. The actor filter calls the frozen server seam and returns a correct full count.
- AC6. Pagination shows the correct range without narrowing `listAuditEvents`.
- AC7. Both modal triggers open the correct modal kind and copy.
- AC8. Allowed and restricted 1280x720 captures remain readable and clearly distinct.
- AC9. The diff changes only owned paths, plus any allowed temporary modal placeholder.

## VERIFICATION

```text
npm run lint
npx tsc --noEmit
npm test
npm run build
curl -s localhost:3000/audit | wc -c
curl -s localhost:3000/audit | grep -Ec "case-|actorUserId|decidedByUserId"
curl -s -b "demo-role=supervisor" localhost:3000/audit | wc -c
```

Paste all response sizes and match counts, the baseline comparison, browser evidence for filtering and pagination, and both 720p captures.

## CONSTRAINTS

- Do not edit contracts, data seams, layout, global styles, packages, or any unowned path.
- Do not add a client-only authorization boundary or a second gate component.
- Do not add filters or product caveats outside scope.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message.

## BLOCKERS

- If S1 is missing or the gate API is absent, draft the exact `RestrictedView` contract needed inside owned paths before stopping.
- If the cookie name or gate API differs from the frozen contract, report exact files and symbols rather than inventing another convention.
- If a modal module is missing, use only the named temporary placeholder and report it for integration deletion.

## HANDOFF

Provide the PR URL, base SHA, response-size and leak checks, baseline comparison, browser and screenshot evidence, placeholders, Analyze findings, and unresolved access-control issues.

---
node: S2b-queue-ui
lane: queue-ui
branch: s2b-queue-ui
target: main
depends_on: [S1-scaffold]
max_acu: 12
owns: ["app/queue/**", "components/queue/**", "app/page.tsx"]
review:
  - name: self-verify
    criteria: "lint, tsc, tests, and build match the clean-main baseline. /queue returns 200 with the full-count phrasing. Sort, each preset, and an empty result are exercised in a live browser."
  - name: 720p screenshot check
    criteria: "Capture the queue at 1280x720. Hover and selected states remain legible. Wait 450ms after interaction before capture."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S2b: queue page

## GOAL

Build `/queue` as a dense, shareable KYC work queue with complete counts, URL-driven filtering, sorting, presets, and explicit stubs.

## CONTEXT

`lib/data.ts` begins as an S1 fixture and later switches to SQLite without signature changes. The shell, modal system, and shared grid come from other lanes. Contract-only preparation may run while S1 is in flight, but product code must use the merged frozen S1 base.

The build is agent-built and orchestrated. Describe it accurately and do not present it as manual work.

## START CONDITIONS AND INPUTS

- Read `contracts/CONTRACT.md`, `contracts/ui.contract.md`, `docs/design-brief.md`, and `specs/adversarial-review-r1.md` section 3.2.
- Before expensive work, report actual repo state, whether S1 is present, the frozen baseline, owned files, and the intended plan. Then continue.
- If S1 has not merged, draft queue props, URL parameter rules, and modal copy only inside owned paths. Rebase onto S1 before product implementation.

## OWNERSHIP

- You own `app/queue/**`, `components/queue/**`, and the `app/page.tsx` redirect from `/` to `/queue`.
- You consume `lib/data.ts`, `components/data-grid.tsx`, the modal API, the shell, and design tokens without editing them.

## REQUIREMENTS

### Grid and counts

- R1. Use the shared `DataGrid` in `grid` mode. Keep 36px rows and header, no zebra striping, half-height separators, monospaced case ids and timestamps, and tabular figures.
- R2. Tint only high-risk cases that are still live. Do not tint decided rows or all risk tiers.
- R3. Always show `N of TOTAL cases`, where TOTAL is the complete matching result before page slicing.
- R4. Paginate the complete `listCases` result in the page and show `showing X-Y of TOTAL`. Do not add a hidden limit or widen the seam.

### Controls

- R5. Drive status, risk, assignee, and text query filters through URL search parameters and server-side data calls. Do not filter a fetched superset in the client.
- R6. Drive ascending and descending column sort through URL search parameters and the frozen `listCases` sort argument.
- R7. Add `My queue`, `Past SLA`, `High risk`, and `Unassigned` preset links using existing URL parameters.
- R8. Link the displayed past-SLA count to the `Past SLA` preset.
- R9. Render a deliberate empty state for zero matching rows.

### Explicit stubs

- R10. `Bulk actions` opens a NOT-BUILT-FOR-DEMO modal. Do not add inert row checkboxes.
- R11. `Export CSV` opens a NOT-PLUMBED modal naming STRATA via AGORA and explaining controlled approval, watermarking, and egress logging.
- R12. Import the frozen modal path. If S2d is not present during contract-only prep, add only the named local placeholder with `TODO S2d owns this`; do not create another modal system.

### React and scope

- R13. Avoid prop-to-state synchronization in `useEffect`, which fails the React 19 lint rule. Use an allowed render-time adjustment or remove duplicate state.
- R14. Exclude last-refreshed timestamps, density controls, saved-view persistence, build caveats, and operator-facing grader commentary.

## STEPS

1. Report the cheap checkpoint and confirm the frozen S1 base.
2. Implement URL parsing, server data calls, count math, sorting, presets, pagination, empty state, and stubs.
3. Exercise the route against the fixture without assuming its row count will remain the same.
4. Run verification, capture the 720p state, open a PR, and run the review loop.

## ACCEPTANCE CRITERIA

- AC1. Lint, type check, tests, and build pass and match S1's clean-main baseline.
- AC2. `/queue` returns HTTP 200 and displays `N of TOTAL cases` from the full result.
- AC3. Two different columns sort in both directions through shareable URLs.
- AC4. All four presets produce the intended URL parameters and results.
- AC5. A filter combination with no matches renders the designed empty state.
- AC6. Pagination shows the correct slice range without narrowing `listCases`.
- AC7. Both modal triggers open the correct modal kind and copy.
- AC8. A 1280x720 capture shows legible hover, selected, count, and risk-tint states.
- AC9. The diff changes only owned paths, plus an allowed temporary modal placeholder that is clearly marked for integration removal.

## VERIFICATION

```text
npm run lint
npx tsc --noEmit
npm test
npm run build
curl -s -o /dev/null -w "%{http_code}" localhost:3000/queue
```

Paste output, compare tests with the S1 baseline, list the exercised URLs, and attach the 1280x720 screenshot after the interaction transition settles.

## CONSTRAINTS

- Do not edit contracts, data seams, layout, global styles, packages, or any unowned path.
- Do not add a design token or a second grid or modal system.
- Do not hardcode the fixture count or any expected test total.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message.

## BLOCKERS

- If S1 is missing, draft the queue-side contract or copy needed inside owned paths before stopping.
- If the data seam lacks a requirement, report the exact gap rather than reaching into SQLite.
- If R1 verdicts conflict with the design brief, follow R1 and report exact locations.

## HANDOFF

Provide the PR URL, base SHA, route and browser evidence, baseline comparison, screenshot, temporary placeholders, Analyze findings, and unresolved gaps.

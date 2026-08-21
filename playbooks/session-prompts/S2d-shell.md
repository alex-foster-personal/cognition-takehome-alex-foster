---
node: S2d-shell
lane: shell
branch: s2d-shell
target: main
depends_on: [S1-scaffold]
max_acu: 15
owns:
  [
    "app/layout.tsx",
    "app/error.tsx",
    "app/not-found.tsx",
    "app/globals.css",
    "components/shell/**",
    "components/modal/**",
  ]
review:
  - name: self-verify
    criteria: "lint, tsc, tests, and build match the clean-main baseline. All 13 sidebar entries open the correct target or modal. Skip link, error page, and not-found page are verified without framework chrome."
  - name: modal copy audit
    criteria: "Read all sidebar and bauble modals together. Each names the app's specific fintech function. Rewrite any pair whose copy could be swapped without detection."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S2d: estate shell and modal system

## GOAL

Build the shared estate shell, accessible two-kind modal system, role-aware user menu, integration panel, error states, and navigation for the 13-tool Meridian internal estate.

## CONTEXT

The shell makes the three product pages read as one tool within a bank estate rather than an isolated prototype. Other lanes consume the modal API frozen by S1. Contract-only preparation may run while S1 is in flight, but product code must use the merged S1 base.

The work is agent-built and orchestrated. Describe it accurately rather than implying manual implementation.

## START CONDITIONS AND INPUTS

- Read `specs/adversarial-review-r1.md` sections 1, 2, and 3.1, `contracts/external-systems.contract.md`, `contracts/ui.contract.md`, and `docs/design-brief.md`.
- Before expensive work, report actual repo state, whether S1 is present, the frozen shell and modal contracts, owned paths, and intended plan. Then continue.
- If S1 has not merged, draft modal copy, navigation data, and component-side contract requests inside owned paths. Rebase before implementation.

## OWNERSHIP

- You own `app/layout.tsx`, `app/error.tsx`, `app/not-found.tsx`, `app/globals.css`, `components/shell/**`, and `components/modal/**`.
- Preserve `AppShell({ children })` and the modal path and props frozen by S1.
- Other lanes own all page content and may carry temporary `TODO S2d owns this` placeholders for integration to remove.

## REQUIREMENTS

### Accessible modal primitive

- R1. Build one accessible `<dialog>`-based modal primitive with distinct `NOT BUILT FOR DEMO` and `NOT PLUMBED IN THIS ENVIRONMENT` kinds.
- R2. NOT-BUILT uses neutral fill, border, and heading tokens. Its copy states the real product function and the playbook that would build it; its footer links to `docs/DECISIONS.md`.
- R3. NOT-PLUMBED uses info fill, a 2px info left border, and info heading tokens. Its copy names the upstream system, expected response, and local behavior; its footer deep-links to that system in Integration status.
- R4. The two kinds remain distinguishable in greyscale and meet accessible focus, escape, close, and focus-return behavior.

### Sidebar estate

- R5. Render exactly 13 entries in these groups: Risk and compliance, Payments and operations, Engineering, Customer operations, and Governance.
- R6. Include KYC review queue as LIVE; sanctions and PEP, transaction monitoring, SAR filing, chargebacks, payout exceptions, reconciliation, release approvals, service catalog/on-call, Customer 360, and access reviews as PLANNED; refunds as POWER APPS; feature-flag admin as POWER APPS - PILOT.
- R7. LIVE navigates. Planned and Power Apps entries open NOT-BUILT modals with app-specific fintech copy. Power Apps copy states migration position; planned copy names the playbook and marginal-build argument.
- R8. State the 13-app count in shell copy. Add the CASEWORKS production-ownership caveat to the LIVE entry tooltip.
- R9. Keep the feature-flag app marked as the engineer-only, zero-PII pilot recommendation.

### Top bar and role state

- R10. Replace naked role buttons with a circular avatar user bauble showing initials, name, and role. The avatar is the only circular exception to global square corners.
- R11. Put signed-in identity, a `Demo control` role switcher, permissions table, Integration status, Help and documentation links, and Sign out in the menu.
- R12. Derive permissions from the frozen route map and override rule.
- R13. Treat Sign out as NOT-BUILT because SSO is cut. Mention real idle timeout behavior without implementing a demo-breaking timer.
- R14. Add an `ENV: DEMO` chip and a notifications bell with a NOT-PLUMBED BEACON modal. Do not fabricate an unread count.
- R15. Persist `demo-role` in a cookie and seed the role provider server-side from that cookie so refreshes and deep links retain the selected demo role.
- R16. Exclude a global search box and shortcut modal.

### Integration status, footer, and failures

- R17. Render the status table directly from `contracts/external-systems.contract.md`, not from a second manual copy. Give every system a stable anchor for modal deep links.
- R18. Render this footer line exactly: `INTERNAL - CONFIDENTIAL / Meridian Financial / audit events retained per policy / #kyc-tooling`.
- R19. Add styled `app/error.tsx` and `app/not-found.tsx` without framework chrome.
- R20. Add a skip link that is the first focus target from the top of the page.
- R21. Exclude mobile layout, dark mode, density controls, sidebar animation work, and fabricated operational values.

## STEPS

1. Report the cheap checkpoint and confirm the frozen S1 base.
2. Build the modal primitive first so other lanes have the expected implementation.
3. Build navigation data and unique modal copy, then the shell, user menu, role cookie, status panel, footer, and failure pages.
4. Click every entry and audit all modal copy in one pass.
5. Run verification, capture greyscale and 720p evidence, open a PR, and run the review loop.

## ACCEPTANCE CRITERIA

- AC1. Lint, type check, tests, and build pass and match S1's clean-main baseline.
- AC2. All 13 sidebar entries navigate or open the correct modal kind with unique app-specific copy.
- AC3. NOT-BUILT and NOT-PLUMBED remain visually distinct in a greyscale screenshot.
- AC4. A NOT-PLUMBED modal deep-links to the matching system anchor in the contract-derived Integration status panel.
- AC5. Role changes persist across hard navigation and refresh through `demo-role`.
- AC6. The menu exposes accurate identity, permissions, documentation, integration, role, and sign-out states with no fabricated counts.
- AC7. `Tab` reaches the skip link first; dialog keyboard behavior and focus return work.
- AC8. A deliberate throw renders `error.tsx`; an unknown route renders `not-found.tsx`; neither exposes default framework chrome.
- AC9. The modal copy audit produces 13 specific sentences that cannot be swapped between apps without becoming incorrect.
- AC10. The diff changes only owned paths.

## VERIFICATION

```text
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Paste output, baseline comparison, the 13 app-specific sentences, click matrix, role-persistence result, focus test, failure-page evidence, status deep-link evidence, and screenshots.

## CONSTRAINTS

- Do not edit contracts, page routes owned by UI lanes, packages, or any unowned path.
- Do not duplicate the external-system status table or drift frozen component props.
- Do not fabricate notifications, unread state, live integrations, or other unavailable values.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message. Prioritize modal semantics and copy over animation.

## BLOCKERS

- If S1 is missing, draft the modal or shell contract half needed inside owned paths before stopping.
- If the external-systems contract conflicts with R1, follow the contract and report exact locations.
- If a required design token is missing, add it in owned `app/globals.css` and call it out in the PR.

## HANDOFF

Provide the PR URL, base SHA, modal API confirmation, click matrix, copy audit, baseline comparison, screenshots, Analyze findings, and any placeholder-removal guidance for integration.

---
node: S2g-docs
lane: docs
branch: s2g-docs
target: main
depends_on: [S1-scaffold]
max_acu: 8
owns:
  [
    "README.md",
    "docs/**",
    "justfile",
    "Dockerfile",
    "compose.yaml",
    ".dockerignore",
    "AGENTS.md",
    "CLAUDE.md",
  ]
review:
  - name: self-verify
    criteria: "Every documented command runs and every documented path exists. Actual output matches the claim or is explicitly listed as unverified for integration."
  - name: claim check
    criteria: "Check every factual README and DECISIONS claim against code or a frozen contract. Recheck TODO, not yet, and does not exist statements for staleness."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S2g: documentation and runtime assets

## GOAL

Write evidence-based project documentation, decision records, command recipes, and persistent container assets from frozen contracts while implementation lanes run in parallel.

## CONTEXT

The finished screens may not exist when this lane starts. Document contracts, decisions, boundaries, and commands rather than guessing at sibling implementations. Contract-only work may run while S1 is in flight, but command verification must use the merged frozen S1 base.

The build is agent-built and orchestrated. State that accurately and preserve the disclosure intent.

## START CONDITIONS AND INPUTS

- Read `contracts/CONTRACT.md`, `contracts/ui.contract.md`, `contracts/external-systems.contract.md`, `specs/adversarial-review-r1.md`, `specs/hardening-rounds.md`, and `seed/ODDITIES.md`.
- Before expensive work, report actual repo state, whether S1 is present, which commands are runnable, owned paths, and intended plan. Then continue.
- If S1 has not merged, draft contract-grounded docs and container contracts inside owned paths. Rebase before validating commands.

## OWNERSHIP

- You own `README.md`, `docs/**`, `justfile`, `Dockerfile`, `compose.yaml`, `.dockerignore`, `AGENTS.md`, and `CLAUDE.md`.
- You do not own contracts, specs, seed data, application code, or package files.

## REQUIREMENTS

### README and claims

- R1. Explain what the app does, how to run it, what is real, what is stubbed, and why each boundary exists for a skeptical client engineer.
- R2. Reproduce the ten-system stub inventory from `contracts/external-systems.contract.md` precisely rather than weakening it through paraphrase.
- R3. Keep build caveats and disclosure in README or `docs/DECISIONS.md`, never in operator-facing page copy.
- R4. Reference `seed/ODDITIES.md` without rewriting it and report any named id that no longer resolves.

### Decisions

- R5. Record SQLite over Postgres, no auth library or live SSO, frozen contracts and their cost, desktop-only light mode, no keyboard shortcuts, no audit date-range filter, and no `case_viewed` write.
- R6. Record `case_viewed` and `role_switched` as reserved but unwritten `AuditEvent.eventType` values instead of changing the frozen type for cosmetics.
- R7. For each decision, state the reason and the capability or flexibility given up.

### Commands and agent guidance

- R8. Add a `justfile` header linking to `https://github.com/casey/just`. Every recipe must delegate to an npm script and must be executed.
- R9. Keep `AGENTS.md` and `CLAUDE.md` short: documentation rules, contract freeze, ownership table location, no hard wrapping, and dash convention.
- R10. Verify `next.config.ts` still has `agentRules: false` so Next does not rewrite the agent files.

### Container assets

- R11. Use a multi-stage `node:22-slim` Dockerfile with Next standalone output.
- R12. Seed on first boot only when the configured database file is absent. Resolve the path from `DB_PATH`; do not hardcode another path.
- R13. Use a named volume for the data directory so restarts preserve data. Reset removes database files, not the mounted directory.
- R14. Validate containers only on a reachable remote host with an existing checkout. Do not install or run a local daemon.

## STEPS

1. Report the cheap checkpoint and separate fixed contract claims from implementation-dependent claims.
2. Draft README, decisions, agent guidance, recipes, and container assets.
3. Run every recipe and verify every quoted path and command after the S1 base is available.
4. Search for stale TODO, `not yet`, and `does not exist` claims and recheck each.
5. Open a PR, list unverified claims for integration, and run the review loop.

## ACCEPTANCE CRITERIA

- AC1. `npm run lint` passes and the test result matches S1's clean-main baseline where tests are documented.
- AC2. `just --list` succeeds and every recipe delegates to an npm script and has been executed.
- AC3. Every command quoted in documentation has real output or is explicitly listed as unverified for integration.
- AC4. Every quoted repository path exists at that path.
- AC5. README contains the exact ten-system inventory and accurate agent-orchestration disclosure.
- AC6. `docs/DECISIONS.md` records every decision in R5 and R6 with its tradeoff.
- AC7. Container assets preserve database state across restarts and seed only when the configured DB is absent, or remote validation is explicitly reported unavailable.
- AC8. A claim audit finds no stale TODO, `not yet`, or `does not exist` assertion.
- AC9. The diff changes only owned paths.

## VERIFICATION

```text
npm run lint
npm test
just --list
```

Paste output from every recipe, a path-and-command verification table, the claim audit, remote container evidence or exact blocker, and the clean-main baseline comparison.

## CONSTRAINTS

- Do not edit contracts, specs, seed data, packages, or application code.
- Do not document a screen you cannot inspect; document its frozen contract.
- Do not guess command output or silently claim unverified container behavior.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message.

## BLOCKERS

- If S1 is missing, draft contract-grounded content inside owned paths before stopping.
- If a command depends on an unmerged lane, mark it unverified and put it in the integration handoff instead of guessing.
- If no remote container daemon is reachable, ship the assets and report that validation gap without installing locally.

## HANDOFF

Provide the PR URL, base SHA, command and path matrix, claim audit, baseline comparison, container result, unverified integration checklist, Analyze findings, and disclosure confirmation.

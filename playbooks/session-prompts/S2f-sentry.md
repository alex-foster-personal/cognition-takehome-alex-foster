---
node: S2f-sentry
lane: sentry
branch: s2f-sentry
target: main
depends_on: [S1-scaffold]
max_acu: 12
owns: ["lib/screening/**", "fixtures/watchman/**", "components/screening/**"]
review:
  - name: self-verify
    criteria: "lint, tsc, tests, and build match the clean-main baseline. Fixture mode returns hit for a seeded SDN-derived applicant and clear for a synthetic applicant with the container stopped."
  - name: fixture replay check
    criteria: "Stop Watchman and rerun screening tests without deleting fixtures. Then restart it and verify live mode behind its explicit flag."
  - name: "Devin Review, fix loop <=2"
    criteria: "Mark the PR ready, run Analyze, and fix P0 and P1 findings. Stop after two fix passes and report anything left."
sol-variant: complete
---

# S2f: SENTRY screening integration

## GOAL

Implement real sanctions screening behind the frozen SENTRY seam using Moov Watchman and replayable public-data fixtures.

## CONTEXT

The case page already consumes `screenApplicant` and renders `not_run`, `clear`, and `hit`. This lane replaces only the stub implementation so the call site becomes live without an edit. Contract-only work may run while S1 is in flight, but product integration must use the merged frozen S1 base.

The work is agent-built and orchestrated. Report that accurately.

## START CONDITIONS AND INPUTS

- Read `contracts/external-systems.contract.md` section 2.4, `contracts/ui.contract.md`, and hardening round 3 in `specs/hardening-rounds.md`.
- Before expensive work, report actual repo state, whether S1 is present, reachable remote container options, owned paths, and intended plan. Then continue.
- If S1 has not merged, prepare fixture schemas and client contracts inside owned paths. Rebase before integrating the seam.

## OWNERSHIP

- You own `lib/screening/**`, `fixtures/watchman/**`, and `components/screening/**`.
- Do not edit the case page, data layer, contracts, package files, or other lane paths.

## REQUIREMENTS

### Engine and data

- R1. Use self-hosted Moov Watchman against the public OFAC SDN list.
- R2. Run containers only on a reachable remote host over SSH and a remote repo checkout. Do not bind-mount a local path into a remote daemon.
- R3. Use published SDN entries for should-fail examples and generated synthetic finance profiles for should-pass examples.
- R4. Do not store data for real private individuals. Published sanctions designations are allowed.

### Fixtures and modes

- R5. Call Watchman live, capture raw responses under `fixtures/watchman/`, and make fixture replay the default for tests and demos.
- R6. Put live mode behind one explicit flag. No other implicit network path is allowed.
- R7. Stop the container and prove fixture-mode tests still pass with no network call.

### Frozen client seam

- R8. Preserve `screenApplicant(applicantId): Promise<ScreeningResult>` and its `not_run | clear | hit` status union.
- R9. A hit contains only values Watchman returns: matched name, score, source list, and program or designation when supplied. Do not fabricate fields or confidence.
- R10. Return `not_run` when live mode is off and no fixture covers the applicant.
- R11. Keep upstream adjudication state out of scope and represented as NOT-PLUMBED by the case lane.
- R12. Align fixtures with stable seeded applicant ids so some cases hit and others clear. If ids are not stable, key by applicant name and disclose that choice.

## STEPS

1. Report the cheap checkpoint and confirm the frozen S1 seam.
2. Prepare fixture formats and a fail-fast client interface.
3. Start Watchman remotely, capture a live response, and normalize only fields present in that response.
4. Implement default fixture replay and explicit live mode.
5. Stop Watchman and rerun the screening suite, then restart it and verify live mode.
6. Run the repo verification, open a PR, and run the review loop.

## ACCEPTANCE CRITERIA

- AC1. Lint, type check, tests, and build pass and match S1's clean-main baseline.
- AC2. A captured live Watchman response maps to the frozen `ScreeningResult` without invented values.
- AC3. With Watchman stopped, fixture mode returns `hit` for a seeded SDN-derived applicant and names the match.
- AC4. With Watchman stopped, fixture mode returns `clear` for a synthetic applicant and performs no network call.
- AC5. Live mode works only when its explicit flag is set and the remote container is running.
- AC6. No real private-person data, local container, package change, or unowned file appears in the diff.
- AC7. The case-page seam signature remains unchanged.

## VERIFICATION

```text
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Paste output, baseline comparison, one raw live response, its normalized result, fixture replay with the container stopped, network-call proof, live-flag proof, and seeded hit/clear examples.

## CONSTRAINTS

- Do not run or install a container daemon locally.
- Do not edit contracts, package files, data code, case code, or any unowned path.
- Do not fabricate people, scores, fields, or adjudication state.
- The session cap is set at creation and is hard. The orchestrator will provide its value in the first message. Timebox remote infrastructure attempts.

## BLOCKERS

- If S1 is missing, draft the client or fixture contract half needed inside owned paths before stopping.
- If no reachable host has a working daemon, ship the client and clearly labeled unverified fixtures, then report the exact infrastructure blocker. Do not install a daemon.
- If the OFAC download or container start fails twice, report the errors rather than adding application fallbacks.

## HANDOFF

Provide the PR URL, base SHA, live and replay evidence, baseline comparison, privacy confirmation, explicit-flag behavior, Analyze findings, and any unverified fixture or infrastructure item.

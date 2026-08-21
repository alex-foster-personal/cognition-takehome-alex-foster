---
node: S0-bundle
lane: manual
branch: main
target: main
depends_on: []
max_acu: 0
executor: "Fable or Alex, not Devin"
owns: ["the new repo's seed commit"]
review:
  - name: bundle inventory
    criteria: "Every listed source file is present. Files are byte-identical to the scout except for the two declared corrections: the resolver registration and the design brief font import. No application code is present. git log shows exactly one commit."
  - name: oracle sanity
    criteria: "Run the source-level sanity gate. Every acceptance import resolves, the active resolver registers tests/reference-backend.ts, and no active import reaches lib/db, lib/backend-sqlite, or lib/config."
  - name: repo settings
    criteria: "The repo is private, the Alex Foster Demo Devin org can access it, and main accepts the later integration PR."
sol-variant: complete
---

# S0: build the input bundle

## GOAL

Create the single input commit for an independent rebuild in `alex-foster-personal/cognition-takehome-alex-foster` without exposing the scout implementation.

## CONTEXT

This is a manual orchestration step run by Fable or Alex before Devin sessions start. The scout repo supplies the oracle, contracts, specifications, and reference data only. Keeping its application code out of the destination is what makes a passing independent build meaningful.

## START CONDITIONS AND INPUTS

- The destination is a new private repository named `alex-foster-personal/cognition-takehome-alex-foster`.
- The scout repo contains `contracts/`, `tests/acceptance/`, `tests/setup/global-setup.ts`, `tests/reference-backend.ts`, `specs/`, and `seed/ODDITIES.md`.
- `cognition/design-assets-v2.md` is available outside the scout repo.
- This prompt directory is the source for `playbooks/session-prompts/**`.

## OWNERSHIP

- This step owns the destination repository's first and only seed commit.
- Later sessions own application code and must not receive any scout `app/`, `components/`, `lib/`, or database implementation.

## REQUIREMENTS

### Bundle contents

- R1. Copy `contracts/CONTRACT.md`, `contracts/types.ts`, `contracts/harness.ts`, `contracts/external-systems.contract.md`, `tests/acceptance/**`, `tests/setup/global-setup.ts`, `tests/reference-backend.ts`, `specs/adversarial-review-r1.md`, `specs/hardening-rounds.md`, `seed/ODDITIES.md`, and `playbooks/session-prompts/**`.
- R2. Copy `cognition/design-assets-v2.md` to `docs/design-brief.md`.
- R3. Copy `contracts/harness-resolver.ts`, then explicitly restore the active reference registration: import `createReferenceBackend` from `../tests/reference-backend` and call `registerBackend(createReferenceBackend())`. Keep the SQLite registration commented as swap documentation. Remove active imports of `../lib/db`, `../lib/backend-sqlite`, and `../lib/config`.
- R4. Correct the copied design brief to require self-hosted fonts through `next/font/local`. Remove the `next/font/google` instruction because the build environment cannot reliably fetch Google Fonts CSS.
- R5. Create exactly one commit on `main` containing the bundle and the two declared source corrections.

### Exclusions

- R6. Exclude `app/`, `components/`, `lib/`, `db/`, `seed/seed.ts`, `package.json`, `.next/`, screenshots, `BUILD-PLAN.md`, `.learnings/`, and `contracts/ui.contract.md`.

### Repository access

- R7. Keep the destination private and confirm the `Alex Foster Demo` Devin organization can access it.
- R8. Confirm branch settings allow the integration session to open a PR to `main`.
- R9. Run `af-devin list` and verify the returned organization is `Alex Foster Demo` before creating any paid work.

## STEPS

1. Create the private destination repository and copy only the listed inputs.
2. Apply the resolver and font corrections after copying.
3. Run a source-level sanity script that scans every relative import in `tests/acceptance/**/*.ts`, `tests/setup/global-setup.ts`, `tests/reference-backend.ts`, `contracts/harness.ts`, and `contracts/harness-resolver.ts`; fail if any target is missing.
4. In the same gate, fail unless the active resolver imports and registers `createReferenceBackend`, and fail if active resolver imports reference `lib/db`, `lib/backend-sqlite`, or `lib/config`.
5. Compare copied files with the scout and fail on any difference except `contracts/harness-resolver.ts` and `docs/design-brief.md`.
6. Inspect the file inventory and git history, then commit once.
7. Verify repository visibility, Devin organization access, and the integration PR path.

## ACCEPTANCE CRITERIA

- AC1. `git log --oneline` shows exactly one commit on `main`.
- AC2. The destination file inventory matches R1 and contains none of the R6 exclusions.
- AC3. The source-level sanity gate exits zero and reports that every checked import resolves.
- AC4. `contracts/harness-resolver.ts` actively registers `createReferenceBackend()` and contains no active SQLite or config import.
- AC5. `docs/design-brief.md` names `next/font/local` and contains no `next/font/google` instruction.
- AC6. A source comparison reports no undeclared differences from the scout inputs.
- AC7. The destination is private, accessible to `Alex Foster Demo`, and ready for the later integration PR.

## VERIFICATION

- Paste the one-line git history and the complete file inventory.
- Paste the source-level sanity gate command and its successful output.
- Paste the comparison summary naming only the resolver and font corrections.
- Paste the repository visibility and Devin organization checks.

## CONSTRAINTS

- Do not copy any scout application or generated code.
- Do not create application scaffolding in this step.
- Do not create a Devin session until the source-level sanity gate passes.
- Describe the run accurately as orchestrated work. Do not imply that automated work was performed manually.

## BLOCKERS

- If a required source file is missing, stop before committing and report its exact path.
- If the resolver cannot run against the bundled reference backend without an application import, stop and report the exact import chain.
- If destination access or repository settings are wrong, fix them before any paid session starts.

## HANDOFF

Report the seed commit SHA, destination repository, gate output, declared file corrections, and confirmed Devin organization. S1 may start only after this handoff is complete.

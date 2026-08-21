---
node: index
sol-variant: complete
---

# Devin session prompts

Ten prompt contracts cover one manual bundle step, one scaffold session, seven parallel feature lanes, and one integration session. Each node prompt uses the same human-readable schema and repeats the context needed by a new agent.

## DAG

```text
S0-bundle
    |
S1-scaffold
    |
    +--- S2a-data
    +--- S2b-queue-ui
    +--- S2c-case-ui
    +--- S2d-shell
    +--- S2e-audit-ui
    +--- S2f-sentry
    +--- S2g-docs
    |
S-integration
```

The displayed topology remains unchanged in this pass. The builder derives session caps and committed cost from prompt frontmatter so those values do not drift into prose.

## PRE-LAUNCH DECISION

The experimental run recommends sequencing a design-system session before S1 so S1 consumes its tokens and shared components instead of colliding with it. No design-system node is in this DAG because its ownership and session cap are unresolved.

Before launch, decide whether to adopt that recommendation and, if adopted, assign its paths, precedence, and cap. Do not launch an unowned design-system session in parallel with S1.

## Concurrency policy

Feature lanes may begin contract-only, non-conflicting preparation while S1 is in flight. Each lane must stay within its owned paths and draft the half of a missing contract it needs before stopping.

Product implementation must use the frozen S1 base. After S1 merges, every feature branch must branch from or rebase onto that exact commit before product code proceeds. Frontmatter dependencies remain unchanged because they describe the implementation dependency even when cheap preparation starts earlier.

## Collision controls

- One writer owns each path in `contracts/ui.contract.md`.
- Frozen contracts are read-only. A mismatch becomes a blocker with exact evidence, not an unreviewed edit.
- S1 supplies working fixture, screening, shell, grid, role-gate, read, and write seams.
- Only S1 edits package files. A later lane reports a missing dependency rather than changing the lockfile.
- Each lane first reports the repo state it actually found and its intended plan.
- Each blocked lane drafts the contract half it needs within owned paths before it stops.

## Launching

```bash
DEVIN=~/.codex/skills/af-devin-controller/scripts/af-devin
REPO=alex-foster-personal/cognition-takehome-alex-foster

# Scaffold after S0 passes its source-level sanity gate.
$DEVIN create-work "$REPO" "S1 scaffold" 12 "$(cat S1-scaffold.md)"

# Contract-only preparation may start while S1 is in flight.
# Product implementation waits for the frozen S1 base.
for n in S2a-data:15 S2b-queue-ui:12 S2c-case-ui:14 S2d-shell:15 S2e-audit-ui:10 S2f-sentry:12 S2g-docs:8; do
  f=${n%%:*}; cap=${n##*:}
  $DEVIN create-work "$REPO" "$f" "$cap" "$(cat "$f.md")"
done

# Integration starts after all seven lane PRs and handoffs exist.
$DEVIN create-work "$REPO" "S-integration" 20 "$(cat S-integration.md)"
```

Verify the selected Devin organization is `Alex Foster Demo` before creating work. Watch each session, read its messages at decision gates, make the smallest informed unblock, and confirm it resumes. Do not nudge a paused session without reading the request.

## Review policy

Each Devin node has three frontmatter review steps rendered by `cognition/devin-prompt-flow.html`:

1. Self-verification with real command output and comparison to the clean-main baseline recorded by S1.
2. A node-specific gate such as seam review, oracle replay, access leak check, screenshot review, modal-copy audit, fixture replay, or claim audit.
3. Analyze or blinded review, P0 and P1 fixes, and at most two fix passes before reporting remaining work.

No prompt body hardcodes an expected test total. S1 records the current clean-main result and every later lane must match it.

## Disclosure

The run uses state-of-the-art model and orchestration support. Session and PR language must preserve that disclosure and must not imply agent-built work was completed manually.

## Prompt metadata

Frontmatter is orchestrator and review-UI metadata. `max_acu` is the single stored cap value for each prompt; the launch command passes that value to `create-work`. Every rewritten prompt is marked `sol-variant: complete`.

# CLAUDE.md

Same rules for every agent: read `AGENTS.md`. It is the single copy and this file deliberately does not restate it, so the two cannot drift.

The four that get broken most often:

- `contracts/**` is frozen. Report a defect; do not edit one.
- One owner per path - `contracts/ui.contract.md` section 1. `package.json` and `package-lock.json` belong to the scaffold lane.
- Do not document a command you have not run or a path that does not exist.
- No hard wrapping in markdown; ASCII hyphens with spaces around them - like this.

`next.config.ts` sets `agentRules: false`, so Next does not regenerate this file. Edit it by hand.

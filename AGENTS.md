# AGENTS.md

Rules for any agent working in this repository. Short on purpose; the detail lives in the contracts.

## Contracts are frozen

`contracts/**` is read-only. Do not edit a contract to make code compile, to fix a typo, or to add a field you need. If a contract is wrong or incomplete, stop and report it with file and line evidence. `contracts/external-systems.contract.md` additionally requires Alex's explicit written approval in the commit message.

The only permitted post-scaffold change under `contracts/` is the integration lane's resolver swap in `contracts/harness-resolver.ts`.

## Ownership

One owner per path. Read anything; edit only what you own. The ownership table is `contracts/ui.contract.md` section 1. Do not touch `package.json` or `package-lock.json` - report a missing dependency instead of installing it. Do not edit `tests/acceptance/**` or the harness.

## Documentation

- Every documented command must have been run, and every quoted path must exist. If a claim cannot be verified yet, label it unverified and say what would verify it. Do not guess command output.
- Write what is actually true today: what is real, what is stubbed, and why. Never soften a "not plumbed" line into implying that plumbing exists.
- Build caveats, disclosure, and known gaps belong in `README.md` or `docs/DECISIONS.md`, never in operator-facing page copy.
- The build is agent-built and orchestrated. Say so accurately; do not imply agent work was done by hand.
- Every decision recorded in `docs/DECISIONS.md` states its reason and what it gave up.

## Prose conventions

- No hard wrapping in markdown. Paragraphs are one long line; let the editor wrap them. Do not reflow a file you are editing.
- Dashes are ASCII hyphens with spaces around them - like this. No em dashes, en dashes, or other Unicode punctuation in prose.

## Files

`next.config.ts` sets `agentRules: false` so Next never rewrites this file or `CLAUDE.md`. Keep it that way; edit these two by hand.

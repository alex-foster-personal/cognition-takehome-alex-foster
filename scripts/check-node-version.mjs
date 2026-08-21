// scripts/check-node-version.mjs
// Fail loudly on an unsupported runtime instead of letting an old Node produce
// confusing downstream errors (ESM-only dependencies, `node:sqlite`-era APIs,
// vitest's own engine floor). Runs as npm's `preinstall` hook.

const REQUIRED = [20, 9, 0];

const current = process.versions.node.split(".").map(Number);
const satisfies =
  current[0] > REQUIRED[0] ||
  (current[0] === REQUIRED[0] &&
    (current[1] > REQUIRED[1] || (current[1] === REQUIRED[1] && current[2] >= REQUIRED[2])));

if (!satisfies) {
  console.error(
    `\nThis project requires Node >=${REQUIRED.join(".")} (see package.json engines).\n` +
      `Found ${process.version}. Install a supported Node and re-run.\n`,
  );
  process.exit(1);
}

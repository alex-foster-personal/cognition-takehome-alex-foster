// db/seed-cli.ts
// `npm run db:seed` entrypoint. S1 does not write the seed (seed/** is S2a's
// path); this fails loudly with the exact missing file rather than leaving a
// script name that silently does nothing.
//
// Ownership: S2a owns this file after S1 merges - point it at seed/reset.ts.

import fs from "node:fs";
import path from "node:path";

const SEED_ENTRYPOINT = path.join(process.cwd(), "seed", "reset.ts");

async function main(): Promise<void> {
  if (!fs.existsSync(SEED_ENTRYPOINT)) {
    throw new Error(
      `[db] TODO S2a: ${SEED_ENTRYPOINT} does not exist yet. The S1 scaffold ships the ` +
        "database shape and the append-only triggers only; seed/** is owned by S2a.",
    );
  }
  await import(SEED_ENTRYPOINT);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

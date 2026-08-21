// tests/acceptance/cases.test.ts
// Oracle test for CONTRACT.md criterion 8. Imports ONLY from
// contracts/harness-resolver.ts and contracts/types.ts.

import { describe, expect, it } from "vitest";
import { getBackend } from "@/contracts/harness-resolver";

const backend = getBackend();

describe("criterion 8: getCase on an unknown id", () => {
  it("returns null, not a thrown error and not an empty-but-truthy object", async () => {
    const result = await backend.getCase("case-does-not-exist");
    expect(result).toBeNull();
  });
});

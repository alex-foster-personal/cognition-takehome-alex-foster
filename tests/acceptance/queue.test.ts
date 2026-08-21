// tests/acceptance/queue.test.ts
// Oracle tests for CONTRACT.md criterion 6 (the anti-silent-truncation test
// - "our Power Apps delegation jab must be earned", BUILD-PLAN.md section
// 5-P2b), criterion 9 (status filtering), and filter composition. Imports
// ONLY from contracts/harness-resolver.ts and contracts/types.ts.

import { describe, expect, it } from "vitest";
import { getBackend } from "@/contracts/harness-resolver";

const backend = getBackend();

describe("criterion 6: listCases never silently truncates", () => {
  it("returns all 1,200 seeded rows when the filter matches everything", async () => {
    const cases = await backend.listCases({});
    expect(cases).toHaveLength(1200);
  });
});

describe("criterion 9: closed cases are excluded from an open/in_review filter", () => {
  it("does not return an approved case when filtering for open and in_review", async () => {
    const cases = await backend.listCases({ status: ["open", "in_review"] });
    expect(cases.some((c) => c.id === "case-approved-1")).toBe(false);
    expect(cases.every((c) => c.status === "open" || c.status === "in_review")).toBe(true);
  });
});

describe("filters compose correctly", () => {
  it("intersects status, riskLevel, and query rather than OR-ing them", async () => {
    const cases = await backend.listCases({
      status: ["open"],
      riskLevel: ["high"],
      query: "Testperson",
    });
    expect(cases.map((c) => c.id)).toEqual(["case-query-target"]);
  });
});

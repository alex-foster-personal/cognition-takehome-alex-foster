// Regression guard for this lane's own bug: authorisation must run BEFORE the
// audit loader, not around its output.
//
//   npx tsx components/audit/verify-access.spy.mts
//
// Exits non-zero on the first violation. The loader is a counting spy, so the
// assertion is on call count, not on rendered markup: a page that fetched and
// then hid the trail would still pass a DOM check and fail here.

import { loadIfAuditRole } from "./verify-access.js";

interface Case {
  readonly label: string;
  readonly cookie: string | undefined;
  readonly expectLoad: boolean;
}

const CASES: readonly Case[] = [
  { label: "absent cookie", cookie: undefined, expectLoad: false },
  { label: "empty cookie", cookie: "", expectLoad: false },
  { label: "unknown role 'root'", cookie: "root", expectLoad: false },
  { label: "case-mismatched 'Supervisor'", cookie: "Supervisor", expectLoad: false },
  { label: "analyst", cookie: "analyst", expectLoad: false },
  { label: "supervisor", cookie: "supervisor", expectLoad: true },
  { label: "admin", cookie: "admin", expectLoad: true },
];

const failures: string[] = [];

for (const testCase of CASES) {
  let calls = 0;
  const result = await loadIfAuditRole(testCase.cookie, async () => {
    calls += 1;
    return ["protected-audit-row"];
  });

  const expectedCalls = testCase.expectLoad ? 1 : 0;
  if (calls !== expectedCalls) {
    failures.push(
      `${testCase.label}: loader called ${calls}x, expected ${expectedCalls}x`,
    );
  }
  if (result.allowed !== testCase.expectLoad) {
    failures.push(`${testCase.label}: allowed=${result.allowed}, expected ${testCase.expectLoad}`);
  }
  if (!testCase.expectLoad && result.data !== null) {
    failures.push(`${testCase.label}: carried data into a disallowed response`);
  }
  if (testCase.expectLoad && result.data === null) {
    failures.push(`${testCase.label}: allowed role received no data`);
  }

  console.log(
    `${failures.length === 0 ? "ok  " : "    "}${testCase.label}: loader calls=${calls}, allowed=${result.allowed}`,
  );
}

if (failures.length > 0) {
  console.error("\nAUDIT ACCESS VIOLATION:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(`\n${CASES.length} cases passed: no disallowed role reaches the audit loader.`);

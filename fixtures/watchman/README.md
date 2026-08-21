# fixtures/watchman

Captured Moov Watchman `/v2/search` responses. Replaying these is the **default**
screening path (`lib/screening/`): tests and demos read from this directory and
make no network call. Live mode is one explicit flag, `SENTRY_LIVE_SCREENING=1`
plus `WATCHMAN_BASE_URL`.

## Envelope

One JSON file per screened name. The envelope records provenance; `response` is
the raw Watchman body, unedited.

```json
{
  "queryName": "Ingrid Testperson",
  "capturedAt": "2026-08-21T00:00:00.000Z",
  "verified": true,
  "provenance": "live capture from self-hosted Moov Watchman v0.66.0 (OFAC SDN only) at <host>",
  "request": { "url": ".../v2/search?type=person&name=...&limit=10" },
  "response": { "query": {}, "entities": [] }
}
```

`capturedAt` is replayed verbatim as `ScreeningResult.screenedAt`: replaying a
February capture today does not mean the party was screened today.

## Keying: by name, not by applicant id

Captures are keyed by the NFKC-normalised, case-folded, whitespace-collapsed
`queryName`. Applicant ids are **not** stable across the two datasets this seam
runs against — S1's 40-row in-memory fixture (`app-0001`..`app-0021`) and S2a's
1,161-row seed put different people on the same id — and the name is what
Watchman actually searches. Prompt R12 requires this choice to be disclosed;
this section is the disclosure.

## Capturing

Run against a Watchman on a **remote** host (a local container daemon is
forbidden by this lane's prompt); point `WATCHMAN_BASE_URL` at it — directly, or
through an SSH port-forward (`ssh -N -L 8084:127.0.0.1:8084 <remote-host>`):

```
SENTRY_LIVE_SCREENING=1 WATCHMAN_BASE_URL=https://<remote-host> \
  SENTRY_CAPTURE_PROVENANCE="Watchman v0.66.0, OFAC SDN <date>, host <host>" \
  npx tsx lib/screening/capture.ts "Ingrid Testperson" "Nicolas Maduro"
```

The capture tool refuses to run without the live flag, so a fixture can never
be written from replayed data. Capturing a name also deletes the
`<slug>.unverified.json` placeholder it supersedes.

## Current contents — all captured live

Every file here is a verbatim response from the provisioned Watchman v0.66.0
host (OFAC SDN only, 19,249 entities), captured 2026-08-21. No placeholder
remains in this directory.

| File | Query | What Watchman returned | Screening result |
|---|---|---|---|
| `ingrid-testperson.json` | `Ingrid Testperson` (synthetic applicant seeded by `lib/data.ts`) | one unrelated SDN person at 0.3324 | `clear` — below threshold |
| `nicolas-maduro-moros.json` | `Nicolas Maduro Moros` | `Nicolas MADURO MOROS` at 0.8122, then ≤ 0.5041 | `hit` — one match |
| `nicolas-maduro.json` | `Nicolas Maduro` (partial) | `Nicolas MADURO MOROS` 0.7784, `Nicolas Ernesto MADURO GUERRA` 0.7513, then ≤ 0.4349 | `hit` — two matches |

Note what the scores say: **an exactly-typed SDN name scores 0.81 on this
deployment**, so the 0.85–0.9 thresholds quoted in Watchman's docs would report
a designated person as clear. `DEFAULT_MIN_MATCH` is therefore 0.75, calibrated
against these captures rather than assumed; see `lib/screening/config.ts`.

The observed response shape also differs from the published docs: v0.66.0
returns a flat `entities` array with `match` on each entity (no `{ entity,
match }` wrapper), `"entities": null` for no matches, and for SDN records leaves
`sanctionsInfo` null while putting the programmes in `sourceData.program`.

## Unverified captures

A fixture may carry `"verified": false` to mean "this body did not come from a
running Watchman". Such a fixture is **not replayed as a result**:
`screenApplicant` reads it as `not_run` unless
`SENTRY_ALLOW_UNVERIFIED_FIXTURES=1` is set. A snapshot that never came from a
running Watchman must not render as "no matches" on a case, which is the one
failure mode this seam exists to prevent. Nothing in this directory currently
relies on that path.

Privacy: no real private individual appears here. The only named natural persons
are published OFAC SDN designations, which `contracts/external-systems.contract.md`
and this lane's rules permit.

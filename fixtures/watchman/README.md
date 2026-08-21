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
  "provenance": "Watchman v0.65.1, OFAC SDN refreshed <date>, remote host <host>",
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
forbidden by this lane's prompt); point `WATCHMAN_BASE_URL` at it, e.g. through
an SSH port-forward:

```
ssh -N -L 8084:127.0.0.1:8084 <remote-host> &
SENTRY_LIVE_SCREENING=1 WATCHMAN_BASE_URL=http://127.0.0.1:8084 \
  SENTRY_CAPTURE_PROVENANCE="Watchman v0.65.1, OFAC SDN <date>, host <host>" \
  npx tsx lib/screening/capture.ts "Ingrid Testperson" "Nicolas Maduro"
```

The capture tool refuses to run without the live flag, so a fixture can never
be written from replayed data.

## Current contents — both UNVERIFIED

No remote container host was reachable in the session that wrote this lane, so
neither file below came from a running Watchman. Both carry `"verified": false`
and say so in `provenance`.

| File | Subject | Why it exists | Status |
|---|---|---|---|
| `ingrid-testperson.unverified.json` | Synthetic applicant seeded by `lib/data.ts` | should-pass example (`clear`) | shape from published docs; **not captured** |
| `nicolas-maduro.unverified.json` | Published OFAC SDN designation | should-fail example (`hit`) | body copied verbatim from Watchman's own published response example; **not captured** |

An unverified capture is **not replayed as a result**. `screenApplicant` reads
`"verified": false` as `not_run` unless `SENTRY_ALLOW_UNVERIFIED_FIXTURES=1` is
set — the lane's tests set it, and a demo may. A snapshot that never came from a
running Watchman must not render as "no matches" on a case, which is the one
failure mode this seam exists to prevent.

Privacy: no real private individual appears here. The only named natural person
is a published sanctions designation, which `contracts/external-systems.contract.md`
and this lane's rules permit.

Replace both with real captures (same filenames minus `.unverified`) once a
remote Watchman host exists; nothing in `lib/screening/` changes when you do.

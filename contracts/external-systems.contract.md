# external-systems.contract.md - the Meridian estate

> **FROZEN CONTRACT - defined Thu 20 Aug 2026; agents may NOT edit this file; changes require Alex's explicit written approval in the commit message.**

## 0. What this file is, and what it is not

This is an *environment mimicry* contract. The KYC review queue in this repo is a demo, but a demo of an internal tool is only credible if the estate around it is credible. This file freezes the fictional upstream estate the tool pretends to sit inside, so that every admin panel, every "not plumbed" modal, and every sidebar entry across the app tells the *same* story rather than each phase inventing its own.

**Meridian Financial Group** is fictional. Every system name below is fictional. Nothing here claims to be, describe, or leak any real institution's internal systems. What *is* real is the shape: each fictional system is modeled on a publicly documented pattern or a publicly named platform at a large bank, and the analogue plus its citation is given on the same line so a reviewer can check the homework. The API conventions in section 2 are copied deliberately and closely from J.P. Morgan's public Payments developer portal, because that portal is the best available public evidence of how a bank of this size actually designs an API, and a reviewer who has worked inside one will recognize the fingerprints (`Idempotency-Key` semantics, the `context[]` error array, cursor pagination with a hard record ceiling).

Rule for anyone building against this file: the demo integrates with **none** of these systems. Section 3 is the honest list. Do not add a stub that pretends otherwise, and do not soften a "not plumbed" line into an implication that plumbing exists.

---

## 1. The estate

Ten systems. Meridian is a fictional universal bank with an institutional client base, so the estate splits the way real ones do: a client lifecycle system of record, a party golden source, a screening service that wraps bought data, an evidence store, an identity plane, and the platform layer (bus, gateway, catalog) that everything else rides on.

| System | What it is | Real-world analogue |
|---|---|---|
| **CASEWORKS** | The client lifecycle management system of record. Owns the KYC case object, its state machine, SLA clocks, and the periodic-review scheduler. Our queue is a *view* onto CASEWORKS, not a replacement for it. | Vendor CLM/case platforms that dominate this layer: Fenergo, NICE Actimize, Pega and FIS are all named Category Leaders in the Chartis KYC RiskTech Quadrant [1][2]. |
| **PARTYVIEW** | Party and legal-entity golden source. One record per legal entity, with hierarchies, ownership structures, identifiers, and the roles an entity plays across the firm. Everything downstream keys off `partyId`. | J.P. Morgan job postings name an internal "Party Central & GEMS" client reference data application team responsible for exactly this [3][4]; the commercial equivalent is GoldenSource Entity Master [5]. |
| **SENTRY** | Screening service. Wraps bought watchlist data and returns sanctions, PEP, and adverse-media hits against a party, plus ongoing rescreening as lists change. Owns match/no-match adjudication state. | Firco (LexisNexis Risk Solutions) for real-time screening integrated over API into onboarding systems [6], and LSEG World-Check One for the underlying PEP/sanctions/adverse-media dataset with batch and API screening [7]. |
| **VAULTHOUSE** | Evidence and document store. Immutable, versioned, retention-policied. Holds the passports, certificates of incorporation, ownership charts and structure diagrams a KYC file is built on. Returns metadata freely and content only under a short-lived signed grant. | Enterprise content management sitting behind a CLM suite; the document/evidence capability bundled by Fenergo and the World-Check One case tooling [1][7]. |
| **KEYSTONE** | Identity and entitlements. SSO, group membership, and the entitlement grants that decide who may approve what. Maker-checker separation is enforced here, not in the consuming app. | Directory-plus-entitlements plane (Entra ID / AD and an internal entitlement service); Salt, J.P. Morgan's open-source design system, exists precisely because ~1,200 internal apps consume a shared platform layer like this one [8]. |
| **CONDUIT** | The firm-wide event bus. Multi-tenant Kafka with logical namespace isolation, a central control plane for topic provisioning and schema registration, and per-tenant quotas. Every material state change in the estate is published here. | Publicly disclosed J.P. Morgan Kafka deployment: 102 clusters, 510 nodes, 13,000 topics, 1.5 PB configured storage, ~400 billion events/day, with a multi-tenant control plane, presented at Kafka Summit 2019 and 2021 [9][10]. |
| **AGORA** | Internal API marketplace and gateway. Registration, discovery, OAuth scope issuance, quota and lifecycle management. Nothing in the estate is called point-to-point; it is called through AGORA. | J.P. Morgan runs an "API Marketplace" team under Architecture & Engineering, hiring directors and engineers to run the API platform across the full API lifecycle [11], alongside a public API-first developer portal [12]. |
| **STRATA** | Data mesh and catalog. Domain-owned data products with a searchable catalog, standard distributions, and SDK access. Where analytics and model teams get KYC data, rather than reading CASEWORKS directly. | J.P. Morgan Fusion, a cloud-native data platform with a catalog / product / dataset / dataset-series / distribution hierarchy and REST, Python and Java SDKs [13][14], described as a securities-services data mesh [15]. |
| **LEDGERCORE** | Core banking account and product master. Which accounts a party holds, product types, open/closed status, jurisdiction of booking. Feeds risk rating; not itself a KYC system. | Standard core banking system of record; the account-and-product master a KYC risk model consumes alongside the entity master [5]. |
| **BEACON** | Notification fan-out. Subscription-based delivery of estate events to email and webhook channels, with per-subscription auth and mTLS. What tells a relationship manager that their client's periodic review is overdue. | J.P. Morgan Payments notification subscriptions: `POST /subscriptions` with event type, subtype, channel and `callbackURL`, plus `webhookAuthorizationType` of `token` or `basic` and an `mTLSEnabled` flag [16][17]. |

### 1.1 Which of these the KYC tool touches

Four, and only four: **CASEWORKS** (the case system of record), **PARTYVIEW** (who the client is), **SENTRY** (what the lists say about them), **VAULTHOUSE** (what the file proves). Everything else is either platform the tool rides on invisibly (AGORA, CONDUIT, KEYSTONE) or downstream of it (STRATA, BEACON) or adjacent to it (LEDGERCORE).

---

## 2. API sketch for the four systems the tool touches

These four APIs share one house style, because in a real estate they would be governed by one API standard published by the gateway team. The style below is lifted from the public J.P. Morgan Payments developer portal, and each convention carries its citation.

### 2.1 House conventions (all four systems)

**Base URL and versioning.** `https://api.meridian.internal/{system}/v2/...`. Major version in the path; a `minorVersion` header for granular, non-breaking increments. Path-major plus a minor-version header is J.P. Morgan's documented scheme [18][19].

**Environments.** `mock`, `uat`, `prod`, with separate credentials per environment and certificate validity capped at one year. Both rules are explicit in the J.P. Morgan authentication docs [20].

**Auth.** OAuth 2.0 client credentials. In `mock`, client ID and secret; in `uat` and `prod`, a signed JWT assertion over mTLS, with a separate digital-signature certificate required on mutating calls. Bearer token, 3,600 second lifetime. This is the documented J.P. Morgan ladder: basic credentials in mock, asymmetric JWT assertions in testing and production, mTLS transport certs that authenticate identity but carry no permissions of their own [18][20][21].

**Scopes.** Colon-delimited, resource-and-verb shaped, mirroring the `jpm:payments:sandbox` form on the public token endpoint [18]:

```
mrd:kyc:cases.read        mrd:kyc:cases.write
mrd:party:profiles.read
mrd:screening:results.read    mrd:screening:adjudications.write
mrd:vault:metadata.read       mrd:vault:content.grant
```

**Required headers on every request.**

| Header | Value |
|---|---|
| `Authorization` | `Bearer <access_token>` |
| `Content-Type` | `application/json` |
| `Accept` | `application/json` |
| `request-id` | Client-generated UUID, echoed back for tracing |
| `minorVersion` | Optional; pins non-breaking behavior |
| `Idempotency-Key` | UUID; required on all POST/PATCH, ignored on GET |

`request-id` as a client-supplied UUID for tracing, and `minorVersion` as an optional versioning header, are both taken from the J.P. Morgan quick-start [18].

**Idempotency.** `Idempotency-Key` is a UUID, short-lived, and may be reused after 24 hours. Replaying the same key with a *different* payload returns `422`. Two concurrent identical requests return `409`. Separately, a client-generated business key (`clientRequestId`) performs business-level duplicate detection and returns `200` with `"duplicateRequest": true` rather than an error. This two-layer split, technical idempotency in the header and business dedupe in the body, is exactly how J.P. Morgan's Global Payments API documents it, including the 24-hour reuse window, the 422, the 409, and the `duplicateRequest` flag [19].

**Error envelope.** One shape, everywhere:

```json
{
  "title": "Validation failed",
  "httpStatus": 422,
  "traceId": "b0f4c1e2-3a77-4c9e-9a1a-2f6c4d0e18aa",
  "requestId": "9c2a7f10-55b1-4a2e-8b3c-01d9e7a6f412",
  "context": [
    {
      "code": "MRD-KYC-1041",
      "message": "reason must be a non-empty string",
      "field": "reason",
      "location": "BODY"
    }
  ]
}
```

`title`, `httpStatus`, `traceId`, `requestId`, and a `context[]` array of `{code, message, field, location}` with `location` values such as `HEADER` and `BODY` is the documented J.P. Morgan error structure [19].

**Pagination.** Cursor plus `pageSize` query params on collection GETs; the response carries `cursor` for the next page and `lastPage` as the terminator. Hard ceiling of 500 records per page. J.P. Morgan uses two patterns publicly: `pageSize` plus `cursor` query params with a 5,000-record ceiling on the Request-to-Pay and Disputes APIs [22][23], and a header-based `next` / `lastPage` pair with a 500-record ceiling on the Reporting API [24]. We take the cursor form because it is the more common of the two and reads more naturally in a URL, and the 500 ceiling because a review queue has no business shipping 5,000 cases in one response.

**Never a hidden top-N.** A collection endpoint that cannot return everything says so via `lastPage: false` and a cursor. Silent truncation is a defect, matching acceptance criterion 6 in `CONTRACT.md`.

### 2.2 CASEWORKS

Case system of record. Our queue reads from it and writes decisions back to it.

```
GET   /caseworks/v2/cases?status=&riskTier=&assigneeId=&q=&pageSize=&cursor=
GET   /caseworks/v2/cases/{caseId}
POST  /caseworks/v2/cases/{caseId}/decisions
PATCH /caseworks/v2/cases/{caseId}/assignment
GET   /caseworks/v2/cases/{caseId}/events?pageSize=&cursor=
```

`POST /decisions` takes `{action, reason, actingUserId, clientRequestId}` and requires `Idempotency-Key`. It returns `201` with the created decision, or `200` with `"duplicateRequest": true` when `clientRequestId` has been seen before. Rejection for insufficient entitlement is a `403` carrying a `context[]` entry with `code: "MRD-KYC-2003"`, and it is decided server-side against KEYSTONE grants, never against a client-asserted role.

`GET /events` is append-only. There is no PUT, PATCH or DELETE on the event resource, by construction rather than by convention.

### 2.3 PARTYVIEW

Read-only from the KYC tool's perspective. Reference data is corrected at source, never in a consuming app.

```
GET /partyview/v2/parties/{partyId}
GET /partyview/v2/parties/{partyId}/relationships?depth=&pageSize=&cursor=
GET /partyview/v2/parties/{partyId}/identifiers
```

Requires `mrd:party:profiles.read` only. Any write scope requested against PARTYVIEW returns `403`. `relationships` is the ownership and control graph, which is why it is a paginated collection and not an inline field: a beneficial-ownership chain on an institutional client is not a small object.

### 2.4 SENTRY

Screening. Read the hits, write the adjudication.

```
GET  /sentry/v2/parties/{partyId}/screening-results?listType=&status=&pageSize=&cursor=
GET  /sentry/v2/screening-results/{resultId}
POST /sentry/v2/screening-results/{resultId}/adjudications
```

`listType` is one of `sanctions`, `pep`, `adverse_media`, matching the categories Firco documents for automated screening [6]. `POST /adjudications` takes `{disposition, rationale, actingUserId, clientRequestId}` where `disposition` is `true_match` or `false_positive`, requires `Idempotency-Key`, and returns `201`. An adjudication is never deleted; a reversal is a new adjudication that supersedes.

SENTRY also publishes to CONDUIT on the topic `mrd.sentry.screening-result.v1` whenever a list refresh produces a new hit on an existing party, which is how a closed case gets reopened without anyone polling.

### 2.5 VAULTHOUSE

Two-step by design: metadata is cheap and freely readable, content is expensive and separately granted.

```
GET  /vaulthouse/v2/documents?partyId=&caseId=&docType=&pageSize=&cursor=
GET  /vaulthouse/v2/documents/{documentId}
POST /vaulthouse/v2/documents/{documentId}/access-grants
```

`POST /access-grants` requires the `mrd:vault:content.grant` scope, returns `201` with a short-lived signed URL and an `expiresAt`, and emits an access event to CONDUIT. The split exists so that listing a case's evidence never constitutes accessing its contents, which is the distinction an audit of a KYC file actually cares about.

---

## 3. Not plumbed in this demo

Every line here is honest. This list is the source text for the admin panel and for the "not plumbed" modals; if a modal needs to explain itself, it quotes from here rather than inventing a new excuse.

| System | Status in this demo |
|---|---|
| **CASEWORKS** | Not plumbed. Cases are seeded into a local database and the case state machine is reimplemented in this app. In production the queue would be a view onto CASEWORKS and would not own case state at all. |
| **PARTYVIEW** | Not plumbed. Applicant details are static seeded fields. There is no golden source behind them, no ownership graph, and no way to see the same party's other cases. |
| **SENTRY** | Not plumbed. No screening call is made. Any sanctions, PEP or adverse-media indicator visible in the UI is seeded fixture data, and nothing rescreens when a list changes. |
| **VAULTHOUSE** | Not plumbed. Document rows carry metadata only. There are no files, no signed access grants, and no access events, so "viewing a document" in this demo is not an access event that an audit would ever see. |
| **KEYSTONE** | Not plumbed. The role switcher is a visible demo control, not authentication. Entitlements are not checked against any directory, maker-checker separation is simulated in application code, and no auth event is recorded (see `CONTRACT.md` acceptance criterion 4 and its Wed 19 Aug amendment). |
| **CONDUIT** | Not plumbed. Nothing is published and nothing is consumed. State changes are local database writes, so no downstream system learns that a decision was made. |
| **AGORA** | Not plumbed. There is no gateway, no registered API, no issued scope and no quota. The server actions in this app are called directly by its own UI. |
| **STRATA** | Not plumbed. No data product is published, so nothing in this demo is available to analytics, model training, or regulatory reporting. |
| **LEDGERCORE** | Not plumbed. No account or product data is joined to a case, which means the risk tier shown is seeded rather than derived from the client's actual footprint. |
| **BEACON** | Not plumbed. No email, no webhook, no subscription. SLA breaches and overdue periodic reviews are visible in the UI only if someone happens to be looking at it. |
| **HELIOS** (adjacent) | Out of scope entirely. Meridian's firm-wide Python analytics and risk platform, the kind of estate-scale internal platform documented publicly at J.P. Morgan as Athena: ~35 million lines of Python, 150,000+ modules, and thousands of internal developers [25][26]. A KYC review queue would never call it, and this line exists only so nobody later assumes it was forgotten. |
| Regulatory reporting and SAR filing | Out of scope entirely. A rejection in this demo ends at a database row. In production a rejection with a financial-crime rationale starts a separate, tightly controlled filing workflow that this tool would hand off to and never own. |

---

## 4. Sources

1. Chartis RiskTech Quadrant for KYC Solutions coverage, naming Fenergo, NICE Actimize, LexisNexis Risk Solutions, Pega and FIS as Category Leaders - https://www.fenergo.com/best-kyc-compliance-solutions
2. Chartis, AML Transaction Monitoring Solutions 2024 vendor landscape (PDF) - https://www.pwc.com/gx/en/news-room/assets/analyst-citations/chartis_aml_transaction_monitoring-solutions.pdf
3. JPMorganChase, Reference Data Specialist posting naming the "Party Central & GEMS applications team" - https://builtin.com/job/reference-data-specialist/6853555
4. JPMorganChase, Party Reference Data Analyst posting naming the Party Central applications team - https://builtin.com/job/party-reference-data-analyst/7299021
5. GoldenSource Entity Master, legal entity master and golden copy for KYC/AML/FATCA/MiFID II - https://www.thegoldensource.com/solutions/banks-brokers/entity-master/
6. Fircosoft (LexisNexis Risk Solutions / Finastra partner page), automated sanctions, PEP, adverse media and dual-use screening with API integration into KYC/AML and onboarding systems - https://www.finastra.com/partners/fircosoft
7. LSEG World-Check One, PEP and sanctions screening, adverse media, UBO verification, case management and batch screening via API - https://www.lseg.com/en/risk-intelligence/screening-solutions/world-check-kyc-screening
8. Salt Design System, J.P. Morgan's open-source design system, successor to an internal UI Toolkit used across 1,200+ internal sites and applications - https://github.com/jpmorganchase/salt-ds
9. Factor House, analysis of J.P. Morgan's disclosed Kafka architecture: 102 clusters, 510 nodes, 13,000 topics, 1.5 PB, ~400bn events/day, multi-tenant control plane, Photon microservices framework - https://factorhouse.io/articles/jpmorgan-kafka-architecture/
10. Confluent, JPMorgan Chase Hall of Innovation induction, Kafka at scale in production - https://www.confluent.io/press-release/confluent-inducted-into-jpmorgan-chase-hall-of-innovation/
11. JPMorganChase, Senior Director of Software Engineering - API Marketplace, Architecture & Engineering - https://builtin.com/job/senior-director-software-engineering-api-marketplace/7304346
12. J.P. Morgan Payments, "From connectivity to capability: evolving APIs from connectivity products to platform enablers" - https://developer.payments.jpmorgan.com/blog/thought-leadership/transforming-apis-platform-enablers
13. Fusion by J.P. Morgan, PyFusion SDK documentation showing the catalog / product / dataset / dataset-series / distribution hierarchy - https://jpmorganchase.github.io/fusion/3.0.2/
14. Fusion Java SDK for the Fusion platform API - https://github.com/jpmorganchase/fusion-java-sdk
15. Fusion by J.P. Morgan, securities services data mesh - https://fusion.jpmorgan.com/solutions/securities-services-data-mesh
16. J.P. Morgan Payments, notification subscriptions: `POST /subscriptions` with event type, subtype, channel and `callbackURL` - https://developer.payments.jpmorgan.com/docs/embedded-finance-solutions/embedded-payments/capabilities/notification-subscriptions
17. J.P. Morgan Payments, notification security preferences: `webhookAuthorizationType` token/basic, `mTLSEnabled` handshake before delivery - https://developer.payments.jpmorgan.com/docs/commerce/optimization-protection/capabilities/notifications/security-preferences
18. J.P. Morgan Payments, Quick start guide: OAuth 2.0 client credentials, `jpm:payments:sandbox` scope, 3,600s bearer token, `request-id` UUID header, `minorVersion` header, `/api/v2/` path versioning - https://developer.payments.jpmorgan.com/docs/quick-start
19. J.P. Morgan Payments, Global Payments overview: `Idempotency-Key` semantics (24-hour reuse, 422 on payload mismatch, 409 on concurrency), `endToEndId` business duplicate detection with `duplicateRequest: true`, and the `title` / `httpStatus` / `traceId` / `requestId` / `context[]` error envelope - https://developer.payments.jpmorgan.com/api/treasury/global-payments/overview
20. J.P. Morgan Payments, API Authentication: mTLS transport certificates, digital signature certificates, OAuth 2.0 with signed JWT assertions in testing and production, per-environment credentials, one-year certificate validity cap - https://developer.payments.jpmorgan.com/api/authentication
21. J.P. Morgan Payments, mTLS with digital signature - https://developer.payments.jpmorgan.com/api/mtls-with-digital-signature
22. J.P. Morgan Payments, Request-to-Pay API showing `pageSize` and `cursor` query parameters - https://developer.payments.jpmorgan.com/api/llm-content?path=en/api/treasury/receivables/request-to-pay-api.md
23. J.P. Morgan Payments, Retrieve disputes: cursor pagination, maximum 5,000 records per page - https://developer.payments.jpmorgan.com/docs/commerce/dispute-management/how-to/retrieve-disputes
24. J.P. Morgan Payments, Reporting API pagination: header-based `next` and `lastPage`, 500 records per page - https://developer.payments.jpmorgan.com/docs/commerce/optimization-protection/capabilities/reporting/pagination
25. TechRepublic, J.P. Morgan's Athena: 35 million lines of Python - https://www.techrepublic.com/article/jpmorgans-athena-has-35-million-lines-of-python-code-and-wont-be-updated-to-python-3-in-time/
26. Conf42 Platform Engineering 2025, Aroma Rodrigues, "Engineering Athena: Building a Scalable, Resilient, and Compliant Financial Platform at J.P. Morgan" - https://www.conf42.com/Platform_Engineering_2025_Aroma_Rodrigues_morgan_athena_compliant

### Checked and deliberately excluded

- **"Graphite"** as a J.P. Morgan internal platform: no public evidence found. The only Graphite results are the unrelated open-source metrics tool and the unrelated developer-tooling company. Not used in this contract.
- **Kinexys** (formerly Onyx), J.P. Morgan's blockchain and tokenization platform, rebranded Nov 2024 - https://www.jpmorgan.com/insights/payments/blockchain-digital-assets/introducing-kinexys - real and publicly named, but irrelevant to a KYC review queue, so it has no analogue in the Meridian estate.
- **LLM Suite**, J.P. Morgan's internal generative AI platform, named 2025 Innovation of the Year by American Banker - https://www.jpmorganchase.com/about/technology/blog/llmsuite-ab-award - real and interesting, but modeling an internal LLM platform would invite the demo to claim AI capability it does not have. Excluded on purpose.
- **Gaia / GAP / GKP**, internal cloud platform names appearing in J.P. Morgan job postings - https://builtin.com/job/software-engineer-iii-private-cloud-kubernetes/2872394 - evidence of a private-cloud platform layer, but hosting substrate is below the altitude this contract describes.

// app/apps/[slug]/mock-data.ts
// Static first screens for the twelve estate applications this build does NOT
// ship. Every number, name and timestamp below is hand-written fiction -
// nothing reads a database, nothing is wired, and the page template stamps a
// permanent MOCKUP badge so the illustration can never be mistaken for a
// built app. The point of these screens is the estate argument: what each
// application's landing page would be, one config entry per app, all sharing
// the live app's grid, tokens and layout - which is itself the marginal-cost
// claim made in docs/DECISIONS.md and the sidebar copy.

import type { Tone } from "@/lib/display";

export interface MockKpi {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
}

export type MockCell = string | { text: string; tone: Tone };

interface MockColumn {
  key: string;
  header: string;
  align?: "left" | "right";
  width?: string;
}

export interface MockAppPage {
  title: string;
  /** Product-voice subtitle: survives the explainers toggle. */
  subtitle: string;
  kpis: readonly MockKpi[];
  tableCaption: string;
  columns: readonly MockColumn[];
  rows: readonly (readonly MockCell[])[];
}

export const MOCK_APP_PAGES: Record<string, MockAppPage> = {
  "sanctions-pep": {
    title: "Sanctions and PEP screening",
    subtitle:
      "Adjudicate the screening hits raised against parties, with a written disposition for every match.",
    kpis: [
      { label: "Open hits", value: "34", hint: "8 raised in the last 24h", tone: "warning" },
      { label: "True-match rate", value: "3.1%", hint: "trailing 90 days" },
      { label: "Oldest unadjudicated", value: "6d", tone: "negative" },
      { label: "Lists refreshed", value: "02:10 UTC", hint: "OFAC SDN, EU consolidated, UN 1267" },
    ],
    tableCaption: "Hit queue, highest score first",
    columns: [
      { key: "party", header: "Party" },
      { key: "list", header: "List" },
      { key: "score", header: "Score", align: "right", width: "80px" },
      { key: "raised", header: "Raised", width: "140px" },
      { key: "disposition", header: "Disposition", width: "150px" },
    ],
    rows: [
      ["Farah Al-Masri", "OFAC SDN", "0.921", "24 Aug 2026", { text: "Unreviewed", tone: "warning" }],
      ["Viktor Grigoryan", "EU consolidated", "0.874", "24 Aug 2026", { text: "Unreviewed", tone: "warning" }],
      ["Chen Wei Holdings Ltd", "UN 1267", "0.902", "23 Aug 2026", { text: "In review", tone: "info" }],
      ["Amara Adeyemi", "PEP tier 2", "0.868", "22 Aug 2026", { text: "False positive", tone: "positive" }],
      ["Goran Jankovic", "Adverse media", "0.811", "21 Aug 2026", { text: "True match", tone: "negative" }],
    ],
  },
  "transaction-monitoring": {
    title: "Transaction monitoring alerts",
    subtitle:
      "Triage behavioural alerts raised after onboarding: close them with a reason, or promote them to an investigation.",
    kpis: [
      { label: "Open alerts", value: "128", hint: "across 9 rules" },
      { label: "High severity", value: "17", tone: "negative" },
      { label: "SLA breaches", value: "4", tone: "negative" },
      { label: "Promoted this week", value: "9" },
    ],
    tableCaption: "Alert queue, oldest breach first",
    columns: [
      { key: "alert", header: "Alert", width: "150px" },
      { key: "rule", header: "Rule" },
      { key: "party", header: "Party" },
      { key: "amount", header: "Amount", align: "right", width: "110px" },
      { key: "age", header: "Age", align: "right", width: "60px" },
      { key: "state", header: "State", width: "150px" },
    ],
    rows: [
      ["TM-20260824-041", "Structuring", "H. Marchetti", "$58,900", "2d", { text: "Open", tone: "warning" }],
      ["TM-20260823-112", "Rapid pass-through", "Novak Imports s.r.o.", "$412,000", "3d", { text: "In triage", tone: "info" }],
      ["TM-20260822-087", "New high-risk corridor", "K. Larsen", "$27,300", "4d", { text: "Open", tone: "warning" }],
      ["TM-20260820-019", "Dormant account revival", "P. Vargas", "$88,150", "6d", { text: "Promoted", tone: "negative" }],
      ["TM-20260818-236", "Round-amount bursts", "Weber Freight GmbH", "$150,000", "8d", { text: "Closed - explained", tone: "positive" }],
    ],
  },
  "sar-filing": {
    title: "SAR filing workbench",
    subtitle:
      "Assemble the narrative, attach the evidence, and file to the FIU inside the statutory clock.",
    kpis: [
      { label: "Drafts in progress", value: "7" },
      { label: "Awaiting approval", value: "3", tone: "info" },
      { label: "Filed this quarter", value: "21" },
      { label: "Next statutory deadline", value: "4d", hint: "SAR-2026-0142", tone: "negative" },
    ],
    tableCaption: "Filings by deadline",
    columns: [
      { key: "ref", header: "Reference", width: "130px" },
      { key: "subject", header: "Subject case", width: "110px" },
      { key: "jurisdiction", header: "Jurisdiction" },
      { key: "due", header: "Due", width: "120px" },
      { key: "stage", header: "Stage", width: "170px" },
    ],
    rows: [
      ["SAR-2026-0142", "case-0861", "UK NCA", "29 Aug 2026", { text: "Narrative draft", tone: "warning" }],
      ["SAR-2026-0141", "case-0913", "UK NCA", "2 Sep 2026", { text: "Evidence assembly", tone: "info" }],
      ["SAR-2026-0139", "case-0456", "US FinCEN", "5 Sep 2026", { text: "Awaiting approval", tone: "info" }],
      ["SAR-2026-0137", "case-0247", "UK NCA", "19 Aug 2026", { text: "Filed", tone: "positive" }],
      ["SAR-2026-0135", "case-1007", "DE FIU", "12 Sep 2026", "Draft"],
    ],
  },
  refunds: {
    title: "Refunds dashboard",
    subtitle:
      "Issue and track refunds against settled payments, with a maker-checker step above the value threshold.",
    kpis: [
      { label: "Refunds today", value: "214" },
      { label: "Value today", value: "$18,420" },
      { label: "Awaiting checker", value: "12", tone: "warning" },
      { label: "Failure rate", value: "1.8%", hint: "trailing 7 days" },
    ],
    tableCaption: "Most recent refunds",
    columns: [
      { key: "payment", header: "Payment", width: "120px" },
      { key: "amount", header: "Amount", align: "right", width: "110px" },
      { key: "reason", header: "Reason code" },
      { key: "maker", header: "Maker", width: "120px" },
      { key: "state", header: "State", width: "160px" },
    ],
    rows: [
      ["pay_9f214c", "$129.00", "GOODS_NOT_RECEIVED", "j.halvorsen", { text: "Settled", tone: "positive" }],
      ["pay_4b8802", "$2,450.00", "DUPLICATE_CHARGE", "m.okonkwo", { text: "Awaiting checker", tone: "warning" }],
      ["pay_77d1ea", "$86.50", "CUSTOMER_REQUEST", "t.nakamura", { text: "Settled", tone: "positive" }],
      ["pay_c01f44", "$18.99", "GOODS_RETURNED", "p.lindqvist", { text: "Processing", tone: "info" }],
      ["pay_e5a930", "$640.00", "SERVICE_FAILURE", "j.halvorsen", { text: "Failed - retrying", tone: "negative" }],
    ],
  },
  chargebacks: {
    title: "Chargeback and dispute manager",
    subtitle:
      "Work disputes end to end: evidence, representment, and the network deadlines in one queue.",
    kpis: [
      { label: "Open disputes", value: "61" },
      { label: "Evidence due within 7d", value: "9", tone: "warning" },
      { label: "Win rate", value: "58%", hint: "trailing 6 months" },
      { label: "Value at risk", value: "$214,600" },
    ],
    tableCaption: "Disputes by evidence deadline",
    columns: [
      { key: "dispute", header: "Dispute", width: "140px" },
      { key: "network", header: "Network", width: "110px" },
      { key: "amount", header: "Amount", align: "right", width: "110px" },
      { key: "due", header: "Evidence due", width: "120px" },
      { key: "stage", header: "Stage", width: "190px" },
    ],
    rows: [
      ["dp_20260824_07", "Visa", "$1,204.00", "30 Aug 2026", { text: "Evidence assembly", tone: "warning" }],
      ["dp_20260823_15", "Mastercard", "$320.00", "1 Sep 2026", { text: "Representment drafted", tone: "info" }],
      ["dp_20260821_02", "Visa", "$5,900.00", "27 Aug 2026", { text: "Awaiting network", tone: "info" }],
      ["dp_20260819_44", "Amex", "$89.99", "25 Aug 2026", { text: "Won", tone: "positive" }],
      ["dp_20260817_31", "Visa", "$2,150.00", "24 Aug 2026", { text: "Lost", tone: "negative" }],
    ],
  },
  "payout-exceptions": {
    title: "Payout exceptions",
    subtitle:
      "Every payout that failed to land, why it failed, and who owns the retry.",
    kpis: [
      { label: "Stuck payouts", value: "23", tone: "warning" },
      { label: "Value held", value: "$92,400" },
      { label: "Oldest exception", value: "11d", tone: "negative" },
      { label: "Auto-retry success", value: "71%", hint: "trailing 30 days" },
    ],
    tableCaption: "Exceptions by age",
    columns: [
      { key: "payout", header: "Payout", width: "110px" },
      { key: "beneficiary", header: "Beneficiary" },
      { key: "amount", header: "Amount", align: "right", width: "100px" },
      { key: "failure", header: "Failure" },
      { key: "age", header: "Age", align: "right", width: "60px" },
      { key: "owner", header: "Owner", width: "130px" },
    ],
    rows: [
      ["po_88c1f2", "Lindqvist Consulting AB", "$12,800", "IBAN closed", "11d", "payouts-ops"],
      ["po_1d94ab", "O. Kaur", "$940", "Name mismatch", "6d", "payouts-ops"],
      ["po_37e0c8", "Ruzicka Metals s.r.o.", "$44,100", "Bank rejected - referred", "5d", "financial-crime"],
      ["po_902bd1", "M. Petrov", "$310", "Invalid BIC", "2d", "auto-retry"],
      ["po_5faa07", "Iversen Marine AS", "$34,250", "Correspondent timeout", "1d", "auto-retry"],
    ],
  },
  reconciliation: {
    title: "Reconciliation breaks",
    subtitle:
      "Unmatched items between the ledger and the bank statements, aged and assigned.",
    kpis: [
      { label: "Unmatched items", value: "342" },
      { label: "Absolute value", value: "$1.24M" },
      { label: "Aged over 30d", value: "28", tone: "negative" },
      { label: "Matched today", value: "1,102", tone: "positive" },
    ],
    tableCaption: "Open breaks, oldest first",
    columns: [
      { key: "break", header: "Break", width: "140px" },
      { key: "pair", header: "Source pair" },
      { key: "amount", header: "Amount", align: "right", width: "120px" },
      { key: "age", header: "Age", align: "right", width: "60px" },
      { key: "assignee", header: "Assignee", width: "130px" },
    ],
    rows: [
      ["br-2026-07854", "Payout file / LEDGERCORE", "$2,006.90", "41d", "m.okonkwo"],
      ["br-2026-07981", "LEDGERCORE / Barwick stmt", "$0.01", "34d", { text: "Unassigned", tone: "warning" }],
      ["br-2026-08093", "Acquirer settle / LEDGERCORE", "$7,912.55", "12d", "l.aguilar"],
      ["br-2026-08117", "LEDGERCORE / Citra stmt", "$150.00", "5d", "s.whitfield"],
      ["br-2026-08125", "LEDGERCORE / Barwick stmt", "$12,400.00", "3d", "l.aguilar"],
    ],
  },
  "feature-flags": {
    title: "Feature-flag admin",
    subtitle:
      "Every flag in every environment: who owns it, how far it is rolled out, and when it last changed.",
    kpis: [
      { label: "Active flags", value: "47" },
      { label: "Staged rollouts", value: "6", tone: "info" },
      { label: "Stale over 90d", value: "12", tone: "warning" },
      { label: "Changes this week", value: "18" },
    ],
    tableCaption: "Flags by last change",
    columns: [
      { key: "flag", header: "Flag" },
      { key: "environment", header: "Environment", width: "120px" },
      { key: "rollout", header: "Rollout", align: "right", width: "90px" },
      { key: "owner", header: "Owner", width: "130px" },
      { key: "changed", header: "Last changed", width: "130px" },
    ],
    rows: [
      ["queue.bulk-actions", "production", "0%", "payments-eng", "22 Aug 2026"],
      ["case.new-timeline", "production", "100%", "kyc-eng", "21 Aug 2026"],
      ["screening.rescore-v2", "staging", "50%", "risk-eng", "20 Aug 2026"],
      ["payout.instant-rails", "production", "25%", "payments-eng", "19 Aug 2026"],
      ["audit.export-v2", "staging", "0%", "platform-eng", "12 Aug 2026"],
    ],
  },
  "release-approvals": {
    title: "Release and change approvals",
    subtitle:
      "Changes waiting on an approver, their risk class, and the window they ship in.",
    kpis: [
      { label: "Pending approvals", value: "9", tone: "warning" },
      { label: "Emergency changes", value: "2", hint: "trailing 30 days" },
      { label: "Median lead time", value: "26h" },
      { label: "Failed changes", value: "1", hint: "trailing 30 days" },
    ],
    tableCaption: "Change queue by window",
    columns: [
      { key: "change", header: "Change", width: "100px" },
      { key: "service", header: "Service" },
      { key: "risk", header: "Risk", width: "90px" },
      { key: "window", header: "Window", width: "180px" },
      { key: "state", header: "State", width: "170px" },
    ],
    rows: [
      ["CHG-2148", "payments-gateway", "High", "26 Aug 2026, 02:00 UTC", { text: "Awaiting approver", tone: "warning" }],
      ["CHG-2147", "kyc-review-queue", "Standard", "25 Aug 2026, 18:00 UTC", { text: "Approved", tone: "positive" }],
      ["CHG-2146", "notifications", "Low", "on merge", { text: "Auto-approved", tone: "positive" }],
      ["CHG-2144", "ledger-adapters", "High", "28 Aug 2026, 02:00 UTC", { text: "In review", tone: "info" }],
      ["CHG-2141", "customer-360-api", "Standard", "24 Aug 2026, 15:00 UTC", { text: "Shipped", tone: "positive" }],
    ],
  },
  "service-catalog": {
    title: "Service catalog and on-call",
    subtitle:
      "The service registry: tiers, owning teams, and who is on call right now.",
    kpis: [
      { label: "Services registered", value: "61" },
      { label: "Open incidents", value: "3", tone: "negative" },
      { label: "SLO-breaching", value: "2", tone: "warning" },
      { label: "Paged tonight", value: "1" },
    ],
    tableCaption: "Tier 1 and unhealthy services first",
    columns: [
      { key: "service", header: "Service" },
      { key: "tier", header: "Tier", align: "right", width: "60px" },
      { key: "team", header: "Team", width: "130px" },
      { key: "oncall", header: "On call", width: "130px" },
      { key: "status", header: "Status", width: "190px" },
    ],
    rows: [
      ["payments-gateway", "1", "payments-eng", "J. Halvorsen", { text: "Incident - degraded", tone: "negative" }],
      ["sanctions-screening-api", "1", "risk-eng", "K. Duarte", { text: "Healthy", tone: "positive" }],
      ["customer-360-api", "2", "data-eng", "P. Lindqvist", { text: "SLO breach - latency", tone: "warning" }],
      ["kyc-review-queue", "2", "kyc-eng", "R. Adeyemi", { text: "Healthy", tone: "positive" }],
      ["notifications", "3", "platform-eng", "T. Nakamura", { text: "Healthy", tone: "positive" }],
    ],
  },
  "customer-360": {
    title: "Customer 360 lookup",
    subtitle:
      "One customer, every system: accounts, cases, consents and contact history in a single view.",
    kpis: [
      { label: "Lookups today", value: "133" },
      { label: "Sources joined", value: "5", hint: "CASEWORKS, LEDGERCORE, PARTYVIEW, CONDUIT, VAULTHOUSE" },
      { label: "Profiles flagged", value: "2", tone: "warning" },
      { label: "Median fetch", value: "640ms" },
    ],
    tableCaption: "Recent lookups",
    columns: [
      { key: "customer", header: "Customer" },
      { key: "requestedBy", header: "Requested by", width: "130px" },
      { key: "purpose", header: "Purpose", width: "160px" },
      { key: "when", header: "When", width: "170px" },
    ],
    rows: [
      ["cus_20481 - R. Novak", "supervisor-1", "KYC review", "24 Aug 2026, 21:40"],
      ["cus_18856 - F. Weber", "analyst-4", "Dispute evidence", "24 Aug 2026, 18:02"],
      ["cus_20990 - Ruzicka Metals s.r.o.", "analyst-2", "Refund check", "24 Aug 2026, 16:31"],
      ["cus_17203 - A. Egan", "supervisor-2", "Complaint", "23 Aug 2026, 11:19"],
      ["cus_19442 - N. Kaur", "analyst-1", "KYC review", "23 Aug 2026, 09:47"],
    ],
  },
  "access-reviews": {
    title: "Access reviews and entitlements",
    subtitle:
      "Periodic entitlement recertification: campaigns, reviewers, and what gets revoked.",
    kpis: [
      { label: "Campaigns open", value: "2" },
      { label: "Items to review", value: "412" },
      { label: "Overdue", value: "37", tone: "negative" },
      { label: "Revoked this cycle", value: "51", tone: "positive" },
    ],
    tableCaption: "Campaigns by due date",
    columns: [
      { key: "campaign", header: "Campaign" },
      { key: "scope", header: "Scope" },
      { key: "reviewers", header: "Reviewers", align: "right", width: "90px" },
      { key: "progress", header: "Progress", align: "right", width: "90px" },
      { key: "due", header: "Due", width: "150px" },
    ],
    rows: [
      ["Q3 privileged access", "production admin roles", "14", "68%", "5 Sep 2026"],
      ["Q3 payments estate", "payments apps, all roles", "22", "41%", "12 Sep 2026"],
      ["Joiners-movers-leavers", "August cycle", "6", "100%", { text: "Closed 20 Aug", tone: "positive" }],
      ["Vendor access annual", "third-party accounts", "4", "12%", "30 Sep 2026"],
    ],
  },
};

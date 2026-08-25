import type { StubKind } from "@/components/modal";

// The Meridian internal estate: thirteen tools, of which this build ships one.
// The status chip is the recommendation, not decoration - the engineer-only,
// zero-PII feature-flag panel is the pilot, and KYC review stays on the
// platform where it earns its keep.
//
// Copy rule for this file: every `whatItIs` sentence names a function that is
// true of that app and false of the other twelve. If two of them could be
// swapped without becoming wrong, one of them is filler.

export type NavStatus = "live" | "planned" | "power-apps" | "power-apps-pilot";

export const NAV_STATUS_LABEL: Record<NavStatus, string> = {
  live: "LIVE",
  planned: "PLANNED",
  "power-apps": "POWER APPS",
  "power-apps-pilot": "POWER APPS PILOT",
};

export interface NavEntry {
  id: string;
  label: string;
  status: NavStatus;
  /** Present only on LIVE entries; everything else links to its mocked first screen at /apps/<id>. */
  href?: string;
  /** Native tooltip on the entry. */
  title?: string;
  modal?: {
    kind: StubKind;
    /** The one sentence that has to be specific to this app. */
    whatItIs: string;
    /** PLANNED: the playbook that would build it, and the marginal-cost claim. */
    build?: string;
    /** POWER APPS: where this app sits in the migration order. */
    migration?: string;
    /** Estate systems the real app would call, named as the contract names them. */
    wouldCall?: readonly string[];
  };
}

export interface NavGroup {
  id: string;
  label: string;
  entries: readonly NavEntry[];
}

const REUSE =
  "The seams this build froze - the case read/write contract, the append-only audit trail, the shared grid, and the token set - are the platform cost, and they are already paid.";

export const ESTATE_APP_COUNT = 13;

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "risk",
    label: "Risk and compliance",
    entries: [
      {
        id: "kyc-review-queue",
        label: "KYC review queue",
        status: "live",
        href: "/queue",
        title:
          "The only live app in this estate. In production CASEWORKS owns the case object, its state machine and its SLA clocks; this queue is a view onto it and does not own case state.",
      },
      {
        id: "sanctions-pep",
        label: "Sanctions and PEP screening",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Adjudicates the sanctions, politically-exposed-person and adverse-media hits SENTRY raises against a party, recording a true-match or false-positive disposition with a written rationale for every hit and re-opening a closed case when a list refresh produces a new one.",
          wouldCall: ["SENTRY", "PARTYVIEW", "CASEWORKS", "CONDUIT"],
          build: `Playbook: the screening lane in playbooks/session-prompts/S2f-sentry.md, which already defines the screening seam this app would own end to end. ${REUSE} What is left is the hit-adjudication model and its copy.`,
        },
      },
      {
        id: "transaction-monitoring",
        label: "Transaction monitoring alerts",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Triages behavioural alerts raised after onboarding - structuring, rapid pass-through, unexpected counterparty geographies - and closes them or promotes them to an investigation, which is post-onboarding surveillance rather than the point-in-time file review this queue performs.",
          wouldCall: ["LEDGERCORE", "PARTYVIEW", "CONDUIT", "STRATA"],
          build: `Playbook: the queue lane pattern in playbooks/session-prompts/S2b-queue-ui.md re-pointed at an alert entity instead of a case. ${REUSE} The marginal build is the alert model and its disposition rules.`,
        },
      },
      {
        id: "sar-filing",
        label: "SAR filing workbench",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Assembles the suspicious activity report narrative, attaches the supporting evidence, and files it to the financial intelligence unit inside the statutory clock - a separate, tightly controlled workflow that a review queue hands off to and must never own.",
          wouldCall: ["CASEWORKS", "VAULTHOUSE", "PARTYVIEW", "AGORA"],
          build: `Playbook: the case lane pattern in playbooks/session-prompts/S2c-case-ui.md plus a filing-state machine. ${REUSE} contracts/external-systems.contract.md section 3 already records regulatory reporting as out of scope for this demo, so this modal restates a boundary rather than inventing one.`,
        },
      },
    ],
  },
  {
    id: "payments",
    label: "Payments and operations",
    entries: [
      {
        id: "refunds",
        label: "Refunds dashboard",
        status: "power-apps",
        modal: {
          kind: "not-built",
          whatItIs:
            "Lets operations issue and track refunds against settled payments, with a maker-checker step above a value threshold and a reason code that reconciles back to the ledger.",
          wouldCall: ["LEDGERCORE", "KEYSTONE", "CONDUIT"],
          migration:
            "Runs on Power Apps today and stays there for now. It is second in the migration order: it handles customer money and PII, so it moves only after the engineer-only pilot below has proved the platform on something that cannot hurt a customer.",
        },
      },
      {
        id: "chargebacks",
        label: "Chargeback and dispute manager",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Runs the card-scheme dispute lifecycle against scheme deadlines: accept liability or build a representment evidence pack, then track the pre-arbitration and arbitration rounds that follow.",
          wouldCall: ["LEDGERCORE", "VAULTHOUSE", "CASEWORKS", "BEACON"],
          build: `Playbook: the queue and case lanes in playbooks/session-prompts/ with a deadline-driven state machine in place of the KYC decision panel. ${REUSE} The marginal build is the scheme calendar and the evidence pack.`,
        },
      },
      {
        id: "payout-exceptions",
        label: "Payout exceptions",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Works the outbound payments that failed, returned or were repaired by a correspondent - wrong beneficiary details, closed accounts, sanctions-held instructions - and decides per item whether to repair and resend or return the funds.",
          wouldCall: ["LEDGERCORE", "PARTYVIEW", "SENTRY", "CONDUIT"],
          build: `Playbook: the queue lane in playbooks/session-prompts/S2b-queue-ui.md, whose filter-and-work-the-list shape this app is. ${REUSE} The marginal build is the payment exception taxonomy.`,
        },
      },
      {
        id: "reconciliation",
        label: "Reconciliation breaks",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Surfaces the unmatched items between the internal ledger and scheme, correspondent and nostro statements, ages each break, assigns an owner, and holds the write-off approval when a small break is not worth chasing.",
          wouldCall: ["LEDGERCORE", "STRATA", "KEYSTONE"],
          build: `Playbook: the queue lane in playbooks/session-prompts/S2b-queue-ui.md plus a matching engine that does not belong in the UI tier. ${REUSE} The marginal build is the match/ageing model.`,
        },
      },
    ],
  },
  {
    id: "engineering",
    label: "Engineering",
    entries: [
      {
        id: "feature-flags",
        label: "Feature-flag admin",
        status: "power-apps-pilot",
        modal: {
          kind: "not-built",
          whatItIs:
            "Turns flags on and off per environment and cohort, shows who flipped what and when, and enforces a kill-switch path that does not require a deploy.",
          wouldCall: ["KEYSTONE", "CONDUIT", "AGORA"],
          migration:
            "The recommended first migration, and the pilot this whole argument asks for: it is engineer-only, carries zero PII, touches no customer money, and its worst failure mode is an internal rollback. Prove the platform here before anything with a customer on the other end of it moves.",
        },
      },
      {
        id: "release-approvals",
        label: "Release and change approvals",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Holds the change record for a production release - approvers, rollback plan, freeze-window check - and blocks the deploy until the named approvers who are not the implementer have signed it.",
          wouldCall: ["KEYSTONE", "CONDUIT", "AGORA"],
          build: `Playbook: the case lane in playbooks/session-prompts/S2c-case-ui.md, whose maker-checker separation and mandatory-reason rule are the same control this app enforces. ${REUSE} The marginal build is the change record.`,
        },
      },
      {
        id: "service-catalog",
        label: "Service catalog and on-call",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Registers every service with its owning team, tier, runbook and dependencies, and answers the 03:00 question of who is on the rota for it right now.",
          wouldCall: ["AGORA", "CONDUIT", "KEYSTONE", "BEACON"],
          build: `Playbook: the queue lane in playbooks/session-prompts/S2b-queue-ui.md for the registry view plus a rota model. ${REUSE} The marginal build is the ownership graph.`,
        },
      },
    ],
  },
  {
    id: "customer-ops",
    label: "Customer operations",
    entries: [
      {
        id: "customer-360",
        label: "Customer 360 lookup",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Puts one legal entity on one screen by joining the PARTYVIEW golden record, its ownership and control hierarchy, and the accounts and products it holds in LEDGERCORE - the read-only view a service agent opens before a client call.",
          wouldCall: ["PARTYVIEW", "LEDGERCORE", "CASEWORKS", "VAULTHOUSE"],
          build: `Playbook: the case lane in playbooks/session-prompts/S2c-case-ui.md in a read-only configuration, with no decision panel. ${REUSE} The marginal build is the cross-system join, which is a data problem rather than a UI one.`,
        },
      },
    ],
  },
  {
    id: "governance",
    label: "Governance",
    entries: [
      {
        id: "access-reviews",
        label: "Access reviews and entitlements",
        status: "planned",
        modal: {
          kind: "not-built",
          whatItIs:
            "Drives the periodic recertification campaign over KEYSTONE grants: each manager attests or revokes their reports' entitlements before the deadline, and segregation-of-duties conflicts are flagged rather than silently recertified.",
          wouldCall: ["KEYSTONE", "BEACON", "STRATA"],
          build: `Playbook: the queue lane in playbooks/session-prompts/S2b-queue-ui.md for the campaign worklist plus the audit lane in S2e-audit-ui.md for the attestation evidence. ${REUSE} The marginal build is the campaign model.`,
        },
      },
    ],
  },
];

export const NAV_ENTRIES: readonly NavEntry[] = NAV_GROUPS.flatMap(
  (group) => group.entries,
);

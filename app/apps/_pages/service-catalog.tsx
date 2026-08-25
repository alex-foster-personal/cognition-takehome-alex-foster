// Mocked first screen for the estate's service catalog and on-call directory.
//
// Built for the 03:00 incident responder rather than the platform engineer who
// curates the catalog: search-first, and the answer it returns is a contactable
// human rather than a rota configuration.
//
// Hero element: the "on call right now" answer box. It resolves the escalation
// policy to one named responder with handle, phone, local time and shift
// window, banners the override when the resolved answer is not the scheduled
// one, and shows the whole chain with acknowledge timeouts, because level 1 not
// answering is the normal case at 03:00. One loud page action. The blast-radius
// mini-graph sits below the identity card: it answers the second question.
//
// Static illustration. Nothing here is wired: hand-written data, inert
// controls, no client component, no database.

import { Badge } from "@/components/badge";
import type { Tone } from "@/lib/display";

export const meta = {
  title: "Service catalog and on-call",
  subtitle:
    "Search any service, alias or hostname and get back the person who can be woken up for it, with the escalation chain behind them.",
};

// ---------------------------------------------------------------- model ----

type Health = "ok" | "deg" | "down" | "unk";
type Tier = "T1" | "T2" | "T3";

/** [service, owning team, tier, health, note or match reason, on call]. */
type MatchRow = readonly [string, string, Tier, Health, string, string];
/** [service, owning team, tier, health, edge criticality, on call]. */
type NodeRow = readonly [string, string, Tier, Health, string, string];
/** [level, responder, handle, rota or role, acknowledge window]. */
type ChainRow = readonly [string, string, string, string, string];
/** [label, value, hint, tone class]. */
type FactRow = readonly [string, string, string, string];

const HEALTH_DOT: Record<Health, string> = {
  ok: "bg-positive-base",
  deg: "bg-warning-base",
  down: "bg-negative-base",
  unk: "bg-neutral-base",
};

const TIER_TONE: Record<Tier, Tone> = {
  T1: "negative",
  T2: "warning",
  T3: "neutral",
};

const SCOPES: readonly (readonly [string, string])[] = [
  ["All services", "1,284"],
  ["My teams", "37"],
  ["Tier 1", "96"],
  ["Unhealthy", "11"],
  ["No runbook", "168"],
  ["Rota gaps", "3"],
];

const RECENT = ["card-auth-router", "ledger-core", "fx-rates-cache"];

const MATCHES: readonly MatchRow[] = [
  ["payments-gateway", "Payments Platform", "T1", "deg", "degraded 41m", "TW"],
  ["payments-gateway-admin", "Payments Platform", "T3", "ok", "healthy", "TW"],
  ["card-auth-router", "Card Services", "T1", "down", "alias hit", "HL"],
  ["mandate-store", "Direct Debit", "T2", "ok", "host paygw-mandate-03", "RC"],
  ["payments-gateway-sim", "Payments Platform", "T3", "ok", "sandbox", "TW"],
  ["paygw-legacy-iso8583", "Payments Platform", "T3", "unk", "deprecated", ""],
];

const RESPONDER_FACTS: readonly (readonly [string, string])[] = [
  ["Their local time", "03:02 BST (London)"],
  ["On shift since", "Mon 24 Aug 09:00"],
  ["Hands over", "Tue 25 Aug 09:00, in 5h 58m"],
  ["Pages tonight", "2, last 01:47, acked 40s"],
];

const CHAIN: readonly ChainRow[] = [
  ["1", "Tomas Weller", "@tweller", "Payments primary, override", "5 min"],
  ["2", "Marta Kovac", "@mkovac", "Payments secondary, Belgrade", "10 min"],
  ["3", "Owen Castellanos", "@ocastellanos", "Engineering manager", "15 min"],
  ["4", "Incident commander pool", "ext 2000", "Major incident desk", "15 min"],
];

const FACTS: readonly FactRow[] = [
  ["Health", "Degraded", "since 02:21 BST", "text-warning-text"],
  ["Error rate 5m", "3.84%", "baseline 0.06%", "text-negative-text"],
  ["Latency p99", "1,940 ms", "SLO 800 ms", "text-warning-text"],
  ["Runbook", "Current", "reviewed Wed 6 Aug 2026", "text-positive-text"],
  ["Last deploy", "v42.7.1", "Mon 24 Aug 22:40, F. Zhao", ""],
  ["Open incident", "INC-20418", "Sev 2, opened 02:24", "text-negative-text"],
];

const UPSTREAM: readonly NodeRow[] = [
  ["card-auth-router", "Card Services", "T1", "down", "critical", "HL"],
  ["fx-rates-cache", "Treasury Tech", "T2", "ok", "critical", "MK"],
  ["sanctions-screening", "Financial Crime", "T1", "ok", "critical", "YA"],
];

const DOWNSTREAM: readonly NodeRow[] = [
  ["ledger-core", "Core Banking", "T1", "deg", "critical", "RC"],
  ["statement-render", "Retail Digital", "T2", "ok", "best effort", "CR"],
  ["dispute-intake", "Card Services", "T2", "ok", "best effort", "HL"],
];

// ------------------------------------------------------------- fragments ----

const PANEL = "border border-separator-secondary bg-surface-primary";
const PANEL_HEAD =
  "flex min-h-[30px] items-center gap-[var(--space-100)] border-b border-separator-secondary px-[var(--space-100)]";
const BUTTON =
  "action-text border border-separator-secondary bg-surface-primary px-[var(--space-100)] py-[var(--space-50)] text-content-accent";
const AVATAR =
  "avatar-circle flex shrink-0 items-center justify-center bg-neutral-tint text-[9px] font-semibold text-content-secondary";

function Dot({ health }: { health: Health }) {
  return (
    <span
      aria-hidden
      className={`avatar-circle inline-block h-[7px] w-[7px] shrink-0 ${HEALTH_DOT[health]}`}
    />
  );
}

function Chip({
  label,
  count,
  on,
}: {
  label: string;
  count?: string;
  on?: boolean;
}) {
  const skin = on
    ? "border-accent-500 bg-selectable-selected font-semibold text-accent-700"
    : "border-separator-tertiary text-content-secondary";
  return (
    <span
      className={`flex items-center gap-[var(--space-50)] border px-[var(--space-75)] py-[var(--space-25)] text-[11px] ${skin}`}
    >
      {label}
      {count ? (
        <span className="font-mono text-[10px] text-content-secondary">
          {count}
        </span>
      ) : null}
    </span>
  );
}

function GraphNode({ row }: { row: NodeRow }) {
  const [name, team, tier, health, edge, oncall] = row;
  const tint =
    health === "down"
      ? "border-negative-base bg-negative-tint"
      : health === "deg"
        ? "border-warning-base bg-warning-tint"
        : "border-separator-tertiary bg-surface-primary";
  return (
    <div
      className={`flex h-[46px] flex-col justify-center border px-[var(--space-100)] ${tint}`}
    >
      <span className="flex items-center gap-[var(--space-50)]">
        <Dot health={health} />
        <span className="truncate font-mono text-[11px]">{name}</span>
        <Badge tone={TIER_TONE[tier]}>{tier}</Badge>
      </span>
      <span className="mt-[2px] flex items-center gap-[var(--space-50)] text-[10px] text-content-secondary">
        <span className="truncate">{`${team} · ${edge}`}</span>
        <span className={`${AVATAR} ml-auto h-[16px] w-[16px]`}>{oncall}</span>
      </span>
    </div>
  );
}

/** Fan-in and fan-out drawn with box borders, so the graph needs no SVG. */
function Connector({ direction }: { direction: "in" | "out" }) {
  const collect =
    direction === "in" ? "border-y border-r" : "border-y border-l";
  const stub = "w-[12px] border-t border-separator-tertiary";
  return (
    <div aria-hidden className="hidden h-[112px] items-center md:flex">
      {direction === "out" ? <span className={stub} /> : null}
      <span
        className={`h-full w-[12px] border-separator-tertiary ${collect}`}
      />
      {direction === "in" ? <span className={stub} /> : null}
    </div>
  );
}

// ------------------------------------------------------------------ page ----

export default function ServiceCatalogPage() {
  return (
    <div className="flex flex-col gap-[var(--space-150)]">
      {/* Search band. The entry point is typing, not a nav tree. */}
      <div className={`${PANEL} p-[var(--space-150)]`}>
        <div className="flex flex-wrap items-center gap-[var(--space-100)]">
          <span className="flex h-[32px] min-w-[280px] flex-1 items-center gap-[var(--space-100)] border border-separator-primary px-[var(--space-100)] outline-2 outline-dotted outline-accent-700">
            <span className="text-[14px]">payments-gate</span>
            <span className="truncate text-[11px] text-[var(--gray-400)]">
              service, alias, hostname, alert name, repo or team
            </span>
            <span className="notation ml-auto border border-separator-tertiary px-[var(--space-50)] font-normal text-content-secondary">
              /
            </span>
          </span>
          <button type="button" className={`${BUTTON} h-[32px]`}>
            Browse estate
          </button>
          <button type="button" className={`${BUTTON} h-[32px]`}>
            Register service
          </button>
        </div>
        <div className="mt-[var(--space-100)] flex flex-wrap items-center gap-[var(--space-75)]">
          <span className="notation text-content-secondary">Scope</span>
          {SCOPES.map(([label, count], index) => (
            <Chip key={label} label={label} count={count} on={index === 0} />
          ))}
          <span className="mx-[var(--space-50)] h-[16px] w-px bg-separator-tertiary" />
          <span className="notation text-content-secondary">Recent</span>
          {RECENT.map((name) => (
            <Chip key={name} label={name} />
          ))}
        </div>
      </div>

      <div className="grid items-start gap-[var(--space-150)] xl:grid-cols-[248px_minmax(0,1fr)]">
        {/* Match rail. A means to the answer, so it stays thin. */}
        <aside className={PANEL}>
          <div className={PANEL_HEAD}>
            <span className="notation text-content-secondary">Matches</span>
            <span className="ml-auto font-mono text-[10px] text-content-secondary">
              6 of 1,284
            </span>
          </div>
          {MATCHES.map(([name, team, tier, health, note, oncall], index) => (
            <div
              key={name}
              className={`flex items-start gap-[var(--space-75)] border-b border-separator-tertiary px-[var(--space-100)] py-[var(--space-75)] ${index === 0 ? "bg-selectable-selected" : ""}`}
            >
              <div className="min-w-0 flex-1">
                <span className="flex items-center gap-[var(--space-50)]">
                  <Dot health={health} />
                  <span className="truncate font-mono text-[11px] font-semibold">
                    {name}
                  </span>
                  <Badge tone={TIER_TONE[tier]}>{tier}</Badge>
                </span>
                <span className="mt-[2px] block truncate text-[10px] text-content-secondary">
                  {`${team} · ${note}`}
                </span>
              </div>
              <span className={`${AVATAR} h-[22px] w-[22px]`}>
                {oncall || "-"}
              </span>
            </div>
          ))}
          <p className="p-[var(--space-100)] text-[10px] text-content-secondary">
            Ranked by name, then alias, then hostname. Ownership of record from
            KEYSTONE, rotas from BEACON.
          </p>
        </aside>

        <div className="flex flex-col gap-[var(--space-150)]">
          {/* HERO: the resolved on-call answer, above the service identity. */}
          <section className={`${PANEL} border-l-2 border-l-accent-500`}>
            <div className="flex flex-wrap items-center gap-[var(--space-100)] border-b border-separator-tertiary bg-accent-100 px-[var(--space-150)] py-[var(--space-75)]">
              <h2 className="notation text-accent-700">On call right now</h2>
              <Badge
                tone="negative"
                title="Resolved live against the BEACON rota"
              >
                Live
              </Badge>
              <span className="ml-auto text-[10px] text-content-secondary">
                Resolved from BEACON policy{" "}
                <span className="font-mono">EP-PAY-001</span> · synced 02:58
                BST, 4 min ago
              </span>
            </div>

            {/* Overrides are the usual reason catalog and reality disagree. */}
            <p className="border-b border-warning-base bg-warning-tint px-[var(--space-150)] py-[var(--space-75)] text-[11px] text-warning-text">
              <span className="font-semibold">Override active.</span> Tomas
              Weller is covering for Priya Raghunathan until Tue 25 Aug 09:00
              BST. Set by O. Castellanos, reason: parental leave.
            </p>

            <div className="grid lg:grid-cols-[320px_minmax(0,1fr)]">
              <div className="border-separator-tertiary p-[var(--space-150)] lg:border-r">
                <div className="flex items-start gap-[var(--space-100)]">
                  <span
                    className={`${AVATAR} h-[44px] w-[44px] bg-accent-700 text-[15px] text-surface-primary`}
                  >
                    TW
                  </span>
                  <div className="min-w-0">
                    <p className="text-h2 font-semibold">Tomas Weller</p>
                    <p className="text-[11px] text-content-secondary">
                      Senior SRE · Payments Platform
                    </p>
                    <p className="mt-[var(--space-50)] flex flex-wrap gap-x-[var(--space-150)] font-mono text-[11px] text-content-accent">
                      <span>@tweller</span>
                      <span>ext 4471</span>
                      <span>+44 7700 900123</span>
                    </p>
                  </div>
                </div>
                <dl className="mt-[var(--space-100)] border-t border-separator-tertiary pt-[var(--space-75)]">
                  {RESPONDER_FACTS.map(([label, value]) => (
                    <div
                      key={label}
                      className="flex justify-between gap-[var(--space-100)] py-[2px] text-[11px]"
                    >
                      <dt className="text-content-secondary">{label}</dt>
                      <dd className="font-mono">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-[var(--space-150)] flex flex-wrap items-center gap-[var(--space-75)]">
                  {/* The screen's single solid fill: the action taken at 03:00. */}
                  <button type="button" className="inline-flex items-center">
                    <Badge
                      tone="negative"
                      emphasis="loud"
                      title="Pages the resolved level 1 responder through BEACON and starts the acknowledge clock"
                    >
                      Page via BEACON
                    </Badge>
                  </button>
                  <button type="button" className={BUTTON}>
                    Open bridge
                  </button>
                  <button type="button" className={BUTTON}>
                    View full rota
                  </button>
                </div>
              </div>

              <div className="p-[var(--space-150)]">
                <h3 className="notation mb-[var(--space-75)] text-content-secondary">
                  Escalation chain if unacknowledged
                </h3>
                {CHAIN.map(([level, who, handle, detail, window], index) => (
                  <div
                    key={level}
                    className="flex items-center gap-[var(--space-100)] border-b border-separator-tertiary py-[var(--space-75)] last:border-b-0"
                  >
                    <span
                      className={`flex h-[20px] w-[20px] shrink-0 items-center justify-center border text-[10px] font-semibold ${index === 0 ? "border-accent-700 bg-accent-700 text-surface-primary" : "border-separator-tertiary bg-neutral-tint text-content-secondary"}`}
                    >
                      {level}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold">
                        {who}{" "}
                        <span className="font-mono font-normal text-content-secondary">
                          {handle}
                        </span>
                      </span>
                      <span className="block truncate text-[10px] text-content-secondary">
                        {detail}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[10px] text-content-secondary">
                      {index === 0 ? "acknowledge in" : "then after"}
                      <span className="block font-mono text-[11px] text-content-primary">
                        {window}
                      </span>
                    </span>
                  </div>
                ))}
                <p className="mt-[var(--space-75)] flex flex-wrap gap-x-[var(--space-200)] border-t border-separator-tertiary pt-[var(--space-75)] text-[10px] text-content-secondary">
                  <span>
                    Team channel{" "}
                    <span className="font-mono">#payments-platform</span>
                  </span>
                  <span>Ownership verified Thu 14 Aug 2026</span>
                  <span className="text-warning-text">
                    Rota gap: Sat 29 Aug has no primary
                  </span>
                </p>
              </div>
            </div>
          </section>

          {/* Service identity: what the answer above is about. */}
          <section className={PANEL}>
            <div className="flex flex-wrap items-start justify-between gap-[var(--space-200)] border-b border-separator-tertiary p-[var(--space-150)]">
              <div className="min-w-0 max-w-2xl">
                <h2 className="flex items-center gap-[var(--space-100)] font-mono text-h1">
                  payments-gateway
                  <Dot health="deg" />
                </h2>
                <p className="mt-[var(--space-50)] text-content-secondary">
                  Front door for outbound and inbound payment instructions.
                  Terminates SEPA, Faster Payments and CHAPS traffic, applies
                  scheme routing, hands off to ledger-core for settlement.
                </p>
                <div className="mt-[var(--space-100)] flex flex-wrap gap-[var(--space-75)]">
                  <Badge
                    tone="negative"
                    title="Tier 1: paged 24/7, runbook mandatory"
                  >
                    Tier 1
                  </Badge>
                  <Badge tone="neutral">Production</Badge>
                  <Badge
                    tone="info"
                    title="Impact tolerance 30 min under operational resilience rules"
                  >
                    Material business service
                  </Badge>
                  <Badge tone="warning">Degraded 41 min</Badge>
                  <Badge tone="neutral">Change freeze: none</Badge>
                </div>
              </div>
              <div className="text-right">
                <p className="notation text-content-secondary">Owner</p>
                <p className="text-h3">Payments Platform</p>
                <p className="text-[11px] text-content-secondary">
                  Lead: Ines Baumgartner
                </p>
                <p className="text-[11px] text-content-secondary">
                  Product: Dele Okonkwo
                </p>
                <p className="mt-[var(--space-50)] font-mono text-[10px] text-content-secondary">
                  KEYSTONE SVC-004182
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3">
              {FACTS.map(([label, value, hint, tone]) => (
                <div
                  key={label}
                  className="border-b border-r border-separator-tertiary p-[var(--space-100)]"
                >
                  <p className="notation text-content-secondary">{label}</p>
                  <p
                    className={`mt-[2px] font-mono text-[13px] font-semibold ${tone}`}
                  >
                    {value}
                  </p>
                  <p className="text-[10px] text-content-secondary">{hint}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-[var(--space-75)] p-[var(--space-100)]">
              {["Runbook", "Dashboards", "Logs", "Repo", "API spec"].map(
                (link) => (
                  <span
                    key={link}
                    className="border border-separator-tertiary px-[var(--space-100)] py-[var(--space-25)] text-[11px] text-content-accent"
                  >
                    {link}
                  </span>
                ),
              )}
              <span className="border border-warning-base bg-warning-tint px-[var(--space-100)] py-[var(--space-25)] text-[11px] text-warning-text">
                CONDUIT sync 3h stale
              </span>
            </div>
          </section>

          {/* Blast radius. One hop each way or nothing. */}
          <section className={PANEL}>
            <div className={PANEL_HEAD}>
              <span className="notation text-content-secondary">
                Blast radius, one hop
              </span>
              <span className="ml-auto text-[10px] text-content-secondary">
                Declared in KEYSTONE, verified against observed traffic
              </span>
            </div>
            <div className="grid items-center gap-[var(--space-100)] p-[var(--space-150)] md:grid-cols-[minmax(0,1fr)_36px_minmax(0,1fr)_36px_minmax(0,1fr)]">
              <div className="flex flex-col gap-[var(--space-100)]">
                <span className="notation text-content-secondary">
                  Depends on
                </span>
                {UPSTREAM.map((row) => (
                  <GraphNode key={row[0]} row={row} />
                ))}
              </div>
              <Connector direction="in" />
              <div className="border-2 border-accent-500 bg-accent-100 p-[var(--space-100)] text-center">
                <span className="notation block text-content-secondary">
                  This service
                </span>
                <span className="mt-[var(--space-50)] flex items-center justify-center gap-[var(--space-50)] font-mono text-[13px] font-semibold">
                  <Dot health="deg" />
                  payments-gateway
                </span>
                <span className="mt-[2px] block text-[10px] text-content-secondary">
                  Payments Platform · T1 · on call TW
                </span>
              </div>
              <Connector direction="out" />
              <div className="flex flex-col gap-[var(--space-100)]">
                <span className="notation text-content-secondary">
                  Depended on by
                </span>
                {DOWNSTREAM.map((row) => (
                  <GraphNode key={row[0]} row={row} />
                ))}
              </div>
            </div>
            <p className="flex flex-wrap gap-x-[var(--space-200)] border-t border-separator-tertiary p-[var(--space-100)] text-[10px] text-content-secondary">
              <span className="text-warning-text">
                Undeclared dependency observed: traffic to notification-fanout
                since Fri 21 Aug
              </span>
              <span>
                2 further downstream services hidden. Selecting a node pivots
                this pane.
              </span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

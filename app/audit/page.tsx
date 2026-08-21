// /audit - the global append-only audit event log.
//
// Authorisation is a server decision taken at the top of this file and it runs
// BEFORE any protected data is loaded. The restricted branch returns without
// ever calling `listAuditEvents` or `listUsers`, so an unauthorised response
// carries no case ids, no actor ids and no decision reasons - not in the DOM
// and not in the RSC payload behind it. A client component that hides
// already-fetched rows is not access control (contracts/ui.contract.md §5,
// contracts/CONTRACT.md criteria 2, 3, 7).

import { cookies } from "next/headers";
import type { Role } from "@/contracts/types";
import { RestrictedView } from "@/components/role-gate";
import { ActorFilter, type ActorOption } from "@/components/audit/actor-filter";
import { AuditGrid } from "@/components/audit/audit-grid";
import { AuditPagination } from "@/components/audit/audit-pagination";
import { AuditStubActions } from "@/components/audit/audit-stub-actions";
import { listAuditEvents, listUsers } from "@/lib/data";

const ALLOWED_ROLES: readonly Role[] = ["supervisor", "admin"];
const PAGE_SIZE = 20;

const ROLE_VALUES: readonly Role[] = ["analyst", "supervisor", "admin"];

function parseRole(value: string | undefined): Role | null {
  const match = ROLE_VALUES.find((role) => role === value);
  return match ?? null;
}

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

function parsePage(value: string | string[] | undefined): number {
  const raw = firstParam(value);
  if (raw === null) return 1;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // Absent, empty or unknown cookie values are unauthorised, not a default
  // role: an unauthenticated request must not inherit supervisor sight.
  const role = parseRole((await cookies()).get("demo-role")?.value);
  const allowed = role !== null && ALLOWED_ROLES.includes(role);

  if (!allowed) {
    return (
      <section className="p-[var(--space-300)]">
        <h1>Audit log</h1>
        <p className="label-text mt-[var(--space-100)]">
          Global append-only event log across all cases.
        </p>
        <div className="mt-[var(--space-200)]">
          <RestrictedView allowed={ALLOWED_ROLES} />
        </div>
      </section>
    );
  }

  const params = await searchParams;
  const requestedActorId = firstParam(params.actor);
  const requestedPage = parsePage(params.page);

  // The filter goes through the frozen seam, never a client-side narrowing of
  // an already-fetched list: the count below has to be the seam's count.
  const [events, users] = await Promise.all([
    listAuditEvents(requestedActorId ? { actorUserId: requestedActorId } : undefined),
    listUsers(),
  ]);

  const total = events.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const visible = events.slice(start, start + PAGE_SIZE);

  const actors: readonly ActorOption[] = users.map((user) => ({
    id: user.id,
    name: user.name,
    role: user.role,
  }));
  const unknownActorId =
    requestedActorId && !actors.some((actor) => actor.id === requestedActorId)
      ? requestedActorId
      : null;

  return (
    <section className="p-[var(--space-300)]">
      <div className="flex items-start justify-between gap-[var(--space-200)]">
        <div>
          <h1>Audit log</h1>
          <p className="label-text mt-[var(--space-100)]">
            Global append-only event log across all cases.
          </p>
        </div>
        <AuditStubActions />
      </div>

      <div className="mt-[var(--space-300)] flex items-end justify-between gap-[var(--space-200)]">
        <ActorFilter
          actors={actors}
          selectedActorId={requestedActorId}
          unknownActorId={unknownActorId}
        />
        <p className="label-text">
          Showing <span className="numeric">{visible.length}</span> of{" "}
          <span className="numeric">{total}</span> {total === 1 ? "event" : "events"}
          {requestedActorId ? ` for ${requestedActorId}` : ""}
        </p>
      </div>

      <div className="mt-[var(--space-150)]">
        <AuditGrid events={visible} />
      </div>

      <div className="mt-[var(--space-200)] flex items-center justify-between gap-[var(--space-200)]">
        <AuditPagination page={page} pageCount={pageCount} actorUserId={requestedActorId} />
        <p className="notation text-content-secondary">
          Actor is the only filter here. Date-range and event-type filters are deliberately absent:
          listAuditEvents&apos; filter surface is contract-frozen and widening it for a demo
          convenience would spend the freeze.
        </p>
      </div>
    </section>
  );
}

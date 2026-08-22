// /audit - the global append-only audit event log.
//
// Authorisation is a server decision taken at the top of this file and it runs
// BEFORE any protected data is loaded: `loadIfAuditRole` owns the ordering and
// is the only caller of the loader below, so an unauthorised response carries
// no case ids, no actor ids and no decision reasons - not in the DOM and not
// in the RSC payload behind it. A client component that hides already-fetched
// rows is not access control (contracts/ui.contract.md §5, contracts/CONTRACT.md
// criteria 2, 3, 7). `components/audit/verify-access.spy.mts` is the guard.

import { cookies } from "next/headers";
import { RestrictedView } from "@/components/role-gate";
import { ActorFilter, type ActorOption } from "@/components/audit/actor-filter";
import { AuditGrid } from "@/components/audit/audit-grid";
import { AuditPagination } from "@/components/audit/audit-pagination";
import { AuditStubActions } from "@/components/audit/audit-stub-actions";
import { AUDIT_ROLES, loadIfAuditRole } from "@/components/audit/verify-access";
import { listAuditEvents, listUsers } from "@/lib/data";

const PAGE_SIZE = 20;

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
  const params = await searchParams;
  const requestedActorId = firstParam(params.actor);
  const requestedPage = parsePage(params.page);

  // Decide, then load. The filter goes through the frozen seam, never a
  // client-side narrowing of an already-fetched list: the count below has to
  // be the seam's count.
  const access = await loadIfAuditRole(
    (await cookies()).get("demo-role")?.value,
    () =>
      Promise.all([
        listAuditEvents(
          requestedActorId ? { actorUserId: requestedActorId } : undefined,
        ),
        listUsers(),
      ]),
  );

  if (!access.allowed) {
    return (
      <section className="mx-auto w-full max-w-[1180px] p-[var(--space-300)]">
        <h1>Audit log</h1>
        <p className="label-text mt-[var(--space-100)]">
          Global append-only event log across all cases.
        </p>
        <div className="mt-[var(--space-200)]">
          <RestrictedView allowed={AUDIT_ROLES} />
        </div>
      </section>
    );
  }

  const [events, users] = access.data;

  // Rows read oldest-first (the seam's frozen order), but the window paginates
  // from the newest end: page 1 is the most recent PAGE_SIZE events, so the
  // landing screen is the current state of the log rather than its archaeology.
  // Order within a page is untouched.
  const total = events.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const end = Math.max(0, total - (page - 1) * PAGE_SIZE);
  const visible = events.slice(Math.max(0, end - PAGE_SIZE), end);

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
    <section className="mx-auto w-full max-w-[1180px] p-[var(--space-300)]">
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
          <span className="numeric">{total}</span>{" "}
          {total === 1 ? "event" : "events"}
          {requestedActorId ? ` for ${requestedActorId}` : ""}
        </p>
      </div>

      <div className="mt-[var(--space-150)]">
        <AuditGrid events={visible} page={page} pageCount={pageCount} />
      </div>

      <div className="mt-[var(--space-200)]">
        <AuditPagination
          page={page}
          pageCount={pageCount}
          actorUserId={requestedActorId}
        />
      </div>
    </section>
  );
}

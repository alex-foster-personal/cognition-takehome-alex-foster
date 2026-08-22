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
import { DEFAULT_DEMO_ROLE } from "@/components/shell/permissions";
import { listAuditEvents, listUsers } from "@/lib/data";
import { formatCount } from "@/lib/display";

const PAGE_SIZE = 100;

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
  // be the seam's count. The unfiltered total is fetched alongside so the
  // header can state "N of M events" honestly.
  const access = await loadIfAuditRole(
    (await cookies()).get("demo-role")?.value,
    async () => {
      const [all, users] = await Promise.all([listAuditEvents(), listUsers()]);
      const filtered = requestedActorId
        ? await listAuditEvents({ actorUserId: requestedActorId })
        : all;
      return { all, filtered, users };
    },
  );

  if (!access.allowed) {
    return (
      <section className="mx-auto w-full max-w-[1180px] p-[var(--space-300)]">
        {/* The gate keys on the RAW cookie (absent = refuse, fail closed);
            the copy shows the persona the shell renders for a cold visitor,
            so the header and this sentence never disagree. */}
        <RestrictedView
          allowed={AUDIT_ROLES}
          role={access.role ?? DEFAULT_DEMO_ROLE}
        />
      </section>
    );
  }

  const { all, filtered, users } = access.data;

  // The seam returns oldest-first (its frozen order, criterion 10); the page
  // renders newest-first, so page 1's top row is the latest event and the
  // landing screen is the current state of the log rather than its
  // archaeology. Pagination walks forward from the newest end.
  const newestFirst = [...filtered].reverse();
  const total = newestFirst.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const visible = newestFirst.slice(start, start + PAGE_SIZE);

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
      <header className="mb-[var(--space-200)]">
        <p className="notation text-content-secondary">AUDIT</p>
        <h1 className="mt-[var(--space-50)]">Audit log</h1>
        <p className="label-text mt-[var(--space-100)] font-normal">
          Case activity across all records, newest first.
        </p>
      </header>

      <ActorFilter
        actors={actors}
        selectedActorId={requestedActorId}
        unknownActorId={unknownActorId}
      />

      <div className="flex flex-wrap items-center justify-between gap-[var(--space-200)] py-[var(--space-100)]">
        <p className="numeric text-left text-[11px] text-content-secondary">
          <span className="text-content-accent">{formatCount(total)}</span> of{" "}
          {formatCount(all.length)} events
          {total > PAGE_SIZE ? (
            <>
              {" "}
              &middot; showing {formatCount(start + 1)}-
              {formatCount(Math.min(start + PAGE_SIZE, total))}
            </>
          ) : null}
        </p>
        <AuditStubActions />
      </div>

      <AuditGrid events={visible} />

      <div className="mt-[var(--space-100)]">
        <AuditPagination
          page={page}
          pageCount={pageCount}
          pageSize={PAGE_SIZE}
          actorUserId={requestedActorId}
        />
      </div>
    </section>
  );
}

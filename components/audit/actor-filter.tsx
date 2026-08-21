"use client";

// Actor filter. Selecting an actor navigates with a new `actor` search param;
// the server re-queries through `listAuditEvents({ actorUserId })`. Nothing is
// narrowed on the client, so the count under the grid is the seam's count and
// pagination stays honest.

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Role } from "@/contracts/types";
import { formatRole } from "@/lib/display";

export interface ActorOption {
  id: string;
  name: string;
  role: Role;
}

export interface ActorFilterProps {
  actors: readonly ActorOption[];
  selectedActorId: string | null;
  /** Selected id that matches no known user; kept so the URL stays truthful. */
  unknownActorId: string | null;
}

export function ActorFilter({ actors, selectedActorId, unknownActorId }: ActorFilterProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <form
      method="get"
      action="/audit"
      className="flex items-end gap-[var(--space-100)]"
      aria-busy={isPending || undefined}
    >
      <label className="flex flex-col gap-[var(--space-50)]">
        <span className="label-text">Actor</span>
        <select
          name="actor"
          value={selectedActorId ?? ""}
          onChange={(event) => {
            const actor = event.target.value;
            startTransition(() => {
              router.push(actor === "" ? "/audit" : `/audit?actor=${encodeURIComponent(actor)}`);
            });
          }}
          className="h-[var(--size-base)] min-w-[240px] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-75)]"
        >
          <option value="">All actors</option>
          {actors.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.id} — {actor.name} ({formatRole(actor.role)})
            </option>
          ))}
          {unknownActorId ? (
            <option value={unknownActorId}>{unknownActorId} — unknown actor</option>
          ) : null}
        </select>
      </label>
      {/* No-JS fallback: the same GET request the change handler issues. */}
      <noscript>
        <button
          type="submit"
          className="action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)]"
        >
          Apply
        </button>
      </noscript>
    </form>
  );
}

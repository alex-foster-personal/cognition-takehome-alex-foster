"use client";

// Actor filter. Selecting an actor navigates with a new `actor` search param;
// the server re-queries through `listAuditEvents({ actorUserId })`. Nothing is
// narrowed on the client, so the count under the grid is the seam's count and
// pagination stays honest.
//
// Chip buttons rather than a select, per the reference build: every choice is
// one click and the active one is visibly pressed. The no-JS fallback keeps
// the old select + Apply inside <noscript>, issuing the same GET request.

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

export function ActorFilter({
  actors,
  selectedActorId,
  unknownActorId,
}: ActorFilterProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const go = (next: string) =>
    startTransition(() => {
      router.push(
        next === "" ? "/audit" : `/audit?actor=${encodeURIComponent(next)}`,
        {
          scroll: false,
        },
      );
    });

  return (
    <form
      method="get"
      action="/audit"
      aria-busy={isPending || undefined}
      className="flex flex-wrap items-center gap-x-[var(--space-200)] gap-y-[var(--space-100)] border border-separator-secondary bg-surface-primary p-[var(--space-200)]"
    >
      <span className="notation text-content-secondary">USER</span>
      <div className="flex flex-wrap gap-[var(--space-50)]">
        <Chip
          label="All users"
          active={!selectedActorId}
          onClick={() => go("")}
        />
        {actors.map((actor) => (
          <Chip
            key={actor.id}
            label={actor.id}
            title={`${actor.name} (${formatRole(actor.role)})`}
            active={selectedActorId === actor.id}
            onClick={() => go(actor.id)}
          />
        ))}
        {unknownActorId ? (
          <Chip
            label={unknownActorId}
            title="Unknown actor: this id appears in the URL but matches no seeded user."
            active
            onClick={() => go(unknownActorId)}
          />
        ) : null}
      </div>

      {/* No-JS fallback: the same GET request the chip handlers issue. */}
      <noscript>
        <span className="flex items-center gap-[var(--space-100)]">
          <select
            name="actor"
            defaultValue={selectedActorId ?? ""}
            className="h-[var(--size-base)] min-w-[240px] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-75)]"
          >
            <option value="">All users</option>
            {actors.map((actor) => (
              <option key={actor.id} value={actor.id}>
                {actor.id} ({actor.name}, {formatRole(actor.role)})
              </option>
            ))}
            {unknownActorId ? (
              <option value={unknownActorId}>
                {unknownActorId} (unknown actor)
              </option>
            ) : null}
          </select>
          <button
            type="submit"
            className="action-text h-[var(--size-base)] border border-[var(--separator-secondary)] bg-surface-primary px-[var(--space-150)]"
          >
            Apply
          </button>
        </span>
      </noscript>
    </form>
  );
}

function Chip({
  label,
  title,
  active,
  onClick,
}: {
  label: string;
  title?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`action-text border px-[var(--space-100)] py-[var(--space-50)] transition-colors ${
        active
          ? "border-accent-500 bg-selectable-selected text-content-accent"
          : "border-separator-secondary text-content-secondary hover:bg-selectable-hover hover:text-content-primary"
      }`}
    >
      {label}
    </button>
  );
}

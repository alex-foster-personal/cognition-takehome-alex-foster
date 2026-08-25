"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StubModal } from "@/components/modal";
import type { Role } from "@/contracts/types";
import type { User } from "@/lib/data";
import { formatRole, ROLE_EXPLANATION } from "@/lib/display";
import { useDemoRole } from "./role-provider";
import { ROLES } from "./permissions";

// The identity slot. A stubbed dependency behind an avatar reads as a known
// dependency; the same stub shouted in the header reads as an apology.
//
// The menu is a list of destinations, not a document: identity, the demo role
// control, then one row each for the pages that carry their own panel
// (/access, /integration, /docs). A menu that inlines a permissions table is
// a menu that runs off the screen.

function initials(name: string): string {
  return name
    .replace(/[^\p{L}\s.]/gu, "")
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const MENU_ITEM =
  "block w-full px-[var(--space-150)] py-[var(--space-75)] text-left text-content-primary no-underline hover:bg-selectable-hover";

function MenuLink({
  href,
  label,
  onNavigate,
}: {
  href: "/access" | "/integration" | "/docs";
  label: string;
  onNavigate: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        role="menuitem"
        onClick={onNavigate}
        className={MENU_ITEM}
      >
        {label}
      </Link>
    </li>
  );
}

export function UserMenu({ user }: { user: User }) {
  const { role, setRole } = useDemoRole();
  const [open, setOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-[var(--space-100)] px-[var(--space-100)] py-[var(--space-50)] hover:bg-selectable-hover"
      >
        <span className="avatar-circle flex h-[28px] w-[28px] items-center justify-center bg-accent-500 text-surface-primary">
          <span className="text-[11px] font-semibold">
            {initials(user.name)}
          </span>
        </span>
        <span className="text-left leading-tight">
          <span className="block font-semibold">{user.name}</span>
          <span className="label-text block font-normal">
            {formatRole(role)}
          </span>
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+1px)] z-20 max-h-[calc(100vh-var(--space-400))] w-[320px] overflow-y-auto border border-separator-secondary bg-surface-primary shadow-[var(--shadow-overlay)]"
        >
          <div className="p-[var(--space-150)]">
            <p className="notation text-content-secondary">SIGNED IN AS</p>
            <p className="mt-[var(--space-50)] font-semibold">{user.name}</p>
            <p className="label-text font-normal">{user.email}</p>
            <p className="label-text font-normal">
              <span className="font-mono">{user.id}</span> &middot;{" "}
              {formatRole(role)}
            </p>
          </div>

          {/*
            The switcher, labeled a demo control INSIDE the menu rather than
            shouted in the header - a reviewer still learns immediately that
            identity is stubbed, and learns it in the place where a real tool
            would offer profile controls.
          */}
          <div className="border-t border-separator-tertiary p-[var(--space-150)]">
            <p className="notation text-content-secondary">
              <span data-demo-note="">DEMO CONTROL &middot; </span>SWITCH ROLE
            </p>
            <div className="mt-[var(--space-100)] flex">
              {ROLES.map((option: Role) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={role === option}
                  title={ROLE_EXPLANATION[option]}
                  onClick={() => setRole(option)}
                  className={`action-text flex-1 border px-[var(--space-100)] py-[var(--space-50)] ${
                    role === option
                      ? "border-accent-600 bg-accent-600 text-surface-primary"
                      : "border-separator-secondary bg-surface-primary"
                  }`}
                >
                  {formatRole(option)}
                </button>
              ))}
            </div>
            <p
              className="label-text mt-[var(--space-100)] font-normal"
              data-demo-note=""
            >
              Stands in for KEYSTONE. Changing role changes what the UI offers;
              the server re-reads it and enforces independently.
            </p>
          </div>

          <ul className="border-t border-separator-tertiary py-[var(--space-50)]">
            <MenuLink
              href="/access"
              label="My permissions"
              onNavigate={() => setOpen(false)}
            />
            <MenuLink
              href="/integration"
              label="Integration status"
              onNavigate={() => setOpen(false)}
            />
            <MenuLink
              href="/docs"
              label="Help & documentation"
              onNavigate={() => setOpen(false)}
            />
            <li>
              <button
                type="button"
                role="menuitem"
                aria-haspopup="dialog"
                className={MENU_ITEM}
                onClick={() => {
                  setOpen(false);
                  setSignOutOpen(true);
                }}
              >
                Sign out
              </button>
            </li>
          </ul>
        </div>
      ) : null}

      <StubModal
        kind="not-built"
        title="Sign out"
        wouldCall={["KEYSTONE"]}
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
      >
        <p>
          There is nothing to sign out of. Single sign-on is a named cut in this
          build, not an oversight: identity and entitlements belong to KEYSTONE,
          and the role switcher in this menu is the visible stub standing in its
          place.
        </p>
        <p>
          A session control that ends a session the app never started would be
          the one piece of theatre in a build whose whole argument is that it
          does not do that.
        </p>
        <p className="text-content-secondary">
          Idle-timeout warnings are cut for the same reason and one more: a
          timeout banner that fires part-way through a recorded walkthrough is a
          control that sabotages the demo it is meant to make realistic.
        </p>
      </StubModal>
    </div>
  );
}

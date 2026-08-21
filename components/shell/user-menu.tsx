"use client";

import { useEffect, useRef, useState } from "react";
import { StubModalTrigger } from "@/components/modal";
import type { Role } from "@/contracts/types";
import type { User } from "@/lib/data";
import { formatRole } from "@/lib/display";
import { useDemoRole } from "./role-provider";
import { permissionsFor, ROLES } from "./permissions";
import { useShellUi } from "./shell-ui-context";

// The identity slot. A stubbed dependency behind an avatar reads as a known
// dependency; the same stub shouted in the header reads as an apology.

function initials(name: string): string {
  return name
    .replace(/[^\p{L}\s.]/gu, "")
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const MENU_SECTION = "border-t border-separator-tertiary p-[var(--space-150)]";
const MENU_ITEM =
  "block w-full px-[var(--space-150)] py-[var(--space-75)] text-left hover:bg-selectable-hover";

export function UserMenu({ user }: { user: User }) {
  const { role, setRole } = useDemoRole();
  const shellUi = useShellUi();
  const [open, setOpen] = useState(false);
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
        <span className="avatar-circle flex h-[28px] w-[28px] items-center justify-center bg-accent-600 text-surface-primary">
          <span className="notation">{initials(user.name)}</span>
        </span>
        <span className="text-left leading-tight">
          <span className="block font-semibold">{user.name}</span>
          <span className="label-text block font-normal">{formatRole(role)}</span>
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+1px)] z-20 w-[340px] border border-separator-secondary bg-surface-primary shadow-[var(--shadow-overlay)]"
        >
          <div className="p-[var(--space-150)]">
            <p className="notation text-content-secondary">SIGNED IN AS</p>
            <p className="mt-[var(--space-50)] font-semibold">{user.name}</p>
            <p className="label-text font-normal">{user.email}</p>
            <p className="label-text font-normal">
              <span className="font-mono">{user.id}</span> &middot; {formatRole(role)}
            </p>
          </div>

          <div className={MENU_SECTION}>
            <p className="notation text-content-secondary">DEMO CONTROL &middot; ROLE</p>
            <p className="label-text mt-[var(--space-50)] font-normal">
              KEYSTONE is not plumbed here, so this switches the demo role rather than
              authenticating anyone. It is stored in the <span className="font-mono">demo-role</span>{" "}
              cookie and read server-side.
            </p>
            <div className="mt-[var(--space-100)] flex">
              {ROLES.map((option: Role) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={role === option}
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
          </div>

          <div className={MENU_SECTION}>
            <p className="notation text-content-secondary">MY PERMISSIONS</p>
            <table className="mt-[var(--space-100)] w-full">
              <tbody>
                {permissionsFor(role).map((permission) => (
                  <tr key={permission.capability} className="align-top">
                    <td className="py-[var(--space-25)] pr-[var(--space-100)]">
                      {permission.capability}
                      <span className="label-text block font-normal">{permission.note}</span>
                    </td>
                    <td
                      className={`notation py-[var(--space-25)] text-right ${
                        permission.granted ? "text-positive-text" : "text-content-secondary"
                      }`}
                    >
                      {permission.granted ? "ALLOWED" : "DENIED"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="label-text mt-[var(--space-100)] font-normal">
              Derived from the route map and override rule in contracts/CONTRACT.md. The server
              action is the enforcement boundary; this table only reports it.
            </p>
          </div>

          <div className="border-t border-separator-tertiary py-[var(--space-50)]">
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              onClick={() => {
                setOpen(false);
                shellUi.openIntegrationStatus();
              }}
            >
              Integration status
              <span className="label-text block font-normal">
                Every upstream system and what this environment does without it
              </span>
            </button>
          </div>

          <div className="border-t border-separator-tertiary py-[var(--space-50)]">
            <p className="notation px-[var(--space-150)] pt-[var(--space-50)] text-content-secondary">
              HELP AND DOCUMENTATION
            </p>
            {[
              { href: "/README.md", label: "README" },
              { href: "/docs/DECISIONS.md", label: "Key decisions" },
              { href: "/contracts/CONTRACT.md", label: "Frozen contract" },
              {
                href: "/contracts/external-systems.contract.md",
                label: "External systems contract",
              },
            ].map((doc) => (
              <a
                key={doc.href}
                role="menuitem"
                className={MENU_ITEM}
                target="_blank"
                rel="noreferrer"
                href={`https://github.com/alex-foster-personal/cognition-takehome-alex-foster/blob/main${doc.href}`}
              >
                {doc.label}
                <span className="label-text block font-mono font-normal">{doc.href.slice(1)}</span>
              </a>
            ))}
          </div>

          <div className="border-t border-separator-tertiary py-[var(--space-50)]">
            <StubModalTrigger
              kind="not-built"
              title="Sign out"
              trigger="Sign out"
              triggerClassName={MENU_ITEM}
            >
              <p>
                There is no session to end. Sign-in and sign-out belong to KEYSTONE single sign-on,
                which is a named cut in docs/DECISIONS.md: the role switcher above is a demo control
                and no authentication happens in this environment.
              </p>
              <p>
                In production this app would inherit the estate&apos;s idle policy - the SSO session
                expires and the next server request bounces to the identity provider, rather than
                the app running its own timer. No such timer runs here, deliberately: a countdown
                that fires mid-walkthrough would sabotage the demo it is meant to make credible.
              </p>
            </StubModalTrigger>
          </div>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ModalDialog, StubModal } from "@/components/modal";
import type { Role } from "@/contracts/types";
import type { User } from "@/lib/data";
import { formatRole } from "@/lib/display";
import { useDemoRole } from "./role-provider";
import { permissionsFor, ROLES } from "./permissions";
import { useShellUi } from "./shell-ui-context";

// The identity slot. A stubbed dependency behind an avatar reads as a known
// dependency; the same stub shouted in the header reads as an apology.
//
// The menu is a list of destinations, not a document: identity, the demo role
// control, then one row each for the things that have their own panel. A menu
// that inlines a permissions table is a menu that runs off the screen.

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
  "flex w-full items-baseline justify-between gap-[var(--space-150)] px-[var(--space-150)] py-[var(--space-75)] text-left hover:bg-selectable-hover";

const DOCS: readonly { href: string; label: string }[] = [
  { href: "/README.md", label: "README" },
  { href: "/docs/DECISIONS.md", label: "Key decisions" },
  { href: "/contracts/CONTRACT.md", label: "Frozen contract" },
  {
    href: "/contracts/external-systems.contract.md",
    label: "External systems contract",
  },
];

const REPO_BLOB =
  "https://github.com/alex-foster-personal/cognition-takehome-alex-foster/blob/main";

function PanelChrome({
  eyebrow,
  title,
  headingId,
  onClose,
  children,
}: {
  eyebrow: string;
  title: string;
  headingId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-[var(--space-200)] border-b border-separator-tertiary p-[var(--space-200)]">
        <div>
          <p className="notation text-content-secondary">{eyebrow}</p>
          <h2 id={headingId} className="mt-[var(--space-50)]">
            {title}
          </h2>
        </div>
        <button
          type="button"
          className="notation text-content-secondary"
          onClick={onClose}
        >
          CLOSE
        </button>
      </div>
      <div className="p-[var(--space-200)]">{children}</div>
    </>
  );
}

function PermissionsDialog({
  role,
  open,
  onClose,
}: {
  role: Role;
  open: boolean;
  onClose: () => void;
}) {
  const headingId = useId();
  return (
    <ModalDialog open={open} onClose={onClose} labelledBy={headingId}>
      <PanelChrome
        eyebrow={`MY PERMISSIONS - ${formatRole(role).toUpperCase()}`}
        title="What this role may do"
        headingId={headingId}
        onClose={onClose}
      >
        <table className="w-full">
          <tbody>
            {permissionsFor(role).map((permission) => (
              <tr key={permission.capability} className="align-top">
                <td className="py-[var(--space-50)] pr-[var(--space-150)]">
                  {permission.capability}
                  <span className="label-text block font-normal">
                    {permission.note}
                  </span>
                </td>
                <td
                  className={`notation py-[var(--space-50)] text-right ${
                    permission.granted
                      ? "text-positive-text"
                      : "text-content-secondary"
                  }`}
                >
                  {permission.granted ? "ALLOWED" : "DENIED"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="label-text mt-[var(--space-150)] font-normal">
          Derived from the route map and override rule in contracts/CONTRACT.md.
          The server action is the enforcement boundary; this table only reports
          it.
        </p>
      </PanelChrome>
    </ModalDialog>
  );
}

function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const headingId = useId();
  return (
    <ModalDialog open={open} onClose={onClose} labelledBy={headingId}>
      <PanelChrome
        eyebrow="HELP AND DOCUMENTATION"
        title="How this build is specified"
        headingId={headingId}
        onClose={onClose}
      >
        <ul>
          {DOCS.map((doc) => (
            <li
              key={doc.href}
              className="flex items-baseline gap-[var(--space-100)] py-[var(--space-50)]"
            >
              <a
                className="underline underline-offset-2"
                target="_blank"
                rel="noreferrer"
                href={`${REPO_BLOB}${doc.href}`}
              >
                {doc.label}
              </a>
              <span className="label-text font-mono font-normal">
                {doc.href.slice(1)}
              </span>
            </li>
          ))}
        </ul>
      </PanelChrome>
    </ModalDialog>
  );
}

type Panel = "permissions" | "help" | "sign-out" | null;

export function UserMenu({ user }: { user: User }) {
  const { role, setRole } = useDemoRole();
  const shellUi = useShellUi();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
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

  const openPanel = (next: Exclude<Panel, null>) => {
    setOpen(false);
    setPanel(next);
  };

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
          className="absolute right-0 top-[calc(100%+1px)] z-20 max-h-[calc(100vh-var(--space-500))] w-[320px] overflow-y-auto border border-separator-secondary bg-surface-primary shadow-[var(--shadow-overlay)]"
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

          <div className="border-t border-separator-tertiary p-[var(--space-150)]">
            <p className="notation text-content-secondary">
              DEMO CONTROL &middot; ROLE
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

          <div className="border-t border-separator-tertiary py-[var(--space-50)]">
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              onClick={() => openPanel("permissions")}
            >
              Permissions
              <span className="notation text-content-secondary">
                {formatRole(role)}
              </span>
            </button>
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
            </button>
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              onClick={() => openPanel("help")}
            >
              Help and documentation
            </button>
          </div>

          <div className="border-t border-separator-tertiary py-[var(--space-50)]">
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              aria-haspopup="dialog"
              onClick={() => openPanel("sign-out")}
            >
              Sign out
              <span className="notation text-content-secondary">KEYSTONE</span>
            </button>
          </div>
        </div>
      ) : null}

      <PermissionsDialog
        role={role}
        open={panel === "permissions"}
        onClose={() => setPanel(null)}
      />
      <HelpDialog open={panel === "help"} onClose={() => setPanel(null)} />
      <StubModal
        kind="not-built"
        title="Sign out"
        wouldCall={["KEYSTONE"]}
        open={panel === "sign-out"}
        onClose={() => setPanel(null)}
      >
        <p>
          There is no session to end. Sign-in and sign-out belong to KEYSTONE
          single sign-on, which is a named cut in docs/DECISIONS.md: the role
          switcher above is a demo control and no authentication happens in this
          environment.
        </p>
        <p>
          In production this app would inherit the estate&apos;s idle policy -
          the SSO session expires and the next server request bounces to the
          identity provider, rather than the app running its own timer. No such
          timer runs here, deliberately: a countdown that fires mid-walkthrough
          would sabotage the demo it is meant to make credible.
        </p>
      </StubModal>
    </div>
  );
}

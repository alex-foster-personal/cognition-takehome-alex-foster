import { cookies } from "next/headers";
import type { ReactNode } from "react";
import type { Role } from "@/contracts/types";
import { listUsers, type User } from "@/lib/data";
import { listExternalSystems, type ExternalSystem } from "./external-systems";
import {
  DEFAULT_DEMO_ROLE,
  DEMO_EXPLAINERS_COOKIE,
  DEMO_ROLE_COOKIE,
  isRole,
} from "./permissions";
import { ExplainerProvider } from "./explainer-provider";
import { DemoRoleProvider } from "./role-provider";
import { ShellUiProvider } from "./shell-ui-provider";
import { Sidebar } from "./sidebar";
import { SiteFooter } from "./site-footer";
import { TopBar } from "./top-bar";

// The shell every route renders inside. Pages render content only; a page that
// draws its own frame doubles the chrome.
//
// The role is read from the `demo-role` cookie here, server-side, so a refresh
// or a deep link keeps the selected demo role and so a server-side role
// decision is made before any protected data is fetched.

const FALLBACK_USERS: Record<Role, User> = {
  analyst: {
    id: "analyst-1",
    name: "Unknown analyst",
    role: "analyst",
    email: "",
  },
  supervisor: {
    id: "supervisor-1",
    name: "Unknown supervisor",
    role: "supervisor",
    email: "",
  },
  admin: { id: "admin-1", name: "Unknown admin", role: "admin", email: "" },
};

// Shares its default with app/case/_lib/identity.ts through DEFAULT_DEMO_ROLE:
// the chip in the top bar must name the identity the server will actually act
// on, not a different one.
export async function readDemoRole(): Promise<Role> {
  const value = (await cookies()).get(DEMO_ROLE_COOKIE)?.value;
  return isRole(value) ? value : DEFAULT_DEMO_ROLE;
}

export async function AppShell({ children }: { children: ReactNode }) {
  const role = await readDemoRole();
  // Explainers default ON: the demo-viewer notes are the honest state of the
  // build, and hiding them must be an explicit act, never a default.
  const explainersOn =
    (await cookies()).get(DEMO_EXPLAINERS_COOKIE)?.value !== "off";
  const [users, systems] = await Promise.all([listUsers(), readSystems()]);
  const user =
    users.find((candidate) => candidate.role === role) ?? FALLBACK_USERS[role];

  return (
    <DemoRoleProvider role={role}>
      <ExplainerProvider initialOn={explainersOn}>
      <ShellUiProvider systems={systems}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-[var(--space-100)] focus:top-[var(--space-100)] focus:z-30 focus:border focus:border-separator-primary focus:bg-surface-primary focus:px-[var(--space-150)] focus:py-[var(--space-50)]"
        >
          Skip to main content
        </a>
        <div className="flex h-screen flex-col">
          <TopBar user={user} />
          <div className="flex min-h-0 flex-1">
            <Sidebar />
            <main
              id="main-content"
              tabIndex={-1}
              className="min-w-0 flex-1 overflow-y-auto"
            >
              {children}
            </main>
          </div>
          <SiteFooter
            notPlumbedCount={
              systems.filter((system) => system.state === "not-plumbed").length
            }
          />
        </div>
      </ShellUiProvider>
      </ExplainerProvider>
    </DemoRoleProvider>
  );
}

// A missing or unreadable contract file must not take the whole shell down;
// the panel says so in place of inventing a status table.
async function readSystems(): Promise<ExternalSystem[]> {
  try {
    return await listExternalSystems();
  } catch {
    return [];
  }
}

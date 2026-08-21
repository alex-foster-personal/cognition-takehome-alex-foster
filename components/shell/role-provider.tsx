"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { Role } from "@/contracts/types";
import { DEMO_ROLE_COOKIE } from "./permissions";

// The demo role lives in a cookie so it survives a refresh and a deep link,
// and the provider is seeded server-side from that same cookie so the first
// paint already carries the selected role. It is a demo control, not
// authentication: contracts/external-systems.contract.md section 3 records
// KEYSTONE as not plumbed, and CONTRACT.md criterion 4's amendment forbids
// writing an audit row for a role switch.

interface DemoRoleValue {
  role: Role;
  setRole: (role: Role) => void;
}

const DemoRoleContext = createContext<DemoRoleValue | null>(null);

export function useDemoRole(): DemoRoleValue {
  const value = useContext(DemoRoleContext);
  if (!value) throw new Error("useDemoRole must be rendered inside AppShell.");
  return value;
}

export function DemoRoleProvider({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();

  const setRole = useCallback(
    (next: Role) => {
      // One year, path=/, lax: a demo control that a deep link must respect.
      document.cookie = `${DEMO_ROLE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      // Re-renders every server component with the new cookie, so a
      // server-side role decision is remade rather than patched on the client.
      router.refresh();
    },
    [router],
  );

  const value = useMemo(() => ({ role, setRole }), [role, setRole]);
  return <DemoRoleContext.Provider value={value}>{children}</DemoRoleContext.Provider>;
}

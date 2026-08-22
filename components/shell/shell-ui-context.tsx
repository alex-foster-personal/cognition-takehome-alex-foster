"use client";

import { createContext, useContext } from "react";
import type { ExternalSystem } from "./external-systems";

// The shell affordances a modal anywhere in the app needs to reach: the
// estate registry parsed from the frozen contract (for upstream-system
// descriptions), and the legacy in-shell integration panel opener. Lives in
// its own file so components/modal/** can consume it without importing the
// shell.

export interface ShellUi {
  /** The estate, parsed live from contracts/external-systems.contract.md. */
  systems: readonly ExternalSystem[];
  /** Opens the in-shell integration status panel, scrolled to `systemId`. */
  openIntegrationStatus: (systemId?: string) => void;
}

export const ShellUiContext = createContext<ShellUi | null>(null);

export function useShellUi(): ShellUi {
  const value = useContext(ShellUiContext);
  if (!value) {
    throw new Error("useShellUi must be rendered inside AppShell.");
  }
  return value;
}

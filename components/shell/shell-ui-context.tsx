"use client";

import { createContext, useContext } from "react";

// The one shell affordance a modal anywhere in the app needs to reach: the
// integration status panel, opened at a named system anchor. Lives in its own
// file so components/modal/** can consume it without importing the shell.

export interface ShellUi {
  /** Opens the integration status panel, scrolled to `systemId` when given. */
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

/** Stable anchor id for a system row in the integration status panel. */
export function systemAnchorId(systemId: string): string {
  return `integration-system-${systemId.toLowerCase()}`;
}

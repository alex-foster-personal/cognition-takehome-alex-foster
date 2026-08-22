"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { ExternalSystem } from "./external-systems";
import { IntegrationStatusDialog } from "./integration-status";
import { ShellUiContext } from "./shell-ui-context";
import { toSystemId } from "./system-id";

export function ShellUiProvider({
  systems,
  children,
}: {
  systems: readonly ExternalSystem[];
  children: ReactNode;
}) {
  const [focusSystemId, setFocusSystemId] = useState<string | undefined>(
    undefined,
  );
  const [open, setOpen] = useState(false);

  const openIntegrationStatus = useCallback((systemId?: string) => {
    // Same normalization the contract parser uses for row ids, or a two-word
    // system name would open the panel with nothing highlighted.
    setFocusSystemId(systemId ? toSystemId(systemId) : undefined);
    setOpen(true);
  }, []);

  const value = useMemo(
    () => ({ systems, openIntegrationStatus }),
    [systems, openIntegrationStatus],
  );

  return (
    <ShellUiContext.Provider value={value}>
      {children}
      <IntegrationStatusDialog
        systems={systems}
        open={open}
        focusSystemId={focusSystemId}
        onClose={() => setOpen(false)}
      />
    </ShellUiContext.Provider>
  );
}

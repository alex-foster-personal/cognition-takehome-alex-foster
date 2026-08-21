"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { ExternalSystem } from "./external-systems";
import { IntegrationStatusDialog } from "./integration-status";
import { ShellUiContext } from "./shell-ui-context";

export function ShellUiProvider({
  systems,
  children,
}: {
  systems: readonly ExternalSystem[];
  children: ReactNode;
}) {
  const [focusSystemId, setFocusSystemId] = useState<string | undefined>(undefined);
  const [open, setOpen] = useState(false);

  const openIntegrationStatus = useCallback((systemId?: string) => {
    setFocusSystemId(systemId ? systemId.toLowerCase() : undefined);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ openIntegrationStatus }), [openIntegrationStatus]);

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

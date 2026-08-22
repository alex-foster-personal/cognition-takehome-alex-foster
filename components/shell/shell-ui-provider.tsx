"use client";

import { useMemo, type ReactNode } from "react";
import type { ExternalSystem } from "./external-systems";
import { ShellUiContext } from "./shell-ui-context";

export function ShellUiProvider({
  systems,
  children,
}: {
  systems: readonly ExternalSystem[];
  children: ReactNode;
}) {
  const value = useMemo(() => ({ systems }), [systems]);

  return (
    <ShellUiContext.Provider value={value}>{children}</ShellUiContext.Provider>
  );
}

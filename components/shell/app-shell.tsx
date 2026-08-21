import type { ReactNode } from "react";

// TODO S2d: replace this pass-through with the real application shell
// (sidebar, header, role switcher, avatar menu). It is a pass-through on
// purpose so the seven parallel lanes can render pages against a stable
// component identity without waiting for the shell, and so no lane has to
// duplicate shell chrome inside a page. Pages render content only.
export function AppShell({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

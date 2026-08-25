"use client";

// components/shell/explainer-provider.tsx
// Demo-explainer visibility. The app carries inline notes addressed to the
// demo REVIEWER - integration boundaries, seed provenance, override
// mechanics - that a finished build would not ship. This provider owns one
// bit, explainers on or off, and exposes it as a `data-explainers` attribute
// on a display:contents wrapper; any element tagged `data-demo-note` is
// hidden by CSS when off (app/globals.css), so the toggle previews the
// finished build without a reload.
//
// State lives in the `demo-explainers` cookie, mirroring the `demo-role`
// pattern: the shell reads the cookie server-side for the first paint (no
// flash), this provider flips the attribute instantly on toggle, and the
// cookie makes the choice durable across refreshes and deep links - and
// settable by automation without touching the UI.

import { createContext, useContext, useState, type ReactNode } from "react";
import { DEMO_EXPLAINERS_COOKIE } from "./permissions";

interface ExplainerState {
  explainersOn: boolean;
  toggleExplainers: () => void;
}

const ExplainerContext = createContext<ExplainerState | null>(null);

export function useExplainers(): ExplainerState {
  const value = useContext(ExplainerContext);
  if (!value) {
    throw new Error("useExplainers must be rendered inside ExplainerProvider.");
  }
  return value;
}

export function ExplainerProvider({
  initialOn,
  children,
}: {
  initialOn: boolean;
  children: ReactNode;
}) {
  const [explainersOn, setExplainersOn] = useState(initialOn);

  const toggleExplainers = () => {
    const next = !explainersOn;
    setExplainersOn(next);
    // One year, path=/, lax: the same durability contract as the demo-role
    // cookie, set in the same place (client, on the explicit user action).
    document.cookie = `${DEMO_EXPLAINERS_COOKIE}=${next ? "on" : "off"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <ExplainerContext.Provider value={{ explainersOn, toggleExplainers }}>
      <div className="contents" data-explainers={explainersOn ? "on" : "off"}>
        {children}
      </div>
    </ExplainerContext.Provider>
  );
}

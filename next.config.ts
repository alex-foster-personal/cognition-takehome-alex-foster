import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The repository's agent instructions are authored by hand; Next must not
  // regenerate AGENTS.md / CLAUDE.md on every dev run.
  agentRules: false,
  devIndicators: false,
  output: "standalone",
};

export default nextConfig;

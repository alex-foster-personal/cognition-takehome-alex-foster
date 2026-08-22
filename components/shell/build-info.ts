// Server-only build stamp for the footer. Computed once per server process,
// straight from git - a hand-maintained version string is the kind of honesty
// artifact that goes stale, and this repo IS its git history.
//
// The fallback is deliberate and visible, not silent: a standalone container
// runs without a .git directory, and crashing the shell over footer chrome
// would invert the priority. What renders in that case says plainly that no
// VCS metadata exists in the runtime, which is itself true.

import { execSync } from "node:child_process";

function _gitStamp(): string {
  try {
    const sha = execSync("git rev-parse --short HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    const date = execSync("git log -1 --format=%cd --date=format:%Y-%m-%d", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    return `${sha} / ${date}`;
  } catch {
    return "no VCS metadata in this runtime";
  }
}

export const BUILD_STAMP: string = _gitStamp();

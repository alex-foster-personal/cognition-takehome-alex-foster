// scripts/demo.mjs - one-command demo: seed if needed, start the dev server in
// the background, wait until it serves, open the queue in the default browser.
//
// `npm run demo` (or `just demo`). Cross-platform: macOS, Linux, Windows.
// The server keeps running after this script exits; stop it with the printed
// PID (or close the terminal session that owns it).

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

// fileURLToPath, not URL.pathname: the pathname form keeps its leading slash
// on Windows ("/C:/...") and resolves to a doubled-drive path.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL_TO_OPEN = "http://localhost:3000/queue";
const POLL_URL = "http://localhost:3000/queue";
const POLL_TIMEOUT_MS = 120_000;
const LOG_PATH = path.join(ROOT, "demo-server.log");

// Windows resolves `npm` via a .cmd shim, so every npm invocation needs a shell there.
const IS_WIN = process.platform === "win32";

function fail(message) {
  console.error(`[demo] ERROR: ${message}`);
  process.exit(1);
}

//----- 1. dependencies and database

if (!existsSync(path.join(ROOT, "node_modules"))) {
  fail(
    "node_modules missing - run `npm ci` first (one time), then `npm run demo` again.",
  );
}

if (!existsSync(path.join(ROOT, "data", "kyc.db"))) {
  console.log("[demo] no database found - seeding (about 30s, one time)...");
  mkdirSync(path.join(ROOT, "data"), { recursive: true });
  const seed = spawnSync("npm", ["run", "db:reset"], {
    cwd: ROOT,
    stdio: "inherit",
    shell: IS_WIN,
  });
  if (seed.status !== 0) fail("db:reset failed - see output above.");
}

//----- 2. background dev server

const log = openSync(LOG_PATH, "a");
const server = spawn("npm", ["run", "dev"], {
  cwd: ROOT,
  detached: !IS_WIN,
  shell: IS_WIN,
  windowsHide: true,
  stdio: ["ignore", log, log],
});
server.unref();
writeFileSync(path.join(ROOT, ".demo.pid"), String(server.pid));
console.log(
  `[demo] dev server starting in the background (pid ${server.pid}, log: demo-server.log)`,
);

//----- 3. wait until it actually serves

const deadline = Date.now() + POLL_TIMEOUT_MS;
let up = false;
while (Date.now() < deadline) {
  try {
    const res = await fetch(POLL_URL, { redirect: "follow" });
    if (res.ok) {
      up = true;
      break;
    }
  } catch {
    // not up yet - keep polling
  }
  await new Promise((r) => setTimeout(r, 1500));
}
if (!up)
  fail(
    `server did not answer on ${POLL_URL} within ${POLL_TIMEOUT_MS / 1000}s - read demo-server.log`,
  );
console.log(`[demo] up: ${URL_TO_OPEN}`);

//----- 4. open the browser (best effort - headless machines just get the URL)

const opener = IS_WIN
  ? { cmd: "cmd", args: ["/c", "start", "", URL_TO_OPEN] }
  : process.platform === "darwin"
    ? { cmd: "open", args: [URL_TO_OPEN] }
    : { cmd: "xdg-open", args: [URL_TO_OPEN] };
const opened = spawnSync(opener.cmd, opener.args, {
  stdio: "ignore",
  shell: false,
});
if (opened.status === 0) {
  console.log("[demo] opened in your default browser.");
} else {
  console.log(
    `[demo] could not open a browser on this machine - visit ${URL_TO_OPEN} yourself.`,
  );
}
console.log(
  `[demo] to stop the server: kill ${server.pid}  (pid also saved in .demo.pid)`,
);

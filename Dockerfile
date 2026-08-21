# syntax=docker/dockerfile:1
# Dockerfile - Meridian KYC review queue.
#
# Multi-stage on node:22-slim. The runtime stage serves the Next standalone
# output and, on first boot only, creates and seeds the SQLite database at the
# path lib/config.ts resolves - never at a path hardcoded here.

# ---------------------------------------------------------------------------
# deps: one npm ci, shared by the build and the runtime tooling.
# ---------------------------------------------------------------------------
FROM node:22-slim AS deps
WORKDIR /build
COPY package.json package-lock.json ./
# package.json's preinstall gate runs before any dependency is fetched.
COPY scripts/check-node-version.mjs ./scripts/check-node-version.mjs
RUN npm ci

# ---------------------------------------------------------------------------
# builder: production build. next.config.ts sets output: "standalone".
# ---------------------------------------------------------------------------
FROM node:22-slim AS builder
WORKDIR /build
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /build/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# runner
# ---------------------------------------------------------------------------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# The traced standalone server, plus the static assets it does not trace.
COPY --from=builder /build/.next/standalone ./
COPY --from=builder /build/.next/static ./.next/static

# First-boot tooling. db:push runs drizzle-kit through tsx, and neither is part
# of the traced server bundle, so the full dependency tree and the schema,
# seed, config and contract sources come across as well. The real package.json
# is copied last: it carries the db:push / db:seed scripts that the standalone
# package.json Next generates does not have.
COPY --from=deps /build/node_modules ./node_modules
COPY --from=builder /build/db ./db
COPY --from=builder /build/seed ./seed
COPY --from=builder /build/lib ./lib
COPY --from=builder /build/contracts ./contracts
COPY --from=builder /build/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /build/tsconfig.json ./tsconfig.json
COPY --from=builder /build/package.json ./package.json

# The entrypoint lives in the image rather than in a repository script because
# this lane owns the container assets and not the repository's scripts/ tree.
RUN cat > /usr/local/bin/kyc-entrypoint.sh <<'ENTRYPOINT' && chmod +x /usr/local/bin/kyc-entrypoint.sh
#!/bin/sh
# Seed on first boot only. The database path is read out of lib/config.ts (the
# DB_PATH export, frozen as the single source of truth for filesystem paths),
# so this script cannot drift onto a different file from the one the app opens.
set -e

DB_FILE="$(./node_modules/.bin/tsx -e 'import { DB_PATH } from "./lib/config"; console.log(DB_PATH);')"
mkdir -p "$(dirname "$DB_FILE")"

# The guard is a marker written only after db:reset returns 0, not the database
# file itself: db:reset runs db:push first, which creates the file before any
# row is written, so a seed that fails half way would otherwise leave a
# schema-only database that every later boot mistakes for a finished one.
# Initialisation is therefore retried until it completes once.
INIT_MARKER="$DB_FILE.initialised"

if [ -f "$INIT_MARKER" ]; then
  echo "[entrypoint] $DB_FILE already initialised - keeping it. Not seeding."
else
  if [ -f "$DB_FILE" ]; then
    echo "[entrypoint] $DB_FILE present but never finished initialising - redoing it."
  else
    echo "[entrypoint] $DB_FILE absent - creating schema and seeding once."
  fi
  # A failure here aborts the boot rather than serving an empty queue. Under
  # compose's restart: unless-stopped that surfaces as a restart loop, which is
  # the intended loud failure: read the logs, do not expect a running app.
  npm run db:reset
  touch "$INIT_MARKER"
fi

exec "$@"
ENTRYPOINT

EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/kyc-entrypoint.sh"]
CMD ["node", "server.js"]

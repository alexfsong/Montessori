#!/usr/bin/env bash
# `npm run try`: the built app in a real browser, against a throwaway Postgres and a scripted model. About 30 seconds.
# Needs the Postgres server binaries and Chrome or Chromium. Every address is local, so it can't reach a real service.
set -euo pipefail
cd "$(dirname "$0")/../.."
PG=${TRY_PG_PORT:-55439} APP=${TRY_APP_PORT:-3119}
export TRY_MODEL_PORT=${TRY_MODEL_PORT:-55438} TRY_OUT=${TRY_OUT:-$(mktemp -d)}
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1); [ -n "$BIN" ] || BIN=$(dirname "$(command -v initdb)")
W=$(mktemp -d /var/tmp/try.XXXXXX); PIDS=()
as_pg() { if [ "$(id -u)" = 0 ]; then su postgres -c "$1"; else bash -c "$1"; fi; }  # Postgres won't run as root
done_() { [ ${#PIDS[@]} = 0 ] || kill "${PIDS[@]}" 2>/dev/null || true; as_pg "$BIN/pg_ctl -D $W/data -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$W"; }
trap done_ EXIT
[ "$(id -u)" != 0 ] || chown postgres "$W"
as_pg "$BIN/initdb -D $W/data -A trust -U postgres >/dev/null && $BIN/pg_ctl -D $W/data -o '-p $PG -c listen_addresses=127.0.0.1 -k $W' -l $W/log -w start >/dev/null"
export DATABASE_URL=postgres://postgres@127.0.0.1:$PG/postgres DATABASE_URL_UNPOOLED=postgres://postgres@127.0.0.1:$PG/postgres
export MCP_SECRET=local-try-only-local-try-only-local-try-only ANTHROPIC_API_KEY=not-a-key ANTHROPIC_BASE_URL=http://127.0.0.1:$TRY_MODEL_PORT
export WEBAUTHN_RP_ID=localhost WEBAUTHN_ORIGIN=http://localhost:$APP NO_PROXY=localhost,127.0.0.1 no_proxy=localhost,127.0.0.1 NEXT_TELEMETRY_DISABLED=1
unset REGRADE
npx --no-install drizzle-kit migrate > "$TRY_OUT/migrate.log" 2>&1 & M=$!
[ "${TRY_SKIP_BUILD:-}" = 1 ] || npm run -s build:local > "$TRY_OUT/build.log" 2>&1 || { tail -30 "$TRY_OUT/build.log"; exit 1; }
wait $M || { tail "$TRY_OUT/migrate.log"; exit 1; }
npx --no-install tsx scripts/try/seed.ts
node scripts/try/fake-model.mjs & PIDS+=($!)
node node_modules/next/dist/bin/next start -p "$APP" > "$TRY_OUT/app.log" 2>&1 & PIDS+=($!)
for _ in $(seq 60); do curl -s -o /dev/null "localhost:$APP/signin" && break; sleep .25; done
timeout 90 node scripts/try/try.mjs || { echo "--- app log"; tail -30 "$TRY_OUT/app.log"; exit 1; }
if grep -n "Error:" "$TRY_OUT/app.log"; then echo "FAIL  the app logged errors"; exit 1; fi
echo "screenshots and logs: $TRY_OUT"

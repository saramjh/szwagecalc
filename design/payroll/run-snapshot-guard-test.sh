#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
DIR="$(mktemp -d /tmp/sigub-v2-guard.XXXXXX)"
trap '"$PG_BIN/pg_ctl" -D "$DIR/data" -m fast -w stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"$PG_BIN/initdb" -D "$DIR/data" -A trust --no-locale >/dev/null
"$PG_BIN/pg_ctl" -D "$DIR/data" -l "$DIR/postgres.log" -o "-k $DIR -h '' -p 54329" -w start >/dev/null
"$PG_BIN/psql" -X -h "$DIR" -p 54329 -d postgres -v ON_ERROR_STOP=1 -f "$HERE/test-snapshot-guard.sql"

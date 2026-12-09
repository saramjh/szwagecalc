#!/bin/bash
set -euo pipefail
export LC_ALL=C
ROOT="$(cd "$(dirname "$0")" && pwd)"
BASE="${1:?pass R39 additive_candidate.sql path}"
BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
TMP="$(mktemp -d /tmp/sigub-r87-badge.XXXXXX)"
trap '"$BIN/pg_ctl" -D "$TMP/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
unset PGHOST PGHOSTADDR PGSERVICE PGSERVICEFILE PGUSER PGPASSWORD PGOPTIONS PGPORT PGDATABASE
export PGHOST="$TMP" PGDATABASE=postgres PGUSER=recovery_admin PG_BIN="$BIN"
"$BIN/initdb" -D "$TMP/db" -U recovery_admin -A trust --no-locale --encoding=UTF8 >/dev/null
"$BIN/pg_ctl" -D "$TMP/db" -l "$TMP/log" -o "-h '' -k '$TMP'" -w start >/dev/null
"$BIN/psql" -X -v ON_ERROR_STOP=1 -q <<'SQL'
CREATE ROLE postgres LOGIN CREATEROLE BYPASSRLS;
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE supabase_auth_admin;
ALTER SCHEMA public OWNER TO postgres;
GRANT CREATE ON DATABASE postgres TO postgres;
CREATE SCHEMA auth AUTHORIZATION supabase_auth_admin;
SET ROLE supabase_auth_admin;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
REVOKE ALL ON FUNCTION auth.uid() FROM PUBLIC;
GRANT USAGE ON SCHEMA auth TO postgres,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO postgres,anon,authenticated,service_role;
GRANT SELECT(id),REFERENCES(id) ON auth.users TO postgres;
RESET ROLE;
SET ROLE postgres;
CREATE SCHEMA sigub_private;
REVOKE ALL ON SCHEMA sigub_private FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA sigub_private TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon,authenticated,service_role;
CREATE TABLE public.work_records(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES auth.users(id),date date,start_time time,end_time time,is_unexcused_absence boolean);
CREATE INDEX work_records_owner_date ON public.work_records(user_id,date);
ALTER TABLE public.work_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY owned_records ON public.work_records TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.work_records TO authenticated;
RESET ROLE;
SQL
PGUSER=postgres "$BIN/psql" -X -v ON_ERROR_STOP=1 -q -f "$BASE"
python3 "$ROOT/test_r87.py" "$ROOT/r87_catalog_expansion.sql"

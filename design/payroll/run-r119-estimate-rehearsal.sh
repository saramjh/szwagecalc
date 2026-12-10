#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
DIR="$(mktemp -d /tmp/sigub-r119.XXXXXX)"
trap '"$PG_BIN/pg_ctl" -D "$DIR/data" -m fast -w stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"$PG_BIN/initdb" -D "$DIR/data" -A trust --no-locale >/dev/null
"$PG_BIN/pg_ctl" -D "$DIR/data" -l "$DIR/log" -o "-k $DIR -h '' -p 54329" -w start >/dev/null
export PGHOST="$DIR" PGPORT=54329 PGDATABASE=postgres
psql(){ "$PG_BIN/psql" -X -v ON_ERROR_STOP=1 "$@"; }
psql -f "$HERE/r116-baseline.sql" >/dev/null
psql -1 -f "$HERE/r116-migration-candidate.sql" >/dev/null
# Legacy estimate already exists before adding revision guard.
psql -c "update jobs set payment_estimates='{\"2020-01\":{\"version\":1,\"jobId\":\"j\",\"workMonth\":\"2020-01\",\"recordedGross\":1000000,\"gross\":1000000,\"net\":967000,\"totalDeduction\":33000,\"actual\":960000,\"input\":{},\"items\":{}},\"2019-12\":{\"legacy\":true}}' where id='j'" >/dev/null
psql -1 -f "$HERE/r119-estimate-cas-candidate.sql" >/dev/null
psql <<'SQL'
set role authenticated;
set "test.user"='owner';
do $$ begin
 if not exists(select 1 from jobs where id='j' and payment_estimates_revision=0 and payment_estimates->'2019-12'='{"legacy":true}') then raise exception 'legacy missing';end if;
 begin update jobs set payment_estimates=jsonb_set(payment_estimates,'{2020-01,net}','900000') where id='j';raise exception 'unrevisioned accepted';exception when check_violation then null;end;
 begin update jobs set payment_estimates=jsonb_set(payment_estimates,'{2020-01,actual}','1'),payment_estimates_revision=1 where id='j';raise exception 'legacy actual changed';exception when check_violation then null;end;
 begin update jobs set payment_estimates=payment_estimates-'2019-12',payment_estimates_revision=1 where id='j';raise exception 'history erased';exception when check_violation then null;end;
 begin update jobs set payment_estimates=jsonb_set(payment_estimates,'{2020-01,net}','1'),payment_estimates_revision=1 where id='j';raise exception 'bad totals accepted';exception when check_violation then null;end;
end $$;
set "test.user"='other';
do $$ begin
 update jobs set payment_estimates_revision=1 where id='j';if found then raise exception 'owner leak';end if;
end $$;
SQL
echo 'PASS legacy actual/history, invalid totals, revision and synthetic RLS'
psql -At >"$DIR/first" <<'SQL' &
set role authenticated;
set "test.user"='owner';
begin;
update jobs set payment_estimates=jsonb_set(payment_estimates,'{2020-01,recordedGross}','900000'),payment_estimates_revision=1 where id='j' and payment_estimates_revision=0 returning 'FIRST_WON';
select pg_sleep(2);
commit;
SQL
first=$!
lock_seen=0
for _ in $(seq 1 100); do
 if test "$(psql -Atc "select count(*) from pg_stat_activity where query like 'select pg_sleep(2)%' and state='active'")" = 1; then lock_seen=1;break;fi
 sleep 0.05
done
test "$lock_seen" = 1
psql -At >"$DIR/second" <<'SQL'
set role authenticated;
set "test.user"='owner';
update jobs set payment_estimates=jsonb_set(payment_estimates,'{2020-01,recordedGross}','800000'),payment_estimates_revision=1 where id='j' and payment_estimates_revision=0 returning 'SECOND_WON';
SQL
wait "$first"
grep -q FIRST_WON "$DIR/first"
! grep -q SECOND_WON "$DIR/second"
test "$(psql -Atc "select payment_estimates_revision||':'||(payment_estimates->'2020-01'->>'recordedGross')||':'||(payment_estimates->'2020-01'->>'actual') from jobs where id='j'")" = '1:900000:960000'
echo 'PASS PostgreSQL two-session CAS, one winner and one stale rejection'

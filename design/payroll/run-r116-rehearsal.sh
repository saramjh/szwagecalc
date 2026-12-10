#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
DIR="$(mktemp -d /tmp/sigub-r116.XXXXXX)"
PORT=54328
trap '"$PG_BIN/pg_ctl" -D "$DIR/data" -m fast -w stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"$PG_BIN/initdb" -D "$DIR/data" -A trust --no-locale >/dev/null
"$PG_BIN/pg_ctl" -D "$DIR/data" -l "$DIR/postgres.log" -o "-k $DIR -h '' -p $PORT" -w start >/dev/null
export PGHOST="$DIR" PGPORT="$PORT" PGDATABASE=postgres
psql(){ "$PG_BIN/psql" -X -v ON_ERROR_STOP=1 "$@"; }
psql -f "$HERE/r116-baseline.sql" >/dev/null
"$PG_BIN/pg_dump" -Fc -f "$DIR/baseline.dump" postgres
# Fault injection deliberately rolls back all DDL in the migration transaction.
if (cat "$HERE/r116-migration-candidate.sql"; printf '\nselect 1/0;\n') | psql -1 >"$DIR/fault.log" 2>&1; then
 echo 'FAIL injected migration unexpectedly succeeded';exit 1
fi
grep -q 'division by zero' "$DIR/fault.log"
test "$(psql -Atc "select count(*) from information_schema.columns where table_name='jobs' and column_name='wage_receipts'")" = 0
test "$(psql -Atc "select daily_wage from work_records where id='legacy'")" = 96000
echo 'PASS transactional failed migration rollback'
psql -1 -f "$HERE/r116-migration-candidate.sql" >/dev/null
psql -f "$HERE/test-r116.sql" | grep 'PASS'
# Two separate sessions contend on the same row with revision=1.
psql -At >"$DIR/first.log" <<'SQL' &
set role authenticated;
set "test.user"='owner';
begin;
update jobs set wage_receipts=jsonb_set(wage_receipts,'{2020-01,target}','800000'),wage_receipts_revision=2 where id='j' and user_id='owner' and wage_receipts_revision=1 returning 'FIRST_WON';
select pg_sleep(2);
commit;
SQL
first=$!
# Wait for first session to hold a row lock; avoid timing-only assumption.
lock_seen=0
for _ in $(seq 1 100); do
 if test "$(psql -Atc "select count(*) from pg_stat_activity where query like 'select pg_sleep(2)%' and state='active'")" = 1; then lock_seen=1; break; fi
 sleep 0.05
done
test "$lock_seen" = 1
psql -At >"$DIR/second.log" <<'SQL'
set role authenticated;
set "test.user"='owner';
update jobs set wage_receipts=jsonb_set(wage_receipts,'{2020-01,target}','700000'),wage_receipts_revision=2 where id='j' and user_id='owner' and wage_receipts_revision=1 returning 'SECOND_WON';
SQL
wait "$first"
grep -q FIRST_WON "$DIR/first.log"
! grep -q SECOND_WON "$DIR/second.log"
test "$(psql -Atc "select wage_receipts_revision||':'||(wage_receipts->'2020-01'->>'target') from jobs where id='j'")" = '2:800000'
echo 'PASS independent PostgreSQL concurrent CAS (1 winner, 1 stale rejection)'
# Restore both pre-migration and post-migration backups into separate fresh DBs.
"$PG_BIN/pg_dump" -Fc -f "$DIR/post.dump" postgres
"$PG_BIN/createdb" baseline_restore
"$PG_BIN/createdb" post_restore
"$PG_BIN/pg_restore" --exit-on-error -d baseline_restore "$DIR/baseline.dump"
"$PG_BIN/pg_restore" --exit-on-error -d post_restore "$DIR/post.dump"
test "$(psql -d baseline_restore -Atc "select daily_wage||':'||notes from work_records where id='legacy'")" = '96000:legacy'
test "$(psql -d baseline_restore -Atc "select count(*) from information_schema.columns where table_name='jobs' and column_name='wage_receipts'")" = 0
for table in jobs work_records; do
 psql -Atc "select row_to_json(t) from (select * from $table order by id)t" >"$DIR/$table.original"
 psql -d post_restore -Atc "select row_to_json(t) from (select * from $table order by id)t" >"$DIR/$table.restored"
 cmp "$DIR/$table.original" "$DIR/$table.restored"
done
test "$(psql -d post_restore -Atc "set role authenticated;set \"test.user\"='other';select count(*) from jobs where id='j'" | tail -1)" = 0
echo 'PASS pre/post migration backup restore, exact rows and restored RLS'
echo 'PASS R116 local PostgreSQL rehearsal; no production connections'

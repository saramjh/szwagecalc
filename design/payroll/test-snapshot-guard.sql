\set ON_ERROR_STOP on
create role authenticated;
create table public.work_records(id text primary key,user_id text not null,job_id text not null,date date not null,start_time time,end_time time,wage_type text,daily_wage numeric,meal_allowance numeric,notes text,calculation_snapshot jsonb);
alter table public.work_records enable row level security;
grant select,insert,update,delete on public.work_records to authenticated;
create policy owner on public.work_records to authenticated using(user_id=current_setting('test.user',true)) with check(user_id=current_setting('test.user',true));
\ir snapshot-v2-guard-candidate.sql
set role authenticated;
set "test.user"='owner';
insert into public.work_records values('old','owner','j','2026-12-08','18:00','04:00','hourly',115000,0,'legacy','{"version":1}');
insert into public.work_records values('v2','owner','j','2026-12-08','18:00','04:00','hourly',161000,0,'new','{"version":2,"basis_date":"2026-12-08","basis_job_id":"j","wage_type":"hourly","base_wage":115000,"hourly_rate":11500,"estimated_break_minutes":0,"payable_minutes":600,"premium":{"base":115000,"nightPay":34500,"overtimePay":11500,"holidayPay":0,"total":161000,"workMinutes":600,"payableMinutes":600,"inputs":{"start":"18:00","end":"04:00","confirmed":true,"rate":11500,"breakMinutes":0}}}');
update public.work_records set notes='notes only' where id='v2';
update public.work_records set meal_allowance=1000,daily_wage=162000 where id='v2';
do $$
begin
 if not exists(select 1 from public.work_records where id='v2' and daily_wage=162000 and notes='notes only') then raise exception 'valid edits failed'; end if;
 begin update public.work_records set calculation_snapshot='{"version":1}',daily_wage=115000 where id='v2'; raise exception 'downgrade accepted'; exception when check_violation then null; end;
 begin update public.work_records set calculation_snapshot=null where id='v2'; raise exception 'null snapshot accepted'; exception when check_violation then null; end;
 begin update public.work_records set end_time='03:00' where id='v2'; raise exception 'stale clock accepted'; exception when check_violation then null; end;
 begin update public.work_records set job_id='other' where id='v2'; raise exception 'stale job accepted'; exception when check_violation then null; end;
 begin update public.work_records set daily_wage=9999 where id='v2'; raise exception 'wrong total accepted'; exception when check_violation then null; end;
 begin update public.work_records set calculation_snapshot=jsonb_set(calculation_snapshot,'{premium,nightPay}','null') where id='v2'; raise exception 'null premium accepted'; exception when check_violation then null; end;
end $$;
set "test.user"='other';
do $$ begin
 if exists(select 1 from public.work_records) then raise exception 'RLS leak'; end if;
 update public.work_records set notes='cross account' where id='v2';
 if found then raise exception 'RLS mutation'; end if;
 begin insert into public.work_records values('bad','owner','j','2026-12-08','18:00','04:00','hourly',1,0,'bad',null);raise exception 'RLS insert accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role authenticated;
set "test.user"='owner';
update public.work_records set notes='legacy preserved' where id='old';
do $$ begin if not exists(select 1 from public.work_records where id='old' and daily_wage=115000 and notes='legacy preserved') then raise exception 'legacy changed';end if;end $$;
select 'PASS: v2 consistency, legacy compatibility, downgrade/clock/job/amount/null guards, cross-owner RLS' as verification;

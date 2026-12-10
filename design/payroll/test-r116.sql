\set ON_ERROR_STOP on
set role authenticated;
set "test.user"='owner';
update jobs set job_name='shop renamed' where id='j';
update work_records set notes='legacy preserved' where id='legacy';
do $$ begin
 if not exists(select 1 from jobs where id='j' and wage_receipts='{}' and wage_receipts_revision=0)
 or not exists(select 1 from work_records where id='legacy' and daily_wage=96000 and additional_payments is null and not income_only) then raise exception 'legacy changed';end if;
end $$;
select 'PASS legacy data and old writer compatibility';
insert into work_records(id,user_id,job_id,date,start_time,end_time,wage_type,daily_wage,meal_allowance,notes,calculation_snapshot,additional_payments)
values('v2','owner','j','2020-01-01','18:00','04:00','hourly',221000,10000,'new','{"version":2,"basis_date":"2020-01-01","basis_job_id":"j","wage_type":"hourly","base_wage":115000,"hourly_rate":11500,"estimated_break_minutes":0,"payable_minutes":600,"premium":{"base":115000,"nightPay":34500,"overtimePay":11500,"holidayPay":0,"total":161000,"workMinutes":600,"payableMinutes":600,"inputs":{"start":"18:00","end":"04:00","confirmed":true,"rate":11500,"breakMinutes":0}}}','[{"kind":"meal","amount":10000,"receivedDate":null,"label":""},{"kind":"bonus","amount":50000,"receivedDate":"2020-01-02","label":""}]');
update work_records set daily_wage=231000,additional_payments=jsonb_set(additional_payments,'{1,amount}','60000') where id='v2';
insert into work_records(id,user_id,job_id,date,wage_type,daily_wage,meal_allowance,income_only,additional_payments) values('income','owner','j','2020-01-01','daily',30000,0,true,'[{"kind":"bonus","amount":30000,"receivedDate":null,"label":""}]');
do $$ begin
 if not exists(select 1 from work_records where id='v2' and daily_wage=231000) then raise exception 'valid amount not preserved'; end if;
 begin update work_records set daily_wage=171000 where id='v2';raise exception 'lost bonus accepted';exception when check_violation then null;end;
 begin update work_records set additional_payments=null where id='v2';raise exception 'item downgrade accepted';exception when check_violation then null;end;
 begin update work_records set calculation_snapshot='{"version":1}' where id='v2';raise exception 'v2 downgrade accepted';exception when check_violation then null;end;
 begin update work_records set meal_allowance=1 where id='v2';raise exception 'meal mismatch accepted';exception when check_violation then null;end;
 begin update work_records set additional_payments=jsonb_set(additional_payments,'{1,receivedDate}','"2099-01-01"') where id='v2';raise exception 'future receipt accepted';exception when check_violation then null;end;
 begin update work_records set additional_payments=jsonb_set(additional_payments,'{1,amount}','"60000"') where id='v2';raise exception 'string amount accepted';exception when check_violation then null;end;
 begin update work_records set start_time='09:00' where id='income';raise exception 'fake clock accepted';exception when check_violation then null;end;
 begin update work_records set daily_wage=31000 where id='income';raise exception 'wrong income total accepted';exception when check_violation then null;end;
end $$;
select 'PASS itemized v2 total, preservation, income-only and malformed input guards';
update jobs set wage_receipts='{"2020-01":{"version":1,"target":900000,"receipts":[{"date":"2020-01-02","amount":200000},{"date":"2020-02-01","amount":300000}]}}',wage_receipts_revision=1 where id='j' and user_id='owner' and wage_receipts_revision=0;
do $$ begin
 begin update jobs set wage_receipts=jsonb_set(wage_receipts,'{2020-01,target}','800000') where id='j';raise exception 'missing revision accepted';exception when check_violation then null;end;
 begin update jobs set wage_receipts=jsonb_set(wage_receipts,'{2020-01,receipts,0,date}','"2099-01-01"'),wage_receipts_revision=2 where id='j';raise exception 'future date accepted';exception when check_violation then null;end;
 begin update jobs set wage_receipts=jsonb_set(wage_receipts,'{2020-01,receipts,0,date}','"2020-02-30"'),wage_receipts_revision=2 where id='j';raise exception 'invalid date accepted';exception when check_violation then null;end;
 begin update jobs set wage_receipts=jsonb_set(wage_receipts,'{2020-01,receipts,0,amount}','1.5'),wage_receipts_revision=2 where id='j';raise exception 'fraction accepted';exception when check_violation then null;end;
 begin update jobs set wage_receipts=jsonb_set(wage_receipts,'{2020-01,receipts,0,amount}','1000000000'),wage_receipts_revision=2 where id='j';raise exception 'sum overflow accepted';exception when check_violation then null;end;
 begin update jobs set wage_receipts='{}',wage_receipts_revision=2 where id='j';raise exception 'month removal accepted';exception when check_violation then null;end;
 begin update jobs set wage_receipts_revision=3 where id='j';raise exception 'jump accepted';exception when check_violation then null;end;
 update jobs set wage_receipts_revision=2 where id='j' and wage_receipts_revision=0;
 if found then raise exception 'stale CAS accepted';end if;
end $$;
select 'PASS receipt validation and revision guards';
update jobs set premium_policy_history='[{"effectiveDate":"2020-01-01","mealDefault":0}]' where id='j';
update jobs set premium_policy_history=premium_policy_history||'[{"effectiveDate":"2020-01-01","policyRevision":1,"mealDefault":10000}]' where id='j';
do $$ begin
 begin update jobs set premium_policy_history='[{"effectiveDate":"2020-01-01","mealDefault":1},{"effectiveDate":"2020-01-01","policyRevision":1}]' where id='j';raise exception 'stale policy overwrite';exception when check_violation then null;end;
 begin update jobs set premium_policy_history=null where id='j';raise exception 'policy history loss';exception when check_violation then null;end;
 begin update jobs set premium_policy_history=premium_policy_history||'[{"effectiveDate":"2020-01-01","policyRevision":3}]' where id='j';raise exception 'policy revision gap';exception when check_violation then null;end;
 begin update jobs set premium_policy_history=premium_policy_history||'[{"effectiveDate":"2020-02-30"}]' where id='j';raise exception 'invalid effective date';exception when check_violation then null;end;
 begin update jobs set wage_receipts=wage_receipts||'{"2020-02":{"version":1,"target":null,"receipts":[]},"2020-03":{"version":1,"target":null,"receipts":[]}}',wage_receipts_revision=2 where id='j';raise exception 'multiple months changed';exception when check_violation then null;end;
 begin insert into work_records(id,user_id,job_id,date,wage_type,daily_wage,meal_allowance) values('wrong-job','owner','j2','2020-01-01','daily',1000,0);raise exception 'cross-owner job reference';exception when foreign_key_violation then null;end;
end $$;
select 'PASS append-only policy lineage, single-month writes and job ownership';

set "test.user"='other';
do $$ begin
 if exists(select 1 from jobs where id='j') or exists(select 1 from work_records where user_id='owner') then raise exception 'RLS leak';end if;
 update jobs set wage_receipts_revision=2 where id='j';
 if found then raise exception 'cross owner receipt update';end if;
 update work_records set notes='bad' where id='v2';
 if found then raise exception 'cross owner record update';end if;
 begin insert into jobs(id,user_id,job_name) values('bad','owner','bad');raise exception 'cross owner job insert';exception when insufficient_privilege then null;end;
end $$;
reset role;
alter table work_records validate constraint sigub_record_job_owner;
select 'PASS owner RLS (synthetic policies)';

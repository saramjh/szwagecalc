-- R116 LOCAL REVIEW CANDIDATE. Do NOT apply against production.
-- Requires audit of real schema, privileges, legacy clients and backup policy.
-- Apply transactionally; use a new isolated database for restore exercises.
alter table public.jobs add column wage_receipts jsonb not null default '{}'::jsonb;
alter table public.jobs add column wage_receipts_revision bigint not null default 0;
alter table public.jobs add constraint sigub_receipt_revision_bounds check (wage_receipts_revision between 0 and 9007199254740991);
alter table public.jobs add column premium_policy_history jsonb;
alter table public.jobs add column deduction_policy jsonb;
alter table public.jobs add column payment_estimates jsonb;
alter table public.work_records add column additional_payments jsonb;
alter table public.work_records add column income_only boolean not null default false;
alter table public.work_records add column premium_review jsonb;
-- Legacy records retain null item lists. No synthetic backfill of money or dates.
create function public.sigub_actual_date(value jsonb) returns boolean
language plpgsql stable security invoker set search_path=pg_catalog as $$
declare t text; parsed date;
begin
 if jsonb_typeof(value) is distinct from 'string' then return false; end if;
 t:=value#>>'{}';
 if t !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false; end if;
 begin parsed:=t::date; exception when datetime_field_overflow or invalid_datetime_format then return false; end;
 return to_char(parsed,'YYYY-MM-DD')=t and parsed<=(statement_timestamp() at time zone 'Asia/Seoul')::date;
end $$;
create function public.sigub_won(value jsonb, minimum numeric default 0) returns boolean
language plpgsql immutable security invoker set search_path=pg_catalog as $$
declare n numeric;
begin
 if jsonb_typeof(value) is distinct from 'number' then return false; end if;
 n:=(value#>>'{}')::numeric;
 return n>=minimum and n<=1000000000 and n=trunc(n);
end $$;
create function public.sigub_validate_payment_items(items jsonb, meal numeric) returns numeric
language plpgsql stable security invoker set search_path=pg_catalog as $$
declare r jsonb; n numeric; total numeric:=0; meal_sum numeric:=0;
begin
 if items is null then return coalesce(meal,0); end if;
 if jsonb_typeof(items) is distinct from 'array' then raise exception 'invalid item list' using errcode='23514'; end if;
 if jsonb_array_length(items)>50 then raise exception 'too many items' using errcode='23514'; end if;
 for r in select value from jsonb_array_elements(items) loop
   if jsonb_typeof(r) is distinct from 'object' or r->>'kind' is null
      or r->>'kind' not in ('meal','bonus','transport','tip','performance','other')
      or not public.sigub_won(r->'amount',1)
      or (r->'receivedDate' is distinct from 'null'::jsonb and not public.sigub_actual_date(r->'receivedDate'))
      or jsonb_typeof(r->'label') is distinct from 'string'
      or length(r->>'label')>80
      or (r->>'kind'='other' and btrim(r->>'label')='')
      or (r->>'kind'<>'other' and r->>'label'<>'') then
       raise exception 'invalid additional payment' using errcode='23514';
   end if;
   n:=(r->>'amount')::numeric; total:=total+n;
   if r->>'kind'='meal' then meal_sum:=meal_sum+n; end if;
 end loop;
 if total>1000000000 or meal is distinct from meal_sum then raise exception 'item sum/meal mismatch' using errcode='23514'; end if;
 return total;
end $$;
create function public.sigub_validate_wage_receipts(history jsonb) returns boolean
language plpgsql stable security invoker set search_path=pg_catalog as $$
declare m text; ledger jsonb; r jsonb; total numeric;
begin
 if jsonb_typeof(history) is distinct from 'object' then return false; end if;
 for m,ledger in select key,value from jsonb_each(history) loop
  if m !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or jsonb_typeof(ledger) is distinct from 'object'
    or ledger->'version' is distinct from '1'::jsonb
    or (ledger->'target' is distinct from 'null'::jsonb and not public.sigub_won(ledger->'target'))
    or jsonb_typeof(ledger->'receipts') is distinct from 'array' then return false; end if;
  if jsonb_array_length(ledger->'receipts')>50 then return false; end if;
  total:=0;
  for r in select value from jsonb_array_elements(ledger->'receipts') loop
   if jsonb_typeof(r) is distinct from 'object' or not public.sigub_won(r->'amount',1)
      or not public.sigub_actual_date(r->'date') then return false; end if;
   total:=total+(r->>'amount')::numeric;
  end loop;
  if total>1000000000 then return false; end if;
 end loop;
 return true;
end $$;
create function public.sigub_guard_receipt_revision() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
declare m text; changed_months integer;
begin
 if tg_op='INSERT' then
   if new.wage_receipts_revision<>0 or new.wage_receipts<>'{}'::jsonb then
     raise exception 'new job receipt history must start empty' using errcode='23514';
   end if;
   return new;
 end if;
 if new.wage_receipts is distinct from old.wage_receipts then
   if new.wage_receipts_revision is distinct from old.wage_receipts_revision+1
      or not public.sigub_validate_wage_receipts(new.wage_receipts) then
     raise exception 'receipt revision or data invalid' using errcode='23514';
   end if;
   select count(*) into changed_months from jsonb_each(new.wage_receipts) x
      where x.value is distinct from old.wage_receipts->x.key;
   if changed_months<>1 then
      raise exception 'one receipt month per save' using errcode='23514';
   end if;
   for m in select jsonb_object_keys(old.wage_receipts) loop
      if not (new.wage_receipts ? m) then
        raise exception 'receipt month removal blocked; save explicit empty ledger' using errcode='23514';
      end if;
   end loop;
 elsif new.wage_receipts_revision is distinct from old.wage_receipts_revision then
   -- A deliberate no-op save is compatible with the current client CAS.
   if new.wage_receipts_revision is distinct from old.wage_receipts_revision+1 then
     raise exception 'receipt revision invalid' using errcode='23514';
   end if;
 end if;
 return new;
end $$;
create trigger sigub_guard_receipt_revision before insert or update on public.jobs
for each row execute function public.sigub_guard_receipt_revision();
create or replace function public.sigub_guard_payroll_snapshot_v2()
returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
declare s jsonb := new.calculation_snapshot; p jsonb; i jsonb;
        k text; v numeric; sum_p numeric; old_v text; item_total numeric;
begin
  if tg_op='UPDATE' then
    old_v:=old.calculation_snapshot->>'version';
    if old.additional_payments is not null and new.additional_payments is null then
      raise exception 'itemized payments cannot be downgraded' using errcode='23514';
    end if;
  end if;
  item_total:=public.sigub_validate_payment_items(new.additional_payments,new.meal_allowance);
  if new.income_only then
    if new.additional_payments is null or item_total<=0 or new.daily_wage is distinct from item_total
      or new.start_time is not null or new.end_time is not null
      or new.wage_type is distinct from 'daily' or new.calculation_snapshot is not null then
      raise exception 'income-only mismatch' using errcode='23514';
    end if;
  elsif new.additional_payments is not null then
    if new.daily_wage is null or new.daily_wage<item_total then
      raise exception 'itemized total exceeds wages' using errcode='23514';
    end if;
    if s->>'version'='1' and jsonb_typeof(s->'base_wage')='number'
      and new.daily_wage<>(s->>'base_wage')::numeric+item_total then
      raise exception 'v1 itemized total mismatch' using errcode='23514';
    end if;
  end if;
  if old_v='2' and (s->>'version') is distinct from '2' then
    raise exception 'premium snapshot downgrade blocked' using errcode='23514';
  end if;
  if (s->>'version') is distinct from '2' then return new; end if;
  if jsonb_typeof(s) is distinct from 'object' or jsonb_typeof(s->'version') is distinct from 'number' then
    raise exception 'invalid snapshot' using errcode='23514';
  end if;
  p:=s->'premium'; i:=p->'inputs';
  if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(i) is distinct from 'object'
    or s->>'basis_date' is distinct from new.date::text
    or s->>'basis_job_id' is distinct from new.job_id::text
    or s->>'wage_type' is distinct from 'hourly' or new.wage_type is distinct from 'hourly'
    or i->>'start' is distinct from to_char(date '2000-01-01'+new.start_time,'HH24:MI')
    or i->>'end' is distinct from to_char(date '2000-01-01'+new.end_time,'HH24:MI')
    or i->'confirmed' is distinct from 'true'::jsonb
    or new.daily_wage is null or new.meal_allowance is null or new.meal_allowance<0 then
    raise exception 'premium snapshot input mismatch' using errcode='23514';
  end if;
  foreach k in array array['base','nightPay','overtimePay','holidayPay','total','workMinutes','payableMinutes'] loop
    if jsonb_typeof(p->k) is distinct from 'number' then
      raise exception 'invalid premium component' using errcode='23514';
    end if;
    v:=(p->>k)::numeric;
    if v<0 or v<>trunc(v) or v>10000000000 then raise exception 'invalid premium amount' using errcode='23514'; end if;
  end loop;
  sum_p:=(p->>'base')::numeric+(p->>'nightPay')::numeric+(p->>'overtimePay')::numeric+(p->>'holidayPay')::numeric;
  if (p->>'total')::numeric<>sum_p or new.daily_wage<>sum_p+item_total
    or jsonb_typeof(s->'base_wage') is distinct from 'number'
    or (s->>'base_wage')::numeric<>(p->>'base')::numeric
    or s->'hourly_rate' is distinct from i->'rate'
    or s->'estimated_break_minutes' is distinct from i->'breakMinutes'
    or s->'payable_minutes' is distinct from p->'payableMinutes' then
    raise exception 'premium snapshot total mismatch' using errcode='23514';
  end if;
  return new;
end
$$;
drop trigger if exists sigub_guard_payroll_snapshot_v2 on public.work_records;
create trigger sigub_guard_payroll_snapshot_v2 before insert or update on public.work_records
for each row execute function public.sigub_guard_payroll_snapshot_v2();

-- Preserve exact prior policy entries. This is an append-lineage guard, not a
-- complete validator of employment eligibility, guidance or premium rates.
create function public.sigub_guard_policy_lineage() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
declare previous jsonb:='[]'::jsonb; next_history jsonb; prior jsonb; entry jsonb;
        n integer; d text; previous_date text; rev integer; previous_rev integer;
begin
 if tg_op='UPDATE' then
   if new.premium_policy_history is not distinct from old.premium_policy_history then return new; end if;
   previous:=coalesce(old.premium_policy_history,'[]'::jsonb);
 end if;
 if tg_op='INSERT' and (new.premium_policy_history is null or new.premium_policy_history='[]'::jsonb) then return new; end if;
 next_history:=new.premium_policy_history;
 if jsonb_typeof(previous) is distinct from 'array' or jsonb_typeof(next_history) is distinct from 'array' then
   raise exception 'invalid policy history' using errcode='23514'; end if;
 n:=jsonb_array_length(previous);
 if jsonb_array_length(next_history)<>n+1 then raise exception 'policy history append required' using errcode='23514'; end if;
 for i in 0..n-1 loop
   if previous->i is distinct from next_history->i then raise exception 'prior policy changed' using errcode='23514'; end if;
 end loop;
 entry:=next_history->n; d:=entry->>'effectiveDate';
 if jsonb_typeof(entry) is distinct from 'object' or jsonb_typeof(entry->'effectiveDate') is distinct from 'string'
    or d !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid effective date' using errcode='23514';end if;
 begin
   if to_char(d::date,'YYYY-MM-DD')<>d then raise exception 'invalid effective date' using errcode='23514';end if;
 exception when datetime_field_overflow or invalid_datetime_format then raise exception 'invalid effective date' using errcode='23514';end;
 if entry ? 'policyRevision' and (not public.sigub_won(entry->'policyRevision') or (entry->>'policyRevision')::numeric>1000000) then
   raise exception 'invalid policy revision' using errcode='23514';end if;
 rev:=coalesce((entry->>'policyRevision')::integer,0);
 if n=0 then
   if rev<>0 then raise exception 'initial policy revision must be zero' using errcode='23514';end if;
 else
   prior:=previous->(n-1); previous_date:=prior->>'effectiveDate';
   previous_rev:=coalesce((prior->>'policyRevision')::integer,0);
   if previous_date is null or d<previous_date or
     (d=previous_date and rev<>previous_rev+1) or (d>previous_date and rev<>0) then
     raise exception 'stale or out-of-order policy' using errcode='23514';end if;
 end if;
 return new;
end $$;
create trigger sigub_guard_policy_lineage before insert or update on public.jobs
for each row execute function public.sigub_guard_policy_lineage();
-- Verify job ownership even when the work_records RLS policy only checks user_id.
-- NOT VALID avoids silently rejecting/deleting historical orphan rows during DDL;
-- run a read-only orphan audit and VALIDATE separately before production.
alter table public.jobs add constraint sigub_job_owner_pair unique (id,user_id);
alter table public.work_records add constraint sigub_record_job_owner
 foreign key (job_id,user_id) references public.jobs(id,user_id) not valid;

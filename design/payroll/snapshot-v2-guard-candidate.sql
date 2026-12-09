-- REVIEW/LOCAL FIXTURE ONLY. Do not apply to production until actual schema,
-- existing constraints and rollback/version gates are audited.
create or replace function public.sigub_guard_payroll_snapshot_v2()
returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
declare s jsonb := new.calculation_snapshot; p jsonb; i jsonb;
        k text; v numeric; sum_p numeric; old_v text;
begin
  if tg_op='UPDATE' then old_v:=old.calculation_snapshot->>'version'; end if;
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
  if (p->>'total')::numeric<>sum_p or new.daily_wage<>sum_p+new.meal_allowance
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

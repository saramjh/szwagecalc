-- Review-only, after R116. No production migration.
alter table public.jobs add column payment_estimates_revision bigint not null default 0
 check (payment_estimates_revision between 0 and 9007199254740991);
create function public.sigub_guard_estimate_revision() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
declare prior jsonb; next_history jsonb; m text; value jsonb; changed integer:=0;
begin
 if tg_op='INSERT' then
   if new.payment_estimates_revision<>0 or coalesce(new.payment_estimates,'{}'::jsonb)<>'{}'::jsonb then
      raise exception 'new estimate history must start empty' using errcode='23514';
   end if;
   return new;
 end if;
 if new.payment_estimates is not distinct from old.payment_estimates then
   if new.payment_estimates_revision not in (old.payment_estimates_revision,old.payment_estimates_revision+1) then
     raise exception 'estimate revision invalid' using errcode='23514';
   end if;
   return new;
 end if;
 prior:=coalesce(old.payment_estimates,'{}'::jsonb);next_history:=new.payment_estimates;
 if new.payment_estimates_revision is distinct from old.payment_estimates_revision+1
   or jsonb_typeof(prior) is distinct from 'object' or jsonb_typeof(next_history) is distinct from 'object' then
    raise exception 'invalid estimate revision/history' using errcode='23514';
 end if;
 for m in select jsonb_object_keys(prior) loop
   if not (next_history ? m) then raise exception 'estimate month removal blocked' using errcode='23514';end if;
 end loop;
 for m,value in select key,x.value from jsonb_each(next_history) x loop
   if value is not distinct from prior->m then continue;end if;
   changed:=changed+1;
   if m !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or jsonb_typeof(value) is distinct from 'object'
    or value->'version' is distinct from '1'::jsonb
    or value->>'jobId' is distinct from new.id::text or value->>'workMonth' is distinct from m
    or not public.sigub_won(value->'recordedGross')
    or not public.sigub_won(value->'gross') or not public.sigub_won(value->'net') or not public.sigub_won(value->'totalDeduction')
    or jsonb_typeof(value->'input') is distinct from 'object' or jsonb_typeof(value->'items') is distinct from 'object'
    or value->'actual' is distinct from coalesce(prior->m->'actual','null'::jsonb) then
      raise exception 'invalid estimate or legacy actual changed' using errcode='23514';
   end if;
   if (value->>'gross')::numeric<>(value->>'net')::numeric+(value->>'totalDeduction')::numeric then
     raise exception 'estimate total mismatch' using errcode='23514';
   end if;
 end loop;
 if changed<>1 then raise exception 'one estimate month per save' using errcode='23514';end if;
 return new;
end $$;
create trigger sigub_guard_estimate_revision before insert or update on public.jobs
for each row execute function public.sigub_guard_estimate_revision();

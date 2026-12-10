-- Synthetic baseline; NOT a dump or representation verified against production.
create role authenticated nologin;
create table public.jobs(id text primary key,user_id text not null,job_name text not null,is_deleted boolean not null default false);
create table public.work_records(id text primary key,user_id text not null,job_id text not null,date date not null,start_time time,end_time time,wage_type text,daily_wage numeric,meal_allowance numeric,notes text,calculation_snapshot jsonb);
alter table public.jobs enable row level security;
alter table public.work_records enable row level security;
grant select,insert,update,delete on public.jobs,public.work_records to authenticated;
create policy owner_jobs on public.jobs to authenticated using(user_id=current_setting('test.user',true)) with check(user_id=current_setting('test.user',true));
create policy owner_records on public.work_records to authenticated using(user_id=current_setting('test.user',true)) with check(user_id=current_setting('test.user',true));
insert into jobs values('j','owner','shop',false),('j2','other','other shop',false);
insert into work_records values('legacy','owner','j','2020-01-01','09:00','18:00','hourly',96000,0,'legacy','{"version":1}');
insert into work_records values('other','other','j2','2020-01-01','09:00','18:00','hourly',60000,0,'other',null);

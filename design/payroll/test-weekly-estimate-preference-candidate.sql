\set ON_ERROR_STOP on
CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated,anon; GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon;
CREATE TABLE public.jobs(id uuid PRIMARY KEY,user_id uuid NOT NULL,is_deleted boolean NOT NULL DEFAULT false,weekly_allowance_enabled boolean DEFAULT true,weekly_allowance_min_hours numeric DEFAULT 15);
INSERT INTO jobs(id,user_id,weekly_allowance_enabled) VALUES ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',true),('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',false),('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002',true);
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY optimized_jobs_all ON jobs FOR ALL TO authenticated USING((SELECT auth.uid())=user_id) WITH CHECK((SELECT auth.uid())=user_id);
GRANT SELECT,INSERT,UPDATE,DELETE ON jobs TO authenticated,anon;
CREATE SCHEMA sigub_private;
GRANT USAGE ON SCHEMA sigub_private TO authenticated;
CREATE TABLE public.sigub_job_facts(job_id uuid,user_id uuid,kind text,revision integer,effective_date date,value jsonb,PRIMARY KEY(job_id,kind,revision));
ALTER TABLE public.sigub_job_facts ENABLE ROW LEVEL SECURITY;
CREATE POLICY sigub_facts_read_own ON public.sigub_job_facts FOR SELECT TO authenticated USING(user_id=auth.uid());
GRANT SELECT ON public.sigub_job_facts TO authenticated;
CREATE FUNCTION sigub_private.sigub_lock_active_job(p_job uuid) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='authentication_required'; END IF;
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN RAISE EXCEPTION USING ERRCODE='0A000',MESSAGE='read_committed_required'; END IF;
 PERFORM 1 FROM public.jobs WHERE id=p_job AND user_id=u AND is_deleted IS NOT TRUE FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='job_not_available'; END IF;
 RETURN u;
END $$;
CREATE FUNCTION sigub_private.sigub_append_job_fact(p_job uuid,p_kind text,p_effective date,p_expected integer,p_value jsonb)
RETURNS integer LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE u uuid;head integer;v jsonb;minh numeric;maxh numeric;mins numeric;prev numeric:=0;weeklymin numeric;
BEGIN
 u:=sigub_private.sigub_lock_active_job(p_job);
 IF p_kind IS NULL OR p_kind NOT IN('rest','weekly') OR p_effective IS NULL OR p_effective NOT BETWEEN date '1900-01-01' AND date '9999-12-31'
 OR p_expected IS NULL OR p_expected<0 OR coalesce(jsonb_typeof(p_value),'')<>'object' OR octet_length(p_value::text)>4096 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_job_fact'; END IF;
 IF p_kind='weekly' THEN
  IF coalesce(jsonb_typeof(p_value->'enabled'),'')<>'boolean' OR coalesce(jsonb_typeof(p_value->'minHours'),'')<>'number' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_weekly_fact';END IF;
  weeklymin:=(p_value->>'minHours')::numeric; IF weeklymin<=0 OR weeklymin>168 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_weekly_fact';END IF;
 ELSE
  IF coalesce(jsonb_typeof(p_value->'enabled'),'')<>'boolean' OR coalesce(jsonb_typeof(p_value->'paid'),'')<>'boolean' OR coalesce(jsonb_typeof(p_value->'policies'),'')<>'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_rest_fact';END IF;
  IF jsonb_array_length(p_value->'policies')>24 OR ((p_value->>'enabled')::boolean AND jsonb_array_length(p_value->'policies')=0)
     OR (NOT (p_value->>'enabled')::boolean AND ((p_value->>'paid')::boolean OR jsonb_array_length(p_value->'policies')<>0)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_rest_fact';END IF;
  FOR v IN SELECT x FROM jsonb_array_elements(p_value->'policies') x LOOP
   IF coalesce(jsonb_typeof(v->'minHours'),'')<>'number' OR coalesce(jsonb_typeof(v->'maxHours'),'')<>'number' OR coalesce(jsonb_typeof(v->'breakMinutes'),'')<>'number' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_rest_tier';END IF;
   minh:=(v->>'minHours')::numeric;maxh:=(v->>'maxHours')::numeric;mins:=(v->>'breakMinutes')::numeric;
   IF minh<prev OR maxh<=minh OR maxh>24 OR mins<0 OR mins<>trunc(mins) OR (mins>0 AND mins>=minh*60) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_rest_tier';END IF;
   prev:=maxh;
  END LOOP;
 END IF;
 SELECT coalesce(max(revision),0) INTO head FROM public.sigub_job_facts WHERE user_id=u AND job_id=p_job AND kind=p_kind;
 IF head<>p_expected THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='job_fact_changed_review';END IF;
 INSERT INTO public.sigub_job_facts(job_id,user_id,kind,revision,effective_date,value) VALUES(p_job,u,p_kind,head+1,p_effective,p_value);
 RETURN head+1;
END $$;
CREATE FUNCTION sigub_private.sigub_append_job_facts(p_job uuid,p_effective date,p_changes jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c jsonb;result jsonb:='{}';rev integer;
BEGIN
 PERFORM sigub_private.sigub_lock_active_job(p_job);
 IF coalesce(jsonb_typeof(p_changes),'')<>'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_fact_batch';END IF;
 IF jsonb_array_length(p_changes) NOT BETWEEN 1 AND 2 OR (SELECT count(DISTINCT x->>'kind') FROM jsonb_array_elements(p_changes) x)<>jsonb_array_length(p_changes)
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_fact_batch';END IF;
 FOR c IN SELECT x FROM jsonb_array_elements(p_changes) x LOOP
  IF coalesce(jsonb_typeof(c->'expected'),'')<>'number' OR (c->>'expected')::numeric<>trunc((c->>'expected')::numeric) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_fact_revision';END IF;
  rev:=sigub_private.sigub_append_job_fact(p_job,c->>'kind',p_effective,(c->>'expected')::integer,c->'value');
  result:=result||jsonb_build_object(c->>'kind',rev);
 END LOOP;
 RETURN result;
END $$;
CREATE FUNCTION public.sigub_append_job_facts(p_job uuid,p_effective date,p_changes jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$ SELECT sigub_private.sigub_append_job_facts(p_job,p_effective,p_changes) $$;
REVOKE ALL ON FUNCTION public.sigub_append_job_facts(uuid,date,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sigub_append_job_facts(uuid,date,jsonb) TO authenticated;
\i design/payroll/weekly-estimate-preference-candidate.sql
DO $$ BEGIN IF (SELECT count(*) FROM jobs WHERE weekly_estimate_preference IS NULL AND weekly_estimate_preference_since IS NULL)<>3 OR (SELECT count(*) FROM jobs WHERE weekly_allowance_enabled=false)<>1 THEN RAISE EXCEPTION 'old rows changed'; END IF; END $$;
SET ROLE authenticated;
SET request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
DO $$ DECLARE got jsonb; BEGIN
 got:=public.sigub_choose_weekly_estimate('20000000-0000-4000-8000-000000000001','2026-12-23',false,15,0,NULL);
 IF got<>jsonb_build_object('weekly',1,'preference','off') OR (SELECT weekly_estimate_preference FROM jobs WHERE id='20000000-0000-4000-8000-000000000001')<>'off' THEN RAISE EXCEPTION 'OFF failed'; END IF;
 BEGIN PERFORM public.sigub_choose_weekly_estimate('20000000-0000-4000-8000-000000000001','2026-12-24',true,15,1,NULL); RAISE EXCEPTION 'stale pref accepted'; EXCEPTION WHEN SQLSTATE 'PGRST' THEN IF SQLERRM::jsonb->>'code'<>'40001' OR SQLERRM::jsonb->>'message'<>'weekly_preference_changed' THEN RAISE; END IF; END;
 IF (SELECT count(*) FROM sigub_job_facts WHERE job_id='20000000-0000-4000-8000-000000000001')<>1 THEN RAISE EXCEPTION 'partial commit'; END IF;
 got:=public.sigub_choose_weekly_estimate('20000000-0000-4000-8000-000000000001','2026-12-24',true,15,1,'off');
 IF got<>jsonb_build_object('weekly',2,'preference','on') THEN RAISE EXCEPTION 'ON failed'; END IF;
 BEGIN PERFORM public.sigub_choose_weekly_estimate('20000000-0000-4000-8000-000000000003','2026-12-24',true,15,0,NULL); RAISE EXCEPTION 'cross owner'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF (SELECT weekly_estimate_preference FROM jobs WHERE id='20000000-0000-4000-8000-000000000002') IS NOT NULL THEN RAISE EXCEPTION 'other job mutated'; END IF;
 BEGIN PERFORM public.sigub_choose_weekly_estimate('20000000-0000-4000-8000-000000000001','infinity',true,15,2,'on'); RAISE EXCEPTION 'infinite day accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.sigub_choose_weekly_estimate('20000000-0000-4000-8000-000000000001','2026-12-24',true,'NaN'::numeric,2,'on'); RAISE EXCEPTION 'NaN accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.sigub_choose_weekly_estimate('20000000-0000-4000-8000-000000000001','2026-12-24',true,15,2147483647,'on'); RAISE EXCEPTION 'overflow revision accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN UPDATE jobs SET weekly_estimate_preference='invalid'; RAISE EXCEPTION 'invalid allowed'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN UPDATE jobs SET weekly_estimate_preference='off',weekly_estimate_preference_since=NULL; RAISE EXCEPTION 'explicit choice without date'; EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN IF has_function_privilege('anon','public.sigub_choose_weekly_estimate(uuid,date,boolean,numeric,integer,text)','EXECUTE') OR has_function_privilege('service_role','public.sigub_choose_weekly_estimate(uuid,date,boolean,numeric,integer,text)','EXECUTE') THEN RAISE EXCEPTION 'disallowed execute'; END IF; IF (SELECT weekly_estimate_preference FROM jobs WHERE id='20000000-0000-4000-8000-000000000003') IS NOT NULL THEN RAISE EXCEPTION 'cross owner data changed'; END IF; END $$;
SELECT 'PASS legacy defaults preserved NULL, owner-only, OFF->ON, stale preference rollback, other job unchanged, constraint, anon denied' as result;

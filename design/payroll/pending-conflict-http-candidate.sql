-- Follow-up: return deliberate business conflicts as HTTP 409, preserve external 40001 error code.
-- Avoid misrepresenting stale client input as a genuine SQL serialization failure.
BEGIN;
SET LOCAL lock_timeout='4s'; SET LOCAL statement_timeout='30s';
CREATE OR REPLACE FUNCTION public.sigub_choose_weekly_estimate(p_job uuid,p_effective date,p_enabled boolean,p_min_hours numeric,p_expected integer,p_expected_preference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO pg_catalog AS $$
DECLARE receipt jsonb; choice text; affected integer;
BEGIN
 IF auth.uid() IS NULL OR p_job IS NULL OR p_effective IS NULL OR p_effective NOT BETWEEN date '1900-01-01' AND date '9999-12-31' OR p_enabled IS NULL OR p_expected IS NULL OR p_expected<0 OR p_expected>=2147483647 OR p_min_hours IS NULL OR p_min_hours::text IN ('NaN','Infinity','-Infinity') OR p_min_hours<=0 OR p_min_hours>168 OR (p_expected_preference IS NOT NULL AND p_expected_preference NOT IN ('on','off')) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_weekly_choice';
 END IF;
 choice:=CASE WHEN p_enabled THEN 'on' ELSE 'off' END;
 -- Existing RPC performs owner/active-job checks and takes its normal lock first.
 receipt:=public.sigub_append_job_facts(p_job,p_effective,jsonb_build_array(jsonb_build_object('kind','weekly','expected',p_expected,'value',jsonb_build_object('enabled',p_enabled,'minHours',CASE WHEN p_enabled THEN p_min_hours ELSE 15 END))));
 IF coalesce((receipt->>'weekly')::integer,-1)<>p_expected+1 THEN RAISE SQLSTATE 'PGRST' USING MESSAGE=jsonb_build_object('code','40001','message','weekly_receipt_changed','details',NULL,'hint',NULL)::text,DETAIL='{"status":409,"headers":{}}'; END IF;
 UPDATE public.jobs SET weekly_estimate_preference=choice,weekly_estimate_preference_since=p_effective,weekly_allowance_enabled=p_enabled,weekly_allowance_min_hours=CASE WHEN p_enabled THEN p_min_hours ELSE 15 END WHERE id=p_job AND user_id=auth.uid() AND NOT coalesce(is_deleted,false) AND weekly_estimate_preference IS NOT DISTINCT FROM p_expected_preference;
 GET DIAGNOSTICS affected=ROW_COUNT;
 IF affected<>1 THEN RAISE SQLSTATE 'PGRST' USING MESSAGE=jsonb_build_object('code','40001','message','weekly_preference_changed','details',NULL,'hint',NULL)::text,DETAIL='{"status":409,"headers":{}}'; END IF;
 RETURN receipt||jsonb_build_object('preference',choice);
END $$;
REVOKE ALL ON FUNCTION public.sigub_choose_weekly_estimate(uuid,date,boolean,numeric,integer,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.sigub_choose_weekly_estimate(uuid,date,boolean,numeric,integer,text) TO authenticated;
CREATE OR REPLACE FUNCTION sigub_private.sigub_review_pending(p_job uuid,p_start date,p_end date,p_choices jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE u uuid;r public.sigub_pending_work%ROWTYPE;rate public.hourly_rate_history%ROWTYPE;
 c jsonb;idv uuid;minutes integer;ded integer;cnt integer;fixed numeric;result jsonb:='[]';canonical jsonb:='[]';
BEGIN
 u:=sigub_private.sigub_lock_active_job(p_job);
 IF p_start IS NULL OR p_end IS NULL OR p_start NOT BETWEEN date '1900-01-01' AND date '9999-12-31' OR p_end NOT BETWEEN date '1900-01-01' AND date '9999-12-31' OR p_start>p_end OR coalesce(jsonb_typeof(p_choices),'')<>'array' OR pg_column_size(p_choices)>16384 OR octet_length(p_choices::text)>16384 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_review_scope'; END IF;
 IF p_end-p_start>366 OR jsonb_array_length(p_choices) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_selection'; END IF;
 -- Strict shape before UUID/numeric casts, no ignored client-supplied fields.
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_choices) x WHERE CASE WHEN jsonb_typeof(x)<>'object' THEN true ELSE
   coalesce(jsonb_typeof(x->'id'),'')<>'string'
   OR coalesce(x->>'id','')!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
   OR CASE WHEN x ? 'fixedAmount'
     THEN coalesce(jsonb_typeof(x->'fixedAmount'),'')<>'number' OR (x-'id'-'fixedAmount')<>'{}'::jsonb
     ELSE coalesce(jsonb_typeof(x->'minutes'),'')<>'number' OR (x-'id'-'minutes')<>'{}'::jsonb END END) THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_deduction_choice'; END IF;
 IF (SELECT count(DISTINCT (x->>'id')::uuid) FROM jsonb_array_elements(p_choices) x)<>jsonb_array_length(p_choices) THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='duplicate_selection'; END IF;
 FOR c IN SELECT x FROM jsonb_array_elements(p_choices) x ORDER BY (x->>'id')::uuid LOOP
  idv:=(c->>'id')::uuid;
  SELECT * INTO r FROM public.sigub_pending_work WHERE id=idv AND user_id=u AND job_id=p_job AND date BETWEEN p_start AND p_end;
  IF NOT FOUND THEN RAISE SQLSTATE 'PGRST' USING MESSAGE=jsonb_build_object('code','40001','message','pending_selection_changed','details',NULL,'hint',NULL)::text,DETAIL='{"status":409,"headers":{}}'; END IF;
  PERFORM sigub_private.sigub_check_pending_interval(u,p_job,r.id,r.date,r.start_time,r.end_time);
  minutes:=((extract(epoch from r.end_time-r.start_time)/60)::integer+1440)%1440;
  IF c ? 'fixedAmount' THEN
   fixed:=(c->>'fixedAmount')::numeric;
   IF fixed IS NULL OR fixed<=0 OR fixed>100000000 OR fixed<>trunc(fixed) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_fixed_amount'; END IF;
   canonical:=canonical||jsonb_build_array(jsonb_build_object('id',r.id,'fixedAmount',fixed));
   result:=result||jsonb_build_array(jsonb_build_object('id',r.id,'revision',r.revision,'date',r.date,'start',left(r.start_time::text,5),'end',left(r.end_time::text,5),'minutes',minutes,'gross',fixed,'wageType','daily'));
   CONTINUE;
  END IF;
  IF (c->>'minutes')::numeric<0 OR (c->>'minutes')::numeric>1439 OR (c->>'minutes')::numeric<>trunc((c->>'minutes')::numeric) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_deduction_choice'; END IF;
  ded:=(c->>'minutes')::integer;
  IF ded>=minutes THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='deduction_exceeds_work'; END IF;
  SELECT count(*) INTO cnt FROM public.hourly_rate_history h WHERE h.user_id=u AND h.job_id=p_job AND h.effective_date<=r.date AND (h.end_date IS NULL OR h.end_date>=r.date);
  IF cnt<>1 THEN RAISE SQLSTATE 'PGRST' USING MESSAGE=jsonb_build_object('code','40001','message','missing_or_conflicting_rate','details',NULL,'hint',NULL)::text,DETAIL='{"status":409,"headers":{}}'; END IF;
  SELECT * INTO rate FROM public.hourly_rate_history h WHERE h.user_id=u AND h.job_id=p_job AND h.effective_date<=r.date AND (h.end_date IS NULL OR h.end_date>=r.date);
  IF rate.hourly_rate IS NULL OR rate.hourly_rate::text IN ('NaN','Infinity','-Infinity') OR rate.hourly_rate<=0 OR rate.hourly_rate>100000000 OR rate.hourly_rate<>trunc(rate.hourly_rate) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_hourly_rate'; END IF;
  canonical:=canonical||jsonb_build_array(jsonb_build_object('id',r.id,'minutes',ded));
  result:=result||jsonb_build_array(jsonb_build_object('id',r.id,'revision',r.revision,'date',r.date,'start',left(r.start_time::text,5),'end',left(r.end_time::text,5),'minutes',minutes,'deduction',ded,'gross',round((minutes-ded)*rate.hourly_rate/60),'rate',jsonb_build_object('id',rate.id,'amount',rate.hourly_rate,'effective',rate.effective_date,'end',rate.end_date)));
 END LOOP;
 RETURN jsonb_build_object('job',p_job,'start',p_start,'end',p_end,'choices',canonical,'rows',result);
END $$;
CREATE OR REPLACE FUNCTION sigub_private.sigub_commit_pending(p_job uuid,p_confirmation uuid,p_review jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE u uuid;receipt sigub_private.sigub_pending_receipt%ROWTYPE;actual jsonb;r jsonb;v uuid;ids uuid[]:='{}';amount numeric;d integer;mins integer;
BEGIN
 u:=sigub_private.sigub_lock_active_job(p_job);
 IF p_confirmation IS NULL OR coalesce(jsonb_typeof(p_review),'')<>'object'
   OR pg_column_size(p_review)>131072 OR octet_length(p_review::text)>131072
   OR p_review->>'job' IS DISTINCT FROM p_job::text
   OR coalesce(p_review->>'start','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR coalesce(p_review->>'end','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR coalesce(jsonb_typeof(p_review->'choices'),'')<>'array'
   OR coalesce(jsonb_typeof(p_review->'rows'),'')<>'array'
   OR (CASE WHEN jsonb_typeof(p_review)='object' THEN (p_review-'job'-'start'-'end'-'choices'-'rows')<>'{}'::jsonb ELSE true END) THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_confirmation'; END IF;
 SELECT * INTO receipt FROM sigub_private.sigub_pending_receipt WHERE user_id=u AND confirmation_id=p_confirmation;
 IF FOUND THEN
   IF receipt.job_id IS DISTINCT FROM p_job OR receipt.review IS DISTINCT FROM p_review THEN RAISE SQLSTATE 'PGRST' USING MESSAGE=jsonb_build_object('code','40001','message','confirmation_replay_conflict','details',NULL,'hint',NULL)::text,DETAIL='{"status":409,"headers":{}}'; END IF;
   RETURN jsonb_build_object('finalIds',receipt.final_ids,'replay',true);
 END IF;
 actual:=sigub_private.sigub_review_pending(p_job,(p_review->>'start')::date,(p_review->>'end')::date,p_review->'choices');
 IF actual IS DISTINCT FROM p_review THEN RAISE SQLSTATE 'PGRST' USING MESSAGE=jsonb_build_object('code','40001','message','review_changed','details',NULL,'hint',NULL)::text,DETAIL='{"status":409,"headers":{}}'; END IF;
 FOR r IN SELECT x FROM jsonb_array_elements(actual->'rows') x LOOP
   v:=(r->>'id')::uuid;d:=(r->>'deduction')::int;mins:=(r->>'minutes')::int;amount:=(r->>'gross')::numeric;
   DELETE FROM public.sigub_pending_work WHERE id=v AND user_id=u AND job_id=p_job AND revision=(r->>'revision')::int;
   IF NOT FOUND THEN RAISE SQLSTATE 'PGRST' USING MESSAGE=jsonb_build_object('code','40001','message','pending_selection_changed','details',NULL,'hint',NULL)::text,DETAIL='{"status":409,"headers":{}}'; END IF;
   IF r->>'wageType'='daily' THEN
    INSERT INTO public.work_records(id,user_id,job_id,date,start_time,end_time,wage_type,daily_wage,meal_allowance,is_unexcused_absence,calculation_snapshot)
    VALUES(v,u,p_job,(r->>'date')::date,(r->>'start')::time,(r->>'end')::time,'daily',amount,0,false,
      jsonb_build_object('version',1,'basis_date',r->>'date','basis_job_id',p_job,'wage_type','daily','rate_history_id',NULL,'hourly_rate',NULL,'clock_minutes',mins,'estimated_break_minutes',0,'payable_minutes',NULL,'base_wage',amount,
       'policy',jsonb_build_object('break_time_enabled',false,'break_time_paid',false,'break_time_policies','[]'::jsonb),'break_basis','configured_policy_not_observed'));
    ids:=array_append(ids,v);
    CONTINUE;
   END IF;
   INSERT INTO public.work_records(id,user_id,job_id,date,start_time,end_time,wage_type,daily_wage,meal_allowance,is_unexcused_absence,calculation_snapshot)
   VALUES(v,u,p_job,(r->>'date')::date,(r->>'start')::time,(r->>'end')::time,'hourly',amount,0,false,
     jsonb_build_object('version',1,'basis_date',r->>'date','basis_job_id',p_job,'wage_type','hourly',
      'rate_history_id',r->'rate'->>'id','hourly_rate',r->'rate'->'amount','clock_minutes',mins,'estimated_break_minutes',d,'payable_minutes',mins-d,'base_wage',amount,
      'policy',jsonb_build_object('break_time_enabled',d>0,'break_time_paid',false,'break_time_policies',CASE WHEN d>0 THEN jsonb_build_array(jsonb_build_object('minHours',0,'maxHours',24,'breakMinutes',d)) ELSE '[]'::jsonb END),
      'break_basis','configured_policy_not_observed','confirmed_payroll_deduction',jsonb_build_object('version',1,'minutes',d,'source','user_confirmed_for_this_record')));
   ids:=array_append(ids,v);
 END LOOP;
 INSERT INTO sigub_private.sigub_pending_receipt(user_id,confirmation_id,job_id,review,final_ids) VALUES(u,p_confirmation,p_job,actual,ids);
 RETURN jsonb_build_object('finalIds',ids,'replay',false);
END $$;
-- CREATE OR REPLACE preserves existing authenticated activation grants; do not
-- reopen access for PUBLIC, anonymous roles or service_role.
REVOKE ALL ON FUNCTION sigub_private.sigub_review_pending(uuid,date,date,jsonb),sigub_private.sigub_commit_pending(uuid,uuid,jsonb),public.sigub_review_pending(uuid,date,date,jsonb),public.sigub_commit_pending(uuid,uuid,jsonb) FROM PUBLIC,anon,service_role;
COMMIT;

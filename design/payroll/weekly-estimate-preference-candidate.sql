-- Apply to an isolated test DB first. Existing rows remain NULL (unconfirmed).
-- No grants, policies, legacy boolean, or historic work record changes.
BEGIN;
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS weekly_estimate_preference text, ADD COLUMN IF NOT EXISTS weekly_estimate_preference_since date;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_weekly_estimate_preference_valid CHECK ((weekly_estimate_preference IS NULL OR (weekly_estimate_preference IN ('on','off') AND weekly_estimate_preference_since IS NOT NULL)) AND (weekly_estimate_preference_since IS NULL OR weekly_estimate_preference_since BETWEEN DATE '1900-01-01' AND DATE '9999-12-31')) NOT VALID;
ALTER TABLE public.jobs VALIDATE CONSTRAINT jobs_weekly_estimate_preference_valid;
COMMENT ON COLUMN public.jobs.weekly_estimate_preference IS 'Explicit optional ledger estimate preference only: NULL unconfirmed, on request estimate, off suppress estimate prompts; not a legal eligibility or payment determination.';
-- A wizard choice publishes both the date-scoped fact and the shared
-- per-job preference in a single transaction, using the existing fact CAS.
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
COMMIT;

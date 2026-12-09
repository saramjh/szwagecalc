-- R87 staged migration; apply only after live catalog/backup parity gate.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_constraint WHERE conrelid='public.badge_receipts'::regclass AND conname='badge_receipts_badge_id_check' AND contype='c') THEN RAISE EXCEPTION 'legacy badge constraint missing'; END IF;
END $$;
ALTER TABLE public.badge_receipts DROP CONSTRAINT badge_receipts_badge_id_check;
ALTER TABLE public.badge_receipts ADD CONSTRAINT badge_receipts_badge_id_check CHECK (badge_id=ANY(ARRAY['first','records-10','records-30','records-100','days-7','weeks-4','months-3','clock-10','report','analytics','rights','records-50','records-200','records-500','days-30','days-100','days-200','active-months-6','active-months-12','active-months-24','clock-30','clock-100','active-weeks-12','active-weeks-26','return-30','care-all']::text[]));
CREATE FUNCTION sigub_private.refresh_receipts_catalog(page_event text, expanded boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE owner_id uuid:=auth.uid(); today date:=(statement_timestamp() AT TIME ZONE 'Asia/Seoul')::date;
 n bigint; d bigint; w bigint; m bigint; c bigint; aw bigint; am bigint; gap boolean; care boolean; allowed text[]:=CASE WHEN expanded THEN ARRAY['first','records-10','records-30','records-100','days-7','weeks-4','months-3','clock-10','report','analytics','rights','records-50','records-200','records-500','days-30','days-100','days-200','active-months-6','active-months-12','active-months-24','clock-30','clock-100','active-weeks-12','active-weeks-26','return-30','care-all']::text[] ELSE ARRAY['first','records-10','records-30','records-100','days-7','weeks-4','months-3','clock-10','report','analytics','rights']::text[] END; inserted jsonb; receipts jsonb;
BEGIN
 IF owner_id IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=owner_id) THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 IF page_event IS NOT NULL AND page_event NOT IN ('report','analytics','rights') THEN RAISE EXCEPTION 'unknown page event' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,8739));
 -- All eligible owner records, no partial-history negatives. Explicit cap is only on returned progress.
 WITH eligible AS MATERIALIZED (
  SELECT r.date,r.start_time,r.end_time FROM public.work_records r
  WHERE r.user_id=owner_id AND r.date BETWEEN DATE '0100-01-01' AND today AND r.is_unexcused_absence IS NOT TRUE
 ), days AS (SELECT DISTINCT date FROM eligible),
 week_keys AS (SELECT DISTINCT (date_trunc('week',date::timestamp)::date-DATE '2000-01-03')/7 AS k FROM days),
 month_keys AS (SELECT DISTINCT (extract(year FROM date)::int*12+extract(month FROM date)::int) AS k FROM days),
 week_runs AS (SELECT count(*) AS size FROM (SELECT k-row_number() OVER(ORDER BY k) AS island FROM week_keys) x GROUP BY island),
 month_runs AS (SELECT count(*) AS size FROM (SELECT k-row_number() OVER(ORDER BY k) AS island FROM month_keys) x GROUP BY island),
 gaps AS (SELECT date-lag(date) OVER(ORDER BY date) AS delta FROM days)
 SELECT (SELECT count(*) FROM eligible),(SELECT count(*) FROM days),coalesce((SELECT max(size) FROM week_runs),0),coalesce((SELECT max(size) FROM month_runs),0),
 (SELECT count(*) FROM eligible WHERE start_time<time '24:00' AND end_time<time '24:00' AND start_time<>end_time),
 (SELECT count(*) FROM week_keys),(SELECT count(*) FROM month_keys),EXISTS(SELECT 1 FROM gaps WHERE delta>=31)
 INTO n,d,w,m,c,aw,am,gap;
 SELECT NOT EXISTS(SELECT 1 FROM unnest(ARRAY['report','analytics','rights']::text[]) AS need(id) WHERE need.id IS DISTINCT FROM page_event AND NOT EXISTS(SELECT 1 FROM public.badge_receipts r WHERE r.user_id=owner_id AND r.badge_id=need.id)) INTO care;
 WITH candidates(id,qualifies) AS (VALUES ('first',n>=1),('records-10',n>=10),('records-30',n>=30),('records-100',n>=100),('days-7',d>=7),('weeks-4',w>=4),('months-3',m>=3),('clock-10',c>=10),('report',page_event='report'),('analytics',page_event='analytics'),('rights',page_event='rights'),('records-50',n>=50),('records-200',n>=200),('records-500',n>=500),('days-30',d>=30),('days-100',d>=100),('days-200',d>=200),('active-months-6',am>=6),('active-months-12',am>=12),('active-months-24',am>=24),('clock-30',c>=30),('clock-100',c>=100),('active-weeks-12',aw>=12),('active-weeks-26',aw>=26),('return-30',gap),('care-all',care)),
 new_awards AS (INSERT INTO public.badge_receipts(user_id,badge_id) SELECT owner_id,id FROM candidates WHERE qualifies AND id=ANY(allowed) ORDER BY id ON CONFLICT(user_id,badge_id) DO NOTHING RETURNING badge_id)
 SELECT coalesce(jsonb_agg(badge_id ORDER BY badge_id),'[]'::jsonb) INTO inserted FROM new_awards;
 SELECT coalesce(jsonb_object_agg(badge_id,jsonb_build_object('first_verified_at',first_verified_at,'rule_version',rule_version)),'{}'::jsonb) INTO receipts FROM public.badge_receipts WHERE user_id=owner_id AND badge_id=ANY(allowed);
 RETURN jsonb_build_object('progress_capped',true,'metrics',CASE WHEN expanded THEN jsonb_build_object('records',least(n,500),'days',least(d,200),'weeks',least(w,4),'months',least(m,3),'clock',least(c,100),'active_weeks',least(aw,26),'active_months',least(am,24),'return_gap',gap::int,'care_all',care::int) ELSE jsonb_build_object('records',least(n,100),'days',least(d,7),'weeks',least(w,4),'months',least(m,3),'clock',least(c,10)) END,'earned',receipts,'new_awards',inserted);
END $$;
REVOKE ALL ON FUNCTION sigub_private.refresh_receipts_catalog(text,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION sigub_private.refresh_receipts_catalog(text,boolean) TO authenticated;
CREATE FUNCTION sigub_private.badge_preferences_catalog(action text, badge text, seen_ids text[], expanded boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE owner_id uuid:=auth.uid(); equipped text; unseen jsonb; earned jsonb; allowed text[]:=CASE WHEN expanded THEN ARRAY['first','records-10','records-30','records-100','days-7','weeks-4','months-3','clock-10','report','analytics','rights','records-50','records-200','records-500','days-30','days-100','days-200','active-months-6','active-months-12','active-months-24','clock-30','clock-100','active-weeks-12','active-weeks-26','return-30','care-all']::text[] ELSE ARRAY['first','records-10','records-30','records-100','days-7','weeks-4','months-3','clock-10','report','analytics','rights']::text[] END;
BEGIN
 IF owner_id IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=owner_id) THEN
  RAISE EXCEPTION 'authentication required' USING ERRCODE='42501';
 END IF;
 IF action IS NULL OR action NOT IN ('refresh','equip','ack') OR coalesce(cardinality(seen_ids),0)>cardinality(allowed)
  OR (action<>'equip' AND badge IS NOT NULL)
  OR (action<>'ack' AND coalesce(cardinality(seen_ids),0)>0)
 THEN RAISE EXCEPTION 'invalid badge action' USING ERRCODE='22023'; END IF;
 IF action='equip' THEN
  IF badge IS NOT NULL AND (NOT badge=ANY(allowed) OR NOT EXISTS(SELECT 1 FROM public.badge_receipts r WHERE r.user_id=owner_id AND r.badge_id=badge))
  THEN RAISE EXCEPTION 'badge not earned' USING ERRCODE='22023'; END IF;
  INSERT INTO public.badge_preferences(user_id,equipped_badge) VALUES(owner_id,badge)
  ON CONFLICT(user_id) DO UPDATE SET equipped_badge=excluded.equipped_badge;
 ELSIF action='ack' THEN
  UPDATE public.badge_receipts r SET seen_at=statement_timestamp()
   WHERE r.user_id=owner_id AND r.badge_id=ANY(seen_ids) AND r.badge_id=ANY(allowed) AND r.seen_at IS NULL;
 END IF;
 SELECT p.equipped_badge INTO equipped FROM public.badge_preferences p WHERE p.user_id=owner_id;
 IF NOT FOUND THEN
  SELECT r.badge_id INTO equipped FROM public.badge_receipts r WHERE r.user_id=owner_id AND r.badge_id=ANY(allowed)
   ORDER BY r.first_verified_at, array_position(allowed,r.badge_id) LIMIT 1;
 END IF;
 IF equipped IS NOT NULL AND NOT equipped=ANY(allowed) THEN equipped:=NULL; END IF;
 SELECT coalesce(jsonb_object_agg(r.badge_id,jsonb_build_object('first_verified_at',r.first_verified_at,'rule_version',r.rule_version)),'{}'::jsonb),
 coalesce(jsonb_agg(r.badge_id ORDER BY r.badge_id) FILTER(WHERE r.seen_at IS NULL),'[]'::jsonb)
 INTO earned,unseen FROM public.badge_receipts r WHERE r.user_id=owner_id AND r.badge_id=ANY(allowed);
 RETURN jsonb_build_object('earned',earned,'equipped',equipped,'unseen',unseen);
END $$;
REVOKE ALL ON FUNCTION sigub_private.badge_preferences_catalog(text,text,text[],boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION sigub_private.badge_preferences_catalog(text,text,text[],boolean) TO authenticated;

CREATE OR REPLACE FUNCTION sigub_private.refresh_receipts(page_event text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT sigub_private.refresh_receipts_catalog(page_event,false) $$;
CREATE OR REPLACE FUNCTION sigub_private.badge_preferences_state(action text,badge text,seen_ids text[]) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT sigub_private.badge_preferences_catalog(action,badge,seen_ids,false) $$;
CREATE FUNCTION public.sync_badge_state_v2(expected_user uuid,action text DEFAULT 'refresh',page_event text DEFAULT NULL,badge text DEFAULT NULL,seen_ids text[] DEFAULT ARRAY[]::text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb:='{}'::jsonb;
BEGIN
 IF expected_user IS NULL OR expected_user IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'identity changed' USING ERRCODE='42501'; END IF;
 IF action='refresh' THEN
  result:=sigub_private.refresh_receipts_catalog(page_event,true);
 ELSIF page_event IS NOT NULL THEN
  RAISE EXCEPTION 'page event requires refresh' USING ERRCODE='22023';
 END IF;
 RETURN result||sigub_private.badge_preferences_catalog(action,badge,seen_ids,true);
END $$;
REVOKE ALL ON FUNCTION public.sync_badge_state_v2(uuid,text,text,text,text[]) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.sync_badge_state_v2(uuid,text,text,text,text[]) TO authenticated;


DO $$ BEGIN
 IF has_function_privilege('anon','public.sync_badge_state_v2(uuid,text,text,text,text[])','EXECUTE') OR NOT has_function_privilege('authenticated','public.sync_badge_state_v2(uuid,text,text,text,text[])','EXECUTE') OR has_table_privilege('authenticated','public.badge_receipts','INSERT,UPDATE,DELETE') OR has_schema_privilege('anon','sigub_private','USAGE') THEN RAISE EXCEPTION 'badge grants invalid'; END IF;
END $$;
COMMIT;

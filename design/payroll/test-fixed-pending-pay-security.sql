-- Isolated PG rehearsal fixture only. Run after stage3 and both candidates.
BEGIN;
DO $$ BEGIN
 IF has_function_privilege('anon','public.sigub_review_pending(uuid,date,date,jsonb)','EXECUTE')
 OR has_function_privilege('anon','public.sigub_commit_pending(uuid,uuid,jsonb)','EXECUTE')
 OR has_function_privilege('service_role','sigub_private.sigub_review_pending(uuid,date,date,jsonb)','EXECUTE')
 OR has_function_privilege('service_role','public.sigub_commit_pending(uuid,uuid,jsonb)','EXECUTE')
 OR has_table_privilege('authenticated','sigub_private.sigub_pending_receipt','SELECT')
 OR has_table_privilege('authenticated','public.sigub_pending_work','INSERT')
 OR NOT has_function_privilege('authenticated','public.sigub_review_pending(uuid,date,date,jsonb)','EXECUTE')
 THEN RAISE EXCEPTION 'unexpected grant'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
DO $$
DECLARE job uuid:='20000000-0000-4000-8000-000000000003';
 other uuid:='20000000-0000-4000-8000-000000000001';
 pending uuid:='50000000-0000-4000-8000-000000000111';
 confirm uuid:='60000000-0000-4000-8000-000000000111';
 choices jsonb; bad jsonb; receipt jsonb; final jsonb;
BEGIN
 PERFORM public.sigub_save_pending(job,pending,'2026-12-24','09:00','13:00',0);
 choices:=jsonb_build_array(jsonb_build_object('id',pending,'fixedAmount',85000));
 -- Invalid scalar, malformed UUID, unexpected owner and arbitrary fields are all rejected before conversion.
 FOR bad IN SELECT x FROM jsonb_array_elements(jsonb_build_array(
   jsonb_build_array('scalar'),
   jsonb_build_array(1),
   jsonb_build_array(NULL),
   jsonb_build_array(jsonb_build_object('id',repeat('-',36),'fixedAmount',85000)),
   jsonb_build_array(jsonb_build_object('id',pending,'fixedAmount',85000,'user_id','10000000-0000-4000-8000-000000000001')),
   jsonb_build_array(jsonb_build_object('id',pending,'minutes',0,'ignored',true)),
   jsonb_build_array(jsonb_build_object('id',pending,'fixedAmount',85000,'oversized',repeat('a',20000))),
   jsonb_build_array(jsonb_build_object('id',pending,'fixedAmount','85000'))
 )) x LOOP
  BEGIN PERFORM public.sigub_review_pending(job,'2026-12-01','2026-12-31',bad); RAISE EXCEPTION 'invalid choice accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 BEGIN PERFORM public.sigub_review_pending(job,'-infinity','infinity',choices); RAISE EXCEPTION 'infinite date accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.sigub_review_pending(job,'2026-01-01','2027-12-31',choices); RAISE EXCEPTION 'oversized period accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.sigub_review_pending(other,'2026-12-01','2026-12-31',choices); RAISE EXCEPTION 'foreign job accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 receipt:=public.sigub_review_pending(job,'2026-12-01','2026-12-31',choices);
 FOR bad IN SELECT x FROM jsonb_array_elements(jsonb_build_array(
  receipt||jsonb_build_object('user_id','10000000-0000-4000-8000-000000000001'),
  receipt||jsonb_build_object('huge',repeat('z',150000)),
  receipt||jsonb_build_object('start','infinity'),
  receipt||jsonb_build_object('rows',NULL),
  jsonb_build_array(receipt)
 )) x LOOP
  BEGIN PERFORM public.sigub_commit_pending(job,confirm,bad); RAISE EXCEPTION 'malformed commit accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 BEGIN PERFORM public.sigub_commit_pending(job,confirm,jsonb_set(receipt,'{rows,0,gross}','1')); RAISE EXCEPTION 'tampered amount accepted'; EXCEPTION WHEN SQLSTATE 'PGRST' THEN IF SQLERRM::jsonb->>'code'<>'40001' OR SQLERRM::jsonb->>'message'<>'review_changed' THEN RAISE; END IF; END;
 IF (SELECT count(*) FROM public.sigub_pending_work WHERE id=pending)<>1 OR EXISTS(SELECT 1 FROM public.work_records WHERE id=pending) THEN RAISE EXCEPTION 'invalid input mutated data'; END IF;
 final:=public.sigub_commit_pending(job,confirm,receipt);
 IF final<>jsonb_build_object('finalIds',jsonb_build_array(pending),'replay',false) OR (SELECT daily_wage FROM public.work_records WHERE id=pending)<>85000 THEN RAISE EXCEPTION 'fixed commit failed'; END IF;
 IF public.sigub_commit_pending(job,confirm,receipt)<>jsonb_build_object('finalIds',jsonb_build_array(pending),'replay',true) THEN RAISE EXCEPTION 'replay failed'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS fixed security: exact grants, malformed selections, oversized payload/date, owner denial, tampered receipt, rollback preservation and genuine replay' AS result;

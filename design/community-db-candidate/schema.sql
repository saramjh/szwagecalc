-- Local candidate only. No production migration or public launch authorization.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
-- Article IDs are seeded from the editorial corpus; update via a reviewed migration.
CREATE TABLE sigub_private.community_articles(id text PRIMARY KEY CHECK(id ~ '^[a-z0-9-]{1,80}$'));
INSERT INTO sigub_private.community_articles(id) VALUES
 ('rest-time-001'),
 ('contract'),
 ('insurance'),
 ('withholding'),
 ('worker'),
 ('statement'),
 ('weekly-holiday'),
 ('small-workplace'),
 ('overtime'),
 ('night-work'),
 ('wage-arrears'),
 ('final-pay'),
 ('severance'),
 ('annual-leave'),
 ('dismissal-notice'),
 ('penalty-contract'),
 ('minimum-wage'),
 ('unfair-dismissal'),
 ('industrial-injury'),
 ('unemployment'),
 ('shutdown-pay'),
 ('wage-limitation'),
 ('dismissal-written'),
 ('young-worker-hours'),
 ('young-worker-contract'),
 ('workplace-bullying'),
 ('sexual-harassment'),
 ('part-time-extra'),
 ('fixed-term-renewal'),
 ('nonregular-discrimination'),
 ('maternity-leave'),
 ('forced-labor'),
 ('waiting-bus'),
 ('dismissal-email'),
 ('probation-rejection'),
 ('platform-driver'),
 ('renewal-expectation'),
 ('ordinary-wage-bonus'),
 ('restaurant-false-freelance'),
 ('call-center-training'),
 ('metal-unused-leave'),
 ('packing-weekly-holiday'),
 ('shipbuilding-premium'),
 ('bakery-split-workplace'),
 ('logistics-direct-employment'),
 ('weekly-overtime-cap'),
 ('monthly-overtime-offset'),
 ('leave-work-despite-notice'),
 ('contract-salary-reduction'),
 ('guard-actual-rest'),
 ('inclusive-wage-shortfall'),
 ('wage-offset-consent'),
 ('standby-shutdown-pay'),
 ('harassment-complaint-retaliation'),
 ('cafe-early-quit-deduction'),
 ('lecture-extra-agreed-hours'),
 ('severance-in-monthly-wage'),
 ('dismissal-remedy-contract-expiry'),
 ('benefit-work-report'),
 ('employment-insurance-start-date'),
 ('company-dinner-injury'),
 ('commute-personal-fitness-detour'),
 ('fixed-ot-time-records'),
 ('forced-apology-workplace'),
 ('bank-preopening-overtime'),
 ('split-business-integrated-payroll'),
 ('franchise-changing-shifts'),
 ('pregnancy-overtime-ban'),
 ('compensatory-leave-shortfall'),
 ('flight-briefing-worktime'),
 ('harassment-no-investigation'),
 ('fixed-term-benefit-exclusion'),
 ('discrimination-after-expiry'),
 ('taxi-production-pay-minimum'),
 ('parental-leave-return-role'),
 ('work-rule-collective-consent'),
 ('minimum-wage-invalid-hours'),
 ('annual-allowance-inclusive-daily'),
 ('monitoring-work-approval'),
 ('lodging-dinner-after-work'),
 ('approved-dinner-injury-recognized'),
  ('partial-severance-settlement'),
  ('settlement-unvested-leave'),
  ('settlement-retroactive-raise'),
  ('business-transfer-dismissed-worker'),
  ('fixed-term-artificial-rehire'),
  ('restructuring-unfair-selection'),
  ('performance-dismissal-procedure'),
  ('reassignment-business-need'),
 ('minimum-comparison-wage'),
 ('gosiwon-hours-evidence'),
 ('broadcast-outsourced-crew'),
 ('temporary-regular-service'),
 ('seasonal-service-gap'),
 ('harassment-civil-damages'),
 ('lunch-return-industrial-injury'),
 ('restaurant-coerced-resignation'),
 ('wage-estoppel-limitation'),
 ('profit-sharing-average-wage'),
 ('hiring-insurance-cancellation'),
 ('resignation-genuine-intent'),
 ('retirement-payment-dismissal-challenge'),
 ('debt-collector-work-change'),
 ('caddie-labor-law-scope'),
 ('study-tutor-commission'),
 ('noncompete-restrictions'),
 ('bus-ordinary-wage-days'),
 ('bonus-retirement-condition'),
 ('broadcast-daily-work-gap'),
 ('lunch-private-errand-injury'),
 ('dental-penalty-recovery'),
 ('foreign-worker-nationality-discrimination'),
 ('anonymous-current-worker-report'),
 ('hospital-recurrent-wage-arrears'),
 ('wage-advance-not-employer-release'),
 ('construction-wage-diversion'),
 ('seasonal-broker-deduction'),
 ('contractual-holiday-premium'),
 ('wage-conditions-comparison'),
 ('overpaid-wage-offset'),
 ('retirement-pension-seizure'),
 ('annual-leave-minimum-wage-time'),
 ('age-peak-wage-discrimination'),
 ('lawful-strike-annual-leave'),
 ('meal-in-kind-average-wage'),
 ('harassment-confidential-investigation'),
 ('construction-direct-wage-inspection'),
 ('late-wage-interest'),
 ('public-holiday-substitution'),
 ('emergency-wage-payment'),
 ('employment-certificate'),
 ('employment-interference'),
 ('work-rules-access'),
 ('flexible-working-agreement'),
 ('outside-work-deemed-hours'),
 ('imminent-danger-stop-work'),
 ('customer-abuse-protection'),
 ('occupational-safety-training'),
 ('injury-claim-without-employer'),
 ('injury-temporary-disability'),
 ('injury-permanent-disability'),
 ('injury-review-appeal'),
 ('parental-leave-eligibility'),
 ('childcare-shorter-hours'),
 ('spouse-birth-leave'),
 ('fertility-treatment-leave'),
 ('family-care-leave'),
 ('pregnancy-shorter-hours'),
 ('prenatal-examination-time'),
 ('nursing-time');
CREATE TABLE sigub_private.community_threads(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 article_id text UNIQUE REFERENCES sigub_private.community_articles(id),
 related_article_id text REFERENCES sigub_private.community_articles(id),
 CHECK(article_id IS NULL OR related_article_id IS NULL),
 next_alias integer NOT NULL DEFAULT 1 CHECK(next_alias>0)
);
CREATE TABLE sigub_private.community_members(
 thread_id uuid NOT NULL REFERENCES sigub_private.community_threads(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 alias_no integer NOT NULL CHECK(alias_no>0),
 PRIMARY KEY(thread_id,owner_id), UNIQUE(thread_id,alias_no)
);
CREATE TABLE sigub_private.community_posts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 thread_id uuid NOT NULL,
 owner_id uuid NOT NULL,
 request_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('question','answer','comment')),
 title text NOT NULL DEFAULT '' CHECK(char_length(title)<=100),
 topic text NOT NULL DEFAULT '',
 body text NOT NULL CHECK(char_length(body)<=3000),
 status text NOT NULL DEFAULT 'visible' CHECK(status IN ('pending','visible','hidden','deleted')),
 review_revision integer NOT NULL DEFAULT 0 CHECK(review_revision>=0),
 appeal_pending boolean NOT NULL DEFAULT false,
 appeal_used boolean NOT NULL DEFAULT false,
 hidden_reason text CHECK(hidden_reason IN ('privacy','abuse','spam','other')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(thread_id,owner_id) REFERENCES sigub_private.community_members(thread_id,owner_id) ON DELETE CASCADE,
 UNIQUE(owner_id,request_id)
);
CREATE UNIQUE INDEX community_one_question ON sigub_private.community_posts(thread_id) WHERE kind='question';
CREATE INDEX community_posts_thread ON sigub_private.community_posts(thread_id,created_at,id);
CREATE INDEX community_posts_review ON sigub_private.community_posts(status,created_at,id);
-- Reply activity is private to the question owner; never a global author feed.
CREATE TABLE sigub_private.community_activity(
 recipient uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 target_post_id uuid NOT NULL REFERENCES sigub_private.community_posts(id) ON DELETE CASCADE,
 thread_id uuid NOT NULL REFERENCES sigub_private.community_threads(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 read_at timestamptz,
 PRIMARY KEY(recipient,target_post_id)
);
CREATE INDEX community_activity_unread ON sigub_private.community_activity(recipient,created_at DESC) WHERE read_at IS NULL;
CREATE INDEX community_activity_thread ON sigub_private.community_activity(recipient,thread_id);
CREATE TABLE sigub_private.community_reports(
 post_id uuid NOT NULL REFERENCES sigub_private.community_posts(id) ON DELETE CASCADE,
 reporter uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK(reason IN ('privacy','abuse','spam','other')),
 created_at timestamptz NOT NULL DEFAULT now(),
 resolved boolean NOT NULL DEFAULT false,
 PRIMARY KEY(post_id,reporter)
);
CREATE TABLE sigub_private.community_events(
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('post','report')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX community_events_owner ON sigub_private.community_events(owner_id,kind,created_at);
CREATE INDEX community_events_age ON sigub_private.community_events(created_at);
CREATE TABLE sigub_private.community_moderators(
 owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE sigub_private.community_moderation_log(
 post_id uuid NOT NULL REFERENCES sigub_private.community_posts(id) ON DELETE CASCADE,
 moderator uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 decision text NOT NULL CHECK(decision IN ('visible','hidden')),
 reason text NOT NULL CHECK(reason IN ('reviewed','privacy','abuse','spam','other')),
 created_at timestamptz NOT NULL DEFAULT now()
);
-- Explicitly no API table grants; private schema is not exposed via PostgREST.
DO $acl$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['community_articles','community_threads','community_members','community_posts','community_activity','community_reports','community_events','community_moderators','community_moderation_log'] LOOP
  EXECUTE format('ALTER TABLE sigub_private.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE sigub_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
 END LOOP;
END $acl$;

-- Only a still-visible reply to a still-visible own question can be returned.
CREATE FUNCTION sigub_private.community_visible_activity(p_recipient uuid)
RETURNS TABLE(target_post_id uuid,thread_id uuid,created_at timestamptz,read_at timestamptz,title text,excerpt text)
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT a.target_post_id,a.thread_id,a.created_at,a.read_at,q.title,left(p.body,120)
 FROM sigub_private.community_activity a
 JOIN sigub_private.community_posts p ON p.id=a.target_post_id AND p.thread_id=a.thread_id AND p.kind='answer' AND p.status='visible'
 JOIN sigub_private.community_posts q ON q.thread_id=a.thread_id AND q.kind='question' AND q.status='visible' AND q.owner_id=a.recipient
 WHERE a.recipient=p_recipient AND p.owner_id<>p_recipient
$$;
REVOKE ALL ON FUNCTION sigub_private.community_visible_activity(uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Explicit projection only: never serialize table rows or private identity keys.
CREATE FUNCTION sigub_private.community_project(p_id uuid,p_viewer uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',p.id,'thread_id',p.thread_id,'kind',p.kind,'title',p.title,'topic',p.topic,
 'body',p.body,'status',p.status,'alias_no',m.alias_no,'is_mine',p.owner_id=p_viewer,
 'is_author',EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=p.thread_id AND q.kind='question' AND q.owner_id=p.owner_id),
 'review_revision',p.review_revision,
 'hidden_reason',CASE WHEN p.owner_id=p_viewer THEN p.hidden_reason ELSE NULL END,
 'appeal_pending',CASE WHEN p.owner_id=p_viewer THEN p.appeal_pending ELSE false END,
 'appeal_used',CASE WHEN p.owner_id=p_viewer THEN p.appeal_used ELSE false END,
 'date',to_char(p.created_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),
 'article_id',coalesce(t.article_id,t.related_article_id),
 'answer_count',(SELECT count(*) FROM sigub_private.community_posts a WHERE a.thread_id=p.thread_id AND a.kind='answer' AND a.status='visible'),
 'unread_count',CASE WHEN p.kind='question' AND p.owner_id=p_viewer THEN (SELECT count(*) FROM sigub_private.community_visible_activity(p_viewer) a WHERE a.thread_id=p.thread_id AND a.read_at IS NULL) ELSE 0 END,
 'is_unread',EXISTS(SELECT 1 FROM sigub_private.community_visible_activity(p_viewer) a WHERE a.target_post_id=p.id AND a.read_at IS NULL))
 FROM sigub_private.community_posts p
 JOIN sigub_private.community_members m USING(thread_id,owner_id)
 JOIN sigub_private.community_threads t ON t.id=p.thread_id
 WHERE p.id=p_id
$$;
REVOKE ALL ON FUNCTION sigub_private.community_project(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION sigub_private.community_dispatch(expected_user uuid,action text,args jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 u uuid:=auth.uid(); tid uuid; pid uuid; req uuid; article text; kind text; title text; topic text; body text;
 a integer; n integer; offset_n integer; status_new text; reason text; entry sigub_private.community_posts%ROWTYPE;
 result jsonb; normalized text; is_mod boolean; query_text text; topic_filter text;
BEGIN
 IF u IS NULL OR u IS DISTINCT FROM expected_user OR NOT EXISTS(SELECT 1 FROM auth.users x WHERE x.id=u) THEN
  RAISE EXCEPTION 'not authorized' USING ERRCODE='42501';
 END IF;
 IF jsonb_typeof(args) IS DISTINCT FROM 'object' OR octet_length(args::text)>16000 THEN
  RAISE EXCEPTION 'invalid request' USING ERRCODE='22023';
 END IF;
 is_mod:=EXISTS(SELECT 1 FROM sigub_private.community_moderators m WHERE m.owner_id=u);
 IF action='capabilities' THEN RETURN jsonb_build_object('moderator',is_mod,'posting_open',true); END IF;
 IF action='activity_count' THEN
  RETURN jsonb_build_object('count',(SELECT count(*) FROM sigub_private.community_visible_activity(u) a WHERE a.read_at IS NULL));
 ELSIF action='activity' THEN
  offset_n:=coalesce((args->>'offset')::integer,0);
  IF offset_n NOT BETWEEN 0 AND 5000 THEN RAISE EXCEPTION 'invalid page' USING ERRCODE='22023'; END IF;
  WITH unread AS (SELECT a.*,count(*) OVER(PARTITION BY a.thread_id) AS unread_count,
      row_number() OVER(PARTITION BY a.thread_id ORDER BY a.created_at DESC,a.target_post_id DESC) AS rn
      FROM sigub_private.community_visible_activity(u) a WHERE a.read_at IS NULL),
   page AS (SELECT * FROM unread WHERE rn=1 ORDER BY created_at DESC,target_post_id DESC LIMIT 30 OFFSET offset_n)
  SELECT coalesce(jsonb_agg(jsonb_build_object('thread_id',p.thread_id,'target_post_id',p.target_post_id,'title',p.title,'excerpt',p.excerpt,'unread_count',p.unread_count,'date',to_char(p.created_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD HH24:MI')) ORDER BY p.created_at DESC,p.target_post_id DESC),'[]'::jsonb) INTO result FROM page p;
  RETURN jsonb_build_object('entries',result,'offset',offset_n,'limit',30);
 ELSIF action='activity_target' THEN
  pid:=(args->>'post_id')::uuid;tid:=(args->>'thread_id')::uuid;
  SELECT jsonb_agg(sigub_private.community_project(p.id,u) ORDER BY CASE WHEN p.kind='question' THEN 0 ELSE 1 END)
   INTO result FROM sigub_private.community_posts p
   WHERE p.thread_id=tid AND p.status='visible'
   AND (p.id=pid OR (p.kind='question' AND p.owner_id=u))
   AND EXISTS(SELECT 1 FROM sigub_private.community_visible_activity(u) a WHERE a.target_post_id=pid AND a.thread_id=tid);
  IF jsonb_array_length(coalesce(result,'[]'::jsonb))<>2 THEN
   RAISE EXCEPTION 'not found' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object('entries',result,'offset',0,'limit',30);
 ELSIF action='activity_read' THEN
  pid:=(args->>'post_id')::uuid;
  -- Idempotent, per-target acknowledgement; no blanket clearing or foreign writes.
  UPDATE sigub_private.community_activity a SET read_at=coalesce(a.read_at,clock_timestamp())
   WHERE a.recipient=u AND a.target_post_id=pid AND EXISTS(SELECT 1 FROM sigub_private.community_visible_activity(u) v WHERE v.target_post_id=pid);
  IF NOT FOUND THEN RAISE EXCEPTION 'not found' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('read',true);
 END IF;
 IF action IN ('list','detail','article','mine','queue') THEN
  offset_n:=coalesce((args->>'offset')::integer,0);
  IF offset_n NOT BETWEEN 0 AND 5000 THEN RAISE EXCEPTION 'invalid page' USING ERRCODE='22023'; END IF;
  IF action='list' THEN
   query_text:=btrim(coalesce(args->>'query','')); topic_filter:=coalesce(args->>'topic','전체');
   IF char_length(query_text)>150 OR topic_filter NOT IN ('전체','근로계약','임금·수당','근무시간·휴게','사회보험','세금','근로자성','기타') THEN RAISE EXCEPTION 'invalid search' USING ERRCODE='22023'; END IF;
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at DESC,x.id DESC),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE p.kind='question' AND (p.status='visible' OR (p.owner_id=u AND p.status IN ('pending','hidden')))
    AND (topic_filter='전체' OR p.topic=topic_filter)
    AND (query_text='' OR strpos(lower(p.title||' '||p.body||' '||p.topic),lower(query_text))>0)
    ORDER BY p.created_at DESC,p.id DESC LIMIT 30 OFFSET offset_n
   ) x;
  ELSIF action='mine' THEN
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at DESC,x.id DESC),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE p.owner_id=u AND p.status<>'deleted'
    ORDER BY p.created_at DESC,p.id DESC LIMIT 30 OFFSET offset_n
   ) x;
  ELSIF action='queue' THEN
   IF NOT is_mod THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at,x.id),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u)||jsonb_build_object('report_count',(SELECT count(*) FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved),
     'appeal_pending',p.appeal_pending,'appeal_used',p.appeal_used,'hidden_reason',p.hidden_reason,
     'report_reasons',coalesce((SELECT jsonb_object_agg(rr.reason,rr.count) FROM (SELECT r.reason,count(*) FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved GROUP BY r.reason) rr),'{}'::jsonb)) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE (p.status='pending' OR (p.status='hidden' AND p.appeal_pending) OR (p.status='visible' AND EXISTS(SELECT 1 FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved)))
     AND (p.kind<>'answer' OR EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=p.thread_id AND q.kind='question' AND q.status='visible'))
    ORDER BY p.created_at,p.id LIMIT 30 OFFSET offset_n
   ) x;
  ELSE
   IF action='detail' THEN
    tid:=(args->>'thread_id')::uuid;
    IF NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND (q.status='visible' OR (q.owner_id=u AND q.status IN ('pending','hidden')))) THEN
     RAISE EXCEPTION 'not found' USING ERRCODE='42501';
    END IF;
   ELSE
    article:=args->>'article_id';
    SELECT t.id INTO tid FROM sigub_private.community_threads t WHERE t.article_id=article;
   END IF;
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at,x.id),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE p.thread_id=tid AND (p.status='visible' OR (p.owner_id=u AND p.status IN ('pending','hidden')))
    ORDER BY p.created_at,p.id LIMIT 30 OFFSET offset_n
   ) x;
  END IF;
  RETURN jsonb_build_object('entries',result,'offset',offset_n,'limit',30);
 END IF;

 -- Same-account writes are serialized; submission replay cannot consume duplicate quota.
 PERFORM pg_advisory_xact_lock(hashtextextended('sigub-community:user:'||u::text,0));
 IF action='post' THEN
  kind:=args->>'kind'; req:=(args->>'request_id')::uuid;
  title:=btrim(coalesce(args->>'title','')); topic:=coalesce(args->>'topic',''); body:=btrim(coalesce(args->>'body',''));
  article:=nullif(args->>'article_id',''); tid:=(args->>'thread_id')::uuid;
  IF req IS NULL OR kind IS NULL OR kind NOT IN ('question','answer','comment') OR args->'confirmed' IS DISTINCT FROM 'true'::jsonb
   OR char_length(body) NOT BETWEEN 1 AND 3000 OR body !~ '[^[:space:]]' OR char_length(title)>100
   OR (kind='question' AND (char_length(title)<1 OR title !~ '[^[:space:]]' OR topic NOT IN ('근로계약','임금·수당','근무시간·휴게','사회보험','세금','근로자성','기타')))
   OR (kind<>'question' AND (title<>'' OR topic<>''))
   OR (kind='question' AND tid IS NOT NULL) OR (kind='answer' AND (tid IS NULL OR article IS NOT NULL))
   OR (kind='comment' AND (article IS NULL OR tid IS NOT NULL))
  THEN RAISE EXCEPTION 'invalid post' USING ERRCODE='22023'; END IF;
  normalized:=normalize(title||' '||body,NFKC);
  IF normalized ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
   OR normalized ~ '(^|[^0-9])(\+82[[:space:]-]?)?0?1[016789][[:space:]-]?[0-9]{3,4}[[:space:]-]?[0-9]{4}([^0-9]|$)'
   OR normalized ~ '(^|[^0-9])[0-9]{6}[[:space:]-]?[1-8][0-9]{6}([^0-9]|$)'
  THEN RAISE EXCEPTION 'remove identifying information' USING ERRCODE='22023'; END IF;
  SELECT * INTO entry FROM sigub_private.community_posts p WHERE p.owner_id=u AND p.request_id=req;
  IF FOUND THEN
   IF entry.kind IS DISTINCT FROM kind OR entry.title IS DISTINCT FROM title OR entry.body IS DISTINCT FROM body OR entry.topic IS DISTINCT FROM topic
    OR (kind='answer' AND entry.thread_id IS DISTINCT FROM tid)
    OR (kind IN ('question','comment') AND (SELECT coalesce(t.article_id,t.related_article_id) FROM sigub_private.community_threads t WHERE t.id=entry.thread_id) IS DISTINCT FROM article)
   THEN RAISE EXCEPTION 'request id already used' USING ERRCODE='22023'; END IF;
   RETURN jsonb_build_object('entry',sigub_private.community_project(entry.id,u));
  END IF;
  IF (SELECT count(*) FROM sigub_private.community_events e WHERE e.owner_id=u AND e.kind='post' AND e.created_at>now()-interval '1 hour')>=8
   OR (SELECT count(*) FROM sigub_private.community_events e WHERE e.owner_id=u AND e.kind='post' AND e.created_at>now()-interval '1 day')>=30
  THEN RAISE EXCEPTION 'posting limit reached' USING ERRCODE='22023'; END IF;
  IF kind='question' THEN
   IF article IS NOT NULL AND NOT EXISTS(SELECT 1 FROM sigub_private.community_articles a WHERE a.id=article) THEN
    RAISE EXCEPTION 'invalid article' USING ERRCODE='22023';
   END IF;
   -- Linked question is independent from the article discussion.
   INSERT INTO sigub_private.community_threads(related_article_id) VALUES(article) RETURNING id INTO tid;
  ELSIF kind='comment' THEN
   INSERT INTO sigub_private.community_threads(article_id) VALUES(article) ON CONFLICT(article_id) DO NOTHING;
   SELECT t.id INTO tid FROM sigub_private.community_threads t WHERE t.article_id=article;
  END IF;
  -- Serialize alias allocation and root visibility decisions per thread.
  PERFORM 1 FROM sigub_private.community_threads t WHERE t.id=tid FOR UPDATE;
  IF NOT FOUND OR (kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible')) THEN
   RAISE EXCEPTION 'not found' USING ERRCODE='42501';
  END IF;
  SELECT m.alias_no INTO a FROM sigub_private.community_members m WHERE m.thread_id=tid AND m.owner_id=u;
  IF NOT FOUND THEN
   UPDATE sigub_private.community_threads t SET next_alias=t.next_alias+1 WHERE t.id=tid RETURNING t.next_alias-1 INTO a;
   INSERT INTO sigub_private.community_members(thread_id,owner_id,alias_no) VALUES(tid,u,a);
  END IF;
  INSERT INTO sigub_private.community_posts(thread_id,owner_id,request_id,kind,title,topic,body,status)
   VALUES(tid,u,req,kind,title,topic,body,'visible') RETURNING id INTO pid;
  INSERT INTO sigub_private.community_events(owner_id,kind) VALUES(u,'post');
  IF kind='answer' THEN
   INSERT INTO sigub_private.community_activity(recipient,target_post_id,thread_id)
   SELECT q.owner_id,pid,tid FROM sigub_private.community_posts q
    WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible' AND q.owner_id<>u
   ON CONFLICT(recipient,target_post_id) DO NOTHING;
  END IF;
  RETURN jsonb_build_object('entry',sigub_private.community_project(pid,u));
 END IF;

 pid:=(args->>'post_id')::uuid;
 SELECT p.thread_id INTO tid FROM sigub_private.community_posts p WHERE p.id=pid;
 IF tid IS NULL THEN RAISE EXCEPTION 'not found' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM sigub_private.community_threads t WHERE t.id=tid FOR UPDATE;
 SELECT * INTO entry FROM sigub_private.community_posts p WHERE p.id=pid;
 IF NOT FOUND THEN RAISE EXCEPTION 'not found' USING ERRCODE='42501'; END IF;
 IF action='delete' THEN
  IF entry.owner_id<>u THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  UPDATE sigub_private.community_posts p SET status='deleted',title='',body='',topic='',appeal_pending=false,hidden_reason=NULL WHERE p.id=pid;
  UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=pid;
  RETURN jsonb_build_object('deleted',true);
 ELSIF action='appeal' THEN
  IF entry.owner_id<>u OR entry.status<>'hidden'
   OR (args->>'review_revision')::integer IS DISTINCT FROM entry.review_revision
  THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  IF entry.appeal_pending THEN RETURN jsonb_build_object('appealed',true); END IF;
  IF entry.appeal_used OR (entry.kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible'))
  THEN RAISE EXCEPTION 'appeal unavailable' USING ERRCODE='22023'; END IF;
  UPDATE sigub_private.community_posts p SET appeal_pending=true,appeal_used=true WHERE p.id=pid;
  RETURN jsonb_build_object('appealed',true);
 ELSIF action='report' THEN
  reason:=args->>'reason';
  IF entry.status<>'visible' OR entry.owner_id=u OR reason IS NULL OR reason NOT IN ('privacy','abuse','spam','other')
   OR (entry.kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible'))
  THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  IF EXISTS(SELECT 1 FROM sigub_private.community_reports r WHERE r.post_id=pid AND r.reporter=u) THEN RETURN jsonb_build_object('reported',true); END IF;
  IF (SELECT count(*) FROM sigub_private.community_events e WHERE e.owner_id=u AND e.kind='report' AND e.created_at>now()-interval '1 day')>=10
  THEN RAISE EXCEPTION 'report limit reached' USING ERRCODE='22023'; END IF;
  INSERT INTO sigub_private.community_reports(post_id,reporter,reason) VALUES(pid,u,reason);
  -- Invalidate a moderator's stale review snapshot whenever a new report arrives.
  UPDATE sigub_private.community_posts p SET review_revision=p.review_revision+1 WHERE p.id=pid;
  INSERT INTO sigub_private.community_events(owner_id,kind) VALUES(u,'report');
  RETURN jsonb_build_object('reported',true);
 ELSIF action='moderate' THEN
  status_new:=args->>'status';reason:=args->>'reason';
  IF NOT is_mod OR entry.owner_id=u OR entry.status='deleted'
   OR (args->>'review_revision')::integer IS DISTINCT FROM entry.review_revision
   OR NOT (entry.status='pending' OR (entry.status='hidden' AND entry.appeal_pending)
      OR (entry.status='visible' AND EXISTS(SELECT 1 FROM sigub_private.community_reports r WHERE r.post_id=pid AND NOT r.resolved))) OR status_new IS NULL OR status_new NOT IN ('visible','hidden')
   OR reason IS NULL OR reason NOT IN ('reviewed','privacy','abuse','spam','other')
   OR (status_new='visible' AND reason<>'reviewed')
   OR (status_new='hidden' AND reason='reviewed')
   OR (status_new='visible' AND entry.kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible'))
  THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  UPDATE sigub_private.community_posts p SET status=status_new,
   review_revision=p.review_revision+1,appeal_pending=false,
   appeal_used=CASE WHEN status_new='visible' OR entry.status<>'hidden' THEN false ELSE p.appeal_used END,
   hidden_reason=CASE WHEN status_new='hidden' THEN reason ELSE NULL END
   WHERE p.id=pid;
  UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=pid;
  INSERT INTO sigub_private.community_moderation_log(post_id,moderator,decision,reason) VALUES(pid,u,status_new,reason);
  IF status_new='visible' AND entry.kind='answer' AND entry.status<>'visible' THEN
   INSERT INTO sigub_private.community_activity(recipient,target_post_id,thread_id)
   SELECT q.owner_id,pid,tid FROM sigub_private.community_posts q
    WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible' AND q.owner_id<>entry.owner_id
   ON CONFLICT(recipient,target_post_id) DO NOTHING;
  END IF;
  RETURN jsonb_build_object('moderated',true);
 ELSE RAISE EXCEPTION 'invalid action' USING ERRCODE='22023';
 END IF;
END $$;
REVOKE ALL ON FUNCTION sigub_private.community_dispatch(uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION sigub_private.community_dispatch(uuid,text,jsonb) TO authenticated;
-- Owner-run bounded maintenance for expired rate-limit events only.
-- No autonomous scheduling, no content/audit/identity deletion. Candidate policy.
CREATE FUNCTION sigub_private.community_prune_rate_events(p_limit integer DEFAULT 500,p_apply boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE removed integer; eligible bigint;
BEGIN
 IF current_user <> 'postgres' OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 1000 OR p_apply IS NULL THEN
  RAISE EXCEPTION 'maintenance denied' USING ERRCODE='42501';
 END IF;
 SELECT count(*) INTO eligible FROM sigub_private.community_events WHERE created_at<now()-interval '48 hours';
 IF NOT p_apply THEN RETURN jsonb_build_object('eligible',eligible,'removed',0,'applied',false); END IF;
 WITH batch AS (
  SELECT ctid FROM sigub_private.community_events WHERE created_at<now()-interval '48 hours'
  ORDER BY created_at LIMIT p_limit FOR UPDATE SKIP LOCKED
 )
 DELETE FROM sigub_private.community_events e USING batch b WHERE e.ctid=b.ctid;
 GET DIAGNOSTICS removed=ROW_COUNT;
 RETURN jsonb_build_object('eligible',eligible,'removed',removed,'applied',true);
END $$;
REVOKE ALL ON FUNCTION sigub_private.community_prune_rate_events(integer,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.community_action(expected_user uuid,action text,args jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT sigub_private.community_dispatch(expected_user,action,args)
$$;
REVOKE ALL ON FUNCTION public.community_action(uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.community_action(uuid,text,jsonb) TO authenticated;
COMMIT;

BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='20s';
DO $guard$
BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='sigub_private.community_dispatch(uuid,text,jsonb)'::regprocedure) IS DISTINCT FROM '5267bbfacdf10f9bc99d912d6686d2eb' THEN RAISE EXCEPTION 'dispatch baseline mismatch'; END IF;
END $guard$;
CREATE TABLE sigub_private.community_trash(
 post_id uuid PRIMARY KEY REFERENCES sigub_private.community_posts(id) ON DELETE CASCADE,
 prior_status text NOT NULL CHECK(prior_status IN ('visible','hidden','pending')),
 prior_reason text,
 prior_appeal_pending boolean NOT NULL,
 prior_appeal_used boolean NOT NULL,
 trashed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE sigub_private.community_blockwords(
 word text PRIMARY KEY CHECK(char_length(word) BETWEEN 2 AND 80),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE sigub_private.community_admin_log(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 moderator uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 post_id uuid,
 action text NOT NULL CHECK(action IN ('author','trash','restore','hide','show','purge','resolve','block_add','block_remove')),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 200),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
DO $acl$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['community_trash','community_blockwords','community_admin_log'] LOOP
  EXECUTE format('ALTER TABLE sigub_private.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE sigub_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
 END LOOP;
END $acl$;
REVOKE ALL ON SEQUENCE sigub_private.community_admin_log_id_seq FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION sigub_private.community_blockword_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM sigub_private.community_blockwords w
 WHERE strpos(lower(normalize(NEW.title||' '||NEW.body,NFKC)),w.word)>0)
 THEN RAISE EXCEPTION 'community blocked word' USING ERRCODE='22023'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION sigub_private.community_blockword_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER community_blockword_guard BEFORE INSERT ON sigub_private.community_posts
FOR EACH ROW EXECUTE FUNCTION sigub_private.community_blockword_guard();

-- An owner's real deletion wins over trash restoration. Never resurrect scrubbed content.
CREATE FUNCTION sigub_private.community_trash_scrub() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.status='deleted' AND NEW.body='' THEN
  DELETE FROM sigub_private.community_trash t WHERE t.post_id=NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION sigub_private.community_trash_scrub() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER community_trash_scrub AFTER UPDATE OF body,status ON sigub_private.community_posts
FOR EACH ROW EXECUTE FUNCTION sigub_private.community_trash_scrub();

CREATE FUNCTION sigub_private.community_admin(expected_user uuid,op text,args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); offset_n int; filter_state text; query_text text; kind_filter text; reason text; normalized_word text;
 pid uuid; ids uuid[]; rec sigub_private.community_posts%ROWTYPE; tr sigub_private.community_trash%ROWTYPE;
 result jsonb; n int:=0;
BEGIN
 IF u IS NULL OR u IS DISTINCT FROM expected_user OR NOT EXISTS(SELECT 1 FROM sigub_private.community_moderators m WHERE m.owner_id=u)
 THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(args) IS DISTINCT FROM 'object' OR octet_length(args::text)>16000 THEN RAISE EXCEPTION 'invalid request' USING ERRCODE='22023'; END IF;
 IF op='admin_list' THEN
  offset_n:=coalesce((args->>'offset')::int,0); filter_state:=coalesce(args->>'filter','all');
  query_text:=btrim(coalesce(args->>'query',''));kind_filter:=coalesce(args->>'kind','all');
  IF offset_n NOT BETWEEN 0 AND 5000 OR filter_state NOT IN ('all','visible','hidden','reports','trash') OR kind_filter NOT IN ('all','question','answer','comment') OR char_length(query_text)>150
  THEN RAISE EXCEPTION 'invalid query' USING ERRCODE='22023'; END IF;
  SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at DESC,x.id DESC),'[]'::jsonb) INTO result FROM (
   SELECT p.id,p.created_at,jsonb_build_object(
    'id',p.id,'kind',p.kind,'title',p.title,'body',p.body,'topic',p.topic,'thread_id',p.thread_id,
    'status',CASE WHEN t.post_id IS NOT NULL THEN 'trash' ELSE p.status END,
    'date',to_char(p.created_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD HH24:MI'),
    'revision',p.review_revision,'report_count',(SELECT count(*) FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved),
    'report_reasons',coalesce((SELECT jsonb_object_agg(rr.reason,rr.n) FROM (SELECT r.reason,count(*) n FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved GROUP BY r.reason) rr),'{}'::jsonb),
    'appeal_pending',p.appeal_pending,'hidden_reason',p.hidden_reason) doc
   FROM sigub_private.community_posts p LEFT JOIN sigub_private.community_trash t ON t.post_id=p.id
   WHERE (p.status<>'deleted' OR (t.post_id IS NOT NULL AND p.body<>''))
    AND (kind_filter='all' OR p.kind=kind_filter)
    AND (filter_state='trash' AND t.post_id IS NOT NULL OR filter_state<>'trash' AND t.post_id IS NULL AND
       (filter_state='all' OR filter_state=p.status OR filter_state='reports' AND (p.appeal_pending OR EXISTS(SELECT 1 FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved))))
    AND (query_text='' OR strpos(lower(p.title||' '||p.body||' '||p.topic),lower(query_text))>0)
   ORDER BY p.created_at DESC,p.id DESC LIMIT 30 OFFSET offset_n
  ) x;
  RETURN jsonb_build_object('entries',result,'offset',offset_n,'limit',30);
 ELSIF op='admin_words' THEN
  RETURN jsonb_build_object('words',coalesce((SELECT jsonb_agg(w.word ORDER BY w.word) FROM sigub_private.community_blockwords w),'[]'::jsonb));
 ELSIF op='admin_audit' THEN
  offset_n:=coalesce((args->>'offset')::int,0);
  IF offset_n NOT BETWEEN 0 AND 5000 THEN RAISE EXCEPTION 'invalid page' USING ERRCODE='22023'; END IF;
  SELECT coalesce(jsonb_agg(x.doc ORDER BY x.id DESC),'[]'::jsonb) INTO result FROM (
   SELECT l.id,jsonb_build_object('id',l.id,'post_id',l.post_id,'action',l.action,'reason',l.reason,'date',to_char(l.created_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD HH24:MI')) doc
   FROM sigub_private.community_admin_log l ORDER BY l.id DESC LIMIT 30 OFFSET offset_n
  ) x;
  RETURN jsonb_build_object('entries',result,'offset',offset_n,'limit',30);
 END IF;
 reason:=btrim(coalesce(args->>'reason',''));
 IF char_length(reason) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'reason required' USING ERRCODE='22023'; END IF;
 IF op='admin_author' THEN
  pid:=(args->>'post_id')::uuid;
  SELECT jsonb_build_object('account_id',p.owner_id,'email',a.email) INTO result
  FROM sigub_private.community_posts p JOIN auth.users a ON a.id=p.owner_id
  WHERE p.id=pid AND p.body<>'';
  IF result IS NULL THEN RAISE EXCEPTION 'not found' USING ERRCODE='42501'; END IF;
  INSERT INTO sigub_private.community_admin_log(moderator,post_id,action,reason) VALUES(u,pid,'author',reason);
  RETURN result;
 ELSIF op IN ('admin_block_add','admin_block_remove') THEN
  normalized_word:=lower(normalize(btrim(coalesce(args->>'word','')),NFKC));
  IF char_length(normalized_word) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'invalid word' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('sigub-community:blockwords',0));
  IF op='admin_block_add' THEN
   IF (SELECT count(*) FROM sigub_private.community_blockwords)>=500 AND NOT EXISTS(SELECT 1 FROM sigub_private.community_blockwords w WHERE w.word=normalized_word) THEN RAISE EXCEPTION 'word limit' USING ERRCODE='22023'; END IF;
   INSERT INTO sigub_private.community_blockwords(word) VALUES(normalized_word) ON CONFLICT DO NOTHING;
  ELSE
   DELETE FROM sigub_private.community_blockwords w WHERE w.word=normalized_word;
  END IF;
  INSERT INTO sigub_private.community_admin_log(moderator,action,reason) VALUES(u,substr(op,7),left(reason||' ['||left(normalized_word,80)||']',200));
  RETURN jsonb_build_object('ok',true);
 ELSIF op IN ('admin_trash','admin_restore','admin_hide','admin_show','admin_purge','admin_resolve') THEN
  IF jsonb_typeof(args->'posts') IS DISTINCT FROM 'array' OR jsonb_array_length(args->'posts') NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'invalid selection' USING ERRCODE='22023'; END IF;
  IF op='admin_purge' AND args->>'confirm' IS DISTINCT FROM '영구삭제' THEN RAISE EXCEPTION 'confirmation required' USING ERRCODE='22023'; END IF;
  SELECT array_agg(DISTINCT (v->>'id')::uuid) INTO ids FROM jsonb_array_elements(args->'posts') v;
  IF array_length(ids,1)<>jsonb_array_length(args->'posts') OR array_position(ids,NULL) IS NOT NULL THEN RAISE EXCEPTION 'invalid selection' USING ERRCODE='22023'; END IF;
  -- Follow the same thread lock order as normal posting and moderation.
  PERFORM 1 FROM sigub_private.community_threads t WHERE t.id IN (SELECT pp.thread_id FROM sigub_private.community_posts pp WHERE pp.id=ANY(ids)) ORDER BY t.id FOR UPDATE;
  FOR rec IN SELECT * FROM sigub_private.community_posts pp WHERE pp.id=ANY(ids) ORDER BY CASE WHEN pp.kind='question' THEN 0 ELSE 1 END,pp.id FOR UPDATE LOOP
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(args->'posts') v WHERE (v->>'id')::uuid=rec.id AND (v->>'revision')::int=rec.review_revision) THEN RAISE EXCEPTION 'stale selection' USING ERRCODE='22023'; END IF;
   SELECT * INTO tr FROM sigub_private.community_trash t WHERE t.post_id=rec.id;
   IF op='admin_trash' THEN
    IF rec.status='deleted' OR tr.post_id IS NOT NULL THEN RAISE EXCEPTION 'invalid trash state' USING ERRCODE='22023'; END IF;
    INSERT INTO sigub_private.community_trash(post_id,prior_status,prior_reason,prior_appeal_pending,prior_appeal_used)
    VALUES(rec.id,rec.status,rec.hidden_reason,rec.appeal_pending,rec.appeal_used);
    UPDATE sigub_private.community_posts pp SET status='deleted',appeal_pending=false,review_revision=pp.review_revision+1 WHERE pp.id=rec.id;
   ELSIF op='admin_restore' THEN
    IF rec.status<>'deleted' OR tr.post_id IS NULL OR rec.body='' THEN RAISE EXCEPTION 'invalid restore state' USING ERRCODE='22023'; END IF;
    UPDATE sigub_private.community_posts pp SET status=tr.prior_status,hidden_reason=tr.prior_reason,appeal_pending=tr.prior_appeal_pending,appeal_used=tr.prior_appeal_used,review_revision=pp.review_revision+1 WHERE pp.id=rec.id;
    DELETE FROM sigub_private.community_trash t WHERE t.post_id=rec.id;
   ELSIF op='admin_purge' THEN
    IF rec.status<>'deleted' OR tr.post_id IS NULL OR rec.body='' THEN RAISE EXCEPTION 'invalid purge state' USING ERRCODE='22023'; END IF;
    UPDATE sigub_private.community_posts pp SET title='',body='',topic='',hidden_reason=NULL,appeal_pending=false,appeal_used=false,review_revision=pp.review_revision+1 WHERE pp.id=rec.id;
    UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=rec.id;
   ELSIF op='admin_show' THEN
    IF rec.status<>'hidden' OR (rec.kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=rec.thread_id AND q.kind='question' AND q.status='visible')) THEN RAISE EXCEPTION 'invalid show state' USING ERRCODE='22023'; END IF;
    UPDATE sigub_private.community_posts pp SET status='visible',hidden_reason=NULL,appeal_pending=false,appeal_used=false,review_revision=pp.review_revision+1 WHERE pp.id=rec.id;
    UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=rec.id;
    IF rec.kind='answer' THEN
     INSERT INTO sigub_private.community_activity(recipient,target_post_id,thread_id)
     SELECT q.owner_id,rec.id,rec.thread_id FROM sigub_private.community_posts q
      WHERE q.thread_id=rec.thread_id AND q.kind='question' AND q.status='visible' AND q.owner_id<>rec.owner_id
     ON CONFLICT(recipient,target_post_id) DO NOTHING;
    END IF;
   ELSIF op='admin_hide' THEN
    IF rec.status NOT IN ('visible','pending') OR reason NOT IN ('privacy','abuse','spam','other') THEN RAISE EXCEPTION 'invalid hide state' USING ERRCODE='22023'; END IF;
    UPDATE sigub_private.community_posts pp SET status='hidden',hidden_reason=reason,appeal_pending=false,appeal_used=false,review_revision=pp.review_revision+1 WHERE pp.id=rec.id;
    UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=rec.id;
   ELSE
    IF rec.status<>'visible' THEN RAISE EXCEPTION 'invalid report state' USING ERRCODE='22023'; END IF;
    UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=rec.id;
    UPDATE sigub_private.community_posts pp SET review_revision=pp.review_revision+1 WHERE pp.id=rec.id;
   END IF;
   INSERT INTO sigub_private.community_admin_log(moderator,post_id,action,reason) VALUES(u,rec.id,substr(op,7),reason);
   n:=n+1;
  END LOOP;
  IF n<>array_length(ids,1) THEN RAISE EXCEPTION 'missing selection' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('changed',n);
 END IF;
 RAISE EXCEPTION 'invalid admin action' USING ERRCODE='22023';
END $$;
REVOKE ALL ON FUNCTION sigub_private.community_admin(uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
-- Keep admin operations behind the existing authenticated dispatch, with the
-- independent server-side moderator check above.
CREATE OR REPLACE FUNCTION sigub_private.community_dispatch(expected_user uuid,action text,args jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 u uuid:=auth.uid(); tid uuid; pid uuid; req uuid; article text; kind text; title text; topic text; body text;
 a integer; n integer; offset_n integer; status_new text; reason text; entry sigub_private.community_posts%ROWTYPE;
 result jsonb; normalized text; is_mod boolean; query_text text; topic_filter text;
BEGIN
 IF u IS NULL OR u IS DISTINCT FROM expected_user OR NOT EXISTS(SELECT 1 FROM auth.users x WHERE x.id=u) THEN
  RAISE EXCEPTION 'not authorized' USING ERRCODE='42501';
 END IF;
 IF jsonb_typeof(args) IS DISTINCT FROM 'object' OR octet_length(args::text)>16000 THEN
  RAISE EXCEPTION 'invalid request' USING ERRCODE='22023';
 END IF;
 is_mod:=EXISTS(SELECT 1 FROM sigub_private.community_moderators m WHERE m.owner_id=u);
 IF left(action,6)='admin_' THEN RETURN sigub_private.community_admin(expected_user,action,args); END IF;
 IF action='capabilities' THEN RETURN jsonb_build_object('moderator',is_mod,'posting_open',true); END IF;
 IF action='activity_count' THEN
  RETURN jsonb_build_object('count',(SELECT count(*) FROM sigub_private.community_visible_activity(u) a WHERE a.read_at IS NULL));
 ELSIF action='activity' THEN
  offset_n:=coalesce((args->>'offset')::integer,0);
  IF offset_n NOT BETWEEN 0 AND 5000 THEN RAISE EXCEPTION 'invalid page' USING ERRCODE='22023'; END IF;
  WITH unread AS (SELECT a.*,count(*) OVER(PARTITION BY a.thread_id) AS unread_count,
      row_number() OVER(PARTITION BY a.thread_id ORDER BY a.created_at DESC,a.target_post_id DESC) AS rn
      FROM sigub_private.community_visible_activity(u) a WHERE a.read_at IS NULL),
   page AS (SELECT * FROM unread WHERE rn=1 ORDER BY created_at DESC,target_post_id DESC LIMIT 30 OFFSET offset_n)
  SELECT coalesce(jsonb_agg(jsonb_build_object('thread_id',p.thread_id,'target_post_id',p.target_post_id,'title',p.title,'excerpt',p.excerpt,'unread_count',p.unread_count,'date',to_char(p.created_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD HH24:MI')) ORDER BY p.created_at DESC,p.target_post_id DESC),'[]'::jsonb) INTO result FROM page p;
  RETURN jsonb_build_object('entries',result,'offset',offset_n,'limit',30);
 ELSIF action='activity_target' THEN
  pid:=(args->>'post_id')::uuid;tid:=(args->>'thread_id')::uuid;
  SELECT jsonb_agg(sigub_private.community_project(p.id,u) ORDER BY CASE WHEN p.kind='question' THEN 0 ELSE 1 END)
   INTO result FROM sigub_private.community_posts p
   WHERE p.thread_id=tid AND p.status='visible'
   AND (p.id=pid OR (p.kind='question' AND p.owner_id=u))
   AND EXISTS(SELECT 1 FROM sigub_private.community_visible_activity(u) a WHERE a.target_post_id=pid AND a.thread_id=tid);
  IF jsonb_array_length(coalesce(result,'[]'::jsonb))<>2 THEN
   RAISE EXCEPTION 'not found' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object('entries',result,'offset',0,'limit',30);
 ELSIF action='activity_read' THEN
  pid:=(args->>'post_id')::uuid;
  -- Idempotent, per-target acknowledgement; no blanket clearing or foreign writes.
  UPDATE sigub_private.community_activity a SET read_at=coalesce(a.read_at,clock_timestamp())
   WHERE a.recipient=u AND a.target_post_id=pid AND EXISTS(SELECT 1 FROM sigub_private.community_visible_activity(u) v WHERE v.target_post_id=pid);
  IF NOT FOUND THEN RAISE EXCEPTION 'not found' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('read',true);
 END IF;
 IF action IN ('list','detail','article','mine','queue') THEN
  offset_n:=coalesce((args->>'offset')::integer,0);
  IF offset_n NOT BETWEEN 0 AND 5000 THEN RAISE EXCEPTION 'invalid page' USING ERRCODE='22023'; END IF;
  IF action='list' THEN
   query_text:=btrim(coalesce(args->>'query','')); topic_filter:=coalesce(args->>'topic','전체');
   IF char_length(query_text)>150 OR topic_filter NOT IN ('전체','근로계약','임금·수당','근무시간·휴게','사회보험','세금','근로자성','기타') THEN RAISE EXCEPTION 'invalid search' USING ERRCODE='22023'; END IF;
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at DESC,x.id DESC),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE p.kind='question' AND (p.status='visible' OR (p.owner_id=u AND p.status IN ('pending','hidden')))
    AND (topic_filter='전체' OR p.topic=topic_filter)
    AND (query_text='' OR strpos(lower(p.title||' '||p.body||' '||p.topic),lower(query_text))>0)
    ORDER BY p.created_at DESC,p.id DESC LIMIT 30 OFFSET offset_n
   ) x;
  ELSIF action='mine' THEN
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at DESC,x.id DESC),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE p.owner_id=u AND p.status<>'deleted'
    ORDER BY p.created_at DESC,p.id DESC LIMIT 30 OFFSET offset_n
   ) x;
  ELSIF action='queue' THEN
   IF NOT is_mod THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at,x.id),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u)||jsonb_build_object('report_count',(SELECT count(*) FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved),
     'appeal_pending',p.appeal_pending,'appeal_used',p.appeal_used,'hidden_reason',p.hidden_reason,
     'report_reasons',coalesce((SELECT jsonb_object_agg(rr.reason,rr.count) FROM (SELECT r.reason,count(*) FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved GROUP BY r.reason) rr),'{}'::jsonb)) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE (p.status='pending' OR (p.status='hidden' AND p.appeal_pending) OR (p.status='visible' AND EXISTS(SELECT 1 FROM sigub_private.community_reports r WHERE r.post_id=p.id AND NOT r.resolved)))
     AND (p.kind<>'answer' OR EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=p.thread_id AND q.kind='question' AND q.status='visible'))
    ORDER BY p.created_at,p.id LIMIT 30 OFFSET offset_n
   ) x;
  ELSE
   IF action='detail' THEN
    tid:=(args->>'thread_id')::uuid;
    IF NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND (q.status='visible' OR (q.owner_id=u AND q.status IN ('pending','hidden')))) THEN
     RAISE EXCEPTION 'not found' USING ERRCODE='42501';
    END IF;
   ELSE
    article:=args->>'article_id';
    SELECT t.id INTO tid FROM sigub_private.community_threads t WHERE t.article_id=article;
   END IF;
   SELECT coalesce(jsonb_agg(x.doc ORDER BY x.created_at,x.id),'[]'::jsonb) INTO result FROM (
    SELECT sigub_private.community_project(p.id,u) doc,p.created_at,p.id
    FROM sigub_private.community_posts p WHERE p.thread_id=tid AND (p.status='visible' OR (p.owner_id=u AND p.status IN ('pending','hidden')))
    ORDER BY p.created_at,p.id LIMIT 30 OFFSET offset_n
   ) x;
  END IF;
  RETURN jsonb_build_object('entries',result,'offset',offset_n,'limit',30);
 END IF;

 -- Same-account writes are serialized; submission replay cannot consume duplicate quota.
 PERFORM pg_advisory_xact_lock(hashtextextended('sigub-community:user:'||u::text,0));
 IF action='post' THEN
  kind:=args->>'kind'; req:=(args->>'request_id')::uuid;
  title:=btrim(coalesce(args->>'title','')); topic:=coalesce(args->>'topic',''); body:=btrim(coalesce(args->>'body',''));
  article:=nullif(args->>'article_id',''); tid:=(args->>'thread_id')::uuid;
  IF req IS NULL OR kind IS NULL OR kind NOT IN ('question','answer','comment') OR args->'confirmed' IS DISTINCT FROM 'true'::jsonb
   OR char_length(body) NOT BETWEEN 1 AND 3000 OR body !~ '[^[:space:]]' OR char_length(title)>100
   OR (kind='question' AND (char_length(title)<1 OR title !~ '[^[:space:]]' OR topic NOT IN ('근로계약','임금·수당','근무시간·휴게','사회보험','세금','근로자성','기타')))
   OR (kind<>'question' AND (title<>'' OR topic<>''))
   OR (kind='question' AND tid IS NOT NULL) OR (kind='answer' AND (tid IS NULL OR article IS NOT NULL))
   OR (kind='comment' AND (article IS NULL OR tid IS NOT NULL))
  THEN RAISE EXCEPTION 'invalid post' USING ERRCODE='22023'; END IF;
  normalized:=normalize(title||' '||body,NFKC);
  IF normalized ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
   OR normalized ~ '(^|[^0-9])(\+82[[:space:]-]?)?0?1[016789][[:space:]-]?[0-9]{3,4}[[:space:]-]?[0-9]{4}([^0-9]|$)'
   OR normalized ~ '(^|[^0-9])[0-9]{6}[[:space:]-]?[1-8][0-9]{6}([^0-9]|$)'
  THEN RAISE EXCEPTION 'remove identifying information' USING ERRCODE='22023'; END IF;
  SELECT * INTO entry FROM sigub_private.community_posts p WHERE p.owner_id=u AND p.request_id=req;
  IF FOUND THEN
   IF entry.kind IS DISTINCT FROM kind OR entry.title IS DISTINCT FROM title OR entry.body IS DISTINCT FROM body OR entry.topic IS DISTINCT FROM topic
    OR (kind='answer' AND entry.thread_id IS DISTINCT FROM tid)
    OR (kind IN ('question','comment') AND (SELECT coalesce(t.article_id,t.related_article_id) FROM sigub_private.community_threads t WHERE t.id=entry.thread_id) IS DISTINCT FROM article)
   THEN RAISE EXCEPTION 'request id already used' USING ERRCODE='22023'; END IF;
   RETURN jsonb_build_object('entry',sigub_private.community_project(entry.id,u));
  END IF;
  IF (SELECT count(*) FROM sigub_private.community_events e WHERE e.owner_id=u AND e.kind='post' AND e.created_at>now()-interval '1 hour')>=8
   OR (SELECT count(*) FROM sigub_private.community_events e WHERE e.owner_id=u AND e.kind='post' AND e.created_at>now()-interval '1 day')>=30
  THEN RAISE EXCEPTION 'posting limit reached' USING ERRCODE='22023'; END IF;
  IF kind='question' THEN
   IF article IS NOT NULL AND NOT EXISTS(SELECT 1 FROM sigub_private.community_articles a WHERE a.id=article) THEN
    RAISE EXCEPTION 'invalid article' USING ERRCODE='22023';
   END IF;
   -- Linked question is independent from the article discussion.
   INSERT INTO sigub_private.community_threads(related_article_id) VALUES(article) RETURNING id INTO tid;
  ELSIF kind='comment' THEN
   INSERT INTO sigub_private.community_threads(article_id) VALUES(article) ON CONFLICT(article_id) DO NOTHING;
   SELECT t.id INTO tid FROM sigub_private.community_threads t WHERE t.article_id=article;
  END IF;
  -- Serialize alias allocation and root visibility decisions per thread.
  PERFORM 1 FROM sigub_private.community_threads t WHERE t.id=tid FOR UPDATE;
  IF NOT FOUND OR (kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible')) THEN
   RAISE EXCEPTION 'not found' USING ERRCODE='42501';
  END IF;
  SELECT m.alias_no INTO a FROM sigub_private.community_members m WHERE m.thread_id=tid AND m.owner_id=u;
  IF NOT FOUND THEN
   UPDATE sigub_private.community_threads t SET next_alias=t.next_alias+1 WHERE t.id=tid RETURNING t.next_alias-1 INTO a;
   INSERT INTO sigub_private.community_members(thread_id,owner_id,alias_no) VALUES(tid,u,a);
  END IF;
  INSERT INTO sigub_private.community_posts(thread_id,owner_id,request_id,kind,title,topic,body,status)
   VALUES(tid,u,req,kind,title,topic,body,'visible') RETURNING id INTO pid;
  INSERT INTO sigub_private.community_events(owner_id,kind) VALUES(u,'post');
  IF kind='answer' THEN
   INSERT INTO sigub_private.community_activity(recipient,target_post_id,thread_id)
   SELECT q.owner_id,pid,tid FROM sigub_private.community_posts q
    WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible' AND q.owner_id<>u
   ON CONFLICT(recipient,target_post_id) DO NOTHING;
  END IF;
  RETURN jsonb_build_object('entry',sigub_private.community_project(pid,u));
 END IF;

 pid:=(args->>'post_id')::uuid;
 SELECT p.thread_id INTO tid FROM sigub_private.community_posts p WHERE p.id=pid;
 IF tid IS NULL THEN RAISE EXCEPTION 'not found' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM sigub_private.community_threads t WHERE t.id=tid FOR UPDATE;
 SELECT * INTO entry FROM sigub_private.community_posts p WHERE p.id=pid;
 IF NOT FOUND THEN RAISE EXCEPTION 'not found' USING ERRCODE='42501'; END IF;
 IF action='delete' THEN
  IF entry.owner_id<>u THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  UPDATE sigub_private.community_posts p SET status='deleted',title='',body='',topic='',appeal_pending=false,hidden_reason=NULL WHERE p.id=pid;
  UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=pid;
  RETURN jsonb_build_object('deleted',true);
 ELSIF action='appeal' THEN
  IF entry.owner_id<>u OR entry.status<>'hidden'
   OR (args->>'review_revision')::integer IS DISTINCT FROM entry.review_revision
  THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  IF entry.appeal_pending THEN RETURN jsonb_build_object('appealed',true); END IF;
  IF entry.appeal_used OR (entry.kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible'))
  THEN RAISE EXCEPTION 'appeal unavailable' USING ERRCODE='22023'; END IF;
  UPDATE sigub_private.community_posts p SET appeal_pending=true,appeal_used=true WHERE p.id=pid;
  RETURN jsonb_build_object('appealed',true);
 ELSIF action='report' THEN
  reason:=args->>'reason';
  IF entry.status<>'visible' OR entry.owner_id=u OR reason IS NULL OR reason NOT IN ('privacy','abuse','spam','other')
   OR (entry.kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible'))
  THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  IF EXISTS(SELECT 1 FROM sigub_private.community_reports r WHERE r.post_id=pid AND r.reporter=u) THEN RETURN jsonb_build_object('reported',true); END IF;
  IF (SELECT count(*) FROM sigub_private.community_events e WHERE e.owner_id=u AND e.kind='report' AND e.created_at>now()-interval '1 day')>=10
  THEN RAISE EXCEPTION 'report limit reached' USING ERRCODE='22023'; END IF;
  INSERT INTO sigub_private.community_reports(post_id,reporter,reason) VALUES(pid,u,reason);
  -- Invalidate a moderator's stale review snapshot whenever a new report arrives.
  UPDATE sigub_private.community_posts p SET review_revision=p.review_revision+1 WHERE p.id=pid;
  INSERT INTO sigub_private.community_events(owner_id,kind) VALUES(u,'report');
  RETURN jsonb_build_object('reported',true);
 ELSIF action='moderate' THEN
  status_new:=args->>'status';reason:=args->>'reason';
  IF NOT is_mod OR entry.owner_id=u OR entry.status='deleted'
   OR (args->>'review_revision')::integer IS DISTINCT FROM entry.review_revision
   OR NOT (entry.status='pending' OR (entry.status='hidden' AND entry.appeal_pending)
      OR (entry.status='visible' AND EXISTS(SELECT 1 FROM sigub_private.community_reports r WHERE r.post_id=pid AND NOT r.resolved))) OR status_new IS NULL OR status_new NOT IN ('visible','hidden')
   OR reason IS NULL OR reason NOT IN ('reviewed','privacy','abuse','spam','other')
   OR (status_new='visible' AND reason<>'reviewed')
   OR (status_new='hidden' AND reason='reviewed')
   OR (status_new='visible' AND entry.kind='answer' AND NOT EXISTS(SELECT 1 FROM sigub_private.community_posts q WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible'))
  THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
  UPDATE sigub_private.community_posts p SET status=status_new,
   review_revision=p.review_revision+1,appeal_pending=false,
   appeal_used=CASE WHEN status_new='visible' OR entry.status<>'hidden' THEN false ELSE p.appeal_used END,
   hidden_reason=CASE WHEN status_new='hidden' THEN reason ELSE NULL END
   WHERE p.id=pid;
  UPDATE sigub_private.community_reports r SET resolved=true WHERE r.post_id=pid;
  INSERT INTO sigub_private.community_moderation_log(post_id,moderator,decision,reason) VALUES(pid,u,status_new,reason);
  IF status_new='visible' AND entry.kind='answer' AND entry.status<>'visible' THEN
   INSERT INTO sigub_private.community_activity(recipient,target_post_id,thread_id)
   SELECT q.owner_id,pid,tid FROM sigub_private.community_posts q
    WHERE q.thread_id=tid AND q.kind='question' AND q.status='visible' AND q.owner_id<>entry.owner_id
   ON CONFLICT(recipient,target_post_id) DO NOTHING;
  END IF;
  RETURN jsonb_build_object('moderated',true);
 ELSE RAISE EXCEPTION 'invalid action' USING ERRCODE='22023';
 END IF;
END $$;
COMMIT;

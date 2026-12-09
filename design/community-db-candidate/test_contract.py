"""Local real PostgreSQL; synthetic identities only; no network or production writes."""
import json,os,subprocess,uuid,concurrent.futures
BIN=os.environ['PG_BIN']+'/psql'
A='00000000-0000-0000-0000-0000000000a1'
B='00000000-0000-0000-0000-0000000000a2'
M='00000000-0000-0000-0000-0000000000a3'
C='00000000-0000-0000-0000-0000000000a4'
D='00000000-0000-0000-0000-0000000000a5'
checks=[]
def sql(q,error=None):
 p=subprocess.run([BIN,'-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=20)
 if error:
  assert p.returncode and error in p.stderr,(error,p.stderr)
  return
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
def lit(s):return "'"+s.replace("'","''")+"'"
def rpc(user,action,args=None,expected=None,error=None,role='authenticated'):
 if action=='moderate' and args and 'review_revision' not in args:
  args={**args,'review_revision':int(sql("SELECT review_revision FROM sigub_private.community_posts WHERE id="+lit(args['post_id'])+";"))}
 j=json.dumps(args or {},ensure_ascii=False)
 raw=sql(f"SET ROLE {role}; SET request.jwt.claim.sub={lit(user or '')}; SELECT public.community_action({lit(expected or user or A)}::uuid,{lit(action)},{lit(j)}::jsonb);",error)
 if error:return
 data=json.loads(raw)
 # All returned content must be an explicit projection, no account UUIDs or private mapping fields.
 assert not any(v in raw for v in (A,B,C,D,M))
 forbidden={'owner_id','user_id','request_id','reporter','moderator','created_at','email'}
 def walk(v):
  if isinstance(v,dict):
   assert not forbidden.intersection(v),v.keys()
   for x in v.values():walk(x)
  elif isinstance(v,list):
   for x in v:walk(x)
 if action=="capabilities":assert set(data)=={"moderator","posting_open"} and isinstance(data["moderator"],bool)
 else:walk(data)
 return data
def post(user,kind,**kw):
 d={'kind':kind,'request_id':str(uuid.uuid4()),'body':'합성 검증용 질문입니다.','confirmed':True,**kw}
 return rpc(user,'post',d)['entry'],d
def test(name,fn):
 fn();checks.append(name);print('PASS',name,flush=True)
sql("INSERT INTO auth.users(id) VALUES "+','.join(f"('{v}')" for v in (A,B,M,C,D))+"; INSERT INTO sigub_private.community_moderators VALUES ('"+M+"');")
test('anon and forged expected identity denied',lambda:(rpc(None,'list',error='42501',role='anon'),rpc(A,'list',expected=B,error='42501')))
test('direct private tables and helper inaccessible',lambda:(sql("SET ROLE authenticated; SELECT * FROM sigub_private.community_members;",'42501'),sql("SET ROLE authenticated; SELECT sigub_private.community_project(gen_random_uuid(),gen_random_uuid());",'42501')))
q,d=post(A,'question',title='휴게시간 질문',topic='근무시간·휴게',article_id='rest-time-001');tid=q['thread_id'];qid=q['id']
def immediate():
 assert q['status']=='visible' and q['alias_no']==1 and q['is_author']
 assert q['article_id']=='rest-time-001' and rpc(B,'list')['entries'][0]['id']==qid
 assert rpc(A,'post',d)['entry']['id']==qid
 rpc(A,'post',{**d,'body':'changed'},error='22023')
 assert rpc(B,'detail',{'thread_id':tid})['entries'][0]['id']==qid
test('immediate visible question, linked article, idempotent submit',immediate)
def moderation():
 rpc(A,'queue',error='42501');rpc(B,'moderate',{'post_id':qid,'status':'visible','reason':'reviewed'},error='42501')
 assert rpc(M,'queue')['entries']==[]
 assert rpc(B,'list')['entries'][0]['id']==qid and not rpc(B,'list')['entries'][0]['is_mine']
test('moderator-only reports queue, no prepublication review',moderation)
def search_capabilities():
 assert rpc(A,'capabilities')=={'moderator':False,'posting_open':True}
 assert rpc(M,'capabilities')=={'moderator':True,'posting_open':True}
 assert [x['id'] for x in rpc(B,'list',{'query':'휴게시간','topic':'근무시간·휴게'})['entries']]==[qid]
 assert rpc(B,'list',{'query':'unmatched'})['entries']==[]
 assert rpc(B,'list',{'topic':'세금'})['entries']==[]
 rpc(B,'list',{'query':'x'*151},error='22023')
test('server search and role capabilities',search_capabilities)
def alias():
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  replies=list(pool.map(lambda x:post(x,'answer',thread_id=tid)[0],(B,C)))
 assert {r['alias_no'] for r in replies}=={2,3}
 again,_=post(B,'answer',thread_id=tid)
 assert again['alias_no']==replies[0]['alias_no']
 assert len(rpc(A,'detail',{'thread_id':tid})['entries'])==4
 rpc(C,'delete',{'post_id':replies[0]['id']},error='42501')
 rpc(B,'delete',{'post_id':replies[0]['id']})
 assert rpc(B,'detail',{'thread_id':tid})['entries'][-1]['alias_no']==again['alias_no']
 assert sql("SELECT title='' AND body='' FROM sigub_private.community_posts WHERE id='"+replies[0]['id']+"'")=='t'
test('concurrent stable aliases, own deletion, content scrub, cross-owner denial',alias)
def article():
 x,_=post(B,'comment',article_id='rest-time-001')
 assert x['alias_no']==1 and x['thread_id']!=tid
 assert x['status']=='visible'
 assert rpc(A,'article',{'article_id':'rest-time-001'})['entries'][0]['id']==x['id']
 assert rpc(A,'list')['entries'][0]['id']==qid
test('article comments isolated from questions, per-thread alias independent',article)
def privacy():
 for text in ['sample@example.com','010-1234-5678','900101-1234567','ｓａｍｐｌｅ＠ｅｘａｍｐｌｅ．ｃｏｍ']:
  rpc(D,'post',{'kind':'question','title':'검증','topic':'기타','body':text,'confirmed':True,'request_id':str(uuid.uuid4())},error='22023')
 rpc(D,'post',{'kind':'question','title':'검증','topic':'기타','body':'ordinary','confirmed':False,'request_id':str(uuid.uuid4())},error='22023')
test('server-side privacy pattern and confirmation checks',privacy)
def reporting():
 rpc(B,'report',{'post_id':qid,'reason':'privacy'})
 rpc(B,'report',{'post_id':qid,'reason':'privacy'})
 first=next(r for r in rpc(M,'queue')['entries'] if r['id']==qid)
 assert first['report_count']==1
 rpc(C,'report',{'post_id':qid,'reason':'abuse'})
 second=next(r for r in rpc(M,'queue')['entries'] if r['id']==qid)
 assert second['report_count']==2 and second['report_reasons']=={'privacy':1,'abuse':1}
 assert second['review_revision']==first['review_revision']+1
 rpc(M,'moderate',{'post_id':qid,'status':'visible','reason':'reviewed','review_revision':first['review_revision']},error='42501')
 rpc(M,'moderate',{'post_id':qid,'status':'hidden','reason':'privacy'})
 assert rpc(B,'list')['entries']==[]
 rpc(B,'detail',{'thread_id':tid},error='42501')
test('idempotent report, review queue, hidden root denied',reporting)
def appeals():
 own=next(x for x in rpc(A,'mine')['entries'] if x['id']==qid)
 assert own['hidden_reason']=='privacy' and not own['appeal_pending']
 rev=own['review_revision']
 rpc(B,'appeal',{'post_id':qid,'review_revision':rev},error='42501')
 rpc(A,'appeal',{'post_id':qid,'review_revision':rev-1},error='42501')
 rpc(A,'appeal',{'post_id':qid,'review_revision':rev})
 rpc(A,'appeal',{'post_id':qid,'review_revision':rev})
 row=next(x for x in rpc(M,'queue')['entries'] if x['id']==qid)
 assert row['appeal_pending'] and row['hidden_reason']=='privacy'
 rpc(M,'moderate',{'post_id':qid,'status':'hidden','reason':'privacy','review_revision':rev-1},error='42501')
 rpc(M,'moderate',{'post_id':qid,'status':'hidden','reason':'privacy','review_revision':rev})
 own=next(x for x in rpc(A,'mine')['entries'] if x['id']==qid)
 assert own['appeal_used'] and not own['appeal_pending']
 rpc(A,'appeal',{'post_id':qid,'review_revision':own['review_revision']},error='22023')
 assert rpc(B,'list')['entries']==[]
 assert not any(x['id']==qid for x in rpc(M,'queue')['entries'])
test('owner-only appeal, repeat idempotent, stale moderation denied and one appeal per hidden decision',appeals)
def mine():
 assert all(x['is_mine'] for x in rpc(B,'mine')['entries'])
 assert any(x['kind']=='answer' for x in rpc(B,'mine')['entries'])
 assert all(x['kind']!='answer' for x in rpc(M,'queue')['entries'])
 for x in rpc(B,'mine')['entries']:
  if x['kind']=='answer':rpc(B,'delete',{'post_id':x['id']})
 assert all(x['kind']!='answer' for x in rpc(B,'mine')['entries'])
test('own content remains manageable after root hidden; no orphan moderation queue',mine)
def mod_self():
 x,_=post(M,'question',title='검증',topic='기타')
 rpc(M,'moderate',{'post_id':x['id'],'status':'visible','reason':'reviewed'},error='42501')
 rpc(M,'delete',{'post_id':x['id']})
test('moderator cannot approve own post',mod_self)
def limits():
 rpc(A,'list',{'offset':5001},error='22023')
 rpc(A,'list',{'offset':-1},error='22023')
 rpc(D,'post',{'kind':'question','title':'\n','topic':'기타','body':'ordinary','confirmed':True,'request_id':str(uuid.uuid4())},error='22023')
test('bounded pagination and whitespace-only title rejected',limits)
def quota():
 for _ in range(8):
  x,_=post(D,'question',title='검증',topic='기타');rpc(D,'delete',{'post_id':x['id']})
 rpc(D,'post',{'kind':'question','title':'검증','topic':'기타','body':'ordinary','confirmed':True,'request_id':str(uuid.uuid4())},error='22023')
 assert rpc(D,'list')['entries']==[]
test('rate limit cannot be reset by deleting posts',quota)
def retention():
 sql("INSERT INTO sigub_private.community_events(owner_id,kind,created_at) VALUES ("+lit(A)+",'post',now()-interval '72 hours'),("+lit(A)+",'report',now()-interval '49 hours');")
 sql("SET ROLE authenticated; SELECT sigub_private.community_prune_rate_events(500,true);",'42501')
 assert json.loads(sql("SET ROLE postgres; SELECT sigub_private.community_prune_rate_events();"))=={'eligible':2,'removed':0,'applied':False}
 assert json.loads(sql("SET ROLE postgres; SELECT sigub_private.community_prune_rate_events(1,true);"))['removed']==1
 assert json.loads(sql("SET ROLE postgres; SELECT sigub_private.community_prune_rate_events(1000,true);"))['removed']==1
 assert json.loads(sql("SET ROLE postgres; SELECT sigub_private.community_prune_rate_events(1000,true);"))['removed']==0
 assert int(sql("SELECT count(*) FROM sigub_private.community_events WHERE owner_id="+lit(D)+" AND created_at>now()-interval '1 day';"))==8
 rpc(D,'post',{'kind':'question','title':'검증','topic':'기타','body':'ordinary','confirmed':True,'request_id':str(uuid.uuid4())},error='22023')
test('dry-run and bounded maintenance of expired rate events; current quotas intact',retention)
def activity():
 x,y,z=[str(uuid.uuid4()) for _ in range(3)]
 sql("INSERT INTO auth.users(id) VALUES "+",".join("("+lit(v)+")" for v in (x,y,z))+";")
 q,_=post(x,'question',title='새 답변 알림 검증',topic='기타')
 t=q['thread_id']
 a,request=post(y,'answer',thread_id=t)
 assert rpc(x,'activity_count')=={'count':1}
 assert rpc(y,'post',request)['entry']['id']==a['id']
 assert rpc(x,'activity_count')=={'count':1}
 b,_=post(z,'answer',thread_id=t)
 assert rpc(x,'activity_count')=={'count':2} and rpc(y,'activity_count')=={'count':0}
 items=rpc(x,'activity')['entries']
 assert len(items)==1 and items[0]['unread_count']==2 and items[0]['target_post_id']==b['id']
 assert rpc(y,'activity')['entries']==[]
 rpc(y,'activity_target',{'thread_id':t,'post_id':b['id']},error='42501')
 rpc(y,'activity_read',{'post_id':b['id']},error='42501')
 assert [r['id'] for r in rpc(x,'activity_target',{'thread_id':t,'post_id':b['id']})['entries']]==[q['id'],b['id']]
 assert rpc(x,'activity_read',{'post_id':b['id']})=={'read':True}
 assert rpc(x,'activity_read',{'post_id':b['id']})=={'read':True}
 assert rpc(x,'activity_count')=={'count':1}
 assert rpc(x,'mine')['entries'][0]['unread_count']==1
 own,_=post(x,'answer',thread_id=t)
 assert rpc(x,'activity_count')=={'count':1}
 rpc(z,'report',{'post_id':a['id'],'reason':'other'})
 rpc(M,'moderate',{'post_id':a['id'],'status':'hidden','reason':'other'})
 assert rpc(x,'activity_count')=={'count':0}
 rpc(x,'activity_target',{'thread_id':t,'post_id':a['id']},error='42501')
 rpc(y,'appeal',{'post_id':a['id'],'review_revision':int(sql("SELECT review_revision FROM sigub_private.community_posts WHERE id="+lit(a['id'])))})
 rpc(M,'moderate',{'post_id':a['id'],'status':'visible','reason':'reviewed'})
 assert rpc(x,'activity_count')=={'count':1}
 rpc(y,'delete',{'post_id':a['id']})
 assert rpc(x,'activity_count')=={'count':0}
 rpc(x,'delete',{'post_id':q['id']})
 rpc(x,'activity_target',{'thread_id':t,'post_id':b['id']},error='42501')
test('private unread counts, grouped inbox, precise target, idempotent read, moderation/delete/self-reply',activity)
def launch_guard():
 sql("DELETE FROM sigub_private.community_moderators WHERE owner_id="+lit(M)+";")
 assert rpc(A,'capabilities')=={'moderator':False,'posting_open':True}
 x,_=post(A,'question',title='관리자 없이 등록',topic='기타')
 assert x['status']=='visible' and any(r['id']==x['id'] for r in rpc(B,'list')['entries'])
 sql("INSERT INTO sigub_private.community_moderators VALUES ("+lit(M)+");")
test('ordinary users can publish even with no moderator',launch_guard)
test('existing wage table unchanged',lambda: (sql('SELECT daily_wage FROM public.work_records WHERE id=1')=='96000') or (_ for _ in ()).throw(AssertionError()))
print(json.dumps({'checks':len(checks),'results':checks,'scope':'local PG17; non-superuser managed-role simulation, synthetic accounts only'},ensure_ascii=False))

# R83: separate moderator RPC response contains intentional account projection
# only after an explicit audited author lookup. Never use actual accounts.
def admin(user,op,args=None,error=None,expected=None):
 raw=sql(f"SET ROLE authenticated; SET request.jwt.claim.sub={lit(user)}; SELECT public.community_action({lit(expected or user)}::uuid,{lit(op)},{lit(json.dumps(args or {},ensure_ascii=False))}::jsonb);",error)
 return None if error else json.loads(raw)
def backoffice():
 sql("UPDATE auth.users SET email='synthetic@example.invalid' WHERE id="+lit(A)+";")
 post1,_=post(A,'question',title='관리 화면 검증',topic='기타')
 post2,_=post(B,'answer',thread_id=post1['thread_id'])
 pid=post1['id'];rid=post2['id']
 admin(A,'admin_list',error='42501')
 admin(A,'admin_author',{'post_id':pid,'reason':'검증'},error='42501')
 admin(A,'admin_trash',{'posts':[{'id':pid,'revision':0}],'reason':'검증'},error='42501')
 admin(M,'admin_list',expected=A,error='42501')
 sql("SET ROLE authenticated; SELECT * FROM sigub_private.community_trash;",'42501')
 sql("SET ROLE authenticated; SELECT sigub_private.community_admin(gen_random_uuid(),'admin_list','{}');",'42501')
 rows=admin(M,'admin_list',{'query':'관리 화면 검증'})['entries']
 assert len(rows)==1 and rows[0]['id']==pid and 'owner_id' not in rows[0] and 'email' not in rows[0]
 assert admin(M,'admin_author',{'post_id':pid,'reason':'신고 조사'})=={'account_id':A,'email':'synthetic@example.invalid'}
 assert admin(M,'admin_audit')['entries'][0]['action']=='author'
 rpc(C,'report',{'post_id':pid,'reason':'spam'})
 rows=admin(M,'admin_list',{'filter':'reports'})['entries']
 row=next(x for x in rows if x['id']==pid);assert row['report_count']==1
 # Stale selection rejected atomically; then trash root and answer together.
 admin(M,'admin_trash',{'posts':[{'id':pid,'revision':0},{'id':rid,'revision':0}],'reason':'검증'},error='22023')
 assert rpc(B,'detail',{'thread_id':post1['thread_id']})['entries'][0]['id']==pid
 assert admin(M,'admin_trash',{'posts':[{'id':pid,'revision':row['revision']},{'id':rid,'revision':0}],'reason':'도배 검증'})=={'changed':2}
 rpc(C,'detail',{'thread_id':post1['thread_id']},error='42501')
 assert len([x for x in admin(M,'admin_list',{'filter':'trash'})['entries'] if x['id'] in (pid,rid)])==2
 selection=[{'id':x['id'],'revision':x['revision']} for x in admin(M,'admin_list',{'filter':'trash'})['entries'] if x['id'] in (pid,rid)]
 assert admin(M,'admin_restore',{'posts':selection,'reason':'복원 검증'})=={'changed':2}
 assert len(rpc(C,'detail',{'thread_id':post1['thread_id']})['entries'])==2
 row=next(x for x in admin(M,'admin_list',{'filter':'reports'})['entries'] if x['id']==pid)
 assert admin(M,'admin_resolve',{'posts':[{'id':pid,'revision':row['revision']}],'reason':'신고 확인'})=={'changed':1}
 assert not any(x['id']==pid for x in admin(M,'admin_list',{'filter':'reports'})['entries'])
 row=next(x for x in admin(M,'admin_list',{'query':'관리 화면 검증'})['entries'] if x['id']==pid)
 assert admin(M,'admin_hide',{'posts':[{'id':pid,'revision':row['revision']}],'reason':'spam'})=={'changed':1}
 rpc(C,'detail',{'thread_id':post1['thread_id']},error='42501')
 row=next(x for x in admin(M,'admin_list',{'filter':'hidden'})['entries'] if x['id']==pid)
 assert admin(M,'admin_show',{'posts':[{'id':pid,'revision':row['revision']}],'reason':'오류 정정'})=={'changed':1}
 row=next(x for x in admin(M,'admin_list',{'query':'관리 화면 검증'})['entries'] if x['id']==pid)
 assert row['status']=='visible'
 admin(M,'admin_trash',{'posts':[{'id':pid,'revision':row['revision']}],'reason':'검증'})
 rpc(A,'delete',{'post_id':pid})
 assert not any(x['id']==pid for x in admin(M,'admin_list',{'filter':'trash'})['entries'])
 assert sql("SELECT body='' FROM sigub_private.community_posts WHERE id="+lit(pid))=='t'
 admin(A,'admin_block_add',{'word':'검증차단어','reason':'test'},error='42501')
 assert admin(M,'admin_block_add',{'word':'ＢＬＯＣＫＴＥＳＴ','reason':'test'})=={'ok':True}
 assert 'blocktest' in admin(M,'admin_words')['words']
 rpc(C,'post',{'kind':'question','title':'검증','topic':'기타','body':'BLOCKTEST','confirmed':True,'request_id':str(uuid.uuid4())},error='22023')
 assert admin(M,'admin_block_remove',{'word':'blocktest','reason':'test'})=={'ok':True}
 assert 'blocktest' not in admin(M,'admin_words')['words']
 purge,_=post(C,'question',title='검증',topic='기타',body='BLOCKTEST')
 admin(M,'admin_trash',{'posts':[{'id':purge['id'],'revision':0}],'reason':'검증'})
 row=next(x for x in admin(M,'admin_list',{'filter':'trash'})['entries'] if x['id']==purge['id'])
 payload={'posts':[{'id':row['id'],'revision':row['revision']}],'reason':'검증'}
 admin(M,'admin_purge',payload,error='22023')
 assert admin(M,'admin_purge',{**payload,'confirm':'영구삭제'})=={'changed':1}
 assert sql("SELECT body='' FROM sigub_private.community_posts WHERE id="+lit(row['id']))=='t'
 admin(M,'admin_restore',payload,error='22023')
test('backoffice permissions, audit, report resolution, stale atomic bulk trash, restore, owner scrub, normalized blockword',backoffice)
print(json.dumps({'checks':len(checks),'results':checks,'scope':'local PG17 synthetic accounts only'}))

# R85: independent synthetic users, not real accounts; legacy and versioned
# contracts share the same persisted rows and existing moderation operations.
X,Y,Z=[str(uuid.uuid4()) for _ in range(3)]
sql("INSERT INTO auth.users(id) VALUES "+','.join("("+lit(v)+")" for v in (X,Y,Z))+";")
def post_v2(user,kind,**kw):
 d={'kind':kind,'request_id':str(uuid.uuid4()),'body':'대댓글 합성 검증입니다.','confirmed':True,**kw}
 e=rpc(user,'v2_post',d)['entry']
 assert not any(v in json.dumps(e) for v in (X,Y,Z))
 return e,d
def replies():
 q,_=post_v2(X,'question',title='대댓글 검증',topic='기타')
 t=q['thread_id']
 a,_=post_v2(Y,'answer',thread_id=t)
 assert a['parent_id'] is None and a['parent_alias_no'] is None
 assert rpc(X,'v2_activity_count')=={'count':1}
 assert rpc(X,'v2_activity_read',{'post_id':a['id']})=={'read':True}
 b,d=post_v2(Z,'answer',thread_id=t,parent_id=a['id'])
 assert b['parent_id']==a['id'] and b['parent_alias_no']==a['alias_no']
 assert rpc(Y,'v2_activity_count')=={'count':1}
 assert rpc(X,'v2_activity_count')=={'count':0}
 assert rpc(Y,'activity_count')=={'count':0}
 assert rpc(Z,'v2_post',d)['entry']['id']==b['id']
 rpc(Z,'v2_post',{**d,'parent_id':None},error='22023')
 assert rpc(Y,'v2_activity_count')=={'count':1}
 target=rpc(Y,'v2_activity_target',{'thread_id':t,'post_id':b['id']})['entries']
 assert [p['id'] for p in target]==[a['id'],b['id']] and target[0]['is_mine'] and target[1]['is_unread']
 rpc(X,'v2_activity_target',{'thread_id':t,'post_id':b['id']},error='42501')
 rpc(X,'v2_activity_read',{'post_id':b['id']},error='42501')
 assert rpc(Y,'v2_activity_read',{'post_id':b['id']})=={'read':True}
 assert rpc(Y,'v2_activity_read',{'post_id':b['id']})=={'read':True}
 assert rpc(Y,'v2_activity_count')=={'count':0}
 c,_=post_v2(X,'answer',thread_id=t,parent_id=b['id'])
 assert c['parent_id']==b['id'] and rpc(Z,'v2_activity_count')=={'count':1}
 own,_=post_v2(Z,'answer',thread_id=t,parent_id=b['id'])
 assert rpc(Z,'v2_activity_count')=={'count':1}
 legacy=rpc(Y,'detail',{'thread_id':t})['entries']
 assert all('parent_id' not in e and 'parent_alias_no' not in e for e in legacy)
 assert len(legacy)==5
 # Reject cross-thread/parent-kind forgery, including question masquerading as nested target.
 q2,_=post_v2(Y,'question',title='다른 스레드',topic='기타')
 for parent,thread in [(a['id'],q2['thread_id']),(q['id'],t),(str(uuid.uuid4()),t)]:
  rpc(Z,'v2_post',{'kind':'answer','thread_id':thread,'parent_id':parent,'body':'검증','confirmed':True,'request_id':str(uuid.uuid4())},error='42501')
 rpc(Z,'v2_post',{'kind':'question','title':'잘못된 답글','topic':'기타','parent_id':a['id'],'body':'검증','confirmed':True,'request_id':str(uuid.uuid4())},error='22023')
 # Existing reports and moderator actions work unchanged; hidden parent suppresses activity and alias.
 rpc(X,'report',{'post_id':b['id'],'reason':'spam'})
 rpc(M,'moderate',{'post_id':b['id'],'status':'hidden','reason':'spam'})
 assert rpc(Z,'v2_activity_count')=={'count':0}
 projected=next(e for e in rpc(X,'v2_detail',{'thread_id':t})['entries'] if e['id']==c['id'])
 assert projected['parent_id']==b['id'] and projected['parent_alias_no'] is None
 rpc(Y,'v2_post',{'kind':'answer','thread_id':t,'parent_id':b['id'],'body':'검증','confirmed':True,'request_id':str(uuid.uuid4())},error='42501')
 row=next(e for e in admin(M,'admin_list',{'filter':'hidden'})['entries'] if e['id']==b['id'])
 admin(M,'admin_show',{'posts':[{'id':b['id'],'revision':row['revision']}],'reason':'복원 검증'})
 assert rpc(Z,'v2_activity_count')=={'count':1}
 assert rpc(X,'v2_activity_count')=={'count':0}
 rpc(Z,'delete',{'post_id':b['id']})
 assert rpc(Z,'v2_activity_count')=={'count':0}
 projected=next(e for e in rpc(X,'v2_detail',{'thread_id':t})['entries'] if e['id']==c['id'])
 assert projected['parent_alias_no'] is None
 assert sql("SELECT body='' FROM sigub_private.community_posts WHERE id="+lit(b['id']))=='t'
test('nested question replies, exact recipient, idempotency, cross-thread rejection, legacy compatibility, hide/restore/delete',replies)
def guide_replies():
 a,_=post_v2(Y,'comment',article_id='rest-time-001')
 b,d=post_v2(X,'comment',article_id='rest-time-001',parent_id=a['id'])
 assert b['kind']=='comment' and b['parent_id']==a['id']
 assert rpc(Y,'v2_activity_count')=={'count':1}
 item=rpc(Y,'v2_activity')['entries'][0]
 assert item['target_post_id']==b['id'] and item['title']=='권리 가이드 댓글'
 entries=rpc(Y,'v2_activity_target',{'thread_id':a['thread_id'],'post_id':b['id']})['entries']
 assert [p['id'] for p in entries]==[a['id'],b['id']] and entries[1]['article_id']=='rest-time-001'
 assert rpc(Y,'v2_activity_read',{'post_id':b['id']})=={'read':True}
 rpc(X,'v2_post',{**d,'request_id':str(uuid.uuid4()),'article_id':'contract'},error='42501')
 rpc(X,'v2_article',{'article_id':'rest-time-001'},expected=Y,error='42501')
 rpc(None,'v2_activity_count',error='42501',role='anon')
 sql("SET ROLE authenticated; SELECT sigub_private.community_dispatch_v2(gen_random_uuid(),'activity_count','{}');",'42501')
 assert rpc(Y,'v2_activity_count')=={'count':0}
test('article comment replies, private activity target, article isolation and RPC authorization',guide_replies)
print(json.dumps({'checks':len(checks),'scope':'local PG17 synthetic identities only','r85':'PASS'},ensure_ascii=False))

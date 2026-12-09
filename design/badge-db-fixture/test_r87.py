"""Synthetic DB only; verify migration from exact R39 base and both RPC projections."""
import os, sys, subprocess, json, concurrent.futures
from pathlib import Path
assert Path(os.environ['PGHOST']).name.startswith('sigub-r87-badge.') and os.environ['PGUSER']=='recovery_admin'
bin=os.environ['PG_BIN']+'/psql'
A='00000000-0000-0000-0000-0000000000a1'; B='00000000-0000-0000-0000-0000000000b1'; C='00000000-0000-0000-0000-0000000000c1'; D='00000000-0000-0000-0000-0000000000d1'
legacy={'first','records-10','records-30','records-100','days-7','weeks-4','months-3','clock-10','report','analytics','rights'}
new={'records-50','records-200','records-500','days-30','days-100','days-200','active-months-6','active-months-12','active-months-24','clock-30','clock-100','active-weeks-12','active-weeks-26','return-30','care-all'}
def sql(q,ok=True,**kw):
 p=subprocess.run([bin,'-XAtq','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True,**kw)
 assert (p.returncode==0)==ok,(q,p.stdout,p.stderr)
 return p.stdout.strip()
def call(user,version=2,action='refresh',event=None,badge=None,seen=(),expected=None,ok=True,role='authenticated'):
 quote=lambda x:'NULL' if x is None else "'"+x+"'"
 args=','.join([quote(expected or user),quote(action),quote(event),quote(badge),'ARRAY['+','.join(quote(i) for i in seen)+']::text[]'])
 s=sql(f"SET ROLE {role}; SET request.jwt.claim.sub='{user}'; SELECT public.sync_badge_state{'_v2' if version==2 else ''}({args});",ok)
 return json.loads(s) if ok else None
def test(label): print('PASS',label,flush=True)
sql("INSERT INTO auth.users VALUES "+','.join("('"+u+"')" for u in [A,B,C,D])+f"; INSERT INTO public.work_records(user_id,date,start_time,end_time,is_unexcused_absence) SELECT '{A}',x::date,'23:00','01:00',false FROM generate_series(DATE '2023-01-01',DATE '2024-12-31',interval '1 day') x; INSERT INTO public.work_records(user_id,date,start_time,end_time,is_unexcused_absence) VALUES ('{A}','2025-03-01','09:00','10:00',false),('{B}','2026-01-01','09:00','10:00',false),('{B}','2026-01-31','24:00','10:00',false),('{B}','2026-03-01','09:00','10:00',true),('{B}','9999-01-01','09:00','10:00',false),('{C}','2026-01-01','09:00','10:00',false),('{C}','2026-02-01','09:00','10:00',false);")
for ev in ['report','analytics','rights']: old=call(A,1,event=ev)
assert set(old['earned'])==legacy
call(A,1,'ack',seen=('first',)); call(A,1,'equip',badge='records-100')
oldrows=sql(f"SELECT jsonb_object_agg(badge_id,to_jsonb(r)) FROM public.badge_receipts r WHERE user_id='{A}'")
oldprefs=sql(f"SELECT to_jsonb(p) FROM public.badge_preferences p WHERE user_id='{A}'")
assert oldrows and oldprefs
subprocess.run([bin,'-X','-v','ON_ERROR_STOP=1','-q','-f',sys.argv[1]],env={**os.environ,'PGUSER':'postgres'},check=True)
assert oldrows==sql(f"SELECT jsonb_object_agg(badge_id,to_jsonb(r)) FROM public.badge_receipts r WHERE user_id='{A}'")
assert oldprefs==sql(f"SELECT to_jsonb(p) FROM public.badge_preferences p WHERE user_id='{A}'")
test('migration preserves all existing receipt dates, seen_at, preference')
v1=call(A,1); assert set(v1['earned'])==legacy and v1['metrics']=={'records':100,'days':7,'weeks':4,'months':3,'clock':10} and not v1['new_awards']
test('legacy RPC exact 11 ID projection and original caps')
v2=call(A); assert set(v2['earned'])==legacy|new and set(v2['new_awards'])==new and v2['metrics']=={'records':500,'days':200,'weeks':4,'months':3,'clock':100,'active_weeks':26,'active_months':24,'return_gap':1,'care_all':1} and v2['equipped']=='records-100'
assert 'first' not in v2['unseen']; assert not call(A)['new_awards']; assert set(call(A,1)['earned'])==legacy
test('all 26 earned by qualifying history; no duplicate awards; v1 still safe')
call(A,2,'equip',badge='records-500'); assert call(A,1)['equipped'] is None and call(A)['equipped']=='records-500'
call(A,1,'ack',seen=('records-500',)); assert 'records-500' in call(A)['unseen']
call(A,2,'ack',seen=tuple(new)); assert not set(call(A)['unseen'])&new
call(A,1,'equip',badge='records-500',ok=False)
test('legacy cannot equip or acknowledge new IDs; new client can acknowledge all 15')
v2=call(B); assert set(v2['earned'])=={'first'} and v2['metrics']=={'records':2,'days':2,'weeks':1,'months':1,'clock':1,'active_weeks':2,'active_months':1,'return_gap':0,'care_all':0}
assert call(C)['metrics']['return_gap']==1 and 'return-30' in call(C)['earned']
test('exact 30 empty dates gap boundary; exclude absence/future/24:00 clocks')
assert not call(D)['earned']; call(D,event='report'); call(D,1,event='analytics'); v2=call(D,event='rights'); assert set(v2['earned'])=={'report','analytics','rights','care-all'} and v2['metrics']['care_all']==1
assert set(call(D,1)['earned'])=={'report','analytics','rights'}
test('mixed old and new care events unlock composite only after all 3')
call(B,expected=A,ok=False); call(B,role='anon',ok=False); call(B,2,'equip',badge='records-500',ok=False)
assert sql(f"SET ROLE authenticated; SET request.jwt.claim.sub='{B}'; SELECT count(*) FROM public.badge_receipts WHERE user_id='{A}'")=='0'
sql(f"SET ROLE authenticated; SET request.jwt.claim.sub='{B}'; INSERT INTO public.badge_receipts(user_id,badge_id) VALUES ('{B}','records-500')",False)
test('cross-account, anonymous, direct insertion and unearned equip blocked')
sql(f"DELETE FROM public.work_records WHERE user_id='{A}'")
assert set(call(A)['earned'])==legacy|new and not call(A)['new_awards']
test('deleting underlying records never removes receipts')
# Simultaneous refresh calls cannot produce duplicate new receipt rows.
sql(f"INSERT INTO public.work_records(user_id,date,start_time,end_time,is_unexcused_absence) SELECT '{B}',x::date,'09:00','10:00',false FROM generate_series(DATE '2024-01-01',DATE '2025-12-31',interval '1 day') x")
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool: results=list(pool.map(lambda _:call(B),range(4)))
allnew=[i for r in results for i in r['new_awards']];assert len(allnew)==len(set(allnew)) and len(allnew)>=15
assert sql(f"SELECT count(*)=count(DISTINCT badge_id) FROM public.badge_receipts WHERE user_id='{B}'")=='t'
test('concurrent refresh issues each new award at most once')
print('R87 SQL contract 9/9 PASS',flush=True)

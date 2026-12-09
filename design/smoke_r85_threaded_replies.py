"""Actual isolated synthetic multi-account Chromium + PostgreSQL reply workflow."""
import sys,pathlib,uuid,json,requests
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:'+sys.argv[1]
out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
ids={'a':'00000000-0000-0000-0000-0000000000a1','b':'00000000-0000-0000-0000-0000000000a2','moderator':'00000000-0000-0000-0000-0000000000a3'}
def rpc(actor,action,args=None):
 r=requests.post(base+'/__community_qa/'+actor,headers={'Origin':base},json={'name':'community_action','expected_user':ids[actor],'action':action,'args':args or {}},timeout=15)
 r.raise_for_status();v=r.json();assert v['error'] is None,v
 return v['data']
def post(actor,kind,**args):
 return rpc(actor,'v2_post',{'kind':kind,'request_id':str(uuid.uuid4()),'confirmed':True,**args})['entry']
q=post('a','question',title='대댓글 브라우저 검증 질문',topic='기타',body='가상 질문입니다.')
a=post('b','answer',thread_id=q['thread_id'],body='가상 첫 답변입니다.')
c=post('b','comment',article_id='rest-time-001',body='가이드 원댓글입니다.')
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync','--no-first-run'])
 errors=[]
 def page_for(actor,route,w=1440,h=900,theme='light'):
  ctx=b.new_context(viewport={'width':w,'height':h},color_scheme=theme,service_workers='block')
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(base+'/?scenario=multi&actor='+actor+'#/'+route,wait_until='domcontentloaded')
  return ctx,page
 def write_reply(page,postid,text):
  row=page.locator('[data-post-id="'+postid+'"]')
  row.get_by_role('button',name='답글 달기').click()
  form=row.locator('.rights-compose');form.wait_for()
  form.get_by_label('답글',exact=True).fill(text)
  submit=form.get_by_role('button',name='답글 등록')
  assert not submit.is_enabled()
  form.get_by_role('checkbox').check();assert submit.is_enabled()
  submit.click();page.get_by_text('답글을 등록했습니다.',exact=True).wait_for()
 def check_width(page):
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 ctx,page=page_for('a','community/'+q['thread_id'])
 page.get_by_text('가상 첫 답변입니다.',exact=True).wait_for()
 write_reply(page,a['id'],'가상 대댓글입니다.')
 child=page.locator('.community-thread-child').filter(has_text='가상 대댓글입니다.')
 child.wait_for();assert child.get_by_text('익명 2에게 답글',exact=True).is_visible()
 check_width(page);page.screenshot(path=str(out/'after-1440.png'),full_page=True)
 rows=rpc('b','v2_detail',{'thread_id':q['thread_id']})['entries']
 child_id=next(e['id'] for e in rows if e['body']=='가상 대댓글입니다.')
 assert rpc('b','v2_activity_count')['count']==1
 assert rpc('a','v2_activity_count')['count']==0
 ctx.close()
 ctx,page=page_for('b','community/activity',390,844)
 page.get_by_text('가상 대댓글입니다.',exact=True).wait_for()
 page.locator('.rights-question-row').filter(has_text='가상 대댓글입니다.').click()
 page.locator('.community-reply-highlight').get_by_text('가상 대댓글입니다.',exact=True).wait_for()
 assert page.get_by_text('가상 첫 답변입니다.',exact=True).is_visible()
 check_width(page);page.screenshot(path=str(out/'notification-390.png'),full_page=True)
 page.wait_for_function("document.querySelector('.community-reply-highlight') !== null")
 # Acknowledgement may depend on viewport observer; explicit read button is a fallback.
 read=page.get_by_role('button',name='읽음 처리',exact=True)
 if read.count() and read.is_visible():read.click()
 page.wait_for_timeout(800)
 assert rpc('b','v2_activity_count')['count']==0
 write_reply(page,child_id,'두 번째 깊이의 대댓글입니다.')
 assert rpc('a','v2_activity_count')['count']==1
 page.get_by_role('button',name='전체 답변 보기').click()
 page.get_by_text('두 번째 깊이의 대댓글입니다.',exact=True).wait_for()
 children=page.locator('.community-thread-child')
 assert children.count()==2
 assert all(children.nth(i).locator('.community-thread-child').count()==0 for i in range(2))
 check_width(page);page.screenshot(path=str(out/'after-390.png'),full_page=True)
 ctx.close()
 ctx,page=page_for('a','rights/rest-time-001',320,740,'dark')
 page.get_by_text('가이드 원댓글입니다.',exact=True).wait_for()
 write_reply(page,c['id'],'가이드 댓글에 대한 가상 답글입니다.')
 page.get_by_text('가이드 댓글에 대한 가상 답글입니다.',exact=True).wait_for()
 assert rpc('b','v2_activity_count')['count']==1
 check_width(page);page.screenshot(path=str(out/'article-320-dark.png'),full_page=True);ctx.close()
 ctx,page=page_for('b','community/activity',390,844)
 page.get_by_text('가이드 댓글에 대한 가상 답글입니다.',exact=True).wait_for()
 page.locator('.rights-question-row').filter(has_text='가이드 댓글에 대한 가상 답글입니다.').click()
 page.locator('.community-reply-highlight').get_by_text('가이드 댓글에 대한 가상 답글입니다.',exact=True).wait_for()
 page.get_by_role('button',name='전체 댓글 보기').click()
 page.get_by_text('가이드 댓글에 대한 가상 답글입니다.',exact=True).wait_for()
 check_width(page);ctx.close()
 assert not errors,errors
 b.close()
print(json.dumps({'passed':['desktop inline post and confirmation','recipient-only notification and exact target','mobile reply-to-reply with one visual indent','article comment reply at 320px dark','article notification navigation'],'errors':errors},ensure_ascii=False))

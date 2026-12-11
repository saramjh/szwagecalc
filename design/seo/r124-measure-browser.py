"""Exercise actual browser measurement against locally built HTML at a mocked
production origin. Every request is intercepted; no live traffic or GA delivery."""
import pathlib,sys,re,mimetypes
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(sys.argv[1]).resolve()
base='https://sigub.kr'
def count(page,event):
 return page.evaluate("(name)=>Array.from(window.dataLayer||[]).filter(e=>e[0]==='event'&&e[1]===name).length",event)
def wait_event(page,event,n):
 page.wait_for_function("([name,n])=>Array.from(window.dataLayer||[]).filter(e=>e[0]==='event'&&e[1]===name).length===n",arg=[event,n])
with sync_playwright() as p:
 for engine in ('webkit','chromium'):
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  c=b.new_context(viewport={'width':375,'height':667},service_workers='block')
  def intercept(r):
   u=urlsplit(r.request.url)
   if u.scheme!='https' or u.netloc!='sigub.kr':r.abort();return
   # Do not load real auth on handoff, and no network fallback.
   if u.path=='/':r.fulfill(status=200,content_type='text/html',body='<html>Handoff</html>');return
   file=(root/u.path.lstrip('/')).resolve()
   if file.is_dir():file=file/'index.html'
   if root not in file.parents or not file.is_file():r.fulfill(status=404,body='not found');return
   r.fulfill(status=200,path=str(file),content_type=mimetypes.guess_type(str(file))[0] or 'application/octet-stream')
  c.route('**/*',intercept);q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.goto(base+'/hourly-pay/');expect(q.locator('#result')).to_have_text('96,000원');assert count(q,'public_calculator_used')==0
  q.locator('#break').fill('600');expect(q.locator('#carry')).to_be_disabled();assert count(q,'public_calculator_used')==0
  q.locator('#break').fill('60');wait_event(q,'public_calculator_used',1)
  q.locator('#rate').fill('10000');expect(q.locator('#result')).to_have_text('80,000원');assert count(q,'public_calculator_used')==1
  q.locator('#story-carry').click();q.wait_for_url(base+'/')
  a=q.evaluate('JSON.parse(sessionStorage.getItem("sigub-acquisition-v1"))');assert a['path']=='/hourly-pay/' and a['placement']=='story',a
  print('PASS',engine,'hourly valid/invalid + actual story handoff',flush=True)
  q.goto(base+'/work-time/');q.locator('#time-break').fill('600');assert count(q,'public_calculator_used')==0
  q.locator('#time-break').fill('30');wait_event(q,'public_calculator_used',1)
  print('PASS',engine,'work-time valid only',flush=True)
  q.goto(base+'/weekly-holiday-pay/');q.locator('#holiday-hours').fill('10');assert count(q,'public_calculator_used')==0
  q.locator('#holiday-hours').fill('20');q.locator('#holiday-attendance').select_option('yes');wait_event(q,'public_calculator_used',1)
  print('PASS',engine,'weekly valid only',flush=True)
  q.goto(base+'/rights/');q.locator('#rights-query').fill('임금');q.wait_for_timeout(250);assert count(q,'public_calculator_used')==0
  print('PASS',engine,'guide search not calculation',flush=True)
  for key in ('night-pay','overtime-pay','holiday-pay','net-pay','withholding-tax','social-insurance'):
   q.goto(base+'/'+key+'/');panel=q.locator('.advanced-calculator');expect(panel).to_be_visible()
   assert count(q,'public_calculator_used')==0
   if key in ('night-pay','overtime-pay','holiday-pay'):
    if key=='overtime-pay':
     panel.get_by_label('오늘 이 근무 전 일한 시간 시간').fill('0');panel.get_by_label('이번 주 이미 일한 기본 근무시간 시간').fill('0')
    if key=='holiday-pay':panel.get_by_label('이 휴일에 앞서 일한 시간 시간').fill('0')
    assert count(q,'public_calculator_used')==0
    panel.get_by_role('checkbox',name=re.compile('가산 조건을 확인')).check()
   else:
    if key=='net-pay':
     panel.get_by_label('소득 유형',exact=True).select_option('employee');panel.get_by_label('월 과세급여 (비과세·학자금 제외, 원)').fill('2000000')
    if key=='withholding-tax':
     panel.get_by_label('이번 지급 건 과세 대상 금액(원)').fill('2000000');panel.get_by_role('checkbox',name=re.compile('근로자 부담 보험이 공제되지')).check()
    else:
     for n in ['국민연금','건강보험','고용보험']:panel.get_by_label(n,exact=True).select_option('yes' if key=='social-insurance' else 'no')
     if key=='social-insurance':
      panel.get_by_label('확정 기준소득월액(원)').fill('2000000');panel.get_by_label('보수월액(원)',exact=True).fill('2000000');panel.get_by_label('보험 산정 보수(원)').fill('2000000');panel.get_by_label('장기요양보험').select_option('yes')
    assert count(q,'public_calculator_used')==0
    panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check()
   expect(panel.locator('[data-calculation-ready="true"]')).to_be_visible()
   wait_event(q,'public_calculator_used',1);q.wait_for_timeout(100);assert count(q,'public_calculator_used')==1
   print('PASS',engine,key,'valid result once',flush=True)
  q.locator('.acquisition-panel a[data-acquisition-cta]').click();q.wait_for_url(base+'/')
  a=q.evaluate('JSON.parse(sessionStorage.getItem("sigub-acquisition-v1"))');assert a['path']=='/social-insurance/' and a['placement']=='tool-result',a
  assert not errors,errors
  print('PASS',engine,'context CTA actual handoff, all requests mocked',flush=True)
  c.close();b.close()

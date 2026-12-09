"""Verify canonical public calculator parity and account-only integration using the isolated fixture."""
import sys,pathlib,functools,http.server,threading
from playwright.sync_api import sync_playwright
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 for w,theme in [(1440,'light'),(390,'light'),(320,'dark')]:
  c=b.new_context(viewport={'width':w,'height':900},color_scheme=theme,service_workers='block',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.goto(base+'/hourly-pay/');q.locator('#rate').fill('10700');q.locator('#start').fill('22:00');q.locator('#end').fill('06:00');q.locator('#break').fill('30');assert q.locator('#result').inner_text()=='80,250원'
  style=q.locator('#carry').evaluate('e=>Object.fromEntries(["fontSize","fontWeight","lineHeight","fontFamily","padding","minHeight","borderRadius","color","backgroundColor"].map(k=>[k,getComputedStyle(e)[k]]))')
  q.goto(base+'/demo/#/calendar');nav=q.get_by_role('navigation',name='주 메뉴');nav.get_by_role('button',name='캘린더',exact=True).wait_for(timeout=20000);before=q.locator('.v02-total').inner_text()
  assert nav.get_by_role('button').count()==(7 if w>700 else 5)
  if w>700:
   nav.get_by_role('button',name='계산 도구',exact=True).click();assert nav.get_by_role('button',name='계산 도구',exact=True).get_attribute('aria-current')=='page'
  else:
   q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='계산 도구',exact=True).click()
  q.locator('#calculator').wait_for()
  assert q.locator('#carry').evaluate('e=>Object.fromEntries(["fontSize","fontWeight","lineHeight","fontFamily","padding","minHeight","borderRadius","color","backgroundColor"].map(k=>[k,getComputedStyle(e)[k]]))')==style
  assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  q.get_by_role('button',name='등록 시급 사용').click();q.get_by_role('combobox',name='직업',exact=True).select_option('job-shop');q.get_by_role('button',name='등록 시급 불러오기').click();q.get_by_role('dialog',name='등록 시급 사용').wait_for(state='hidden');assert q.locator('#rate').input_value()=='11500'
  q.get_by_role('button',name='근무시간 계산기',exact=True).click();q.locator('#time-start').fill('22:00');q.locator('#time-end').fill('06:00');q.locator('#time-break').fill('30');assert q.locator('#result').inner_text()=='7시간 30분';q.get_by_role('link',name='시급·알바비 계산기로 이동').click();q.locator('#calculator').wait_for();assert q.locator('#start').input_value()=='22:00' and q.locator('#end').input_value()=='06:00' and q.locator('#break').input_value()=='30';q.locator('#rate').fill('10700');assert q.locator('#result').inner_text()=='80,250원'
  q.get_by_role('button',name='주휴수당 계산기',exact=True).click();q.locator('#holiday-rate').fill('10700');q.locator('#holiday-hours').fill('20');q.locator('#holiday-attendance').select_option('yes');assert q.locator('#result').inner_text()=='42,800원';q.locator('#holiday-hours').fill('14.75');assert '미충족' in q.locator('#result').inner_text();assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  q.get_by_role('button',name='시급 계산기',exact=True).click();q.locator('#rate').fill('10700');q.locator('#start').fill('22:00');q.locator('#end').fill('06:00');q.locator('#break').fill('30');q.locator('#carry').click();q.get_by_role('region',name='계산기에서 가져온 근무').wait_for();assert q.locator('.v02-total').inner_text()==before;assert '80,250원' in q.locator('.calculator-import').inner_text();assert q.get_by_role('button',name='기록 확인하고 저장하기').is_disabled();q.get_by_role('button',name='가져오기 취소').click();assert q.locator('.calculator-import').count()==0 and q.locator('.v02-total').inner_text()==before
  assert not errors,errors;print('PASS',w,theme,'public parity, account nav, effective rate, overnight transfer, holiday, explicit draft, no record changes',flush=True);c.close()
 b.close()
if server:server.shutdown()

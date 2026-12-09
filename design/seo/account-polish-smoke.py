"""Verify header/tab/form hierarchy, optional rate field, feedback dialog and release metadata."""
import sys,pathlib,functools,http.server,threading,json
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
  version=q.request.get(base+'/version.json').json()['version'];assert version==json.loads((pathlib.Path(__file__).resolve().parents[2]/'package.json').read_text())['version'],version
  for path in ['/rights/','/rights/rest-time-001/']:
   q.goto(base+path);assert '편집 검토 중' not in q.locator('body').inner_text() and '초안 검토' not in q.locator('body').inner_text()
  q.goto(base+'/demo/#/tools/weekly-holiday-pay');q.locator('#holiday-form').wait_for();assert q.locator('.calculator-rate-trigger').count()==1
  assert q.locator('h1').bounding_box()['y']<q.locator('.calculator-tabs').bounding_box()['y']<q.locator('#holiday-form').bounding_box()['y'];assert q.locator('#holiday-form .calculator-rate-trigger').count()==0;assert q.locator('.calculator-heading .calculator-rate-trigger').count()==1;assert not q.locator('.calculator-rate-picker').is_visible()
  for state in [True,False]:
   t=q.locator('.calculator-tabs button[aria-current=page]' if state else '.calculator-tabs button:not([aria-current])').first;assert t.bounding_box()['height']>=40;assert t.evaluate('e=>getComputedStyle(e).borderRadius')!='0px'
  q.get_by_role('button',name='등록 시급 사용').click();assert q.locator('.calculator-rate-picker').is_visible();q.get_by_role('combobox',name='직업',exact=True).select_option('job-shop');q.get_by_role('button',name='등록 시급 불러오기').click();q.get_by_role('dialog',name='등록 시급 사용').wait_for(state='hidden');assert q.locator('#holiday-rate').input_value()=='11500';q.locator('#holiday-attendance').select_option('yes');assert q.locator('#result').inner_text()=='46,000원';assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  q.get_by_role('button',name='근무시간 계산기',exact=True).click();assert q.locator('.calculator-rate-trigger').count()==0;q.get_by_role('button',name='시급 계산기',exact=True).click();assert q.locator('#calculator .calculator-rate-trigger').count()==0;assert q.locator('.calculator-heading .calculator-rate-trigger').count()==1
  q.get_by_role('button',name='내 계정 및 관리').click();assert q.locator('.sigub-app-version').inner_text().strip()=='현재 앱 v'+version;q.get_by_role('button',name='피드백 보내기',exact=True).click();dialog=q.get_by_role('dialog',name='피드백 보내기');assert dialog.is_visible();assert dialog.get_by_role('button',name='Gmail에서 작성').is_disabled();dialog.get_by_label('내용').fill('가상 검증용 피드백');assert dialog.get_by_role('button',name='내용 복사').is_enabled();assert '외부 메일을 열지 않습니다' in dialog.inner_text();dialog.get_by_role('button',name='닫기').click();assert dialog.count()==0;assert not q.evaluate('document.body.classList.contains("modal-open")');assert not errors,errors
  print('PASS',w,theme,'review labels absent, heading before segments, inline optional rate, feedback composer, running version',flush=True);c.close()
 b.close()
if server:server.shutdown()

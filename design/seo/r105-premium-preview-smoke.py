"""Isolated fixture browser check: premium preview and hover/touch tooltip without saving."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
build=pathlib.Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(build)));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r105-preview'));evidence.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [(375,667),(320,568),(1440,900)]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/tools/hourly-pay');expect(q.locator('#calculator')).to_be_visible();q.locator('#start').fill('18:00');q.locator('#end').fill('04:00');q.locator('#carry').click();r=q.get_by_role('region',name='계산기에서 가져온 근무');r.locator('input[type=date]').fill('2026-12-08');r.locator('select').select_option('job-shop');r.get_by_role('button',name='기록 확인하고 저장하기').click();d=q.get_by_role('dialog',name='새 근무기록');expect(d).to_be_visible();expect(d.locator('.payroll-preview')).to_be_visible();before=d.locator('.shift-total strong').inner_text();d.get_by_text('가산수당 예상 계산',exact=True).click();panel=d.locator('.payroll-preview');check=panel.get_by_role('checkbox',name='야간 가산 적용',exact=True);check.check();tip=panel.get_by_role('button',name='야간 가산 적용 설명');tip.scroll_into_view_if_needed();x=tip.bounding_box()
   if w<500:tip.tap()
   else:tip.hover()
   expect(panel.get_by_role('tooltip')).to_be_visible();t=panel.get_by_role('tooltip').bounding_box();assert t['x']>=0 and t['x']+t['width']<=w+1,(engine,w,x,t);assert tip.bounding_box()==x
   q.screenshot(path=str(evidence/f'{engine}-{w}-tooltip.jpg'),type='jpeg',quality=80,animations='disabled');q.keyboard.press('Escape');expect(panel.get_by_role('tooltip')).to_have_count(0)
   panel.get_by_role('checkbox',name='연장 가산 적용',exact=True).check();panel.get_by_role('checkbox',name=re.compile('선택한 가산 조건')).check();assert panel.locator('input[type=time]').count()==0;panel.locator('input[type=number]').nth(0).fill('0');panel.locator('input[type=number]').nth(1).fill('0');expect(panel.locator('.payroll-breakdown')).to_be_visible();actual=panel.locator('.payroll-breakdown>div:last-child dd').inner_text();rate=int(re.sub(r'[^0-9]','',d.locator('#hourlyRateDisplay').input_value()));assert actual==f'{round(rate*14):,}원',(rate,actual)
   assert d.locator('.shift-total strong').inner_text()==before;panel.locator('.payroll-breakdown').scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{engine}-{w}-calculation.jpg'),type='jpeg',quality=80,animations='disabled');d.get_by_role('button',name='취소',exact=True).click();expect(d).to_be_hidden();assert not errors,errors;print('PASS',engine,w,actual,'preview only, tooltip bounds, no saved wage change',flush=True);c.close()
  b.close()
server.shutdown()

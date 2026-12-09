"""Actual report route with one job selected; tax/insurance estimates are never written."""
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
   q.goto(base+'/demo/#/payroll');expect(q.locator('.ledger-report-summary')).to_be_visible();expect(q.locator('.payroll-deduction-preview')).to_have_count(0);q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click();panel=q.locator('.payroll-deduction-preview');expect(panel).to_be_visible();before=q.locator('.ledger-report-summary').get_attribute('data-recorded-total');panel.get_by_text('예상 실수령액 검토',exact=True).click();panel.get_by_label('지급액(원)',exact=True).fill('1000000');panel.get_by_label('지급월',exact=True).fill('2026-12');panel.get_by_label('소득 유형',exact=True).select_option('business');panel.get_by_label('이번 지급 건 과세 대상 금액(원)').fill('1000000');
   panel.get_by_role('checkbox',name=re.compile('근로자 부담 보험이 공제되지')).check()
   panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check();expect(panel.locator('.payroll-breakdown>div:last-child dd')).to_have_text('967,000원');assert q.locator('.ledger-report-summary').get_attribute('data-recorded-total')==before;assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1');
   for el in panel.locator('input:not([type=checkbox]),select').all():
    r=el.bounding_box();parent=el.locator('..').bounding_box();assert r['height']>=43 and r['x']>=parent['x']-1 and r['x']+r['width']<=parent['x']+parent['width']+1,(w,r,parent)
   panel.locator('.payroll-breakdown').scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{engine}-{w}-deduction.jpg'),type='jpeg',quality=80,animations='disabled');panel.get_by_label('소득 유형',exact=True).select_option('employee');expect(panel.locator('.payroll-breakdown')).to_have_count(0);panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check();expect(panel.get_by_role('status')).to_contain_text('세액');assert not errors,errors;print('PASS',engine,w,'single-job 967,000 KRW, unknown employee tax blocked, recorded total unchanged',flush=True);c.close()
  b.close()
server.shutdown()

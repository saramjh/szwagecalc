"""Create/edit parity, alignment, optional premium, and actual unchanged wage."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r109'));evidence.mkdir(parents=True,exist_ok=True)
def snap(q,e,w,n):q.screenshot(path=str(evidence/f'{e}-{w}-{n}.jpg'),type='jpeg',quality=85,animations='disabled')
def geometry(d):
 return [d.locator(s).first.bounding_box()['width'] for s in ['.shift-header','.shift-body','.shift-job-options','.shift-time-pair','.shift-money-pair','.shift-footer']]
def align(panel,w):
 rows=panel.locator('.payroll-option')
 assert rows.count()==3
 boxes=[(r.locator('input').bounding_box(),r.locator('.payroll-hint-trigger').bounding_box(),r.bounding_box()) for r in rows.all()]
 for a,b,r in boxes:
  assert abs(a['width']-18)<=1 and abs(a['height']-18)<=1 and b['width']>=43,(w,a,b)
  assert abs(a['y']+a['height']/2-b['y']-b['height']/2)<=1.5,(w,a,b)
  assert a['x']>=r['x']-1 and b['x']+b['width']<=r['x']+r['width']+1,(w,a,b,r)
 assert max(x[0]['x'] for x in boxes)-min(x[0]['x'] for x in boxes)<=1
 assert max(x[1]['x'] for x in boxes)-min(x[1]['x'] for x in boxes)<=1
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [(375,667),(320,568),(1440,900)]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/calendar');day=q.get_by_role('button',name=re.compile('^2026-12-08 ·'));day.click();q.get_by_role('button',name='근무 추가',exact=True).click()
   d=q.get_by_role('dialog',name='새 근무기록');expect(d).to_be_visible();expect(q.get_by_role('dialog')).to_have_count(1)
   d.get_by_role('button',name='매장',exact=True).click();d.locator('#startTime').fill('18:00');d.locator('#endTime').fill('04:00')
   panel=d.locator('.premium-beginner');expect(panel).to_be_visible();expect(panel.locator('summary').first).to_contain_text('밤 10시');expect(panel.locator('summary').first).to_contain_text('확인 필요')
   expect(panel.locator('.payroll-option').first).not_to_be_visible();expect(d.locator('.shift-total strong')).to_contain_text('115,000')
   expect(d.locator("..")).to_have_class(re.compile("opacity-100"));q.wait_for_timeout(350);g=geometry(d);header=d.bounding_box();snap(q,engine,w,'create')
   d.get_by_role('button',name='추가 수당 확인하기').click();expect(panel.locator('.payroll-option').first).to_be_visible();align(panel,w)
   expect(panel.locator('.premium-advanced-rates')).not_to_be_visible()
   panel.locator('.payroll-option').first.scroll_into_view_if_needed();snap(q,engine,w,'options')
   tip=panel.get_by_role('button',name='야간 가산 적용 설명');tip.scroll_into_view_if_needed()
   if w<500:tip.tap()
   else:tip.hover()
   expect(panel.get_by_role('tooltip')).to_be_visible();box=panel.get_by_role('tooltip').bounding_box();assert box['x']>=0 and box['x']+box['width']<=w+1,box
   q.keyboard.press('Escape')
   panel.get_by_role('checkbox',name='야간 가산 적용',exact=True).check()
   expect(panel.locator('.premium-advanced-rates summary')).to_be_visible()
   expect(panel.locator('.premium-advanced-rates select')).not_to_be_visible()
   # Without any legal confirmation, user can still save base wages.
   expect(d.locator('.shift-total strong')).to_contain_text('115,000')
   d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden()
   row=q.locator('.day-record-row').filter(has_text='115,000');expect(row).to_be_visible();row.get_by_role('button',name='근무기록 편집').click()
   edit=q.get_by_role('dialog',name='근무기록 편집');expect(edit).to_be_visible();expect(q.get_by_role('dialog')).to_have_count(1)
   expect(edit.locator('..')).to_have_class(re.compile('opacity-100'));q.wait_for_timeout(350)
   assert abs(edit.bounding_box()['width']-header['width'])<=1,(engine,w,header,edit.bounding_box())
   assert all(abs(a-b)<=1 for a,b in zip(g,geometry(edit))),(g,geometry(edit))
   expect(edit.locator('#startTime')).to_have_value('18:00');expect(edit.locator('#endTime')).to_have_value('04:00');expect(edit.locator('.shift-total strong')).to_contain_text('115,000');snap(q,engine,w,'edit')
   panel=edit.locator('.premium-beginner');panel.locator('summary').first.click();align(panel,w)
   panel.get_by_role('checkbox',name='야간 가산 적용',exact=True).check();panel.get_by_role('checkbox',name=re.compile('가산 조건을 확인')).check()
   expect(panel.locator('.payroll-breakdown').last.locator('div:last-child dd')).to_have_text('149,500원')
   panel.get_by_role('button',name='기록에 적용',exact=True).click();expect(edit.locator('.shift-total strong')).to_contain_text('149,500')
   panel.locator('.premium-timeline').scroll_into_view_if_needed();snap(q,engine,w,'premium')
   edit.get_by_role('button',name='저장',exact=True).click();expect(edit).to_be_hidden();expect(q.locator('.day-record-row').filter(has_text='149,500')).to_be_visible()
   assert not errors,errors;print('PASS',engine,w,'same modal geometry, checkboxes and tooltip alignment, optional base save, applied premium edit',flush=True);c.close()
  b.close()
if server:server.shutdown()

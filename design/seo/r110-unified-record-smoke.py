"""Synthetic-only: automatic premiums, multiple payment rows, receipt dates, no-time income."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r110'));evidence.mkdir(parents=True,exist_ok=True)
def snap(q,e,w,n):q.screenshot(path=str(evidence/f'{e}-{w}-{n}.jpg'),type='jpeg',quality=85,animations='disabled')
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split("x"))) for x in os.environ.get("SIGUB_VIEWPORTS","375x667,320x568,1440x900").split(",")]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
   q.goto(base+'/demo/?payroll=auto#/calendar');day=q.get_by_role('button',name=re.compile('^2026-12-08 ·'));day.click();q.wait_for_timeout(450);
   if not q.get_by_role('dialog',name='새 근무기록').is_visible():q.get_by_role('button',name='근무 추가',exact=True).click()
   d=q.get_by_role('dialog',name='새 근무기록');expect(d).to_be_visible();d.get_by_role('button',name='매장',exact=True).click()
   expect(d.get_by_label('지급 금액 1',exact=True)).to_have_value('10000')
   d.locator('#startTime').fill('18:00');d.locator('#endTime').fill('04:00')
   expect(d.locator('.automatic-premium')).to_contain_text('직업 설정 자동 반영')
   expect(d.locator('.automatic-premium')).to_contain_text('34,500원')
   expect(d.locator('.shift-total strong')).to_contain_text('171,000')
   expect(d.get_by_role('checkbox',name=re.compile('가산 적용'))).to_have_count(0)
   d.get_by_role('button',name='근무일에 받음',exact=True).click()
   d.get_by_role('button',name='항목 추가',exact=True).click();d.get_by_label('지급 금액 2',exact=True).fill('50000');d.get_by_label('받은 날짜 2',exact=True).fill('2026-12-09')
   expect(d.locator('.shift-total strong')).to_contain_text('221,000')
   for row in d.locator('.additional-payment-main').all():
    rects=[x.bounding_box() for x in row.locator('select,input,button').all()]
    assert all(x['width']>0 and x['height']>=43 for x in rects),(w,rects)
    assert all(a['x']+a['width']<=bb['x']+1 for a,bb in zip(rects,rects[1:])),(w,rects)
   d.locator('.additional-payment-section').scroll_into_view_if_needed();snap(q,engine,w,'payments')
   d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden()
   row=q.locator('.day-record-row').filter(has_text='221,000')
   if not row.is_visible():
    expect(day).to_have_attribute('aria-label',re.compile('^2026-12-08 · 1건'));day.click();q.wait_for_timeout(500)
   expect(row).to_be_visible();expect(row).to_contain_text('보너스·격려금');expect(row).to_contain_text('2026-12-09 수령')
   row.get_by_role('button',name='근무기록 편집').click()
   d=q.get_by_role('dialog',name='근무기록 편집');expect(d).to_be_visible()
   expect(d.get_by_label('지급 금액 2',exact=True)).to_have_value('50000');expect(d.get_by_label('받은 날짜 2',exact=True)).to_have_value('2026-12-09')
   expect(d.locator('.automatic-premium')).to_contain_text('저장된 계산')
   d.get_by_label('지급 금액 2',exact=True).fill('60000');expect(d.locator('.shift-total strong')).to_contain_text('231,000')
   d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden();expect(q.locator('.day-record-row').filter(has_text='231,000')).to_be_visible()
   close=q.get_by_role('dialog').get_by_role('button',name='닫기',exact=True).first
   if close.count() and close.is_visible():close.click()
   q.get_by_role('button',name=re.compile('^2026-12-09 ·')).click()
   summary=q.locator('.additional-receipt-summary');summary.get_by_role('button',name='수령일',exact=True).click()
   expect(summary.locator('.additional-receipt-total')).to_have_text('60,000원')
   q.get_by_role('button',name='근무 추가',exact=True).click();d=q.get_by_role('dialog',name='새 근무기록');d.get_by_role('button',name='추가 수입만 기록',exact=True).click()
   expect(d.locator('#startTime')).to_have_count(0);d.get_by_label('지급 항목 1',exact=True).select_option('bonus');d.get_by_label('지급 금액 1',exact=True).fill('30000');d.get_by_role('button',name='근무일에 받음',exact=True).click()
   expect(d.locator('.shift-total strong')).to_contain_text('30,000');d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden()
   row=q.locator('.day-record-row').filter(has_text='30,000');expect(row).to_contain_text('추가 수입만 기록')
   expect(summary.locator('.additional-receipt-total')).to_have_text('90,000원')
   snap(q,engine,w,'receipts')
   assert not errors,errors
   print('PASS',engine,w,'automatic premiums, multiple payments, edit preservation, cross-day receipt, income-only',flush=True);c.close()
  b.close()
if server:server.shutdown()

"""R115: actual monthly receipts, cross-month allocation, unknown targets and CSV."""
import sys,pathlib,functools,http.server,threading,os,re,csv
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r115'));evidence.mkdir(parents=True,exist_ok=True)
def nav(q,name):q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name=re.compile('^'+name)).click()
def select(q):q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click();return q.get_by_role('region',name='월급 수령 내역')
def snap(q,e,w,n,locator):
 locator.scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{e}-{w}-{n}.jpg'),type='jpeg',quality=85,animations='disabled')
def line(ledger,label,value):
 expect(ledger.locator('.payment-detail>div').filter(has_text=label).first.locator('dd')).to_have_text(value)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split('x'))) for x in os.environ.get('SIGUB_VIEWPORTS','320x568,375x667,768x1024,1440x900').split(',')]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',accept_downloads=True,color_scheme='dark' if w==320 else 'light')
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/payroll');ledger=select(q);expect(ledger).to_be_visible()
   expect(q.get_by_role('region',name='예상 급여명세서')).to_have_count(0)
   line(ledger,'받기로 확인한 월급','미확인');line(ledger,'기록한 수령액','미기록');line(ledger,'남은 금액 (기록 기준)','미확인')
   ledger.get_by_role('button',name='수령 내역 기록').click();ledger.get_by_role('button',name='입금 추가').click()
   ledger.get_by_label('월급 입금액 1').fill('200000');ledger.get_by_label('월급 입금일 1').fill('2099-01-01')
   expect(ledger.get_by_role('button',name='수령 내역 저장')).to_be_disabled()
   ledger.get_by_label('월급 입금일 1').fill('2026-11-28');ledger.get_by_role('button',name='수령 내역 저장').click()
   expect(ledger.get_by_role('button',name='수령 내역 편집')).to_be_visible();line(ledger,'기록한 수령액','200,000원');line(ledger,'남은 금액 (기록 기준)','미확인')
   ledger.get_by_role('button',name='수령 내역 편집').click();ledger.get_by_label('받기로 확인한 실수령액 (원) · 선택').fill('900000');ledger.get_by_role('button',name='입금 추가').click()
   ledger.get_by_label('월급 입금일 2').fill('2026-12-09');ledger.get_by_label('월급 입금액 2').fill('300000')
   for row in ledger.locator('.wage-receipt-input-row').all():
    for control in row.locator('input,button').all():
     rect=control.bounding_box();assert rect['width']>0 and rect['height']>=43,(w,rect)
    assert row.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
   snap(q,engine,w,'editor',ledger.locator('.wage-receipt-editor'))
   ledger.get_by_role('button',name='수령 내역 저장').click();expect(ledger.get_by_role('button',name='수령 내역 편집')).to_be_visible()
   line(ledger,'기록한 수령액','500,000원');line(ledger,'남은 금액 (기록 기준)','400,000원')
   snap(q,engine,w,'partial',ledger)
   nav(q,'통계');q.get_by_role('button',name=re.compile('^수입')).click();a=q.get_by_role('region',name='월급 수령 통계')
   expect(a).to_contain_text('500,000원');a.get_by_text('입금 내역 (2)',exact=True).click();expect(a).to_contain_text('2026-11-28');expect(a).to_contain_text('2026-12-09')
   a.get_by_text('근무월별 남은 금액 (1)',exact=True).click();expect(a).to_contain_text('400,000원')
   with q.expect_download() as dl:q.get_by_role('button',name='통계 다운로드').click()
   rows=list(csv.reader(open(dl.value.path(),encoding='utf-8-sig')))
   assert ['2026-11-28','2026-12','매장','200000'] in rows and ['2026-12-09','2026-12','매장','300000'] in rows,rows[-15:]
   assert ['2026-12','매장','900000','500000','400000','0'] in rows,rows[-15:]
   snap(q,engine,w,'analytics',a)
   nav(q,'월급');ledger=select(q);line(ledger,'기록한 수령액','500,000원');ledger.get_by_role('button',name='수령 내역 편집').click();ledger.get_by_label('월급 입금액 2').fill('800000');ledger.get_by_role('button',name='수령 내역 저장').click()
   expect(ledger.get_by_role('button',name='수령 내역 편집')).to_be_visible();line(ledger,'남은 금액 (기록 기준)','0원');line(ledger,'확인 금액 초과 수령','100,000원')
   ledger.get_by_role('button',name='수령 내역 편집').click();ledger.get_by_role('button',name='입금 2 삭제').click();ledger.get_by_role('button',name='수령 내역 저장').click()
   expect(ledger.get_by_role('button',name='수령 내역 편집')).to_be_visible();line(ledger,'기록한 수령액','200,000원');line(ledger,'남은 금액 (기록 기준)','700,000원')
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1') and not errors,errors
   print('PASS',engine,w,'independent receipts, unknown balance, invalid date, split allocation, cross-month CSV, reopen edit/remove and excess',flush=True);c.close()
  b.close()
if server:server.shutdown()


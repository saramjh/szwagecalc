"""P0 user acceptance: sample charts, save/reopen actual payment, public and private tools."""
import sys,pathlib,functools,http.server,threading,os,re,csv
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r108-preview'));evidence.mkdir(parents=True,exist_ok=True)
def snap(q,engine,w,name):
 q.wait_for_timeout(200);q.screenshot(path=str(evidence/f'{engine}-{w}-{name}.jpg'),type='jpeg',quality=85,animations='disabled')
def nav(q,name):
 q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name=re.compile('^'+name)).click()
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [(375,667),(320,568),(1440,900)]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light',accept_downloads=True)
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/?payroll=sample#/payroll');expect(q.locator('.ledger-report-summary')).to_be_visible();q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
   expect(q.get_by_role('region',name='예상 급여명세서')).to_be_visible();expect(q.locator('.payment-composition svg')).to_be_visible()
   q.get_by_role('region',name='예상 급여명세서').scroll_into_view_if_needed();snap(q,engine,w,'statement')
   q.locator('.payment-composition').scroll_into_view_if_needed();snap(q,engine,w,'composition')
   nav(q,'통계');q.get_by_role('button',name=re.compile('^수입')).click();expect(q.locator('.payment-comparison .payment-compare-row')).to_have_count(3);q.locator('.payment-comparison').scroll_into_view_if_needed();snap(q,engine,w,'monthly')
   q.get_by_role('button',name='직업별',exact=True).click();expect(q.locator('.payment-comparison .payment-compare-row')).to_have_count(2);snap(q,engine,w,'jobs')
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   # Fresh fixture, user-authored payment.
   q.goto(base+'/demo/#/calendar');q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='직업 관리',exact=True).click();d=q.get_by_role('dialog',name='직업 관리');d.get_by_role('button',name='매장 수정').click();d=q.get_by_role('dialog',name='직업 편집');panel=d.locator('.job-deduction-settings');panel.locator('summary').first.click();panel.get_by_label('직업 소득 유형').select_option('business');panel.scroll_into_view_if_needed();snap(q,engine,w,'deduction-settings')
   d.get_by_role('button',name='변경 사항 저장').click();d=q.get_by_role('dialog',name='직업 관리');expect(d).to_be_visible();d.get_by_role('button',name='닫기').click()
   nav(q,'월급');q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
   panel=q.locator('.payroll-deduction-preview');panel.locator('summary').first.click();expect(panel.get_by_label('소득 유형',exact=True)).to_have_value('business')
   panel.get_by_label('지급액(원)',exact=True).fill('1000000');panel.get_by_label('지급월',exact=True).fill('2026-12');panel.get_by_label('이번 지급 건 과세 대상 금액(원)').fill('1000000');panel.get_by_role('checkbox',name=re.compile('근로자 부담 보험이 공제되지')).check();panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check()
   expect(panel.locator('.payroll-breakdown>div:last-child dd')).to_have_text('967,000원')
   panel.get_by_role('button',name='예상 지급 내역 저장').click();expect(q.get_by_role('region',name='예상 급여명세서')).to_contain_text('967,000원')
   ledger=q.get_by_role('region',name='월급 수령 내역');ledger.get_by_role('button',name='수령 내역 기록').click();ledger.get_by_label('받기로 확인한 실수령액 (원) · 선택').fill('967000');ledger.get_by_role('button',name='입금 추가').click();ledger.get_by_label('월급 입금일 1').fill('2026-12-09');ledger.get_by_label('월급 입금액 1').fill('960000');ledger.get_by_role('button',name='수령 내역 저장').click();expect(ledger).to_contain_text('960,000원');expect(ledger).to_contain_text('7,000원')
   nav(q,'통계');q.get_by_role('button',name=re.compile('^수입')).click();expect(q.locator('.payment-comparison')).to_contain_text('967,000원');expect(q.locator('.wage-receipt-analytics')).to_contain_text('960,000원')
   with q.expect_download() as dl:q.get_by_role('button',name='통계 다운로드').click()
   rows=list(csv.reader(open(dl.value.path(),encoding='utf-8-sig')));assert any('967000' in row and '960000' in row and '7000' in row for row in rows),rows[-5:]
   # all six signed-in routes use actual shared calculators.
   for key,name in [('night-pay','야간수당 계산기'),('overtime-pay','연장근로수당 계산기'),('holiday-pay','휴일근로수당 계산기'),('net-pay','알바 실수령액 계산기'),('withholding-tax','3.3% 세금 계산기'),('social-insurance','4대보험 계산기')]:
    q.goto(base+'/demo/#/tools/'+key);expect(q.get_by_role('heading',name=re.compile(name))).to_be_visible();assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   q.goto(base+'/demo/#/tools/night-pay');panel=q.locator('.payroll-preview');panel.get_by_role('checkbox',name=re.compile('가산 조건을 확인')).check();expect(panel.locator('.payroll-breakdown').last.locator('div:last-child dd')).to_have_text('144,000원');snap(q,engine,w,'night-tool')
   panel.get_by_role('button',name='이 근무를 장부에 가져오기').click();r=q.get_by_role('region',name='계산기에서 가져온 근무');expect(r).to_contain_text('144,000원');r.locator('input[type=date]').fill('2026-12-08');r.locator('select').select_option('job-shop');r.get_by_role('button',name='기록 확인하고 저장하기').click();d=q.get_by_role('dialog',name='새 근무기록');expect(d.locator('#startTime')).to_have_value('22:00');expect(d.locator('#endTime')).to_have_value('06:00');expect(d.locator('.automatic-premium')).to_contain_text('확인 필요');expect(d.get_by_role('checkbox',name=re.compile('가산 적용'))).to_have_count(0);expect(d.locator('.guide-pending')).to_contain_text('미확인 수당');d.get_by_role('button',name='취소',exact=True).click()
   assert not errors,errors;print('PASS',engine,w,'sample charts, policy save, actual payment, analytics CSV, 6 private calculators and premium import',flush=True);c.close()
  b.close()
if server:server.shutdown()

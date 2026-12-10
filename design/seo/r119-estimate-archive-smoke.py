"""R119 archived record correction and estimate save; synthetic browser only."""
import sys,pathlib,functools,http.server,threading,os,re,csv
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r119'));evidence.mkdir(parents=True,exist_ok=True)
def snap(q,e,w,n,l):
 l.scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{e}-{w}-{n}.jpg'),type='jpeg',quality=85,animations='disabled')
def nav(q,name):q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name=re.compile('^'+name)).click();q.wait_for_timeout(450)
def close(q):
 q.wait_for_timeout(450)
 d=q.get_by_role('dialog')
 if d.count() and d.first.is_visible():d.first.get_by_role('button',name='닫기',exact=True).first.click();q.wait_for_timeout(450)
def edit_job(q):
 q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='직업 관리',exact=True).click()
 q.get_by_role('dialog',name='직업 관리').get_by_role('button',name='매장 수정').click()
 return q.get_by_role('dialog',name='직업 편집')
def day(q,date):
 close(q);q.get_by_role('button',name=re.compile('^'+date+' ·')).click();q.wait_for_timeout(450)
def new(q,date,job='매장'):
 day(q,date);d=q.get_by_role('dialog',name='새 근무기록')
 if not d.is_visible():q.get_by_role('button',name='근무 추가',exact=True).click()
 expect(d).to_be_visible();choices=d.locator(".shift-job-options button");choice=choices.filter(has_text=re.compile("^"+job+"$"));expect(choice).to_have_count(1);choice.click(timeout=8000);return d
def save(d,total):
 expect(d.locator('.shift-total strong')).to_contain_text(total)
 d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden()
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split('x'))) for x in os.environ.get('SIGUB_VIEWPORTS','320x568,375x667,768x1024,1440x900').split(',')]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',accept_downloads=True,color_scheme='dark' if w==320 else 'light')
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/?payroll=auto#/calendar')
   d=new(q,'2026-12-07');d.locator('#startTime').fill('09:00');d.locator('#endTime').fill('13:00');save(d,'56,000')
   close(q);d=edit_job(q);panel=d.locator('.job-premium-settings');panel.locator('summary').first.click();panel.get_by_role('button',name='새 근로조건 추가').click()
   panel.get_by_label('평소 근무 일정').select_option('variable')
   panel.get_by_text('언제부터 이 조건을 적용할까요?',exact=True).click();panel.get_by_label('적용 시작일').fill('2026-12-08')
   s=panel.locator('.recurring-payment-settings');s.locator('summary').click();s.get_by_role('button',name=re.compile('반복 항목 추가')).click()
   s.get_by_label('반복 지급 항목 1').select_option('transport');s.get_by_label('반복 지급 금액 1').fill('3000')
   s.get_by_role('button',name=re.compile('반복 항목 추가')).click();s.get_by_label('반복 지급 항목 2').select_option('other');s.get_by_label('반복 지급 명목 2').fill('복장비');s.get_by_label('반복 지급 금액 2').fill('2000')
   expect(s).not_to_contain_text('중복 명목');snap(q,engine,w,'presets',s.locator('.additional-payment-row').first)
   d.get_by_role('button',name='변경 사항 저장').click();expect(q.get_by_role('dialog',name='직업 관리')).to_be_visible();close(q)
   d=new(q,'2026-12-08');expect(d.get_by_label('지급 금액 1',exact=True)).to_have_value('10000');expect(d.get_by_label('지급 금액 2',exact=True)).to_have_value('3000');expect(d.get_by_label('지급 금액 3',exact=True)).to_have_value('2000')
   for i in range(1,4):expect(d.get_by_label('받은 날짜 '+str(i),exact=True)).to_have_value('')
   d.get_by_role('button',name='카페',exact=True).click();expect(d.get_by_label('지급 금액 2',exact=True)).to_have_count(0)
   d.get_by_role('button',name='매장',exact=True).click();expect(d.get_by_label('지급 금액 2',exact=True)).to_have_value('3000')
   d.get_by_role('button',name='추가 수입만 기록',exact=True).click();expect(d.get_by_label('지급 금액 2',exact=True)).to_have_count(0);expect(d.get_by_label('지급 금액 1',exact=True)).to_have_value('')
   d.get_by_role('button',name='근무기록',exact=True).click();expect(d.get_by_label('지급 금액 2',exact=True)).to_have_value('3000')
   d.get_by_label('지급 금액 2',exact=True).fill('4500');d.get_by_role('button',name='카페',exact=True).click()
   expect(d.get_by_label('지급 금액 2',exact=True)).to_have_value('4500');expect(d).to_contain_text('직접 입력한 지급액은 유지했습니다')
   d.get_by_role('button',name='기본 항목으로 바꾸기').click();expect(d.get_by_label('지급 금액 2',exact=True)).to_have_count(0)
   d.get_by_role('button',name='매장',exact=True).click();expect(d.get_by_label('지급 금액 2',exact=True)).to_have_value('3000')
   d.locator('#startTime').fill('09:00');d.locator('#endTime').fill('13:00');d.get_by_label('받은 날짜 2',exact=True).fill('2026-12-09')
   snap(q,engine,w,'autofill',d.locator('.additional-payment-section'));save(d,'61,000')
   close(q);day(q,'2026-12-07');q.locator('.day-record-row').filter(has_text='56,000').get_by_role('button',name='근무기록 편집').click()
   d=q.get_by_role('dialog',name='근무기록 편집');expect(d.get_by_label('지급 금액 2',exact=True)).to_have_count(0);expect(d.locator('.shift-total strong')).to_contain_text('56,000');d.get_by_role('button',name='취소',exact=True).click()
   close(q);nav(q,'월급');q.locator('.payroll-job-filter-grid').get_by_role('button',name='매장',exact=True).click();ledger=q.get_by_role('region',name='월급 수령 내역')
   ledger.get_by_role('button',name='수령 내역 기록').click();ledger.get_by_label('받기로 확인한 실수령액 (원) · 선택').fill('900000');ledger.get_by_role('button',name='입금 추가').click();ledger.get_by_label('월급 입금일 1').fill('2026-12-09');ledger.get_by_label('월급 입금액 1').fill('500000');ledger.get_by_role('button',name='수령 내역 저장').click();expect(ledger).to_contain_text('400,000원')
   panel=q.locator('.payroll-deduction-preview');panel.locator('summary').first.click()
   panel.get_by_label('소득 유형',exact=True).select_option('business');panel.get_by_label('지급액(원)',exact=True).fill('1000000');panel.get_by_label('지급월',exact=True).fill('2026-12');panel.get_by_label('이번 지급 건 과세 대상 금액(원)').fill('1000000');panel.get_by_role('checkbox',name=re.compile('근로자 부담 보험이 공제되지')).check();panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check()
   panel.get_by_role('button',name='예상 지급 내역 저장').click();expect(q.get_by_role('region',name='예상 급여명세서')).to_contain_text('967,000원')
   panel.get_by_label('지급액(원)',exact=True).fill('900000');panel.get_by_label('이번 지급 건 과세 대상 금액(원)').fill('900000');panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check();panel.get_by_role('button',name='예상 지급 내역 저장').click();expect(q.get_by_role('region',name='예상 급여명세서')).to_contain_text('870,300원');expect(ledger).to_contain_text('500,000원');snap(q,engine,w,'estimate',q.get_by_role('region',name='예상 급여명세서'))
   d=edit_job(q);d.get_by_role('button',name='직업 삭제').click();alert=q.get_by_role('alertdialog');expect(alert).to_contain_text('기존 근무와 수령 기록은 유지');alert.get_by_role('button',name='삭제',exact=True).click();q.wait_for_timeout(700);close(q)
   nav(q,'캘린더');d=new(q,'2026-12-09','카페');expect(d.locator('.shift-job-options button')).to_have_count(1);expect(d.locator('.shift-job-options button')).to_have_text('카페');d.get_by_role('button',name='취소',exact=True).click();close(q)
   day(q,'2026-12-08');q.locator('.day-record-row').filter(has_text='61,000').get_by_role('button',name='근무기록 편집').click()
   d=q.get_by_role('dialog',name='근무기록 편집');expect(d.locator('.shift-job-options button')).to_have_count(0);expect(d.locator('.archived-record-job')).to_contain_text('매장 (종료된 직업)');expect(d.locator('.shift-total strong')).to_contain_text('61,000')
   d.locator('#notes').fill('종료 후 수령일 확인');d.get_by_label('받은 날짜 2',exact=True).fill('2026-12-10');snap(q,engine,w,'archived-edit',d.locator('.archived-record-job'));save(d,'61,000')
   close(q);day(q,'2026-12-08');q.locator('.day-record-row').filter(has_text='61,000').get_by_role('button',name='근무기록 편집').click();d=q.get_by_role('dialog',name='근무기록 편집');expect(d.locator('#notes')).to_have_value('종료 후 수령일 확인');expect(d.get_by_label('받은 날짜 2',exact=True)).to_have_value('2026-12-10');expect(d.locator('.shift-total strong')).to_contain_text('61,000');d.get_by_role('button',name='취소',exact=True).click();close(q)
   nav(q,'월급');q.locator('.payroll-job-filter-grid').get_by_role('button',name='매장 (종료된 직업)',exact=True).click();expect(q.get_by_role('region',name='월급 수령 내역')).to_contain_text('500,000원');expect(q.get_by_role('region',name='월급 수령 내역')).to_contain_text('400,000원');expect(q.get_by_role('region',name='예상 급여명세서')).to_contain_text('870,300원')
   nav(q,'통계');q.get_by_role('button',name=re.compile('^수입')).click();a=q.get_by_role('region',name='월급 수령 통계');expect(a).to_contain_text('500,000원');a.get_by_text('입금 내역 (1)',exact=True).click();expect(a).to_contain_text('매장 (종료된 직업)');a.get_by_text('근무월별 남은 금액 (1)',exact=True).click();expect(a).to_contain_text('400,000원');snap(q,engine,w,'archive',a)
   with q.expect_download() as dl:q.get_by_role('button',name='통계 다운로드').click()
   rows=list(csv.reader(open(dl.value.path(),encoding='utf-8-sig')));assert ['2026-12-09','2026-12','매장 (종료된 직업)','500000'] in rows,rows[-10:]
   assert ['2026-12','매장 (종료된 직업)','900000','500000','400000','0'] in rows,rows[-10:]
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1') and not errors,errors
   print('PASS',engine,w,'estimate correction, independent receipts, archived record edit and reopen, new-work exclusion and CSV',flush=True);c.close()
  b.close()
if server:server.shutdown()


"""R114: isolated end-to-end exceptions, no real account or external network."""
import sys,pathlib,functools,http.server,threading,os,re,csv
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r114'));evidence.mkdir(parents=True,exist_ok=True)
def snap(q,e,w,n,locator):
 locator.scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{e}-{w}-{n}.jpg'),type='jpeg',quality=85,animations='disabled')
def edit_job(q):
 q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='직업 관리',exact=True).click()
 q.get_by_role('dialog',name='직업 관리').get_by_role('button',name='매장 수정').click()
 return q.get_by_role('dialog',name='직업 편집')
def save_job(q,d):
 d.get_by_role('button',name='변경 사항 저장').click();expect(q.get_by_role('dialog',name='직업 관리')).to_be_visible()
def close_jobs(q):q.get_by_role('dialog',name='직업 관리').get_by_role('button',name='닫기',exact=True).click()
def report(q):
 q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name=re.compile('^월급')).click()
 q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
 expect(q.locator('.statement-entry-break').first).to_be_visible()
 return q.locator('.statement-entry-break')
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split('x'))) for x in os.environ.get('SIGUB_VIEWPORTS','320x568,375x667,1440x900').split(',')]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',accept_downloads=True)
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/?payroll=sample#/payroll')
   q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
   entries=q.locator('.statement-entry-break');expect(entries.first).to_be_visible()
   old=entries.all_inner_texts();assert old and all('1시간' in t for t in old),old
   d=edit_job(q);d.get_by_role('switch',name='휴게시간 정책',exact=True).click()
   panel=d.locator('.job-premium-settings');panel.locator('summary').first.click()
   panel.get_by_role('button',name='새 근로조건 추가').click();panel.get_by_label('기본 식대').fill('7777')
   panel.get_by_text('언제부터 이 조건을 적용할까요?',exact=True).click();panel.get_by_label('적용 시작일').fill('2026-09-01')
   expect(panel).to_contain_text('정정 이력');save_job(q,d)
   q.get_by_role('dialog',name='직업 관리').get_by_role('button',name='매장 수정').click();d=q.get_by_role('dialog',name='직업 편집');panel=d.locator('.job-premium-settings');panel.locator('summary').first.click()
   panel.get_by_text('근로조건 이력 (2)',exact=True).click();expect(panel).to_contain_text('정정 1');snap(q,engine,w,'policy',panel.get_by_text('근로조건 이력 (2)',exact=True))
   panel.get_by_role('button',name='새 근로조건 추가').click();expect(panel.get_by_label('기본 식대')).to_have_value('7777')
   d.get_by_role('button',name='취소',exact=True).click();close_jobs(q)
   q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name=re.compile('^월급')).click()
   q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
   entries=q.locator('.statement-entry-break');expect(entries.first).to_be_visible();assert entries.all_inner_texts()==old,(old,entries.all_inner_texts())
   snap(q,engine,w,'historical-report',entries.first)
   with q.expect_download() as dl:q.get_by_role('button',name='근무기록 다운로드',exact=True).click()
   rows=list(csv.reader(open(dl.value.path(),encoding='utf-8-sig')));header=rows[0];assert len(rows)>1 and all(r[header.index('break_minutes')]=='60' and r[header.index('calculated_wage')]==r[header.index('stored_wage')] for r in rows[1:]),rows[:3]
   q.goto(base+'/demo/?payroll=auto#/calendar');q.get_by_role('button',name=re.compile('^2026-12-08 ·')).click();q.wait_for_timeout(450)
   if not q.get_by_role('dialog',name='새 근무기록').is_visible():q.get_by_role('button',name='근무 추가',exact=True).click()
   d=q.get_by_role('dialog',name='새 근무기록');d.get_by_role('button',name='매장',exact=True).click();d.locator('#startTime').fill('18:00');d.locator('#endTime').fill('04:00')
   expect(d.locator('.shift-total strong')).to_contain_text('171,000');f=d.get_by_label('받은 날짜 1',exact=True);expect(f).to_have_attribute('max',re.compile(r'^\d{4}-\d{2}-\d{2}$'));f.fill('2099-01-01');expect(d).to_contain_text('받은 날짜는 오늘 이후일 수 없어요.');expect(d.locator('.shift-total strong')).to_contain_text('171,000')
   snap(q,engine,w,'future-receipt',f);d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_visible()
   f.fill('2026-12-08');d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden()
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1') and not errors,errors
   print('PASS',engine,w,'same-date revision roundtrip; historical break/report/CSV preserved; future receipt rejected and corrected',flush=True);c.close()
  b.close()
if server:server.shutdown()


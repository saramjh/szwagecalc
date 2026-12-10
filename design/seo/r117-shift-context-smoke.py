"""R117 boundary and historical context review, no real account or network."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r117'));evidence.mkdir(parents=True,exist_ok=True)
def nav(q,name):q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name=re.compile('^'+name)).click()
def snap(q,e,w,n,locator):
 locator.scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{e}-{w}-{n}.jpg'),type='jpeg',quality=85,animations='disabled')
def close(q):
 q.wait_for_timeout(450)
 d=q.get_by_role('dialog')
 if d.count() and d.first.is_visible():d.first.get_by_role('button',name='닫기',exact=True).first.click()
def open_day(q,date):
 close(q)
 q.get_by_role('button',name=re.compile('^'+date+' ·')).click()
 q.wait_for_timeout(450)
def new(q,date,start,end):
 open_day(q,date)
 d=q.get_by_role('dialog',name='새 근무기록')
 if not d.is_visible():q.get_by_role('button',name='근무 추가',exact=True).click()
 expect(d).to_be_visible();d.get_by_role('button',name='매장',exact=True).click()
 d.locator('#startTime').fill(start);d.locator('#endTime').fill(end)
 return d
def save(d,total):
 expect(d.locator('.shift-total strong')).to_contain_text(total)
 d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden()
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split('x'))) for x in os.environ.get('SIGUB_VIEWPORTS','320x568,375x667,768x1024,1440x900').split(',')]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light')
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/?payroll=auto#/calendar')
   d=new(q,'2026-12-08','18:00','22:00');expect(d.locator('.automatic-premium')).to_contain_text('직업 설정 자동 반영');save(d,'56,000')
   d=new(q,'2026-12-08','09:00','17:00');expect(d.locator('.automatic-premium')).to_contain_text('직업 설정 자동 반영');save(d,'102,000')
   close(q);nav(q,'월급');q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
   expect(q.get_by_role('region',name='저장된 가산수당')).to_contain_text('수당 재확인 필요 1건')
   entries=q.locator('.statement-entry');late=entries.filter(has_text='56,000원');expect(late).to_contain_text('수당 재확인 필요');snap(q,engine,w,'review',q.get_by_role('region',name='저장된 가산수당'))
   nav(q,'캘린더');open_day(q,'2026-12-08');q.locator('.day-record-row').filter(has_text='56,000').get_by_role('button',name='근무기록 편집').click()
   d=q.get_by_role('dialog',name='근무기록 편집');expect(d).to_contain_text('이전 근무기록이 달라져');expect(d.locator('.shift-total strong')).to_contain_text('56,000');snap(q,engine,w,'saved',d.get_by_role('button',name='저장된 수당 다시 계산'))
   d.get_by_role('button',name='저장된 수당 다시 계산').click();expect(d.locator('.shift-total strong')).to_contain_text('79,000');expect(d).to_contain_text('다시 계산한 총액: 56,000원 → 79,000원');snap(q,engine,w,'recalc',d.locator('.shift-warning').filter(has_text='다시 계산한 총액'))
   save(d,'79,000')
   close(q);nav(q,'월급');q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
   expect(q.get_by_role('region',name='저장된 가산수당')).not_to_contain_text('수당 재확인 필요')
   nav(q,'캘린더');d=new(q,'2026-12-09','02:00','06:00');expect(d.locator('.automatic-premium')).to_contain_text('직업 설정 자동 반영');save(d,'79,000')
   d=new(q,'2026-12-08','23:00','04:00');expect(d.locator('.guide-pending')).to_contain_text('다른 근무시간과 겹쳐');expect(d.locator('.guide-pending')).to_contain_text('겹치는 시간을 수정해야 저장할 수 있어요.');expect(d.get_by_role('button',name='저장',exact=True)).to_be_disabled();snap(q,engine,w,'overlap',d.locator('.guide-pending'))
   d.locator('#endTime').fill('02:00');expect(d.get_by_role('button',name='저장',exact=True)).to_be_enabled()
   d.get_by_role('button',name='취소',exact=True).click()
   d=new(q,'2026-12-13','20:00','00:01');expect(d.locator('.guide-pending')).to_contain_text('자정 전후의 주차');expect(d.get_by_role('button',name='저장',exact=True)).to_be_enabled();snap(q,engine,w,'boundary',d.locator('.guide-pending'))
   d.get_by_role('button',name='취소',exact=True).click()
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1') and not errors,errors
   print('PASS',engine,w,'backdated review, preserved wage, explicit recalculation, next-day overlap and week boundary',flush=True);c.close()
  b.close()
if server:server.shutdown()


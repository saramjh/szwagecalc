"""Regression for monthly archived job choices; fixture-only writes, no real auth."""
import csv,functools,http.server,os,pathlib,re,sys,threading
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())))
 threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
out=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r128'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 for engine,w,h in [('webkit',375,667),('chromium',1440,900),('webkit',768,1024),('chromium',320,568)]:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  c=b.new_context(viewport={'width':w,'height':h},service_workers='block',reduced_motion='reduce',has_touch=w<500,accept_downloads=True,color_scheme='dark' if w==320 else 'light')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.goto(base+'/demo/?payroll=sample#/calendar');expect(q.locator('html')).to_have_attribute('data-fixture-client','true')
  q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='직업 관리',exact=True).click()
  q.get_by_role('dialog',name='직업 관리').get_by_role('button',name='매장 수정').click()
  q.get_by_role('button',name='직업 삭제').click();q.get_by_role('alertdialog').get_by_role('button',name='삭제',exact=True).click()
  q.wait_for_timeout(450);d=q.get_by_role('dialog',name='직업 관리')
  if d.is_visible():d.get_by_role('button',name='닫기',exact=True).click()
  q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name=re.compile('^월급')).click()
  report=q.locator('[data-report-month]');grid=q.locator('.payroll-job-filter-grid')
  all_jobs=grid.get_by_role('button',name='모든 직업',exact=True)
  active=grid.get_by_role('button',name='카페',exact=True)
  archived=grid.get_by_role('button',name='매장 (종료된 직업)',exact=True)
  expect(report).to_have_attribute('data-report-month','2026-12')
  expect(archived).to_be_visible();expect(active).to_be_visible()
  all_total=int(report.get_attribute('data-recorded-total'))
  archived.click();expect(archived).to_have_attribute('aria-pressed','true')
  expect(active).to_be_visible();expect(report).to_have_attribute('data-record-count','4')
  archived_total=int(report.get_attribute('data-recorded-total'));assert 0<archived_total<all_total
  with q.expect_download() as dl:q.get_by_role('button',name='근무기록 다운로드').click()
  rows=list(csv.reader(open(dl.value.path(),encoding='utf-8-sig')))
  assert len(rows)==5,rows;assert all(r[0].startswith('2026-12-') and r[1]=='매장' for r in rows[1:]),rows
  print('PASS',engine,w,'December archived history and CSV; other job choices remain',flush=True)
  q.get_by_role('button',name='다음 달').click();expect(report).to_have_attribute('data-report-month','2027-01')
  expect(archived).to_have_count(0);expect(all_jobs).to_have_attribute('aria-pressed','true');expect(active).to_be_visible()
  expect(report).to_have_attribute('data-record-count','0');expect(report).to_have_attribute('data-recorded-total','0')
  grid.scroll_into_view_if_needed();q.screenshot(path=str(out/f'{engine}-{w}-empty-archived.jpg'),type='jpeg',quality=85,animations='disabled')
  print('PASS',engine,w,'January unrelated archived job hidden, selection reset',flush=True)
  q.get_by_role('button',name='이전 달').click();expect(report).to_have_attribute('data-report-month','2026-12')
  expect(archived).to_be_visible();expect(all_jobs).to_have_attribute('aria-pressed','true');expect(report).to_have_attribute('data-recorded-total',str(all_total))
  archived.click();expect(report).to_have_attribute('data-recorded-total',str(archived_total))
  q.get_by_role('button',name='이전 달').click();expect(report).to_have_attribute('data-report-month','2026-11')
  expect(archived).to_have_attribute('aria-pressed','true');expect(report).to_have_attribute('data-record-count','9')
  grid.scroll_into_view_if_needed();q.screenshot(path=str(out/f'{engine}-{w}-historical.jpg'),type='jpeg',quality=85,animations='disabled')
  assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1') and not errors,errors
  print('PASS',engine,w,'history returns and remains selected in relevant month; no overflow or JS errors',flush=True)
  c.close();b.close()
if server:server.shutdown()

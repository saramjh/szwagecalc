"""Fixture-only effective-dated job setting -> applied defaults and prior records."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r107-preview'));evidence.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [(375,667),(1440,900)]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/calendar');q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='직업 관리',exact=True).click();d=q.get_by_role('dialog',name='직업 관리');d.get_by_role('button',name='매장 수정').click();d=q.get_by_role('dialog',name='직업 편집');panel=d.locator('.job-premium-settings');panel.locator('summary').first.click();panel.get_by_role('button',name='근로조건 설정').click()
   panel.get_by_label('적용 시작일').fill('2026-12-01');panel.get_by_label('가산 적용 사업장').select_option('covered');panel.get_by_label('근로주 시작 요일').select_option('1');panel.get_by_role('checkbox',name='야간 가산 기본 적용').check();panel.get_by_role('checkbox',name='연장 가산 기본 적용').check();panel.get_by_role('checkbox',name=re.compile('근로계약 및')).check()
   panel.scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{engine}-{w}-job-policy.jpg'),type='jpeg',quality=80,animations='disabled')
   d.get_by_role('button',name='변경 사항 저장').click();d=q.get_by_role('dialog',name='직업 관리');expect(d).to_be_visible();d.get_by_role('button',name='매장 수정').click();d=q.get_by_role('dialog',name='직업 편집');panel=d.locator('.job-premium-settings');panel.locator('summary').first.click();expect(panel).to_contain_text('현재 적용 시작일 2026-12-01');d.get_by_role('button',name='닫기').click()
   if w<500:q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='계산 도구',exact=True).click()
   else:q.get_by_role('navigation',name='주 메뉴').get_by_role('button',name='계산 도구',exact=True).click()
   q.locator('#start').fill('18:00');q.locator('#end').fill('22:00');q.locator('#carry').click();r=q.get_by_role('region',name='계산기에서 가져온 근무');r.locator('input[type=date]').fill('2026-12-08');r.locator('select').select_option('job-shop');r.get_by_role('button',name='기록 확인하고 저장하기').click();d=q.get_by_role('dialog',name='새 근무기록');panel=d.locator('.payroll-preview');panel.locator('summary').first.click()
   expect(panel.get_by_role('checkbox',name='야간 가산 적용',exact=True)).to_be_checked();expect(panel.get_by_role('checkbox',name='연장 가산 적용',exact=True)).to_be_checked();expect(panel.get_by_role('checkbox',name=re.compile('가산 조건을 확인'))).not_to_be_checked()
   expect(panel).to_contain_text('2026-12-01');button=panel.get_by_role('button',name='이전 근무기록에서 시간 불러오기');expect(button).to_be_visible();button.click();expect(panel.get_by_label('오늘 이 근무 전 일한 시간(분)')).not_to_have_value('');expect(panel.get_by_label('이번 주 이미 일한 기본 근무시간(분)')).not_to_have_value('');assert not errors,errors
   print('PASS',engine,w,'effective-dated policy save/reopen, defaults, prior records suggestion, confirmation required',flush=True);c.close()
  b.close()
if server:server.shutdown()

"""Explicit hour/minute units, weekday preset and exact duration roundtrip."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r111'));evidence.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split("x"))) for x in os.environ.get("SIGUB_VIEWPORTS","375x667,320x568,1440x900").split(",")]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/calendar');q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='직업 관리',exact=True).click();d=q.get_by_role('dialog',name='직업 관리');d.get_by_role('button',name='매장 수정').click();d=q.get_by_role('dialog',name='직업 편집')
   panel=d.locator('.job-premium-settings');panel.locator('summary').first.click();panel.get_by_role('button',name='근로조건 설정').click()
   panel.get_by_text('언제부터 이 조건을 적용할까요?',exact=True).click();panel.get_by_label('적용 시작일').fill('2026-12-01');expect(panel.get_by_label('평소 근무 일정')).to_have_value('variable');expect(panel.locator('.contract-day-row')).to_have_count(0)
   panel.get_by_label('평소 근무 일정').select_option('weekday');expect(panel.locator('.contract-day-row')).to_have_count(7);expect(panel.locator('.contract-day-row').first).to_contain_text('월요일')
   panel.get_by_role('button',name='월~금 8시간 예시 적용').click();expect(panel.locator('.contract-week-total strong')).to_have_text('40시간')
   panel.get_by_label('월요일 계약 근무시간 시간',exact=True).fill('7');panel.get_by_label('월요일 계약 근무시간 분',exact=True).fill('30');expect(panel.locator('.contract-week-total strong')).to_have_text('39시간 30분')
   panel.get_by_role('button',name='금요일 휴무 설정').click();expect(panel.locator('.contract-week-total strong')).to_have_text('31시간 30분')
   for row in panel.locator('.contract-day-row').all():
    row.scroll_into_view_if_needed();boxes=[row.locator('.contract-day-name').bounding_box(),row.locator('input').nth(0).bounding_box(),row.locator('input').nth(1).bounding_box(),row.locator('button').bounding_box()]
    assert all(a['x']+a['width']<=bb['x']+1 for a,bb in zip(boxes,boxes[1:])),(engine,w,boxes)
    assert all(a['width']>=24 and a['height']>=43 for a in boxes[1:]),(engine,w,boxes)
   panel.locator('.contract-weekday-list').scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{engine}-{w}-weekday.jpg'),type='jpeg',quality=85,animations='disabled')
   panel.get_by_label('평소 근무 일정').select_option('fixed');panel.get_by_role('button',name='월~금 8시간 예시 적용').click();expect(panel.locator('.contract-week-total strong')).to_have_text('40시간');panel.get_by_label('하루 계약 근무시간 시간',exact=True).fill('7');panel.get_by_label('하루 계약 근무시간 분',exact=True).fill('30');expect(panel.locator('.contract-week-total strong')).to_have_text('37시간 30분')
   panel.get_by_role('button',name='금요일 근무',exact=True).click();expect(panel.locator('.contract-week-total strong')).to_have_text('30시간')
   panel.get_by_label('평소 근무 일정').select_option('weekday');expect(panel.locator('.contract-week-total strong')).to_have_text('31시간 30분')
   d.get_by_role('button',name='변경 사항 저장').click();d=q.get_by_role('dialog',name='직업 관리');expect(d).to_be_visible();d.get_by_role('button',name='매장 수정').click();d=q.get_by_role('dialog',name='직업 편집');panel=d.locator('.job-premium-settings');panel.locator('summary').first.click();expect(panel).to_contain_text('현재 적용 시작일 2026-12-01');panel.get_by_role('button',name='새 근로조건 추가').click()
   expect(panel.get_by_label('월요일 계약 근무시간 시간',exact=True)).to_have_value('7');expect(panel.get_by_label('월요일 계약 근무시간 분',exact=True)).to_have_value('30');expect(panel.locator('.contract-week-total strong')).to_have_text('31시간 30분')
   assert not errors,errors;print('PASS',engine,w,'unknown default, Monday-first, 7h30, rest day, fixed/weekday totals, persistence, no overlap',flush=True);c.close()
  b.close()
if server:server.shutdown()

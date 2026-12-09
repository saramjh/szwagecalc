"""Beginner flow: observed facts, incomplete settings save, unknown tax, later confirmed job facts."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r112'));evidence.mkdir(parents=True,exist_ok=True)
def snap(q,e,w,n,locator):
 locator.scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{e}-{w}-{n}.jpg'),type='jpeg',quality=85,animations='disabled')
def job(q):
 q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='직업 관리',exact=True).click()
 d=q.get_by_role('dialog',name='직업 관리');d.get_by_role('button',name='매장 수정').click()
 d=q.get_by_role('dialog',name='직업 편집');p=d.locator('.job-premium-settings');p.locator('summary').first.click();return d,p
def date(p,v):
 p.get_by_text('언제부터 이 조건을 적용할까요?',exact=True).click();p.get_by_label('적용 시작일').fill(v)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split("x"))) for x in os.environ.get("SIGUB_VIEWPORTS","375x667,320x568,1440x900").split(",")]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/calendar');d,panel=job(q);panel.get_by_role('button',name='근로조건 설정').click();date(panel,'2026-12-01')
   panel.get_by_role('radio',name='5명 이상',exact=True).check()
   panel.get_by_role('radio',name='별도로 정한 수당이 있어요',exact=True).check()
   expect(panel.get_by_label('가산 적용 사업장')).to_have_value('unknown');expect(panel.get_by_label('근로주 시작 요일')).to_have_count(0)
   expect(panel.locator('.guide-result')).to_contain_text('확인 필요')
   for row in panel.locator('.guide-choice').all():
    row.scroll_into_view_if_needed();rb=row.bounding_box();a=row.locator('input').bounding_box();bb=row.locator('span').first.bounding_box()
    assert rb['height']>=43 and a['width']>=17 and a['x']+a['width']<=bb['x']+1,(w,rb,a,bb)
   snap(q,engine,w,'questions',panel.locator('.guide-question').first)
   tax=d.locator('.job-deduction-settings');tax.locator('summary').first.click();expect(tax.get_by_label('직업 소득 유형')).to_have_value('');expect(tax.locator('.tax-mode-guide')).to_contain_text('선택하지 않아도')
   tax.get_by_text('어디서 확인할 수 있나요?',exact=True).click();expect(tax.locator('.guide-advanced')).to_contain_text('원천징수영수증');snap(q,engine,w,'tax',tax.locator('.tax-mode-guide'))
   d.get_by_role('button',name='변경 사항 저장').click();d=q.get_by_role('dialog',name='직업 관리');expect(d).to_be_visible();d.get_by_role('button',name='매장 수정').click();d=q.get_by_role('dialog',name='직업 편집');panel=d.locator('.job-premium-settings');panel.locator('summary').first.click();expect(panel).to_contain_text('현재 적용 시작일 2026-12-01')
   panel.get_by_role('button',name='새 근로조건 추가').click();expect(panel.get_by_role('radio',name='5명 이상',exact=True)).to_be_checked();expect(panel.get_by_label('가산 적용 사업장')).to_have_value('unknown')
   # Contract-only option must not auto-seed any rate.
   panel.get_by_label('가산 적용 사업장').select_option('contract');expect(panel.get_by_label('야간 추가 비율(%)')).to_have_value('')
   panel.get_by_role('button',name='비율을 모르겠어요 · 나중에 확인').click();expect(panel.get_by_label('가산 적용 사업장')).to_have_value('unknown')
   panel.get_by_label('가산 적용 사업장').select_option('covered');expect(panel.locator('.guide-result')).to_contain_text('일부 조건 확인 필요');expect(panel.get_by_label('근로주 시작 요일')).to_have_value('')
   panel.get_by_role('radio',name='아니요 · 일반 근로 기준을 확인했어요').check();panel.get_by_role('radio',name='정기 휴일 또는 정기 휴일이 없음을 확인했어요').check();panel.get_by_label('근로주 시작 요일').select_option('1');expect(panel.locator('.guide-result')).to_contain_text('확인한 조건으로 자동 계산')
   snap(q,engine,w,'ready',panel.locator('.guide-result'))
   # Cancel unsaved new conditions; previous unknown policy remains.
   panel.get_by_role('button',name='새 조건 입력 취소').click();d.get_by_role('button',name='취소',exact=True).click();d=q.get_by_role('dialog',name='직업 관리');d.get_by_role('button',name='닫기',exact=True).click()
   day=q.get_by_role('button',name=re.compile('^2026-12-08 ·'));day.click();q.wait_for_timeout(450)
   if not q.get_by_role('dialog',name='새 근무기록').is_visible():q.get_by_role('button',name='근무 추가',exact=True).click()
   d=q.get_by_role('dialog',name='새 근무기록');d.get_by_role('button',name='매장',exact=True).click();d.locator('#startTime').fill('18:00');d.locator('#endTime').fill('04:00')
   expect(d.locator('.guide-pending')).to_contain_text('6시간');expect(d.locator('.guide-pending')).to_contain_text('미확인 수당');expect(d.locator('.shift-total strong')).to_contain_text('115,000')
   snap(q,engine,w,'pending',d.locator('.guide-pending'));d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden()
   assert not errors,errors;print('PASS',engine,w,'unknown saved/reopened, explicit verification, rates not guessed, pending base save, tax guidance and alignment',flush=True);c.close()
  b.close()
if server:server.shutdown()

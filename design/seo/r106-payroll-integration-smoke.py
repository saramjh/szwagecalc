"""Network-isolated candidate verification: save/reopen, monthly/CSV, official tax table."""
import sys,pathlib,functools,http.server,threading,os,re,csv
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r106-preview'));evidence.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [(375,667),(320,568),(1440,900)]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light',accept_downloads=True)
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/tools/hourly-pay');expect(q.locator('#calculator')).to_be_visible()
   q.locator('#start').fill('18:00');q.locator('#end').fill('04:00');q.locator('#carry').click()
   r=q.get_by_role('region',name='계산기에서 가져온 근무');r.locator('input[type=date]').fill('2026-12-08');r.locator('select').select_option('job-shop');r.get_by_role('button',name='기록 확인하고 저장하기').click()
   d=q.get_by_role('dialog',name='새 근무기록');expect(d).to_be_visible();panel=d.locator('.payroll-preview');expect(panel).to_be_visible();panel.locator('summary').first.click()
   panel.get_by_role('checkbox',name='야간 가산 적용',exact=True).check()
   tip=panel.get_by_role('button',name='야간 가산 적용 설명');tip.scroll_into_view_if_needed();before=tip.bounding_box()
   if w<500:tip.tap()
   else:tip.hover()
   expect(panel.get_by_role('tooltip')).to_be_visible();t=panel.get_by_role('tooltip').bounding_box();assert t['x']>=0 and t['x']+t['width']<=w+1,(engine,w,t);assert before==tip.bounding_box()
   q.keyboard.press('Escape');expect(panel.get_by_role('tooltip')).to_have_count(0)
   panel.get_by_role('checkbox',name='연장 가산 적용',exact=True).check()
   panel.get_by_label('오늘 이 근무 전 일한 시간(분)').fill('0');panel.get_by_label('이번 주 이미 일한 기본 근무시간(분)').fill('0')
   panel.get_by_role('checkbox',name=re.compile('가산 조건을 확인')).check()
   expect(panel.locator('.premium-timeline')).to_be_visible();expect(panel.locator('.payroll-breakdown').last.locator('div:last-child dd')).to_have_text('161,000원')
   panel.locator('.premium-timeline').scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{engine}-{w}-timeline.jpg'),type='jpeg',quality=80,animations='disabled')
   panel.get_by_role('button',name='기록에 적용',exact=True).click();expect(d.locator('.shift-total strong')).to_contain_text('161,000')
   # Confirm imported calculator inputs after the resulting ledger wage changed.
   checks=d.get_by_role('checkbox').all()
   for ck in checks:
    if not ck.is_checked() and ck.is_visible():
     label=ck.evaluate('e=>e.parentElement.innerText')
     if '가져' in label or '저장' in label or '계산기' in label or '확인' in label:ck.check()
   d.get_by_role('button',name='저장',exact=True).click();expect(d).to_be_hidden(timeout=10000)
   q.get_by_role('button',name=re.compile('^2026-12-08 ·')).click()
   row=q.locator('.day-record-row').filter(has_text='161,000');expect(row).to_be_visible();row.get_by_role('button',name='근무기록 편집').click()
   edit=q.get_by_role('dialog',name='근무기록 편집');
   if not edit.count():edit=q.locator('.ledger-record-editor').filter(has_text='가산수당')
   expect(edit).to_be_visible();expect(edit.locator('.shift-total strong')).to_contain_text('161,000');expect(edit.locator('.payroll-saved-label')).to_contain_text('저장됨')
   edit.get_by_role('button',name='취소',exact=True).click();expect(edit).to_be_hidden()
   # Close day modal (if still present) and navigate without reloading the fixture.
   close=q.get_by_role('button',name='닫기',exact=True)
   if close.count() and close.last.is_visible():close.last.click()
   nav=q.get_by_role('navigation',name='주 메뉴');nav.get_by_role('button',name=re.compile('^월급')).click()
   expect(q.locator('.payroll-premium-summary')).to_be_visible();expect(q.locator('.payroll-premium-summary')).to_contain_text('46,000원')
   expect(q.locator('.statement-entry').filter(has_text='161,000')).to_be_visible()
   # Real browser download, not simulated CSV output.
   with q.expect_download() as dl:q.get_by_role('button',name='근무기록 다운로드').click()
   file=dl.value.path()
   rows=list(csv.DictReader(open(file,encoding='utf-8-sig')))
   matches=[r for r in rows if r['date']=='2026-12-08' and r['stored_wage']=='161000']
   assert len(matches)==1 and matches[0]['night_premium']=='34500' and matches[0]['overtime_premium']=='11500' and matches[0]['calculated_wage']=='161000',matches
   q.locator('.payroll-job-filter-grid').get_by_role('button',name=re.compile('매장')).click()
   panel=q.locator('.payroll-deduction-preview');expect(panel).to_be_visible();panel.locator('summary').first.click()
   panel.get_by_label('지급액(원)',exact=True).fill('2000000');panel.get_by_label('지급월',exact=True).fill('2026-12');panel.get_by_label('소득 유형',exact=True).select_option('employee')
   panel.get_by_label('월 과세급여 (비과세·학자금 제외, 원)').fill('2000000')
   for name in ['국민연금','건강보험','고용보험']:panel.get_by_label(name,exact=True).select_option('no')
   panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check()
   expect(panel.locator('.payroll-breakdown>div:last-child dd')).to_have_text('1,978,530원')
   panel.locator('.payroll-breakdown').scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{engine}-{w}-net.jpg'),type='jpeg',quality=80,animations='disabled')
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   assert not errors,errors;print('PASS',engine,w,'tooltip, explicit premium save, reopen, month, CSV, NTS table 1,978,530 KRW',flush=True);c.close()
  b.close()
if server:server.shutdown()

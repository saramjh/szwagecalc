"""Offline acquisition preview only: new/returning accounts, real UI paths,
explicit rates and per-record breaks, confirmed monthly summary, zero external calls."""
import sys,os,pathlib,functools,http.server,threading,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
  def end_headers(self):
   # Mirror the actual Pages preview header, including the blocked CDN fonts.
   self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; frame-src 'self'; object-src 'none'; form-action 'none'; base-uri 'none'")
   super().end_headers()
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())))
 threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
out=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r129'));out.mkdir(parents=True,exist_ok=True)
def money(loc):return int(re.sub(r'[^0-9]','',loc.inner_text()))
def shot(q,name):q.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=86,animations='disabled')
def fits(q,loc):
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 assert loc.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),loc.evaluate('e=>[e.scrollWidth,e.clientWidth]')
with sync_playwright() as p:
 for engine,w,h in [('webkit',375,667),('chromium',1440,900),('webkit',768,1024),('chromium',320,568)]:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for scenario in ['new','existing']:
   c=b.new_context(viewport={'width':w,'height':h},color_scheme='dark' if w==320 else 'light',timezone_id='Asia/Seoul',service_workers='block',reduced_motion='reduce',has_touch=w<500)
   external=[];errors=[]
   def block(r):
    if r.request.url.startswith(base+'/') or r.request.url.startswith('data:'):r.continue_()
    else:external.append(r.request.url);r.abort()
   c.route('**/*',block);q=c.new_page();q.on('pageerror',lambda e:errors.append(str(e)))
   tag=f'{engine}-{w}-{scenario}'
   q.goto(base+'/?scenario='+scenario);expect(q.get_by_role('button',name='가상 로그인으로 확인하기')).to_be_visible(timeout=15000)
   expect(q.frame_locator('iframe[title*="가상 근무기록"]').locator('.v02-summary')).to_be_visible(timeout=15000)
   q.locator('.public-actions a').click();q.wait_for_url(base+'/hourly-pay/')
   q.locator('#rate').fill('13000')
   expect(q.locator('#result')).to_have_text('104,000원')
   q.locator('#carry').click();q.wait_for_url(base+'/')
   expect(q.locator('.public-import-preview')).to_contain_text('104,000원')
   expect(q.frame_locator('iframe[title*="가상 근무기록"]').locator('.v02-summary')).to_be_visible(timeout=15000)
   q.get_by_role('button',name='가상 로그인으로 확인하기').click()
   expect(q.locator('html')).to_have_attribute('data-fixture-client','true')
   panel=q.locator('.calculator-import');expect(panel).to_be_visible(timeout=15000)
   expect(panel).to_contain_text('104,000원')
   choose=panel.locator('select')
   if scenario=='new':
    expect(choose.locator('option:checked')).to_have_text('기본 직업')
    config=panel.get_by_role('button',name='시급 설정하고 계속하기')
    expect(config).to_be_enabled(timeout=10000)
    fits(q,panel);shot(q,tag+'-import')
    date=panel.locator('input[type=date]').input_value()
    config.click()
    rate=q.get_by_role('dialog',name='시급 설정')
    expect(rate).to_be_visible()
    expect(rate.locator('#hourlyRate')).to_have_value('13,000')
    expect(rate.locator('#effectiveDate')).to_have_value(date)
    expect(rate).to_contain_text('계산기에서 가져온 시급입니다.')
    fits(q,rate);shot(q,tag+'-rate')
    rate.get_by_role('button',name='저장',exact=True).click()
    expect(rate).to_be_hidden(timeout=10000)
    expect(panel).to_contain_text('등록 시급 13,000원')
   else:
    expect(choose).to_have_value('')
    choose.select_option('job-cafe')
    expect(panel).to_contain_text('등록 시급 12,000원')
    expect(panel).to_contain_text('계산기 입력값과 다릅니다.')
    expect(panel.get_by_role('button',name='시급 설정하고 계속하기')).to_have_count(0)
   summary=q.locator('.v02-summary')
   expect(summary).to_be_visible()
   before=money(summary.locator('.v02-total strong'))
   panel.get_by_role('button',name='기록 확인하고 저장하기').click()
   dialog=q.get_by_role('dialog',name='새 근무기록')
   expect(dialog).to_be_visible(timeout=10000)
   expect(dialog.locator('#hourlyRateDisplay')).to_have_value('13,000원' if scenario=='new' else '12,000원')
   expect(dialog.locator('#startTime')).to_have_value('09:00')
   expect(dialog.locator('#endTime')).to_have_value('18:00')
   # This must use the production-compatible v1 UI, not premium fixture fields.
   rest=dialog.get_by_role('checkbox',name='이번 기록에 계산기의 무급 휴게 60분 적용')
   expect(rest).to_be_checked()
   rest.uncheck()
   expect(dialog.locator(".shift-total strong")).to_have_text("117,000원" if scenario=="new" else "108,000원")
   rest.check()
   total='104,000원' if scenario=='new' else '96,000원'
   expect(dialog.locator('.shift-total strong')).to_have_text(total)
   confirm=dialog.get_by_role('checkbox',name='계산 조건과 저장 금액을 확인했습니다.')
   expect(confirm).not_to_be_checked()
   save=dialog.get_by_role("button",name="저장",exact=True)
   expect(save).to_be_disabled()
   confirm.check()
   for label in dialog.locator(".calculator-import-review label").all():
    assert label.locator("input").evaluate("e=>e.getBoundingClientRect().width<=20"),label.inner_text()
    assert label.locator("span").evaluate("e=>e.getBoundingClientRect().width>120&&e.getBoundingClientRect().height<100"),label.inner_text()
   fits(q,dialog);shot(q,tag+'-review')
   dialog.get_by_role('button',name='저장',exact=True).click()
   expect(dialog).to_be_hidden(timeout=12000)
   expect(panel).to_have_count(0)
   expect(summary.get_by_role('status')).to_have_text('근무기록 저장 완료',timeout=15000)
   expect(summary.locator('.v02-total strong')).to_have_text(f'{before+(104000 if scenario=="new" else 96000):,}원')
   if scenario=='new':expect(summary.locator('.v02-month-meta')).to_contain_text('1건')
   fits(q,summary);shot(q,tag+'-saved')
   assert q.evaluate('sessionStorage.getItem("sigub-calculator-draft-v1")===null')
   assert not errors,errors
   assert not external,external
   print('PASS',tag,'draft / rate safety / explicit break / verified monthly total / no external traffic',flush=True)
   c.close()
  b.close()
if server:server.shutdown()

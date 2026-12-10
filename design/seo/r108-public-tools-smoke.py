"""Actual standalone public tools; verify calculation parity and explicit public-to-demo handoff."""
import sys,pathlib,functools,http.server,threading,os,re
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r108-public'));evidence.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [(375,667),(1440,900)]:
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='light')
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   for key,name in [('night-pay','야간수당 계산기'),('overtime-pay','연장근로수당 계산기'),('holiday-pay','휴일근로수당 계산기'),('net-pay','알바 실수령액 계산기'),('withholding-tax','3.3% 세금 계산기'),('social-insurance','4대보험 계산기')]:
    q.goto(base+'/'+key+'/');panel=q.locator('.advanced-calculator');expect(panel).to_be_visible();expect(panel.get_by_role('heading',name=re.compile(name))).to_be_visible()
    assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(key,w)
    if key in ['night-pay','overtime-pay','holiday-pay']:
     if key=='overtime-pay':
      panel.get_by_label('오늘 이 근무 전 일한 시간 시간').fill('0');panel.get_by_label('이번 주 이미 일한 기본 근무시간 시간').fill('0')
     if key=='holiday-pay':panel.get_by_label('이 휴일에 앞서 일한 시간 시간').fill('0')
     panel.get_by_role('checkbox',name=re.compile('가산 조건을 확인')).check()
     expected={'night-pay':'144,000원','overtime-pay':'114,000원','holiday-pay':'168,000원'}[key]
     expect(panel.locator('.payroll-breakdown').last.locator('div:last-child dd')).to_have_text(expected)
    else:
     if key=='net-pay':
      panel.get_by_label('소득 유형',exact=True).select_option('employee');panel.get_by_label('월 과세급여 (비과세·학자금 제외, 원)').fill('2000000')
     if key=='withholding-tax':
      panel.get_by_label('이번 지급 건 과세 대상 금액(원)').fill('2000000');panel.get_by_role('checkbox',name=re.compile('근로자 부담 보험이 공제되지')).check()
     else:
      for n in ['국민연금','건강보험','고용보험']:panel.get_by_label(n,exact=True).select_option('yes' if key=='social-insurance' else 'no')
      if key=='social-insurance':
       panel.get_by_label('확정 기준소득월액(원)').fill('2000000');panel.get_by_label('보수월액(원)',exact=True).fill('2000000');panel.get_by_label('보험 산정 보수(원)').fill('2000000');panel.get_by_label('장기요양보험').select_option('yes')
     panel.get_by_role('checkbox',name=re.compile('동일 지급처')).check()
     expected={'net-pay':'1,978,530원','withholding-tax':'1,934,000원','social-insurance':'1,805,652원'}[key]
     expect(panel.locator('.payroll-breakdown>div:last-child dd')).to_have_text(expected)
    panel.locator('.payroll-breakdown').last.scroll_into_view_if_needed();q.screenshot(path=str(evidence/f'{engine}-{w}-{key}.jpg'),type='jpeg',quality=82,animations='disabled')
   q.goto(base+'/night-pay/');panel=q.locator('.advanced-calculator');panel.get_by_role('checkbox',name=re.compile('가산 조건을 확인')).check();panel.get_by_role('button',name='미리보기 장부에서 확인').click()
   expect(q.get_by_role('region',name='계산기에서 가져온 근무')).to_contain_text('144,000원',timeout=15000);assert '/demo/' in q.url;assert q.evaluate('sessionStorage.getItem("sigub-calculator-draft-v1")===null')
   assert not errors,errors
   print('PASS',engine,w,'6 public tools exact totals + public to isolated ledger handoff',flush=True);c.close()
  b.close()
if server:server.shutdown()

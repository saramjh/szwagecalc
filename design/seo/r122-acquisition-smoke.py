"""Public acquisition preview browser smoke: all tools, guest home/community, editorial."""
import sys,os,pathlib,functools,http.server,threading
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
  def end_headers(self):
   self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; frame-src 'self'; object-src 'none'; form-action 'none'; base-uri 'none'")
   super().end_headers()
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
out=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/sigub-r122'));out.mkdir(parents=True,exist_ok=True)
tools=['hourly-pay','work-time','weekly-holiday-pay','night-pay','overtime-pay','holiday-pay','net-pay','withholding-tax','social-insurance']
routes=[*['/'+x+'/' for x in tools],'/rights/','/rights/page/13/','/rights/wage-arrears/','/rights/rest-time-001/','/rights/insurance/','/rights/minimum-wage/','/','/#/community','/#/rights/rest-time-001']
with sync_playwright() as p:
 for name,w,h in [('webkit',375,667),('chromium',1440,900),('webkit',768,1024),('chromium',320,568)]:
  b=p.webkit.launch(headless=True) if name=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  c=b.new_context(viewport={'width':w,'height':h},color_scheme='dark' if w==320 else 'light',service_workers='block',reduced_motion='reduce',has_touch=w<500)
  external=[]
  def block(r):
   if r.request.url.startswith(base+'/') or r.request.url.startswith('data:'):r.continue_()
   else:external.append(r.request.url);r.abort()
  c.route('**/*',block)
  q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  for path in routes:
   q.goto(base+path,wait_until='domcontentloaded');q.wait_for_timeout(150)
   if path=='/':
    expect(q.locator('.public-pitch')).to_be_visible(timeout=12000)
    expect(q.get_by_role('button',name='가상 로그인으로 확인하기')).to_be_visible()
    expect(q.locator('.public-seo-links a')).to_have_count(11)
    panel=q.locator('.public-actions')
   elif path=='/hourly-pay/':
    expect(q.locator('#result')).to_have_text('96,000원');panel=q.locator('.record-rights-story')
    expect(panel.locator('#story-carry')).to_be_enabled()
   else:
    panel=q.locator('.acquisition-panel');expect(panel).to_have_count(1,timeout=12000)
    expect(panel).to_be_visible()
    if path=='/#/community':expect(panel.get_by_role('button',name='가상 로그인으로 확인하기')).to_be_visible()
    elif path.startswith('/#/'):expect(panel.get_by_role('button',name='무료 근무기록 시작하기')).to_be_visible()
    else:expect(panel.locator('a[data-acquisition-cta]')).to_have_attribute('href','/')
   panel.scroll_into_view_if_needed();assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(name,w,path,q.evaluate('document.documentElement.scrollWidth'))
   assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(name,w,path,'panel overflow')
   if path in ['/work-time/','/weekly-holiday-pay/','/night-pay/','/net-pay/','/rights/','/rights/wage-arrears/','/','/#/community']:
    q.screenshot(path=str(out/f'{name}-{w}-{path.strip("/").replace("/","-").replace("#","hash") or "home"}.jpg'),type='jpeg',quality=82,animations='disabled')
   print('PASS',name,w,path,flush=True)
  # Valid calculation draft survives preview handoff to actual guest landing; no real auth.
  q.goto(base+'/hourly-pay/');q.locator('#rate').fill('10000');expect(q.locator('#result')).to_have_text('80,000원');q.locator('#story-carry').click();q.wait_for_url(base+'/')
  expect(q.locator('.public-import-preview')).to_contain_text('80,000원')
  q.get_by_role('button',name='가상 로그인으로 확인하기').click()
  expect(q.locator('html')).to_have_attribute('data-fixture-client','true')
  expect(q.locator('.v02-preview-label')).to_contain_text('가상 데이터',timeout=12000)
  assert not errors,errors
  assert not external,external
  print('PASS',name,w,'synthetic auth, carried draft, no external requests',flush=True)
  c.close();b.close()
if server:server.shutdown()

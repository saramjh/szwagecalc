"""Real headless Chromium, isolated fixture UI; no remote calls or real user data."""
import sys, pathlib, functools, http.server, threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve(); out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
assert root.name=='r87-badge-fixture-build' and (root/'index.html').exists()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync','--no-first-run'])
 for w,h,theme in [(1440,1000,'light'),(830,900,'light'),(390,844,'light'),(320,740,'dark')]:
  ctx=b.new_context(viewport={'width':w,'height':h},color_scheme=theme,service_workers='block')
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(base+'/?scenario=badge-stress#/badges');page.locator('.achievements-page').wait_for(timeout=20000)
  page.wait_for_function("document.querySelector('[data-badge=\"records-50\"]')?.dataset.earned === 'true'")
  items=page.locator('.achievement-item'); assert items.count()==26
  assert page.locator('.achievement-group').count()==7
  assert page.locator('.achievement-seal[data-family]').evaluate_all("els=>new Set(els.map(e=>e.dataset.family)).size")==7
  assert page.locator('[data-badge="clock-30"]').get_attribute('data-earned')=='true'
  assert page.locator('[data-badge="return-30"]').get_attribute('data-earned')=='true'
  assert page.locator('[data-badge="records-500"]').get_attribute('data-earned')=='false'
  assert page.locator('[data-badge="records-500"] .achievement-meta').inner_text().find('남음')>=0
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert page.locator('.achievement-item').evaluate_all("es=>es.every(e=>e.scrollWidth<=e.clientWidth+1)")
  earned=page.locator('.achievement-item[data-earned=true]').count();assert 0<earned<26
  assert int(page.get_by_role('progressbar').get_attribute('aria-valuemax'))==26
  page.screenshot(path=str(out/f'badges-{w}-{theme}.png'),full_page=True)
  page.get_by_role('button',name='획득',exact=True).click();assert items.count()==earned
  page.get_by_role('button',name='미획득',exact=True).click();assert items.count()==26-earned
  page.get_by_role('button',name='전체',exact=True).click();assert items.count()==26
  page.reload();page.wait_for_function("document.querySelector('[data-badge=\"records-50\"]')?.dataset.earned === 'true'")
  assert page.locator('.achievement-item[data-earned=true]').count()==earned
  assert not errors,errors
  print(f'PASS {w} {theme}: 26 badges / seven groups / {earned} earned, filters, progress, retention, no overflow',flush=True)
  ctx.close()
 # Fixture-only, use actual route visits to earn the three page badges.
 ctx=b.new_context(viewport={'width':390,'height':844},service_workers='block')
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
 page=ctx.new_page();page.goto(base+'/?scenario=empty#/badges');page.locator('.achievements-page').wait_for();page.wait_for_function("!document.querySelector('.achievements-page [role=status]')")
 assert page.locator('.achievement-item[data-earned=true]').count()==0
 for route in ['payroll','analytics','rights']:
  page.goto(base+'/?scenario=empty#/'+route)
  page.wait_for_function("k=>JSON.parse(localStorage.getItem('sigub-preview-badges-v1:empty:incubator-user')||'{}').earned?.[k]",arg={'payroll':'report','analytics':'analytics','rights':'rights'}[route])
 page.goto(base+'/?scenario=empty#/badges');page.wait_for_function("document.querySelector('[data-badge=\"care-all\"]')?.dataset.earned === 'true'")
 assert page.locator('.achievement-item[data-earned=true]').count()==4
 print('PASS empty account and three page activities: exactly four care badges',flush=True)
 ctx.close();b.close()
server.shutdown()

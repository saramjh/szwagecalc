import sys,pathlib,functools,http.server,threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve(); assert (root/'rights/minimum-wage/index.html').exists()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 for width,theme in [(1440,'light'),(390,'light'),(320,'dark')]:
  ctx=b.new_context(viewport={'width':width,'height':900},color_scheme=theme,service_workers='block');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def go(path):
   assert page.goto(base+path).status==200;assert page.locator('h1').count()==1;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),path
  go('/hourly-pay/');page.locator('#rate').fill('10700');assert page.locator('#result').inner_text()=='85,600원';page.locator('#start').fill('22:00');page.locator('#end').fill('06:00');page.locator('#break').fill('30');assert page.locator('#result').inner_text()=='80,250원';assert page.locator('#next-day').is_visible();page.locator('#break').fill('480');assert page.locator('#carry').is_disabled();page.locator('#break').fill('30');assert page.locator('#carry').is_enabled();page.locator('#carry').click();page.wait_for_url(base+'/');draft=page.evaluate("JSON.parse(sessionStorage.getItem('sigub-calculator-draft-v1'))");assert draft['amount']==80250
  go('/work-time/');page.locator('#time-start').fill('22:00');page.locator('#time-end').fill('06:00');page.locator('#time-break').fill('30');assert page.locator('#result').inner_text()=='7시간 30분';page.locator('#time-end').fill('22:00');assert page.locator('#result').inner_text()=='계산할 수 없습니다'
  go('/weekly-holiday-pay/');page.locator('#holiday-attendance').select_option('yes');assert page.locator('#result').inner_text()=='42,800원';page.locator('#holiday-hours').fill('14.75');assert '미충족' in page.locator('#result').inner_text();page.locator('#holiday-hours').fill('40');assert page.locator('#result').inner_text()=='85,600원';page.locator('#holiday-attendance').select_option('unknown');assert page.locator('#result').inner_text()=='조건을 확인하세요'
  go('/rights/');assert page.locator('.editorial-story[data-article-id]').count()==150;page.wait_for_selector('#rights-index-root[data-hydrated=true]');page.get_by_label('실제 사례 포함 글만 보기').check();assert page.locator('.editorial-story[data-article-id]').count()==103;page.get_by_role('button',name='근무시간·휴게').click();assert page.locator('.editorial-story[data-article-id]').count()==12;page.get_by_label('실제 사례 포함 글만 보기').uncheck();page.get_by_role('button',name='전체',exact=True).click();page.get_by_role('searchbox').fill('주휴수당');assert page.locator('.editorial-feature').count()==0;assert page.locator('.editorial-story[data-article-id]').count()>0;go('/rights/minimum-wage/');assert '2,236,300원' in page.locator('table').inner_text();go('/rights/rest-time-001/');assert page.get_by_role('heading',name='공식 출처').count()==1;assert page.locator('.rights-case').count()==1
  assert not errors,errors;print('PASS',width,theme,'3 calculators, carry, guides, no horizontal overflow',flush=True);ctx.close()
 ctx=b.new_context(java_script_enabled=False,viewport={'width':390,'height':844});page=ctx.new_page();assert page.goto(base+'/rights/').status==200;assert page.locator('.editorial-story[data-article-id]').count()==150;assert page.goto(base+'/').status==200;assert page.locator('a[href="/hourly-pay/"]').count()>=1;print('PASS JavaScript-disabled discoverability',flush=True);ctx.close();b.close()
server.shutdown()

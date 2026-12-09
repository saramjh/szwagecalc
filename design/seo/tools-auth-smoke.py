"""Actual document boot before JS, and identical public calculator/rights shells."""
import sys,pathlib,functools,http.server,threading,re
from playwright.sync_api import sync_playwright
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 for w,theme in [(1440,'light'),(830,'light'),(390,'light'),(320,'dark')]:
  c=b.new_context(viewport={'width':w,'height':844},color_scheme=theme,reduced_motion='reduce' if theme=='dark' else 'no-preference',service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def geom():return q.evaluate('''()=>Object.fromEntries(['.workspace-header','.v02-sidebar','.v02-content'].map(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return [s,{x:r.x,w:r.width,y:r.y,position:getComputedStyle(e).position}]}))''')
  q.goto(base+'/rights/',wait_until='domcontentloaded');q.locator('.workspace-header').wait_for();ref=geom()
  for path,title in [('/hourly-pay/','시급 계산기'),('/work-time/','근무시간 계산기'),('/weekly-holiday-pay/','주휴수당 계산기'),('/rights/minimum-wage/','권리 가이드')]:
   q.goto(base+path,wait_until='domcontentloaded');nav=q.get_by_role('navigation',name='주 메뉴');assert nav.get_by_role('link',name=title,exact=True).get_attribute('aria-current')=='page';q.evaluate('scrollTo(0,0)');cur=geom()
   for s in ref:
    for k in ['x','w','y']:assert abs(ref[s][k]-cur[s][k])<=1,(w,path,s,k,ref[s],cur[s])
    assert ref[s]['position']==cur[s]['position']
   assert q.get_by_role('navigation',name='무료 계산 도구').count()==1
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,path)
   q.evaluate('scrollTo(0,600)');q.wait_for_timeout(80);after=geom();assert abs(after['.workspace-header']['y'])<=1;assert abs(after['.v02-sidebar']['y']-cur['.v02-sidebar']['y'])<=1,(w,path,cur,after)
  assert not errors,errors;print('PASS tools shell',w,theme,flush=True)
  # Hold the real compiled app bundle before it runs, not the auth lock alone.
  held=[]
  q.route(re.compile(r'/static/js/main\.[a-f0-9]+\.js(?:\?.*)?$'),lambda route:held.append(route));q.goto(base+'/?auth_boot_check=1',wait_until='commit');boot=q.locator('#sigub-boot');boot.wait_for(state='visible',timeout=15000);assert q.locator('#sigub-search-fallback').is_hidden();assert boot.locator('img').evaluate('e=>e.complete&&e.naturalWidth>0');assert boot.locator('i').evaluate('e=>getComputedStyle(e).animationName')==('none' if theme=='dark' else 'sigub-auth-progress');assert boot.get_by_text('로그인 상태 확인 중…').is_visible();assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1');q.wait_for_timeout(150);assert held;held[0].continue_();q.locator('.sigub-public').wait_for(timeout=20000);assert boot.count()==0;assert not q.evaluate('document.documentElement.hasAttribute("data-sigub-boot")');print('PASS pre-React brand first paint and release',w,theme,flush=True);c.close()
 b.close()
if server:server.shutdown()

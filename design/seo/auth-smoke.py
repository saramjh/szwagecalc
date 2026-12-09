"""Test the actual production-mode pending branch with an isolated synthetic auth lock."""
import pathlib,sys,functools,http.server,threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();prod=f'http://127.0.0.1:{srv.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 for w,h,theme,motion in [(1440,1000,'light','no-preference'),(390,844,'dark','reduce')]:
  ctx=b.new_context(viewport={'width':w,'height':h},color_scheme=theme,reduced_motion=motion,service_workers='block')
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(prod+'/') else r.abort())
  ctx.add_init_script("navigator.locks.request('lock:sb-invalid-auth-token',()=>new Promise(resolve=>{window.__releaseAuth=resolve}));")
  page=ctx.new_page();page.goto(prod+'/',wait_until='domcontentloaded');pending=page.locator('.auth-brand-pending');pending.wait_for(timeout=10000)
  assert pending.get_by_text('시급이요',exact=True).is_visible()
  assert pending.get_by_text('로그인 상태 확인 중…').is_visible()
  anim=page.locator('.auth-brand-progress i').evaluate("e=>getComputedStyle(e).animationName")
  assert anim==('none' if motion=='reduce' else 'sigub-auth-progress'),anim
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  page.screenshot(path=str(out/f'auth-{w}.png'));page.evaluate('window.__releaseAuth()');page.locator('.sigub-public').wait_for(timeout=10000);assert pending.count()==0
  print(f'PASS auth {w} {theme} {motion}: pending branch and release',flush=True);ctx.close()
 b.close()
srv.shutdown()

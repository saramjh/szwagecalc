"""Guard primary CTA type/size consistency and unnecessary horizontal separators."""
import sys,pathlib,functools,http.server,threading
from playwright.sync_api import sync_playwright
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking'])
 for w,theme in [(1440,'light'),(830,'light'),(390,'light'),(320,'dark')]:
  c=b.new_context(viewport={'width':w,'height':900},color_scheme=theme,service_workers='block',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();reference=None
  for path,sel in [('/hourly-pay/','#carry'),('/work-time/','a.seo-primary'),('/weekly-holiday-pay/','a.seo-primary')]:
   q.goto(base+path,wait_until='domcontentloaded');cta=q.locator(sel);assert cta.is_visible()
   style=cta.evaluate('e=>Object.fromEntries(["fontSize","fontWeight","lineHeight","fontFamily","padding","minHeight","borderRadius","color","backgroundColor"].map(k=>[k,getComputedStyle(e)[k]]))')
   if reference is None:reference=style
   assert style==reference,(w,path,style,reference)
   for target,prop in [('.tool-layout','borderBottomWidth'),('.seo-chapter','borderTopWidth'),('.tool-result-meta','borderTopWidth'),('.tool-details','borderBottomWidth'),('.public-seo-links','borderTopWidth')]:
    for el in q.locator(target).all():assert el.evaluate('(e,k)=>getComputedStyle(e)[k]',prop)=='0px',(w,path,target,prop)
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,path)
   print('PASS',w,theme,path,'font',style['fontSize'],'height',cta.bounding_box()['height'],'no redundant separators',flush=True)
  c.close()
 b.close()
if server:server.shutdown()

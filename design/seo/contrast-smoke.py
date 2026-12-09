"""Verify calculator primary CTA contrast in both themes and interaction states."""
import sys,pathlib,functools,http.server,threading,re
from playwright.sync_api import sync_playwright
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
def luminance(s):
 c=[float(x)/255 for x in re.findall(r'[\d.]+',s)[:3]];assert len(c)==3,s
 return sum(w*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for w,x in zip((.2126,.7152,.0722),c))
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking'])
 for w,theme in [(1440,'light'),(390,'light'),(1440,'dark'),(320,'dark')]:
  c=b.new_context(viewport={'width':w,'height':900},color_scheme=theme,service_workers='block',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page()
  for path,sel in [('/hourly-pay/','#carry'),('/work-time/','a.seo-primary'),('/weekly-holiday-pay/','a.seo-primary')]:
   q.goto(base+path,wait_until='domcontentloaded');cta=q.locator(sel);assert cta.count()==1;cta.scroll_into_view_if_needed()
   for state in ['normal','hover','focus','active']:
    if state=='hover':cta.hover()
    if state=='focus':cta.focus();q.keyboard.press('Tab');q.keyboard.press('Shift+Tab')
    if state=='active':
     cta.hover();q.mouse.down()
    fg,bg=cta.evaluate('e=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor]');a,z=sorted([luminance(fg),luminance(bg)]);ratio=(z+.05)/(a+.05);assert ratio>=4.5,(theme,path,state,fg,bg,ratio)
    if state=='active':q.mouse.move(0,0);q.mouse.up()
   print(f'PASS {w} {theme} {path} contrast {ratio:.2f}:1 (normal,hover,focus,active)',flush=True)
  c.close()
 b.close()
if server:server.shutdown()

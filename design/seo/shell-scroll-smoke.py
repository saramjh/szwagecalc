"""Compare actual header and rail behavior before/after scrolling across public and isolated account views."""
import sys,pathlib,functools,http.server,threading
from playwright.sync_api import sync_playwright
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
widths=[(1440,'light'),(390,'light'),(320,'dark')]
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 for w,theme in widths:
  ctx=b.new_context(viewport={'width':w,'height':900},color_scheme=theme,service_workers='block',reduced_motion='reduce');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=ctx.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  def measure():return q.evaluate('''()=>{function geometry(s){const e=document.querySelector(s);const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,position:getComputedStyle(e).position,bottom:r.bottom};}return {scroll:scrollY,viewportHeight:innerHeight,header:geometry('.workspace-header'),rail:geometry('.v02-sidebar'),nav:geometry('.v02-nav'),content:geometry('.v02-content')};}''')
  def compare(a,b,keys):
   for k in keys:assert abs(a[k]-b[k])<=1,(w,k,a,b)
  measurements=[]
  for path in ['/rights/','/#/rights','/demo/?scenario=multi#/rights','/rights/page/2/']:
   q.goto(base+path,wait_until='domcontentloaded');q.locator('.workspace-header').wait_for(timeout=15000);q.locator('.editorial-headline').wait_for(timeout=15000)
   if path.startswith('/rights/'):q.locator('#rights-index-root[data-hydrated=true]').wait_for(timeout=15000)
   q.evaluate('scrollTo(0,0)');q.wait_for_timeout(80);before=measure();q.evaluate('scrollTo(0,600)');q.wait_for_timeout(100);after=measure()
   assert after['scroll']>=500,(w,path,after);assert before['header']['position']==after['header']['position']=='fixed';assert abs(after['header']['y'])<=1
   assert before['rail']['position']==after['rail']['position']==('sticky' if w>700 else 'fixed');compare(before['rail'],after['rail'],['x','y','w']);compare(before['header'],after['header'],['x','y','w','h']);assert abs(before['content']['y']-after['content']['y']-after['scroll'])<=1
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1');measurements.append((before,after))
   if path=='/rights/page/2/':assert q.get_by_role('heading',name='전체 헤드라인').is_visible();assert q.locator('.editorial-story').count()==12
  for before,after in measurements[1:]:
   for a,before2 in [(before,measurements[0][0]),(after,measurements[0][1])]:
    for region in ['header','rail','nav','content']:compare(a[region],before2[region],['x','y','w'])
  q.goto(base+'/#/community',wait_until='domcontentloaded');q.locator('.public-community-gate').wait_for();q.evaluate('scrollTo(0,0)');guest=measure();compare(guest['content'],measurements[0][0]['content'],['x','y','w']);assert guest['header']['position']=='fixed';assert q.locator('.rights-compose').count()==0
  assert not errors,errors;print('PASS',w,theme,'SSR, guest SPA, isolated account, page 2, community: same header and scroll geometry',flush=True);ctx.close()
 b.close()
if server:server.shutdown()

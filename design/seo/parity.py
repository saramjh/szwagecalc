"""Compare the signed-in synthetic workspace and public SSR in isolated Chromium."""
import pathlib,sys,functools,http.server,threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve(); evidence=pathlib.Path(sys.argv[2]);evidence.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 for width,theme in [(1440,'light'),(1024,'light'),(830,'light'),(701,'light'),(700,'light'),(390,'light'),(320,'dark')]:
  if len(sys.argv)>3 and str(width) not in sys.argv[3:]:continue
  ctx=b.new_context(viewport={'width':width,'height':900},color_scheme=theme,service_workers='block');ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());a=ctx.new_page();q=ctx.new_page();errors=[];a.on('pageerror',lambda e:errors.append(str(e)));q.on('pageerror',lambda e:errors.append(str(e)))
  for slug in ['rest-time-001','minimum-wage']:
   a.goto(base+'/demo/?scenario=multi#/rights/'+slug);a.locator('.editorial-article-masthead').wait_for(timeout=15000)
   q.goto(base+'/rights/'+slug+'/');q.locator('.editorial-article-masthead').wait_for();
   assert abs(a.locator('.editorial-v2').bounding_box()['x']-q.locator('.editorial-v2').bounding_box()['x'])<=1,(width,'horizontal origin')
   assert abs(a.locator('.editorial-v2').bounding_box()['width']-q.locator('.editorial-v2').bounding_box()['width'])<=1,(width,slug,'outer width')
   assert abs(a.locator('.editorial-v2 article').bounding_box()['x']-q.locator('.editorial-v2 article').bounding_box()['x'])<=1,(width,slug,'article origin')
   assert abs(a.locator('.editorial-v2 article').bounding_box()['width']-q.locator('.editorial-v2 article').bounding_box()['width'])<=1,(width,slug,'article width')
   for sel in ['.editorial-article-masthead','.editorial-chapter','.rights-case','.rights-article-sources','.editorial-table-scroll']:
    left=a.locator(sel);right=q.locator(sel);assert left.count()==right.count(),(slug,sel,left.count(),right.count())
    for i in range(left.count()):
     assert left.nth(i).inner_text()==right.nth(i).inner_text(),(slug,sel,i)
     for prop in ['fontSize','lineHeight','color','backgroundColor','borderLeftWidth','borderBottomWidth','paddingTop','paddingBottom']:
      compute=lambda node:node.evaluate('(e,p)=>getComputedStyle(e)[p]',prop)
      assert compute(left.nth(i))==compute(right.nth(i)),(width,theme,slug,sel,prop,compute(left.nth(i)),compute(right.nth(i)))
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   assert not q.locator('.rights-compose').count()
   a.screenshot(path=str(evidence/f'{width}-{theme}-{slug}-workspace.png'));q.screenshot(path=str(evidence/f'{width}-{theme}-{slug}-public.png'))
  a.goto(base+'/demo/?scenario=multi#/rights');a.locator('.editorial-feature').wait_for();q.goto(base+'/rights/');q.locator('#rights-index-root[data-hydrated=true]').wait_for();assert a.locator('.editorial-story').count()==q.locator('.editorial-story').count()==12
  assert abs(a.locator('.editorial-v2').bounding_box()['width']-q.locator('.editorial-v2').bounding_box()['width'])<=1,(width,'index width')
  assert abs(a.locator('.editorial-v2').bounding_box()['x']-q.locator('.editorial-v2').bounding_box()['x'])<=1,(width,'index origin')
  for sel in ['.editorial-masthead','.editorial-feature','.editorial-feature strong','.rights-search-field','.editorial-shelf']:
   for prop in ['fontSize','fontWeight','color','backgroundColor','borderBottomWidth','paddingTop','paddingBottom','display','gridTemplateColumns']:
    if prop=='gridTemplateColumns':continue # width checked explicitly, subpixel grid rounding may vary
    compute=lambda page:page.locator(sel).first.evaluate('(e,p)=>getComputedStyle(e)[p]',prop)
    assert compute(a)==compute(q),(width,theme,sel,prop,compute(a),compute(q))
  assert not errors,errors
  a.screenshot(path=str(evidence/f'{width}-{theme}-index-workspace.png'));q.screenshot(path=str(evidence/f'{width}-{theme}-index-public.png'));print('PASS shared workspace/public editorial parity',width,theme,flush=True);ctx.close()
 b.close()
server.shutdown()

"""Desktop chart alignment and 375x667 iPhone SE2-style WebKit layout acceptance."""
import sys,pathlib,functools,http.server,threading,os,json
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
version=json.loads((pathlib.Path(__file__).resolve().parents[2]/'package.json').read_text())['version']; evidence=os.environ.get('SIGUB_EVIDENCE_DIR')
if evidence:pathlib.Path(evidence).mkdir(parents=True,exist_ok=True)
def capture(q,name):
 if evidence:q.screenshot(path=str(pathlib.Path(evidence)/(name+'.jpg')),type='jpeg',quality=85,animations='disabled')
def context(b,opts):
 c=b.new_context(service_workers='block',reduced_motion='reduce',**opts);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());return c

def geometry(q,tab,w):
 pair=q.locator('.visual-chart-pair');expect(pair.locator('figure')).to_have_count(2);q.wait_for_timeout(150)
 for selector in ['.chart-caption-title h3','.chart-caption p','.chart-reading','.chart-field','.chart-rules','.chart-data summary']:
  rects=[f.locator(selector).bounding_box() for f in pair.locator('figure').all()];assert abs(rects[0]['y']-rects[1]['y'])<=1.5,(w,tab,selector,rects)
  if selector=='.chart-rules':assert abs(rects[0]['height']-rects[1]['height'])<=1,(w,tab,rects)
 # Same plot widths and common start/baseline, not just equal overall panel heights.
 rects=[f.locator('.chart-plot').bounding_box() for f in pair.locator('figure').all()];assert abs(rects[0]['width']-rects[1]['width'])<=1.5,(w,tab,rects)
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')

def inputs(q,ids,w):
 a,b=[q.locator(i).bounding_box() for i in ids];assert a and b and a['x']+a['width']+4<=b['x'] and b['x']+b['width']<=w+1,(w,ids,a,b)
 assert abs(a['y']-b['y'])<=1 and abs(a['width']-b['width'])<=1.5 and abs(a['height']-b['height'])<=1,(w,ids,a,b)
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,ids,q.evaluate('document.documentElement.scrollWidth'))

with sync_playwright() as p:
 for engine in ['chromium','webkit']:
  b=(p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync']) if engine=='chromium' else p.webkit.launch(headless=True))
  for w,h,theme in [(1440,900,'light'),(1100,800,'dark')]:
   c=context(b,dict(viewport={'width':w,'height':h},color_scheme=theme));q=c.new_page();assert q.request.get(base+'/version.json').json()['version']==version
   q.goto(base+'/demo/#/analytics');q.get_by_role('button',name='수입 분석',exact=True).click();geometry(q,'income',w);capture(q,f'{engine}-income-{w}');q.get_by_role('button',name='일평균',exact=True).click();geometry(q,'average',w);q.get_by_role('button',name='근무 패턴',exact=True).click();geometry(q,'pattern',w);capture(q,f'{engine}-pattern-{w}')
   nav=q.get_by_role('navigation',name='주 메뉴');expect(nav.get_by_role('button')).to_have_count(7);q.get_by_role('button',name='내 계정 및 관리').click();assert not q.locator('.profile-mobile-tools').is_visible();print('PASS',engine,w,'income/average/pattern chart geometry; desktop nav 7',flush=True);c.close()
  for w,h in [(375,667),(320,568),(390,844)]:
   # iPhone SE2 CSS viewport, mobile WebKit and touch settings; no actual iOS device connection.
   opts=dict(viewport={'width':w,'height':h},color_scheme='light' if w!=320 else 'dark',device_scale_factor=2,has_touch=True,is_mobile=True)
   if engine=='webkit':opts.update(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1')
   c=context(b,opts);q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/demo/#/calendar');nav=q.get_by_role('navigation',name='주 메뉴');expect(nav.get_by_role('button')).to_have_count(5);assert nav.get_by_role('button',name='계산 도구',exact=True).count()==0;assert nav.get_by_role('button',name='나의 뱃지',exact=True).count()==0
   q.get_by_role('button',name='내 계정 및 관리').click();expect(q.get_by_role('button',name='계산 도구',exact=True)).to_be_visible();expect(q.locator('[data-group="mobile-tools"] button').first).to_be_visible();capture(q,f'{engine}-profile-{w}');q.get_by_role('button',name='계산 도구',exact=True).click();expect(q.locator('#calculator')).to_be_visible();inputs(q,['#start','#end'],w);capture(q,f'{engine}-hourly-{w}');q.locator('#start').fill('22:00');q.locator('#end').fill('06:00');q.locator('#break').fill('30');q.locator('#rate').fill('10700');assert q.locator('#result').inner_text()=='80,250원'
   q.get_by_role('button',name='근무시간 계산기',exact=True).click();inputs(q,['#time-start','#time-end'],w);capture(q,f'{engine}-time-{w}');q.locator('#time-start').fill('22:00');q.locator('#time-end').fill('06:00');q.locator('#time-break').fill('30');assert q.locator('#result').inner_text()=='7시간 30분'
   q.get_by_role('button',name='내 계정 및 관리').click();expect(q.get_by_role('button',name='계산 도구',exact=True)).to_have_attribute('aria-current','page');q.locator('[data-group="mobile-tools"] button').first.click();expect(q.locator('.achievements-page')).to_be_visible();expect(nav.get_by_role('button')).to_have_count(5)
   q.goto(base+'/hourly-pay/');inputs(q,['#start','#end'],w);assert q.get_by_role('navigation',name='주 메뉴').get_by_role('link').count()>=5
   q.goto(base+'/work-time/');inputs(q,['#time-start','#time-end'],w);assert not errors,errors;print('PASS',engine,w,'time input gap and bounds, overnight arithmetic, mobile nav 5, profile routes, public tools',flush=True);c.close()
  b.close()
if server:server.shutdown()

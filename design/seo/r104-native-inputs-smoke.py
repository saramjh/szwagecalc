"""Verify the actual calculator-to-ledger flow and native picker bounds on narrow WebKit."""
import sys,pathlib,functools,http.server,threading,json
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
version=json.loads((pathlib.Path(__file__).resolve().parents[2]/'package.json').read_text())['version']
def within(q,loc):
 for e in loc.all():
  r=e.bounding_box();assert r,r
  p=e.locator('..').bounding_box();assert p and r['x']>=p['x']-1 and r['x']+r['width']<=p['x']+p['width']+1,(r,p)
  assert r['height']>=43,(r,p)
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
def pair(q,a,b,w):
 x,y=a.bounding_box(),b.bounding_box();assert x and y
 if w<=480:assert x['y']+x['height']+4<=y['y'] and abs(x['x']-y['x'])<=1 and abs(x['width']-y['width'])<=1,(w,x,y)
 else:assert x['x']+x['width']+4<=y['x'] and abs(x['y']-y['y'])<=1,(w,x,y)
 assert abs(x['height']-y['height'])<=1,(x,y)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True)
  for w,h in [(375,667),(320,568),(390,844),(1440,900)]:
   c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if w<500 else 1,is_mobile=w<500,has_touch=w<500,service_workers='block',reduced_motion='reduce',color_scheme='dark' if w==320 else 'light');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   assert q.request.get(base+'/version.json').json()['version']==version
   q.goto(base+'/demo/#/tools/hourly-pay');expect(q.locator('#calculator')).to_be_visible();q.locator('#carry').click();r=q.get_by_role('region',name='계산기에서 가져온 근무');expect(r).to_be_visible();a=r.locator('input[type=date]');z=r.locator('select');within(q,r.locator('input,select'));pair(q,a,z,w);assert r.get_by_role('button',name='기록 확인하고 저장하기').is_disabled();a.fill('2026-12-08');z.select_option('job-shop');expect(r.get_by_role('button',name='기록 확인하고 저장하기')).to_be_enabled();assert a.input_value()=='2026-12-08';assert z.input_value()=='job-shop';r.get_by_role('button',name='가져오기 취소').click();expect(r).to_have_count(0)
   q.goto(base+'/demo/#/analytics');q.get_by_role('button',name='직접 선택').click();r=q.locator('.analytics-custom-range');expect(r).to_be_visible();within(q,r.locator('input'));pair(q,r.locator('#analytics-start'),r.locator('#analytics-end'),w);r.get_by_role('button',name='취소').click()
   q.goto(base+'/demo/#/tools/hourly-pay');q.get_by_role('button',name='등록 시급 사용').click();d=q.get_by_role('dialog',name='등록 시급 사용');expect(d).to_be_visible();within(q,d.locator('input,select'));d.locator('#calculator-rate-date').fill('2026-12-08');d.get_by_role('button',name='닫기').click()
   q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='시급 설정',exact=True).click();d=q.get_by_role('dialog',name='시급 설정');expect(d).to_be_visible();within(q,d.locator('input[type=date],select'));d.get_by_role('button',name='닫기').click();assert not errors,errors
   print('PASS',engine,w,'import date/job bounds, selection, cancel; analytics range; registered rate; rate settings',flush=True);c.close()
  b.close()
if server:server.shutdown()

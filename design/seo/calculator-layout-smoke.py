"""Compare tab geometry across all calculators and prove rate modal does not reflow the form."""
import sys,pathlib,functools,http.server,threading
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
  c=b.new_context(viewport={'width':w,'height':900},color_scheme=theme,service_workers='block',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.goto(base+'/demo/#/tools/hourly-pay');q.locator('#calculator').wait_for();positions=[]
  for name,kind,rate in [('시급 계산기','hourly-pay','#rate'),('근무시간 계산기','work-time',None),('주휴수당 계산기','weekly-holiday-pay','#holiday-rate')]:
   q.get_by_role('button',name=name,exact=True).click();q.locator('.calculator-heading h1').wait_for();q.evaluate('scrollTo(0,0)');q.wait_for_timeout(100)
   lead=q.locator('.calculator-heading .seo-tool-lead');assert lead.count()==1 and lead.is_visible() and lead.inner_text();t=q.locator('.calculator-tabs').bounding_box();h=q.locator('.calculator-heading h1').bounding_box();form=q.locator('.tool-layout form').bounding_box();positions.append((h['y'],t['y'],t['height'],form['y']));assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,kind)
   if rate:
    before=q.locator('.tool-layout').bounding_box();old=q.locator(rate).input_value();trigger=q.get_by_role('button',name='등록 시급 사용',exact=True);assert trigger.is_visible();trigger.click();d=q.get_by_role('dialog',name='등록 시급 사용');assert d.is_visible();assert abs(q.locator('.tool-layout').bounding_box()['height']-before['height'])<=1;d.get_by_role('combobox',name='직업').select_option('job-shop');d.get_by_role('button',name='취소').click();assert d.count()==0 and q.locator(rate).input_value()==old;after=q.locator('.tool-layout').bounding_box();assert abs(after['height']-before['height'])<=1
    trigger.click();d.get_by_role('combobox',name='직업').select_option('job-shop');d.get_by_role('button',name='등록 시급 불러오기').click();d.wait_for(state='hidden');assert q.locator(rate).input_value()=='11500';assert abs(q.locator('.tool-layout').bounding_box()['height']-before['height'])<=1
   else:assert q.locator('.calculator-rate-trigger').count()==0
  for pos in positions[1:]:assert all(abs(a-b)<=1 for a,b in zip(positions[0],pos)),(w,positions)
  for kind in ['hourly-pay','work-time','weekly-holiday-pay']:
   q.goto(base+'/'+kind+'/');assert q.locator('.seo-tool-lead').count()==1;assert q.locator('.seo-tool-lead').is_visible()
  assert not errors,errors;print('PASS',w,theme,'identical heading/tab/form positions',positions,'rate dialog no reflow, cancel/apply verified',flush=True);c.close()
 b.close()
if server:server.shutdown()

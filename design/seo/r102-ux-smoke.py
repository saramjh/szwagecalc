"""Six owner acceptance conditions. Synthetic account only; verify real PNG bytes and visual geometry."""
import sys,pathlib,functools,http.server,threading,struct,json,os
from playwright.sync_api import sync_playwright
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
evidence=os.environ.get('SIGUB_EVIDENCE_DIR')
if evidence:pathlib.Path(evidence).mkdir(parents=True,exist_ok=True)
def capture(q,name,w):
 if evidence:q.screenshot(path=str(pathlib.Path(evidence)/f'{name}-{w}.jpg'),type='jpeg',quality=85,animations='disabled')
version=json.loads((pathlib.Path(__file__).resolve().parents[2]/'package.json').read_text())['version']

def centered(q,d,w,h):
 d.wait_for();q.wait_for_timeout(100);r=d.bounding_box();assert r['x']>=10 and r['y']>=10 and r['x']+r['width']<=w-10+1 and r['y']+r['height']<=h-10+1,(w,h,r)
 assert abs(r['x']+r['width']/2-w/2)<=2 and abs(r['y']+r['height']/2-h/2)<=2,(w,h,r)
 return r

def brand(q):
 mark=q.locator('.workspace-header .sigub-brand-period');assert mark.count()==1 and mark.inner_text()=='.';assert mark.evaluate('e=>getComputedStyle(e).color===getComputedStyle(e.closest("html")).getPropertyValue("--accent").trim() || getComputedStyle(e).color===(()=>{let a=document.createElement("span");a.style.color="var(--accent)";document.body.append(a);let c=getComputedStyle(a).color;a.remove();return c})()')

def article(q):
 a=q.locator('.rights-reading-page>article').bounding_box();r=q.locator('.rights-reading-page').bounding_box();crumb=q.locator('.rights-reading-page>.rights-breadcrumb').bounding_box();assert abs(a['x']-r['x'])<=1 and abs(a['width']-r['width'])<=1 and abs(a['x']-crumb['x'])<=1 and abs(a['width']-crumb['width'])<=1,(a,r,crumb)
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 return a['width']
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
 for w,h,theme in [(1440,900,'light'),(830,720,'dark'),(390,844,'light'),(320,568,'dark')]:
  c=b.new_context(viewport={'width':w,'height':h},color_scheme=theme,service_workers='block',reduced_motion='reduce',accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  assert q.request.get(base+'/version.json').json()['version']==version
  q.goto(base+'/rights/rest-time-001/');brand(q);width=article(q);capture(q,"article",w)
  q.goto(base+'/demo/#/rights/rest-time-001');q.locator('.rights-reading-page>article').wait_for();brand(q);assert abs(article(q)-width)<=1,(w,width,article(q))
  q.goto(base+'/demo/#/tools/hourly-pay');q.get_by_role('button',name='등록 시급 사용').click();d=q.get_by_role('dialog',name='등록 시급 사용');rate=centered(q,d,w,h);capture(q,"rate",w);d.get_by_role('combobox',name='직업').select_option('job-shop');d.get_by_role('button',name='등록 시급 불러오기').click();d.wait_for(state='hidden');assert q.locator('#rate').input_value()=='11500'
  q.get_by_role('button',name='내 계정 및 관리').click();q.get_by_role('button',name='피드백 보내기').click();d=q.get_by_role('dialog',name='피드백 보내기');feedback=centered(q,d,w,h);capture(q,"feedback",w);d.get_by_label('내용').fill('가상 테스트');assert d.get_by_role('button',name='내용 복사').is_enabled();d.get_by_role('button',name='닫기').click();assert d.count()==0
  q.goto(base+'/demo/#/analytics');q.get_by_role('button',name='근무 기록 공유').wait_for();q.get_by_role('button',name='근무 기록 공유').click();d=q.get_by_role('dialog',name='나의 근무 기록 공유');centered(q,d,w,h);canvas=d.locator('canvas');assert canvas.get_attribute('width')=='1080' and canvas.get_attribute('height')=='1350';d.get_by_role('button',name='이미지 저장').wait_for();q.wait_for_function('!document.querySelector(".work-share-controls button:last-of-type").disabled');assert canvas.evaluate('e=>e.getContext("2d").getImageData(0,0,1,1).data[3]===255')
  capture(q,"share",w)
  with q.expect_download() as info:d.get_by_role('button',name='이미지 저장').click()
  data=pathlib.Path(info.value.path()).read_bytes();assert data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',data[16:24])==(1080,1350) and len(data)>10000
  d.get_by_role('button',name='닫기').click();assert d.count()==0
  for tab in ['개요','수입 분석' if w>=640 else '수입','근무 패턴']:
   q.get_by_role('button',name=tab,exact=True).click();details=q.locator('.chart-data');assert details.count()>0
   for item in details.all():
    if item.get_attribute('open') is None:item.locator('summary').click()
    rows=item.locator('.chart-data-row');assert rows.count()>0
    column_ratios=item.locator('..').locator('.chart-column-track>i').evaluate_all('es=>es.map(e=>Number(e.style.getPropertyValue("--bar-ratio")))')
    bar_ratios=rows.locator('.chart-data-track>span').evaluate_all('es=>es.map(e=>parseFloat(e.style.width)/100)');assert len(column_ratios)==len(bar_ratios) and all(abs(a-b)<0.00001 for a,b in zip(column_ratios,bar_ratios)),(w,tab,column_ratios,bar_ratios)
    for row in rows.all():
     assert row.locator('dt').inner_text() and row.locator('dd:not(.chart-data-track)').inner_text(),(w,tab,row.inner_text());assert row.locator('.chart-data-track').is_visible(),(w,tab,row.inner_text());v=row.locator('.chart-data-track>span').evaluate('e=>parseFloat(e.style.width)');assert 0<=v<=100,(w,tab,v)
   if tab=='개요':capture(q,'chart',w)
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,tab)
  assert not errors,errors;print('PASS',w,h,theme,'6/6: centered rate & feedback, article width',width,'brand accent, PNG',len(data),'bytes, visual exact values',flush=True);c.close()
 b.close()
if server:server.shutdown()

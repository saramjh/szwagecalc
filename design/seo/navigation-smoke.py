"""Verify category headline region, guest gate and account badge navigation."""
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
 for w,theme in [(1440,'light'),(390,'light'),(320,'dark')]:
  c=b.new_context(viewport={'width':w,'height':900},color_scheme=theme,service_workers='block',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort());q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.goto(base+'/rights/');q.locator('#rights-index-root[data-hydrated=true]').wait_for(timeout=20000)
  rights=q.locator('.v02-content').bounding_box();assert rights
  for cat in ['전체','근로계약','임금·수당','근무시간·휴게','사회보험·세금','퇴직·휴가']:
   q.get_by_role('button',name=cat,exact=True).click();head=q.locator('.editorial-headline');assert head.is_visible();assert head.locator('h2').inner_text()==('전체 헤드라인' if cat=='전체' else cat+' 헤드라인');assert head.bounding_box()['y']<q.locator('.rights-article-index').bounding_box()['y'];assert q.locator('.rights-article-index .editorial-feature').count()==0;assert q.locator('.editorial-story').count()<=12
   if cat!='전체':assert head.locator('.editorial-category').inner_text()==cat
  q.get_by_label('실제 사례 포함 글만 보기').check();assert q.locator('.editorial-headline').is_visible()
  q.get_by_role('link',name='커뮤니티',exact=True).click();q.locator('.public-community-gate').wait_for(timeout=20000);assert q.get_by_role('link',name='커뮤니티',exact=True).get_attribute('aria-current')=='page';assert q.locator('.rights-compose').count()==0
  community=q.locator('.v02-content').bounding_box();assert abs(community['x']-rights['x'])<=1 and abs(community['width']-rights['width'])<=1,(w,rights,community)
  assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors;print('PASS public',w,theme,'six headline sections, community frame and login gate',flush=True)
  if server:
   q.goto(base+'/demo/?scenario=multi#/rights');q.locator('.editorial-headline').wait_for(timeout=20000);nav=q.get_by_role('navigation',name='주 메뉴');buttons=nav.get_by_role('button');assert buttons.count()==7;names=buttons.evaluate_all('(els)=>els.map(e=>e.getAttribute("aria-label")||e.innerText)');assert names[3].startswith('나의 뱃지') and names[4]=='계산 도구' and names[5]=='권리 가이드' and names[6].startswith('커뮤니티'),names
   nav.get_by_role('button',name='나의 뱃지',exact=False).click();q.wait_for_function("location.hash==='#/badges'",timeout=10000);assert nav.locator('[aria-current=page]').get_attribute('aria-label').startswith('나의 뱃지');q.get_by_role('heading',name='기록의 발자취.',exact=True).wait_for(timeout=15000);assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1');q.get_by_role('button',name='내 계정 및 관리').click();assert q.locator('#sigub-profile-menu').get_by_role('button',name='나의 뱃지',exact=False).count()==0;assert not errors,errors;print('PASS account',w,theme,'seven nav items, badge route, no duplicate profile menu',flush=True)
  c.close()
 b.close()
if server:server.shutdown()

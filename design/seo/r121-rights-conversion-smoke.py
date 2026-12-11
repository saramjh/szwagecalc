"""Public calculator acquisition cards: real browser, no analytics sent."""
import sys,pathlib,functools,http.server,threading,os,json,urllib.parse
from playwright.sync_api import sync_playwright,expect
arg=sys.argv[1];server=None
if arg.startswith('https://'):base=arg.rstrip('/')
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*_):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pathlib.Path(arg).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
out=pathlib.Path(os.environ.get('SIGUB_EVIDENCE_DIR','/tmp/r121'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 for engine in ['webkit','chromium']:
  b=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking','--disable-sync'])
  for w,h in [tuple(map(int,x.split('x'))) for x in os.environ.get('SIGUB_VIEWPORTS','320x568,375x667,768x1024,1440x900').split(',')]:
   c=b.new_context(viewport={'width':w,'height':h},color_scheme='dark' if w==320 else 'light',service_workers='block',reduced_motion='reduce',has_touch=w<500)
   # Local assets only, no GA or real user data.
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
   q.goto(base+'/hourly-pay/');expect(q.locator('#result')).to_have_text('96,000원')
   expect(q.locator('#carry')).to_have_text('오늘 근무 무료로 기록하기 →')
   assert q.locator('#carry').evaluate("e=>Boolean(e.compareDocumentPosition(document.querySelector('.tool-time-graphic'))&Node.DOCUMENT_POSITION_FOLLOWING)")
   assert q.locator('.record-rights-story').count()==1
   assert q.locator('.record-rights-cards>li').count()==3
   q.screenshot(path=str(out/f'{engine}-{w}-first.jpg'),type='jpeg',quality=85)
   cards=q.locator('.record-rights-cards');first=cards.locator('li').first
   if w<=700:
    assert cards.evaluate('e=>e.scrollWidth>e.clientWidth+10')
    assert first.evaluate('e=>e.getBoundingClientRect().width>e.parentElement.clientWidth*.75')
    cards.evaluate('e=>e.scrollLeft=e.scrollWidth');q.wait_for_timeout(150)
    assert cards.evaluate('e=>e.scrollLeft>0')
    cards.evaluate('e=>e.scrollLeft=0')
   else:
    assert cards.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   q.locator('.record-rights-heading').evaluate('e=>e.scrollIntoView({block:"start"})');q.wait_for_timeout(100)
   q.screenshot(path=str(out/f'{engine}-{w}-story.jpg'),type='jpeg',quality=85)
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   expect(q.locator('#story-carry')).to_be_enabled()
   q.locator('#rate').fill('10000');expect(q.locator('#result')).to_have_text('80,000원')
   q.locator('#break').fill('600');expect(q.locator('#carry')).to_be_disabled();expect(q.locator('#story-carry')).to_be_disabled()
   q.locator('#break').fill('60');expect(q.locator('#carry')).to_be_enabled();expect(q.locator('#story-carry')).to_be_enabled()
   q.route(base+'/',lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body>Handoff test only</body></html>'))
   q.locator('#story-carry' if w in (320,768) else '#carry').click();q.wait_for_url(base+'/')
   draft=q.evaluate('JSON.parse(sessionStorage.getItem("sigub-calculator-draft-v1"))')
   # The app may consume the draft immediately; inspect it before execution of the SPA if necessary.
   assert draft and draft['amount']==80000 and draft['rate']==10000 and draft['start']=='09:00' and draft['end']=='18:00' and draft['breakMinutes']==60
   assert not errors,errors
   print('PASS',engine,w,'card layout, CTA order, valid/invalid calculation, navigation',flush=True)
   c.close()
  b.close()
if server:server.shutdown()

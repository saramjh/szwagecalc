"""Analytics responsive geometry, color contrast and actual CSV against fixture only."""
import base64, functools, http.server, json, pathlib, subprocess, tempfile, threading, time, urllib.parse
import requests, websocket
root=pathlib.Path(__file__).resolve().parents[1]
import sys
build=pathlib.Path(sys.argv[1]).resolve()
assert (build/'index.html').is_file()
out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(build)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{srv.server_port}'
http=requests.Session();http.trust_env=False
errors=[];external=[];blocked_static=[];results=[]
with tempfile.TemporaryDirectory(prefix='sigub-incubator-smoke-') as tmp:
 chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
 proc=subprocess.Popen([chrome,'--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--disable-component-update','--disable-extensions','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+tmp,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 ws=None
 try:
  path=pathlib.Path(tmp)/'DevToolsActivePort'
  until=time.monotonic()+30
  while not path.exists():
   if time.monotonic()>until:raise RuntimeError('Chrome startup timed out')
   time.sleep(.1)
  port=int(path.read_text().splitlines()[0])
  target=next(t for t in http.get(f'http://127.0.0.1:{port}/json/list',timeout=20).json() if t['type']=='page')
  ws=websocket.create_connection(target['webSocketDebuggerUrl'],timeout=40,suppress_origin=True)
  counter=0
  def call(method,params={}):
   global counter
   counter+=1;req=counter
   ws.send(json.dumps({'id':req,'method':method,'params':params}))
   while True:
    msg=json.loads(ws.recv())
    if msg.get('id')==req:
     if 'error'in msg:raise RuntimeError(str(msg['error']))
     return msg.get('result',{})
    kind=msg.get('method')
    if kind=='Runtime.exceptionThrown':errors.append(msg['params']['exceptionDetails'].get('exception',{}).get('description','error'))
    if kind=='Network.requestWillBeSent':
     url=msg['params']['request']['url']
     if not (url.startswith(origin+'/') or url.startswith(('data:','blob:','about:'))):
      host=urllib.parse.urlparse(url).hostname
      if host in ('www.googletagmanager.com','pagead2.googlesyndication.com','cdn.jsdelivr.net'):blocked_static.append(host)
      else:external.append(url)
  def evaluate(js):
   r=call('Runtime.evaluate',{'expression':js,'returnByValue':True})
   if 'exceptionDetails'in r:raise RuntimeError(str(r['exceptionDetails']))
   return r['result'].get('value')
  def waitfor(js,timeout=12):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    if evaluate("Boolean("+js+")"):return
    time.sleep(.12)
   print(json.dumps({'body':evaluate('document.body?.innerText?.slice(0,1800)'), 'errors':errors,'external':external},ensure_ascii=False));raise RuntimeError('Timeout '+js)
  call('Page.enable');call('Network.enable');call('Runtime.enable')
  call('Network.setBlockedURLs',{'urls':['https://*']})
  call('Network.setBypassServiceWorker',{'bypass':True})
  call('Emulation.setTimezoneOverride',{'timezoneId':'Asia/Seoul'})
  def click_text(label):
   waitfor("(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.innerText.trim()==="+json.dumps(label)+"||x.getAttribute('aria-label')==="+json.dumps(label)+"));if(!b)return false;b.click();return true})()")
  def capture(name):
   (out/(name+'.png')).write_bytes(base64.b64decode(call('Page.captureScreenshot',{'format':'png','fromSurface':True})['data']))




  # Test responsive geometry and all chart tabs in light and dark mode.
  call("Emulation.setEmulatedMedia",{"features":[{"name":"prefers-reduced-motion","value":"reduce"}]})
  for w,h in [(320,740),(390,844),(1440,900)]:
   call("Emulation.setDeviceMetricsOverride",{"width":w,"height":h,"deviceScaleFactor":1,"mobile":w<600})
   for theme in ("light","dark"):
    # Set the actual stored theme before loading a fresh document. Do not
    # sample inherited background colors during theme transitions.
    call("Emulation.setEmulatedMedia",{"features":[{"name":"prefers-reduced-motion","value":"reduce"},{"name":"prefers-color-scheme","value":theme}]})
    previous=evaluate("performance.timeOrigin")
    if evaluate("location.origin")==origin:
     evaluate("localStorage.setItem('theme',"+json.dumps(theme)+");true")
    call("Page.navigate",{"url":origin+"/?scenario=multi&r81="+str(w)+theme+"#/analytics"})
    waitfor("performance.timeOrigin!=="+str(previous)+" && document.readyState==='complete'",30)
    waitfor("document.querySelector('.analytics-export:not(:disabled)')",30)
    waitfor("document.documentElement.classList.contains('dark')==="+str(theme=="dark").lower())
    time.sleep(.5)
    click_text("수입" if w<640 else "수입 분석")
    waitfor("document.querySelector('.analytics-view-income .chart-column[aria-pressed=true]')")
    time.sleep(.5)
    checks=evaluate(r"""(()=>{
     const rect=e=>e.getBoundingClientRect(),q=s=>document.querySelector(s),header=rect(q('.ledger-analytics-heading')),exporter=rect(q('.analytics-export')),title=rect(q('.ledger-analytics-heading h2')),group=q('.analytics-period-options'),g=rect(group),buttons=[...group.querySelectorAll('button')];
     const metric=[...document.querySelectorAll('.analytics-view-income .visual-metrics dt,.analytics-view-income .visual-metrics dd')];
     const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
     const lum=s=>rgb(s).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
     const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
     const background=e=>{while(e){const c=getComputedStyle(e).backgroundColor;if(c!=='rgba(0, 0, 0, 0)'&&c!=='transparent')return c;e=e.parentElement}return 'rgb(255,255,255)'};
     const bars=[...document.querySelectorAll('.analytics-view-income .chart-column-track i')].filter(e=>Number(e.style.getPropertyValue('--bar-ratio'))>0);
     return {rightGap:Math.abs(exporter.right-header.right),buttonHeight:exporter.height,titleOverlap:title.right>exporter.left+1,periodRow:buttons.every(b=>Math.abs(rect(b).top-rect(buttons[0]).top)<1&&rect(b).right<=g.right+1&&b.scrollWidth<=b.clientWidth+1&&rect(b).height>=44),metricFit:metric.every(e=>e.scrollWidth<=e.clientWidth+1),pageFit:document.documentElement.scrollWidth<=innerWidth+1,barContrast:Math.min(...bars.map(e=>contrast(getComputedStyle(e).backgroundColor,background(e.parentElement)))),barCount:bars.length,barColor:getComputedStyle(q('.analytics-view-income .chart-column[aria-pressed=true] i')).backgroundColor,scheme:getComputedStyle(q('.analytics-page')).colorScheme}
    })()""")
    print(json.dumps({"width":w,"theme":theme,**checks}),flush=True)
    assert checks["rightGap"]<=2 and checks["buttonHeight"]>=44 and not checks["titleOverlap"],checks
    assert checks["periodRow"] and checks["metricFit"] and checks["pageFit"],checks
    assert checks["barCount"] and checks["barContrast"]>=3 and checks["scheme"]==theme,checks
    capture(f"analytics-income-{theme}-{w}")
    click_text("직접 선택");waitfor("document.querySelector('#analytics-start')")
    assert evaluate("document.querySelector('.analytics-custom-range').scrollWidth<=document.querySelector('.analytics-custom-range').clientWidth+1")
    click_text("취소")
    click_text("근무 패턴");waitfor("document.querySelector('.analytics-view-productivity')")
    assert evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    click_text("개요");waitfor("document.querySelector('.analytics-view-overview')")
    assert evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    results.append({"width":w,"theme":theme,**checks})
  download=out/'downloads';download.mkdir(exist_ok=True)
  call("Page.setDownloadBehavior",{"behavior":"allow","downloadPath":str(download)})
  click_text("통계 다운로드")
  until=time.monotonic()+30
  while time.monotonic()<until and not list(download.glob('*.csv')):time.sleep(.2)
  files=list(download.glob('*.csv'));assert len(files)==1
  import csv,io
  rows=list(csv.reader(io.StringIO(files[0].read_text(encoding='utf-8-sig'))))
  assert rows[0][0]=='시급이요 통계 리포트' and len(rows)>5,rows[:2]
  results.append({"actual_analytics_csv":True,"rows":len(rows)})
  report={"checks":len(results),"results":results,"runtime_errors":errors,"external_requests":external}
  (out/"smoke.json").write_text(json.dumps(report,indent=2))
  print(json.dumps(report,ensure_ascii=False))
  assert not errors and not external
 finally:
  if ws:ws.close()
  proc.terminate()
  try:proc.wait(timeout=8)
  except subprocess.TimeoutExpired:proc.kill();proc.wait()
  srv.shutdown()

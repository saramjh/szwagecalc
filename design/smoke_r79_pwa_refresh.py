"""rc.11 -> rc.12 upgrade, online HTML freshness, offline fallback and storage preservation. Synthetic local browser only."""
import base64, functools, http.server, json, pathlib, subprocess, tempfile, threading, time, urllib.parse
import requests, websocket
import sys
old=pathlib.Path(sys.argv[1]).resolve()
new=pathlib.Path(sys.argv[2]).resolve()
build=old
probe=False
unavailable=False
assert (new/'service-worker.js').is_file()
assert (old/'service-worker.js').is_file()
out=pathlib.Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(build),**kw)
 def do_GET(self):
  if unavailable:
   self.send_error(503, "Synthetic server unavailable");return
  if probe and build==new and urllib.parse.urlsplit(self.path).path in ('/','/index.html'):
   data=(new/'index.html').read_text().replace('<html','<html data-r79-live-probe="fresh"',1).encode()
   self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  super().do_GET()
 def log_message(self,*_):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  super().end_headers()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=srv.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{srv.server_port}'
http=requests.Session();http.trust_env=False
errors=[];external=[];blocked_static=[];results=[];documents=[]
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
    if kind=='Network.responseReceived' and msg['params'].get('type')=='Document':
     response=msg['params']['response'];documents.append({'url':response['url'],'status':response['status'],'worker':response.get('fromServiceWorker',False)})
    if kind=='Runtime.exceptionThrown':errors.append(msg['params']['exceptionDetails'].get('exception',{}).get('description','error'))
    if kind=='Network.requestWillBeSent':
     url=msg['params']['request']['url']
     if not (url.startswith(origin+'/') or url.startswith('http://127.0.0.1:1/') or url.startswith(('data:','blob:','about:'))):
      host=urllib.parse.urlparse(url).hostname
      if host in ('www.googletagmanager.com','pagead2.googlesyndication.com','cdn.jsdelivr.net'):blocked_static.append(host)
      else:external.append(url)
  def evaluate(js,await_promise=False):
   r=call('Runtime.evaluate',{'expression':js,'returnByValue':True,'awaitPromise':await_promise})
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
  call('Network.setBypassServiceWorker',{'bypass':False})
  call('Emulation.setTimezoneOverride',{'timezoneId':'Asia/Seoul'})
  def click_text(label):
   waitfor("(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.innerText.trim()==="+json.dumps(label)+"||x.getAttribute('aria-label')==="+json.dumps(label)+"));if(!b)return false;b.click();return true})()")
  def capture(name):
   (out/(name+'.png')).write_bytes(base64.b64decode(call('Page.captureScreenshot',{'format':'png','fromSurface':True})['data']))




  oldmain=json.loads((old/'asset-manifest.json').read_text())['files']['main.js']
  newmain=json.loads((new/'asset-manifest.json').read_text())['files']['main.js']
  assert oldmain!=newmain
  def main_is(path):return "Array.from(document.scripts).some(s=>s.src.endsWith("+json.dumps(path)+"))"
  call("Emulation.setDeviceMetricsOverride",{"width":390,"height":844,"deviceScaleFactor":1,"mobile":True})
  call("Page.navigate",{"url":origin+"/"})
  waitfor(main_is(oldmain),25)
  waitfor("navigator.serviceWorker.controller?.state==='activated'",60)
  evaluate("localStorage.setItem('theme','dark');localStorage.setItem('r79-upgrade-proof','preserved');true")
  capture("old-controlled")
  results.append({"old_source":"rc.11","controlled":True})
  # Same origin and browser profile. Only HTTP directory changes.
  build=new
  evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update());true")
  waitfor("document.querySelector('#update-now')",60)
  assert evaluate(main_is(oldmain))
  capture("waiting-update")
  click_text("나중에")
  assert evaluate(main_is(oldmain)) and not evaluate("!!document.querySelector('#update-prompt')")
  results.append({"defer_keeps_old_app":True})
  call("Page.reload")
  waitfor(main_is(oldmain),25)
  waitfor("document.querySelector('#update-now')",30)
  click_text("지금 업데이트")
  waitfor(main_is(newmain),60)
  waitfor("navigator.serviceWorker.controller?.state==='activated'",30)
  waitfor("document.querySelector('.sigub-brand img')?.naturalWidth>0",30)
  assert evaluate("localStorage.getItem('theme')==='dark' && localStorage.getItem('r79-upgrade-proof')==='preserved'")
  assert evaluate("document.documentElement.classList.contains('dark')")
  capture("new-controlled")
  results.append({"activation_and_reload":True,"same_profile_storage_preserved":True})
  # Wait for a new document, not the marker in the previous document.
  def navigate_fresh(url,hard=False):
   previous=evaluate("performance.timeOrigin")
   if hard:call("Page.reload",{"ignoreCache":True})
   else:call("Page.navigate",{"url":url})
   waitfor("performance.timeOrigin!=="+str(previous)+" && document.readyState==='complete'",30)
  probe=True
  navigate_fresh(origin+"/?r79=online")
  waitfor("document.documentElement.dataset.r79LiveProbe==='fresh'",30)
  assert evaluate(main_is(newmain))
  assert evaluate("localStorage.getItem('r79-upgrade-proof')==='preserved'")
  navigate_fresh(origin+"/index.html")
  waitfor("document.documentElement.dataset.r79LiveProbe==='fresh'",30)
  assert evaluate(main_is(newmain))
  print(json.dumps({"controlled":evaluate("navigator.serviceWorker.controller?.state||null"),"documents":documents,"precache_index":evaluate("caches.keys().then(async names=>{let out=[];for(const name of names){const keys=await (await caches.open(name)).keys();out.push({name,index:keys.filter(r=>new URL(r.url).pathname==='/index.html').map(r=>r.url)})}return out})",True)}),flush=True)
  unavailable=True
  navigate_fresh(origin+"/?r79=unavailable")
  print(json.dumps({"documents":documents,"unavailable_controller":evaluate("navigator.serviceWorker.controller?.state||null"),"unavailable_body":evaluate("document.body?.innerText?.slice(0,150)"),"probe":evaluate("document.documentElement.dataset.r79LiveProbe||null")}),flush=True)
  waitfor(main_is(newmain),30)
  waitfor("document.querySelector('.sigub-brand img')?.naturalWidth>0",30)
  assert evaluate("!document.documentElement.dataset.r79LiveProbe && localStorage.getItem('r79-upgrade-proof')==='preserved'")
  capture("offline-new")
  results.append({"server_unavailable_cached_new_shell":True})
  unavailable=False
  navigate_fresh(origin+"/index.html")
  waitfor("document.documentElement.dataset.r79LiveProbe==='fresh'",30)
  navigate_fresh(origin+"/index.html",hard=True)
  waitfor("document.documentElement.dataset.r79LiveProbe==='fresh'",30)
  assert evaluate("localStorage.getItem('r79-upgrade-proof')==='preserved'")
  results.append({"online_root_and_index_network_first":True,"hard_reload_storage_preserved":True})
  report={"old_main":oldmain,"new_main":newmain,"checks":len(results),"results":results,"runtime_errors":errors,"external_requests":external}
  (out/"smoke.json").write_text(json.dumps(report,indent=2))
  print(json.dumps(report,ensure_ascii=False))
  assert not errors and not external
 finally:
  if ws:ws.close()
  proc.terminate()
  try:proc.wait(timeout=8)
  except subprocess.TimeoutExpired:proc.kill();proc.wait()
  srv.shutdown()

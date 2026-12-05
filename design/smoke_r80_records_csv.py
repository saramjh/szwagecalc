"""Legacy shortcuts and actual CSV download against synthetic fixture only."""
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




  call("Emulation.setDeviceMetricsOverride",{"width":390,"height":844,"deviceScaleFactor":1,"mobile":True})
  call("Page.navigate",{"url":origin+"/?scenario=empty#add-record"})
  waitfor("document.querySelector('.shift-editor #startTime')",30)
  assert evaluate("location.hash==='#/calendar'")
  capture("legacy-add-empty")
  click_text("닫기");waitfor("!document.querySelector('.shift-editor')")
  evaluate("location.hash='#add-record';true")
  waitfor("document.querySelector('.shift-editor #startTime')",30)
  click_text("닫기");waitfor("!document.querySelector('.shift-editor')")
  results.append({"empty_add_and_repeat":True})
  call("Page.navigate",{"url":origin+"/?scenario=multi#add-record"})
  waitfor("document.querySelector('.ledger-day-dialog')||document.querySelector('.ledger-day-panel')||document.querySelector('.day-dialog-body')",30)
  assert evaluate("location.hash==='#/calendar'")
  capture("legacy-add-existing")
  results.append({"existing_record_preserved":True})
  call("Page.navigate",{"url":origin+"/?scenario=multi#monthly-report"})
  waitfor("document.querySelector('.v02-nav [aria-current=page]')?.textContent.includes('월급')",30)
  capture("legacy-report")
  results.append({"legacy_payroll_route":True})
  call("Page.navigate",{"url":origin+"/?scenario=multi"})
  waitfor("document.querySelector('.v02-grid button')")
  download=out/'downloads';download.mkdir(exist_ok=True)
  call("Page.setDownloadBehavior",{"behavior":"allow","downloadPath":str(download)})
  click_text("월급 확인");waitfor("document.querySelector('.ledger-export-action') && !document.querySelector('.ledger-export-action').disabled",30);click_text("근무기록 다운로드")
  until=time.monotonic()+30
  while time.monotonic()<until and not list(download.glob('*.csv')):time.sleep(.2)
  files=list(download.glob('*.csv'));assert len(files)==1
  import csv,io
  rows=list(csv.reader(io.StringIO(files[0].read_text(encoding='utf-8-sig'))))
  assert rows[0]==['date','job_name','start_time','end_time','calculated_wage','stored_wage','meal_allowance','break_minutes','notes']
  assert len(rows)>1 and all(len(row)==9 for row in rows)
  assert all(float(row[4])==float(row[5]) for row in rows[1:])
  results.append({"actual_csv_download":True,"data_rows":len(rows)-1,"wage_parity":True})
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

"""Headless local-only UI smoke check; no user accounts or network APIs."""
import base64, functools, http.server, json, pathlib, subprocess, tempfile, threading, time, urllib.parse
import requests, websocket
root=pathlib.Path(__file__).resolve().parents[1]
origin='http://127.0.0.1:'+(__import__('sys').argv[1] if len(__import__('sys').argv)>1 else '4191')
out=pathlib.Path(__import__('sys').argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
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
      else:external.append(urllib.parse.urlparse(url).hostname)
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





  import uuid
  actors={"a":"00000000-0000-0000-0000-0000000000a1","b":"00000000-0000-0000-0000-0000000000a2","moderator":"00000000-0000-0000-0000-0000000000a3"}
  def seed(actor,action,args):
   r=http.post(origin+"/__community_qa/"+actor,headers={"Origin":origin},json={"name":"community_action","expected_user":actors[actor],"action":action,"args":args},timeout=15)
   r.raise_for_status();payload=r.json();assert payload["error"] is None,payload;return payload["data"]
  q=seed("a","post",{"kind":"question","title":"관리 합성 질문","topic":"기타","body":"관리 검증 본문","confirmed":True,"request_id":str(uuid.uuid4())})["entry"]
  seed("b","report",{"post_id":q["id"],"reason":"spam"})
  def go(actor,route):
   previous=evaluate("performance.timeOrigin")
   call("Page.navigate",{"url":origin+"/?scenario=multi&actor="+actor+"&nonce="+str(uuid.uuid4())+"#/"+route})
   waitfor("performance.timeOrigin!=="+str(previous)+"&&document.readyState==='complete'",30)
  def contains(v):return "document.body.innerText.includes("+json.dumps(v)+")"
  def set_input(selector,value):
   evaluate("(()=>{const e=document.querySelector("+json.dumps(selector)+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+json.dumps(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true})()")
  call("Emulation.setDeviceMetricsOverride",{"width":390,"height":844,"deviceScaleFactor":1,"mobile":True})
  go("b","community/moderation");waitfor(contains("관리자 전용 메뉴입니다."),30)
  assert not evaluate(contains("관리 검증 본문"))
  results.append("nonmoderator route denied")
  for w,h in [(320,740),(390,844),(1440,900)]:
   call("Emulation.setDeviceMetricsOverride",{"width":w,"height":h,"deviceScaleFactor":1,"mobile":w<600})
   for theme in ("light","dark"):
    call("Emulation.setEmulatedMedia",{"features":[{"name":"prefers-color-scheme","value":theme},{"name":"prefers-reduced-motion","value":"reduce"}]})
    if evaluate("location.origin")==origin:evaluate("localStorage.setItem('theme',"+json.dumps(theme)+");true")
    go("moderator","community/moderation");waitfor(contains("관리 합성 질문"),30)
    assert evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    assert not evaluate(contains("synthetic-a@example.invalid"))
    capture("admin-"+theme+"-"+str(w))
    results.append({"width":w,"theme":theme,"overflow":False,"author_not_preloaded":True})
  click_text("작성자 확인");set_input(".admin-reveal input","신고 조사 검증");click_text("확인")
  waitfor(contains("synthetic-a@example.invalid"))
  click_text("닫기");assert not evaluate(contains("synthetic-a@example.invalid"))
  click_text("관리 기록");waitfor(contains("신고 조사 검증"))
  results.append("explicit account lookup and audit visible")
  click_text("신고·이의신청");waitfor(contains("관리 합성 질문"));waitfor(contains("도배 1건"))
  evaluate("window.confirm=()=>true;document.querySelector('.admin-post input[type=checkbox]').click();true")
  set_input(".admin-batch input:not([type=checkbox])","합성 검증")
  click_text("휴지통 이동");waitfor(contains("조건에 맞는 게시물이 없습니다."))
  click_text("휴지통");waitfor(contains("관리 합성 질문"));evaluate("document.querySelector('.admin-post input[type=checkbox]').click();true")
  set_input(".admin-batch input:not([type=checkbox])","복원 검증")
  click_text("선택 복원");waitfor(contains("조건에 맞는 게시물이 없습니다."))
  click_text("전체 게시물");waitfor(contains("관리 합성 질문"))
  results.append("report filter, trash and restore via UI")
  click_text("차단어");waitfor(contains("등록된 차단어가 없습니다."))
  set_input(".admin-inline input","합성차단어");click_text("추가");waitfor("document.querySelector('.admin-word')?.innerText.includes('합성차단어')")
  results.append("blockword management through UI")
  report={"checks":len(results),"results":results,"runtime_errors":errors,"external_requests":external}
  (out/"smoke.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
  print(json.dumps(report,ensure_ascii=False))
  assert not errors and not external
 finally:
  if ws:ws.close()
  proc.terminate()
  try:proc.wait(timeout=8)
  except subprocess.TimeoutExpired:proc.kill();proc.wait()

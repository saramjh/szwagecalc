"""Real Chromium cross-context Web Locks/BroadcastChannel smoke; local synthetic RPCs only."""
import functools, http.server, json, pathlib, subprocess, tempfile, threading, time
import requests, websocket

root=pathlib.Path(__file__).resolve().parents[1]
module=root/'src/features/community/communityUnreadPoll.js'
with tempfile.TemporaryDirectory(prefix='sigub-unread-poll-') as tmp:
    base=pathlib.Path(tmp)
    (base/'poll.js').write_bytes(module.read_bytes())
    (base/'index.html').write_text("""<!doctype html><meta charset=utf-8>
<script type=module>
import {createUnreadPoll} from './poll.js';
window.calls=0;window.count=null;window.value=3;
const doc=new EventTarget();doc.hidden=false;
window.start=account=>window.poll=createUnreadPoll({account,initialRoute:'community',doc,
 read:async()=>{window.calls++;await new Promise(r=>setTimeout(r,150));return window.value},
 onCount:count=>window.count=count});
window.hide=()=>{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'))};
window.change=()=>window.dispatchEvent(new Event('sigub-community-activity'));
</script>""")
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*_):pass
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=tmp))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{srv.server_port}'
    profile=base/'profile'
    chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    proc=subprocess.Popen([chrome,'--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--disable-component-update','--disable-extensions','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+str(profile),'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    sockets=[]
    try:
        end=time.monotonic()+20
        while not (profile/'DevToolsActivePort').exists():
            assert time.monotonic()<end,'Chrome start timeout'
            time.sleep(.1)
        api='http://127.0.0.1:'+ (profile/'DevToolsActivePort').read_text().splitlines()[0]
        http=requests.Session();http.trust_env=False
        def tab():
            target=http.put(api+'/json/new?'+origin,timeout=10).json()
            ws=websocket.create_connection(target['webSocketDebuggerUrl'],timeout=10,suppress_origin=True)
            sockets.append(ws)
            seq=0
            def ev(js):
                nonlocal seq
                seq+=1;ws.send(json.dumps({'id':seq,'method':'Runtime.evaluate','params':{'expression':js,'returnByValue':True}}))
                while True:
                    m=json.loads(ws.recv())
                    if m.get('id')==seq:
                        assert 'error' not in m and 'exceptionDetails' not in m.get('result',{}),m
                        return m['result']['result'].get('value')
            deadline=time.monotonic()+10
            while not ev("typeof start==='function'"):
                assert time.monotonic()<deadline,'module load timeout'
                time.sleep(.1)
            assert ev("typeof BroadcastChannel==='function' && typeof navigator.locks?.request==='function'")
            return ev
        def until(predicate):
            deadline=time.monotonic()+10
            while not predicate():
                assert time.monotonic()<deadline,'poll result timeout'
                time.sleep(.1)
        a,b,c=tab(),tab(),tab()
        a("start('synthetic-a');true");b("start('synthetic-a');true");c("value=8;start('synthetic-b');true")
        until(lambda:a('count')==3 and b('count')==3 and c('count')==8)
        assert a('calls')+b('calls')==1 and c('calls')==1
        a('value=0');b('value=0');a('change();true')
        until(lambda:a('count')==0 and b('count')==0)
        assert a('calls')+b('calls')==2 and c('count')==8 and c('calls')==1
        a('hide();change();true');b('hide();true')
        time.sleep(1.2)
        assert a('calls')+b('calls')==2
        for x in (a,b,c):x('poll.stop();true')
        print(json.dumps({'same_account_initial_rpc':1,'same_account_after_invalidation_rpc':2,'other_account_isolated':True,'hidden_no_extra_rpc':True,'native_browser_apis':True,'scope':'synthetic local origins; no production accounts or calls'}))
    finally:
        for ws in sockets:ws.close()
        proc.terminate()
        try:proc.wait(timeout=5)
        except subprocess.TimeoutExpired:proc.kill();proc.wait()
        srv.shutdown()

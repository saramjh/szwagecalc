"""Loopback-only, synthetic PostgreSQL QA bridge. Not PostgREST or production auth."""
import functools,http.server,json,os,pathlib,subprocess,sys
ROOT=pathlib.Path(sys.argv[1]).resolve()
PORT=int(sys.argv[2])
assert (ROOT/'index.html').is_file()
assert ROOT.name in {'r43-community-qa-build','r44-community-qa-build','r64-community-qa-build','r66-community-qa-build','r68-community-qa-build','r83-community-qa-build','r85-community-qa-build'}
assert pathlib.Path(os.environ['PGHOST']).name.startswith('sigub-community.')
assert os.environ['PGUSER']=='recovery_admin'
IDS={'a':'00000000-0000-0000-0000-0000000000a1','b':'00000000-0000-0000-0000-0000000000a2','moderator':'00000000-0000-0000-0000-0000000000a3'}
ACTIONS={'list','detail','article','mine','queue','capabilities','post','delete','report','moderate','appeal','activity','activity_count','activity_target','activity_read','admin_list','admin_words','admin_audit','admin_author','admin_block_add','admin_block_remove','admin_trash','admin_restore','admin_hide','admin_show','admin_purge','admin_resolve'}
ACTIONS|={'v2_'+a for a in ('list','detail','article','mine','queue','post','activity','activity_count','activity_target','activity_read')}
BIN=os.environ['PG_BIN']+'/psql'
def query(sql):
 return subprocess.run([BIN,'-XAtq','-v','ON_ERROR_STOP=1'],input=sql,text=True,capture_output=True,timeout=15)
seed=query("INSERT INTO auth.users(id) VALUES "+','.join("('"+v+"')" for v in IDS.values())+"; INSERT INTO sigub_private.community_moderators VALUES ('"+IDS['moderator']+"');")
assert seed.returncode==0,'synthetic identity setup failed'
assert query("UPDATE auth.users SET email='synthetic-a@example.invalid' WHERE id='"+IDS['a']+"';").returncode==0
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Content-Type-Options','nosniff')
  self.send_header('Referrer-Policy','no-referrer')
  super().end_headers()
 def do_GET(self):
  if self.headers.get('Host')!=f'127.0.0.1:{PORT}':return self.send_error(403)
  return super().do_GET()
 def do_POST(self):
  actor=self.path.removeprefix('/__community_qa/')
  if self.path!='/__community_qa/'+actor or actor not in IDS or self.headers.get('Host')!=f'127.0.0.1:{PORT}' or self.headers.get('Origin')!=f'http://127.0.0.1:{PORT}' or self.headers.get('Content-Type')!='application/json':
   return self.send_error(403)
  try:
   size=int(self.headers.get('Content-Length','0'))
   if not 0<size<=20000:return self.send_error(400)
   d=json.loads(self.rfile.read(size))
   if set(d)!={'name','expected_user','action','args'} or d['name']!='community_action' or d['expected_user']!=IDS[actor] or d['action'] not in ACTIONS or not isinstance(d['args'],dict):return self.send_error(400)
   # Only fixed synthetic UUID and allowlisted action interpolate; JSON is hex encoded.
   arg=json.dumps(d['args'],ensure_ascii=False).encode().hex()
   q=f"SET ROLE authenticated; SET request.jwt.claim.sub='{IDS[actor]}'; SELECT public.community_action('{IDS[actor]}','{d['action']}',convert_from(decode('{arg}','hex'),'UTF8')::jsonb);"
   p=query(q)
   result={'data':json.loads(p.stdout),'error':None} if p.returncode==0 else {'data':None,'error':True}
   body=json.dumps(result,ensure_ascii=False).encode()
   self.send_response(200);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  except (ValueError,KeyError,TypeError,subprocess.TimeoutExpired):self.send_error(400)
server=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),functools.partial(Handler,directory=str(ROOT)))
print(f'QA_ONLY http://127.0.0.1:{PORT}/; synthetic A/B/moderator, isolated PG',flush=True)
server.serve_forever()

"""Build a network-disabled synthetic demo alongside the real release."""
import os,pathlib,re,subprocess,sys,shutil
root=pathlib.Path(__file__).resolve().parents[1]
target=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else root/'build').resolve()/'demo'
assert target.name=='demo' and target.parent.joinpath('index.html').exists()
env={k:v for k,v in os.environ.items() if not k.startswith('REACT_APP_')}
env.update(CI='true',PUBLIC_URL='/demo',BUILD_PATH=str(target),REACT_APP_SIGUB_FIXTURE='1',REACT_APP_SIGUB_DEMO_FRAME='1')
subprocess.run(['npm','run','build'],cwd=root,env=env,check=True)
p=target/'index.html';s=p.read_text()
s=re.sub(r'<script\b[^>]*src="https?://[^"]+"[^>]*>.*?</script>','',s,flags=re.S)
s=re.sub(r'<script>\s*window.dataLayer.*?</script>','',s,flags=re.S)
s=re.sub(r'<link[^>]*rel="(?:manifest|canonical|apple-touch-icon)"[^>]*>','',s)
s=s.replace('<head>','''<head><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'">''',1)
s=re.sub(r'<script type="application/ld\+json">.*?</script>','',s,flags=re.S)
s=re.sub(r'<div id="root">.*?</div>','<div id="root"></div>',s,flags=re.S)
p.write_text(s)
for name in ['service-worker.js','service-worker.js.map','manifest.json','robots.txt','sitemap.xml','CNAME','ads.txt','seo-preview']:
 f=target/name
 if f.is_dir():shutil.rmtree(f)
 elif f.exists():f.unlink()
assert not re.search(r'https://(?:www.googletagmanager|pagead2.googlesyndication)',p.read_text())
print('Standalone demo: fixture client only; CSP connect-src none; no SW or manifest')

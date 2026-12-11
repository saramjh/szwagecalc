"""Build a no-network preview of real public pages and synthetic guest app.
No production JS bundle, authentication or analytics is shipped."""
from pathlib import Path
import sys,shutil,re,subprocess
source,guest,target=map(lambda x:Path(x).resolve(),sys.argv[1:])
assert not target.exists()
subprocess.run([sys.executable,str(Path(__file__).with_name('prepare-payroll-preview.py')),str(source),str(target)],check=True)
assert guest.joinpath('index.html').exists()
# Only fixture guest JS assets. Shared public CSS/media are content-hashed.
for folder in ('js','css','media'):
 if (guest/'static'/folder).exists():
  shutil.copytree(guest/'static'/folder,target/'static'/folder,dirs_exist_ok=True,ignore=shutil.ignore_patterns('*.map'))
for name in ['auth-brand.svg','brand-mark.svg','logo192.png','logo512.png','ledger-system.css','favicon.ico']:
 if (guest/name).exists():shutil.copy2(guest/name,target/name)
h=(guest/'index.html').read_text()
h=re.sub(r'<script\b[^>]*src="https?://[^"]+"[^>]*>.*?</script>','',h,flags=re.S)
h=re.sub(r'<script>\s*window.dataLayer.*?</script>','',h,flags=re.S)
h=re.sub(r'<link[^>]*rel="(?:manifest|canonical|apple-touch-icon)"[^>]*>','',h)
h=re.sub(r'<script type="application/ld\+json">.*?</script>','',h,flags=re.S)
h=h.replace('<head>','<head><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'none\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; font-src \'self\'; frame-src \'self\'; object-src \'none\'; form-action \'none\'; base-uri \'none\'">',1)
assert 'googletagmanager.com' not in h and 'pagead2.googlesyndication.com' not in h
(target/'index.html').write_text(h)
(target/'_headers').write_text((target/'_headers').read_text().replace("frame-src 'none'","frame-src 'self'"))
# Preview landing remains synthetic even after login, and no real app or sitemap is published.
assert not (target/'service-worker.js').exists() and not (target/'sitemap.xml').exists()
assert not (target/'demo/service-worker.js').exists()
assert (target/'public-tools/measure.js').read_text().startswith('/* Isolated preview:')
print('Acquisition preview: all static public pages + synthetic signed-out guest and demo; no analytics, no network, no indexing.')

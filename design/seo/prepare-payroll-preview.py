"""Publish only the synthetic demo and static public pages. No production bundle/auth."""
import pathlib,sys,re,shutil
source=pathlib.Path(sys.argv[1]).resolve()
target=pathlib.Path(sys.argv[2]).resolve()
assert source.joinpath('demo/index.html').is_file()
assert not target.exists(),target
target.mkdir()
shutil.copytree(source/'demo',target/'demo',ignore=shutil.ignore_patterns('*.map','service-worker.js','manifest.json'))
for folder in ['rights','hourly-pay','work-time','weekly-holiday-pay','night-pay','overtime-pay','holiday-pay','net-pay','withholding-tax','social-insurance','public-tools','assets']:
 shutil.copytree(source/folder,target/folder,ignore=shutil.ignore_patterns('*.map'))
for name in ['ledger-system.css','favicon.ico','logo512.png','brand-mark.svg','favicon-32x32.png']:
 if (source/name).exists():shutil.copy2(source/name,target/name)
(target/'static').mkdir()
for folder in ['css','media']:
 if (source/'static'/folder).exists():shutil.copytree(source/'static'/folder,target/'static'/folder,ignore=shutil.ignore_patterns('*.map'))
for p in target.rglob('index.html'):
 if 'demo' in p.relative_to(target).parts:continue
 html=p.read_text().replace('data-ledger-public','data-ledger-public data-payroll-preview="true"')
 html=re.sub(r'<link rel="canonical"[^>]*>','',html)
 html=html.replace('content="index,follow"','content="noindex,nofollow"')
 p.write_text(html)
(target/'public-tools/measure.js').write_text('/* Isolated preview: analytics disabled. */\n')
(target/'index.html').write_text('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=/demo/?payroll=sample#/calendar"><title>시급이요 P0 개발 프리뷰</title></head><body><a href="/demo/?payroll=sample#/calendar">시급이요 개발 프리뷰 열기</a></body></html>')
(target/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
(target/'_headers').write_text("""/*
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Cache-Control: no-store
  Content-Security-Policy: default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'
""")
assert not (target/'static/js').exists() and not (target/'demo/service-worker.js').exists()
assert "connect-src 'none'" in (target/'demo/index.html').read_text()
print('Synthetic demo and public tool/rights HTML only; no production app bundle or analytics; noindex and network-disabled CSP')

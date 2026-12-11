"""Check all canonical CTA placements and source-bound internal links in the candidate."""
import pathlib,sys,re,json,collections,xml.etree.ElementTree as ET
root=pathlib.Path(sys.argv[1]);paths=[x.text.removeprefix('https://sigub.kr') for x in ET.parse(root/'sitemap.xml').findall('.//{*}loc')]
assert len(paths)==173
counts=collections.Counter();titles=collections.Counter()
for p in paths:
 h=(root/p.strip('/')/'index.html').read_text()
 if p=='/':
  assert all('/'+x+'/' in h for x in ('hourly-pay','work-time','weekly-holiday-pay','night-pay','overtime-pay','holiday-pay','net-pay','withholding-tax','social-insurance'))
  counts['home']+=1
 elif p=='/hourly-pay/':
  assert h.count('id="record-rights-title"')==1 and h.count('id="story-carry"')==1
  counts['hourly story']+=1
 else:
  assert h.count('class="acquisition-panel"')==1,(p,'missing/duplicate')
  assert re.search(r'<a[^>]*data-acquisition-cta="[^"]+"[^>]*href="/"',h),p
  panel=h.split('class="acquisition-panel"',1)[1].split('</section>',1)[0]
  m=re.search(r'<h2>(.*?)</h2>',panel);assert m,p
  titles[m[1]]+=1
  if re.fullmatch('/rights/[a-z0-9-]+/',p):counts['rights article']+=1
  elif p.startswith('/rights/'):counts['rights index']+=1
  else:counts['other tool']+=1
assert counts=={'home':1,'hourly story':1,'rights article':150,'rights index':13,'other tool':8},counts
assert len(titles)>=12,titles
print('PASS all 173 canonical surfaces; contextual panel title variants:',len(titles),dict(counts))

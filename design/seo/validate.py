"""Build gate: real public pages only; check canonical, indexability, links, schema, corpus and private exclusions."""
import pathlib,sys,re,json,xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlsplit,urljoin
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'build').resolve();origin='https://sigub.kr'
class Page(HTMLParser):
 def __init__(self,html):
  super().__init__(convert_charrefs=True);self.h1=0;self.article_ids=[];self.links=[];self.assets=[];self.meta={};self.canon=[];self.schemas=[];self.ld=False;self.ldtext='';self.title=False;self.t='';self.feed(html)
 def handle_starttag(self,t,a):
  d=dict(a)
  if t=='h1':self.h1+=1
  if t=='a' and 'href' in d:self.links.append(d['href'])
  if 'data-article-id' in d:self.article_ids.append(d['data-article-id'])
  if t=='script' and d.get('src','').startswith('/public-tools/'):self.assets.append(d['src'])
  if t=='link' and d.get('rel')=='stylesheet' and d.get('href','').startswith('/'):self.assets.append(d['href'])
  if t=='meta' and 'name' in d:self.meta[d['name']]=d.get('content','')
  if t=='link' and d.get('rel')=='canonical':self.canon.append(d.get('href'))
  if t=='script' and d.get('type')=='application/ld+json':self.ld=True;self.ldtext=''
  if t=='title':self.title=True
 def handle_data(self,data):
  if self.ld:self.ldtext+=data
  if self.title:self.t+=data
 def handle_endtag(self,t):
  if t=='script' and self.ld:self.schemas.append(json.loads(self.ldtext));self.ld=False
  if t=='title':self.title=False
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'};urls=[e.text for e in ET.parse(root/'sitemap.xml').findall('.//s:loc',ns)];assert len(urls) in (167,173) and len(set(urls))==len(urls)
paths={u.removeprefix(origin) for u in urls};assert {'/','/rights/','/hourly-pay/','/work-time/','/weekly-holiday-pay/'}<=paths
if len(urls)==173:assert {'/night-pay/','/overtime-pay/','/holiday-pay/','/net-pay/','/withholding-tax/','/social-insurance/'}<=paths
assert all(u.startswith(origin+'/') and not urlsplit(u).fragment and not urlsplit(u).query for u in urls)
assert len([x for x in paths if re.fullmatch(r'/rights/[a-z0-9-]+/',x)])==150
pages={};titles=set();descs=set();inbound={p:0 for p in paths};case_count=0
for p in paths:
 f=root/p.lstrip('/')/'index.html';assert f.is_file(),p
 html=f.read_text();d=Page(html);pages[p]=d
 assert d.canon==[origin+p],(p,d.canon);assert 'noindex' not in d.meta.get('robots','').lower(),p;assert d.h1==1,(p,d.h1);assert d.t.strip() and d.t not in titles,(p,d.t);titles.add(d.t);assert len(d.meta.get('description',''))>=15,p
 assert d.schemas and all(x.get('@context')=='https://schema.org' for x in d.schemas),p
 if p!='/':
  assert all(x in html for x in ['workspace-header','workspace-viewport','v02-content','v02-sidebar']),p
 if p in ('/hourly-pay/','/work-time/','/weekly-holiday-pay/'):
  assert 'public-tool-workspace' in html and '/public-tools/calculators.js' in html,p
 if p.startswith('/rights/'):
  assert '편집 검토 중' not in html and '초안 검토' not in html,p
  assert 'workspace-header' in html and 'workspace-viewport' in html and 'public-rights-workspace' in html and 'v02-content' in html and 'v02-sidebar' in html and 'editorial-v2' in html and 'data-refinement="v03"' in html and '/public-tools/search.css' not in html,p
 if re.fullmatch(r'/rights/[a-z0-9-]+/',p):
  assert 'editorial-article-masthead' in html and 'editorial-chapter-no' in html and 'rights-article-sources' in html,p
  assert '공식 출처' in html and '어떤 경우에 적용되나요?' in html and '이렇게 확인하세요' in html and '편집 검토 중' not in html and '초안 검토' not in html,p
  assert any(x.startswith('https://') and not x.startswith(origin) for x in d.links),p
  assert not any(x in html for x in ['supabase.co','community_posts','work_records','user_id','auth.users']),p
  if '실제 사례' in html:case_count+=1
 if p!='/':assert not re.search(r'<script[^>]+src="https?://',html),p
 for a in d.assets:
  assert (root/a.lstrip('/')).is_file(),(p,a)
 for a in d.links:
  if a.startswith('#'):continue
  u=urlsplit(urljoin(origin+p,a));
  if u.netloc=='sigub.kr' and not u.fragment:
   assert u.path in paths,(p,a,u.path)
   inbound[u.path]+=1
 assert d.meta['description'] not in descs,(p,'duplicate description');descs.add(d.meta['description'])
assert case_count==103,case_count
assert all(inbound[p]>0 for p in paths),[p for p in paths if not inbound[p]]
index_paths=['/rights/']+[f'/rights/page/{n}/' for n in range(2,14)]
assert set(index_paths)<=paths
seen=[]
for n,p in enumerate(index_paths,1):
 d=pages[p];assert "editorial-headline" in (root/p.lstrip("/")/"index.html").read_text(),p;assert len(d.article_ids)==(12 if n<13 else 6),(p,len(d.article_ids));assert len(set(d.article_ids))==len(d.article_ids)
 assert all('/rights/'+id+'/' in d.links for id in d.article_ids),p
 if n<13:assert f'/rights/page/{n+1}/' in d.links,p
 if n>1:assert index_paths[n-2] in d.links,p
 seen.extend(d.article_ids)
assert len(seen)==len(set(seen))==150 and {'/rights/'+id+'/' for id in seen}=={p for p in paths if re.fullmatch(r'/rights/[a-z0-9-]+/',p)}
assert 'noindex' in (root/'seo-preview/hourly-pay/index.html').read_text() and '/seo-preview/' not in (root/'sitemap.xml').read_text()
assert 'noindex' in (root/'404.html').read_text() and 'location.replace' not in (root/'404.html').read_text()
for private in ['demo','calendar','payroll','analytics','badges','community','tools']:
 assert not any(p.startswith('/'+private+'/') for p in paths)
print(f'PASS {len(paths)} canonical pages, 150 source-backed guides, {case_count} case sections, unique titles/descriptions, all internal links/assets valid, no private routes')

/* Build only public, already readable editorial data into real HTML URLs.
 * Do not access Supabase, auth, community posts, or any user data. */
process.env.NODE_ENV='production';
const fs=require('fs'),path=require('path'),assert=require('assert'),babel=require('@babel/core'),Module=require('module'),React=require('react'),{renderToString,renderToStaticMarkup}=require('react-dom/server'),{execFileSync}=require('child_process');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]||path.join(root,'build'));
assert(fs.existsSync(path.join(out,'index.html')),'Build React first');
const calculatorRoot=path.join(root,"src/features/calculator")+path.sep;
const rightsRoot=path.join(root,'src/features/rights')+path.sep, original=Module._extensions['.js'];
Module._extensions['.js']=(m,f)=>(f.startsWith(rightsRoot)||f.startsWith(calculatorRoot)||f===path.join(root,"src/components/WorkspaceFrame.js")||f===path.join(root,"src/utils/minimumWage.js"))?m._compile(babel.transformSync(fs.readFileSync(f,'utf8'),{filename:f,babelrc:false,configFile:false,plugins:['@babel/plugin-transform-react-jsx','@babel/plugin-transform-modules-commonjs']}).code,f):original(m,f);
const {rightsTips}=require(path.join(rightsRoot,'rightsTips.js'));
const {RightsIndex,RightsArticle}=require(path.join(rightsRoot,'RightsEditorial.js'));
const {dailyFeaturedArticle}=require(path.join(rightsRoot,'rightsFeatured.js'));
const {RIGHTS_PAGE_SIZE,rightsPagePath,rightsPageSlice}=require(path.join(rightsRoot,'rightsPagination.js'));
const PublicRightsFrame=require(path.join(rightsRoot,'PublicRightsFrame.js')).default;
const {WorkspaceHeader}=require(path.join(root,"src/components/WorkspaceFrame.js"));
const {calculatorContent,publicHourlyContent}=require(path.join(calculatorRoot,'calculatorContent.js'));
const {advancedTools}=require(path.join(calculatorRoot,'advancedTools.js'));
const AcquisitionCta=require(path.join(rightsRoot,'AcquisitionCta.js')).default;
const {toolProfiles}=require(path.join(rightsRoot,'acquisitionProfiles.js'));
const advanced=process.env.SIGUB_ADVANCED_TOOLS==='1';
Module._extensions['.js']=original;
const site='https://sigub.kr',escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const url=t=>'/rights/'+t.id+'/',link=(href,label,cls='')=>`<a${cls?` class="${escape(cls)}"`:''} href="${escape(href)}">${escape(label)}</a>`;
const legalLink=s=>{const u=new URL(s.url);assert(u.protocol==='https:'&&s.label&&u.hostname);return `<a href="${escape(s.url)}" rel="noopener noreferrer" target="_blank">${escape(s.label)}</a>`};
const toolLinks=[['/hourly-pay/','시급·알바비 계산기'],['/work-time/','근무시간 계산기'],['/weekly-holiday-pay/','주휴수당 계산기'],['/rights/minimum-wage/','2026·2027년 최저임금'],['/rights/','근로 권리 가이드']];
if(advanced)for(const [key,name] of advancedTools)toolLinks.push(['/'+key+'/',name]);
const breadcrumb=(crumbs)=>({ '@type':'BreadcrumbList',itemListElement:[{name:'시급이요',path:'/'},...crumbs].map((c,i)=>({'@type':'ListItem',position:i+1,name:c.name,item:site+c.path}))});
const publisher={'@type':'Organization',name:'시급이요',url:site+'/',logo:{'@type':'ImageObject',url:site+'/logo512.png'}};
const write=(p,s)=>{const f=path.join(out,p.replace(/^\//,''));fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
write('/version.json',JSON.stringify({version:JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version})+'\n');
const pages=new Map();
const manifest=JSON.parse(fs.readFileSync(path.join(out,'asset-manifest.json'),'utf8'));
const editorialStyles=manifest.entrypoints.filter(x=>x.endsWith('.css')).map(x=>`<link rel="stylesheet" href="/${x}">`).join('');assert(editorialStyles);
const editorialHeader=renderToStaticMarkup(React.createElement(WorkspaceHeader,null,React.createElement('a',{className:'google-sso-button google-sso-button--icon-only',href:'/',title:'Google 로그인 페이지', 'aria-label':'Google 로그인 페이지'},React.createElement('img',{src:'/assets/google/google-g-icon.png',width:28,height:28,alt:'','aria-hidden':true}))));
const editorialFooter=`<nav class="public-seo-links" aria-label="무료 계산 도구"><h2>일하는 나를 위한 도구</h2><div>${toolLinks.map(([u,l])=>link(u,l)).join('')}</div></nav>`;
const editorialClient=execFileSync(process.execPath,[path.join(__dirname,'build-rights-index.cjs'),out],{encoding:'utf8'}).trim();assert(/^\/public-tools\/rights-index\.[a-f0-9]+\.js$/.test(editorialClient));
function render({pathname,title,desc,content,crumbs=[],schema=[],script='',kind='article'}){
 assert(pathname.endsWith('/')&&pathname!=='/'&&!pages.has(pathname));assert(title&&desc&&content);
 const canonical=site+pathname;const graph=[breadcrumb(crumbs),...schema];const editorial=pathname.startsWith('/rights/');
 const visibleCrumbs=`<nav class="seo-crumb" aria-label="현재 위치">${link('/','홈')}${crumbs.map((c,i)=>`<span aria-hidden="true">/</span>${i===crumbs.length-1?`<span aria-current="page">${escape(c.name)}</span>`:link(c.path,c.name)}`).join('')}</nav>`;
 const activeSection=editorial?'rights':pathname.split('/')[1];
 const workspaceMarkup=renderToStaticMarkup(React.createElement(PublicRightsFrame,{activeSection,footer:React.createElement('div',{dangerouslySetInnerHTML:{__html:editorialFooter}})},React.createElement('div',{className:editorial?undefined:'seo-page '+kind,dangerouslySetInnerHTML:{__html:(editorial?'':visibleCrumbs)+content}})));
 const html=`<!doctype html><html lang="ko" data-design="v02" data-refinement="v03" data-ledger-public><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} | 시급이요</title><meta name="description" content="${escape(desc)}"><link rel="canonical" href="${canonical}"><meta name="robots" content="index,follow"><meta property="og:type" content="${kind==='article'?'article':'website'}"><meta property="og:title" content="${escape(title)} | 시급이요"><meta property="og:description" content="${escape(desc)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${site}/logo512.png"><link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="/ledger-system.css">${editorialStyles}<script src="/public-tools/theme.js"></script><script type="application/ld+json">${json({'@context':'https://schema.org','@graph':graph})}</script></head><body class="public-editorial-shell">${editorialHeader+workspaceMarkup}${script?`<script src="${script}" defer></script>`:''}<script src="/public-tools/measure.js" defer></script></body></html>`;
 write(pathname+'index.html',html);pages.set(pathname,{title,kind});
}
function desc(t){const s=t.detail.trim();return s.length<=155?s:s.slice(0,152).replace(/\s+\S*$/,'')+'…'}
assert(rightsTips.length===150,'Unexpected corpus size');assert(new Set(rightsTips.map(t=>t.id)).size===rightsTips.length);
assert(new Set(rightsTips.map(t=>t.headline)).size===rightsTips.length,'Duplicate article headlines');
for(const t of rightsTips){assert(/^[a-z0-9-]+$/.test(t.id));for(const k of ['topic','headline','detail','condition','action','category','shortTitle'])assert(typeof t[k]==='string'&&t[k].trim());assert(t.sources.length&&t.sources.every(s=>s.label&&s.url.startsWith('https://')));if(t.case)assert(t.case.url.startsWith('https://')&&t.case.summary);}
const featuredId=dailyFeaturedArticle(rightsPageSlice(rightsTips,1)).id;
const totalPages=Math.ceil(rightsTips.length/RIGHTS_PAGE_SIZE);
for(let page=1;page<=totalPages;page++){
 const pathname=rightsPagePath(page), pageName=page===1?'권리 가이드':`${page} 페이지`;
 const indexMarkup=renderToString(React.createElement(RightsIndex,{publicLinks:true,featuredId,initialPage:page}));
 const description=page===1?'근로계약서, 주휴수당, 최저임금, 휴게시간, 임금체불, 사회보험과 퇴직·휴가에 관한 조건과 공식 출처를 확인하세요.':`알바·근로자 권리 가이드 ${page}/${totalPages} 페이지. ${rightsPageSlice(rightsTips,page).slice(0,3).map(t=>t.shortTitle).join(', ')} 등 적용 조건과 공식 출처를 확인하세요.`;
 const crumbs=[{name:'권리 가이드',path:'/rights/'},...(page===1?[]:[{name:pageName,path:pathname}])];
 render({pathname,title:'알바·근로자 권리 가이드 150개'+(page===1?'':` · ${page} 페이지`),desc:description,crumbs,content:`<div id="rights-index-root" data-featured-id="${escape(featuredId)}" data-initial-page="${page}">${indexMarkup}</div>`,script:editorialClient,kind:'index',schema:[{'@type':'CollectionPage',name:'일하는 나의 권리'+(page===1?'':` · ${page} 페이지`),url:site+pathname,inLanguage:'ko',publisher}]});
}
for(const t of rightsTips){
 const heading=t.id==='minimum-wage'?'2026·2027년 최저임금: 시간당 10,320원·10,700원':`${t.topic} · ${t.headline}`;
 const discussion=React.createElement('section',{className:'rights-discussion public-discussion-gate'},React.createElement('h2',null,'질문과 의견'),React.createElement('a',{className:'sigub-secondary',href:'/#/rights/'+t.id},'앱에서 커뮤니티 이용하기'));
 const content=renderToStaticMarkup(React.createElement(RightsArticle,{tip:t,publicLinks:true,discussion}));
 render({pathname:url(t),title:heading,desc:desc(t),content,crumbs:[{name:'권리 가이드',path:'/rights/'},{name:t.shortTitle,path:url(t)}],schema:[{'@type':'Article',headline:t.headline,description:desc(t),mainEntityOfPage:site+url(t),inLanguage:'ko',publisher,author:publisher,citation:t.sources.map(s=>s.url)}]});
}
const webapp=(pathname,name,description)=>({'@type':'WebApplication',name,description,url:site+pathname,applicationCategory:'FinanceApplication',operatingSystem:'Web',inLanguage:'ko',offers:{'@type':'Offer',price:0,priceCurrency:'KRW'},publisher});
const toolCrumb=(pathname,name)=>[{name,path:pathname}];
const toolCta=key=>renderToStaticMarkup(React.createElement(AcquisitionCta,{profile:toolProfiles[key],placement:'tool-result',currentPath:'/'+key+'/'}));
const contextualTool=key=>calculatorContent[key].replace('</section></div><section class="seo-chapter">','</section></div>'+toolCta(key)+'<section class="seo-chapter">');
render({pathname:'/hourly-pay/',title:'시급 계산기·알바비 계산기 — 출퇴근·휴게시간으로 예상 임금 계산',desc:'시급과 출근·퇴근 시간, 무급 휴게시간으로 예상 알바비를 계산하세요. 로그인 없이 무료로 계산하고 근무장부에 이어서 기록할 수 있습니다.',content:publicHourlyContent,crumbs:toolCrumb('/hourly-pay/','시급 계산기'),schema:[webapp('/hourly-pay/','시급·알바비 계산기','출퇴근과 무급 휴게시간으로 기본 임금을 계산')],script:'/public-tools/calculators.js',kind:'calculator'});
render({pathname:'/work-time/',title:'근무시간 계산기 — 출퇴근·무급 휴게·야간 교대 시간',desc:'출근·퇴근 시각과 무급 휴게시간으로 유급 계산 시간, 총 시간과 소수 시간 값을 계산합니다. 자정 이후 퇴근도 지원합니다.',content:contextualTool("work-time"),crumbs:toolCrumb('/work-time/','근무시간 계산기'),schema:[webapp('/work-time/','근무시간 계산기','출퇴근 및 무급 휴게시간을 이용한 시간 계산')],script:'/public-tools/calculators.js',kind:'calculator'});
render({pathname:'/weekly-holiday-pay/',title:'주휴수당 계산기 — 15시간 기준과 예상 주휴 임금',desc:'4주 평균 주 소정근로시간과 시급, 소정근로일 개근 여부로 일반적인 주 5일 사업장의 주휴수당 예시를 계산하세요.',content:contextualTool("weekly-holiday-pay"),crumbs:toolCrumb('/weekly-holiday-pay/','주휴수당 계산기'),schema:[webapp('/weekly-holiday-pay/','주휴수당 계산기','주 5일 통상근로 사업장의 주휴수당 계산 예시')],script:'/public-tools/calculators.js',kind:'calculator'});
if(advanced){
 const advancedClient=execFileSync(process.execPath,[path.join(__dirname,'build-advanced-tools.cjs'),out],{encoding:'utf8'}).trim();assert(/^\/public-tools\/advanced-tools\.[a-f0-9]+\.js$/.test(advancedClient));
 const answers={
 'night-pay':['야간수당 계산 방법','야간 시간대(22:00~다음 날 06:00)에 실제로 일한 시간에서 해당 휴게시간을 제외합니다. 적용 조건을 확인한 법정 가산의 경우 해당 시간 × 통상시급 × 50%로 추가 임금을 계산합니다. 예: 통상시급 12,000원, 실제 야간근로 4시간이면 추가분 24,000원입니다.'],
 'overtime-pay':['연장수당 계산 방법','적용되는 일·주 근로시간 기준과 앞서 근무한 기본 시간을 먼저 확인하세요. 법정 가산 대상인 연장근로는 통상시급 × 해당 시간 × 50%의 추가분을 계산합니다. 일·주 초과 시간을 중복 계산하지 않습니다.'],
 'holiday-pay':['휴일근로수당 계산 방법','실제 적용되는 휴일인지 먼저 확인합니다. 법정 가산 대상이라면 8시간 이내 근로는 통상임금의 50%, 8시간 초과분은 100%를 추가로 계산합니다. 야간 가산은 별도 적용 조건을 확인합니다.'],
 'net-pay':['알바 실수령액 계산 방법','세전 지급액에서 실제 적용되는 소득세·지방소득세·근로자 부담 보험료 및 확인한 기타 공제액을 뺍니다. 소득 유형과 보험별 산정 기준을 확인해야 정확한 추정이 가능합니다.'],
 'withholding-tax':['3.3% 세금 계산 방법','3% 소득세와 그 소득세의 10%에 해당하는 지방소득세를 합한 3.3% 원천징수 대상 인적용역 사업소득의 예시입니다. 과세 대상 100만 원에 단순 3.3%를 적용하면 33,000원이며, 실제 절사·공제·신고 유형에 따라 달라집니다.'],
 'social-insurance':['4대보험 공제 확인 방법','국민연금·건강보험·고용보험의 실제 가입·공제 여부, 지급월과 각 보험의 확정 산정 기준을 입력해 근로자 부담액을 추정합니다. 일반 근로자의 산재보험료는 근로자 급여에서 공제하지 않습니다.']
 };
 const sources={'night-pay':'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1025590209','overtime-pay':'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1025590209','holiday-pay':'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1025590209','net-pay':'https://teht.hometax.go.kr/doc/sf/a/a/근로소득%20간이세액표_2026.03.01.xlsx','withholding-tax':'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7902&mi=6466','social-insurance':'https://www.nps.or.kr/pnsinfo/ntpsklg/getOHAF0016M0.do?menuId=MN24001108'};
 for(const [key,name,description] of advancedTools){
  const pathname='/'+key+'/';
  const content=`<div id="advanced-calculator-root" data-kind="${key}"><div class="calculator-heading"><h1>${escape(name)}</h1></div><p>${escape(description)}</p><p>계산 도구를 이용하려면 JavaScript를 활성화해 주세요.</p></div>${toolCta(key)}<section class="seo-chapter"><h2>${escape(answers[key][0])}</h2><p>${escape(answers[key][1])}</p><p>사업장·근로계약·지급월에 따라 적용 조건이 다르므로 확인한 조건만 입력하세요.</p><p>${legalLink({label:'공식 계산 근거',url:sources[key]})} · ${link('/rights/','근로 권리 가이드')}</p></section>`;
  render({pathname,title:name+' — 예상 임금 계산',desc:description+' 로그인 없이 무료로 입력 조건을 확인할 수 있습니다.',content,crumbs:toolCrumb(pathname,name),schema:[webapp(pathname,name,description)],script:advancedClient,kind:'calculator'});
 }
}
const scoped=require('postcss').parse(fs.readFileSync(path.join(root,'public/seo-preview/public-tools.css'),'utf8'));
scoped.walkRules(rule=>{rule.selectors=rule.selectors.map(sel=>sel==='body'||sel==='main'?'.seo-page':sel.startsWith('header ')?'.seo-page '+sel:'.seo-page '+sel)});
write('/public-tools/scoped-tools.css',scoped.toString());
write('/public-tools/calculators.js',fs.readFileSync(path.join(calculatorRoot,'calculatorController.js')));
for(const f of ['public-tools.css','theme.js','hourly-pay.js'])write('/public-tools/'+f,fs.readFileSync(path.join(root,'public/seo-preview',f)));
for(const f of ['search.css','work-time.js','weekly-holiday-pay.js','measure.js'])write('/public-tools/'+f,fs.readFileSync(path.join(__dirname,f)));
let home=fs.readFileSync(path.join(out,'index.html'),'utf8');assert(home.includes('https://sigub.kr/'));assert(!home.includes('name="robots" content="noindex'));
assert(home.includes('application/ld+json'),'Root public schema missing');
const urls=['/',...pages.keys()].sort();write('/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(p=>`  <url><loc>${site}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Generated ${urls.length} indexable canonical URLs: home, 150 editorial pages, 13 rights index pages, ${advanced?9:3} distinct tools. No private content or API requests.`);

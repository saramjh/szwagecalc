import React,{useEffect,useMemo,useRef,useState} from "react"
import {ChevronLeft,ChevronRight,ArrowUpRight,ArrowRight,Search,X,Clock3,ReceiptText,FileText,ShieldCheck,CalendarDays} from "lucide-react"
import AcquisitionCta from './AcquisitionCta'
import {articleProfile,indexProfile} from './acquisitionProfiles'
import {rightsTips,nextTip} from "./rightsTips"
import {MINIMUM_WAGE} from "../../utils/minimumWage"
import {dailyFeaturedArticle} from "./rightsFeatured"
import {searchRightsArticles} from "./rightsSearch"
import {RIGHTS_PAGE_SIZE,rightsPagePath,rightsPageSlice,rightsPageNumbers} from "./rightsPagination"

export function EditorialRouteLink({publicLinks=false,navigate,route,children,...props}){
 return publicLinks?<a {...props} href={"/"+route+"/"}>{children}</a>:<button {...props} type="button" onClick={()=>navigate(route)}>{children}</button>
}
// A purpose-built editorial illustration: a clock with a pause segment.
// This is a symbolic mark, not a measurement or a legal entitlement chart.
function RestIllustration(){
 return <svg className="rights-feature-art" viewBox="0 0 208 180" fill="none" aria-hidden="true">
  <rect x="30" y="16" width="148" height="148" rx="18" stroke="currentColor" strokeOpacity=".22"/>
  <circle cx="104" cy="90" r="54" stroke="currentColor" strokeOpacity=".38" strokeWidth="1.5"/>
  {[0,30,60,90,120,150,180,210,240,270,300,330].map(a=><path key={a} d="M104 43V49" transform={`rotate(${a} 104 90)`} stroke="currentColor" strokeWidth="1.5" strokeOpacity=".65"/>)}
  <path d="M104 36A54 54 0 0 1 158 90" stroke="#B8E2C9" strokeWidth="9" strokeLinecap="round"/>
  <path d="M104 64V90L130 106" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
  <circle cx="104" cy="90" r="4" fill="currentColor"/>
  <path d="M47 152H91M117 152H161" stroke="currentColor" strokeOpacity=".5" strokeWidth="1.5"/>
  <rect x="96" y="147" width="4" height="10" rx="1" fill="#B8E2C9"/><rect x="108" y="147" width="4" height="10" rx="1" fill="#B8E2C9"/>
 </svg>
}
// Subject-specific symbolic illustrations preserve the existing editorial language.
const featureIcons={"근무시간·휴게":Clock3,"임금·수당":ReceiptText,"근로계약":FileText,"사회보험·세금":ShieldCheck,"퇴직·휴가":CalendarDays}
function FeatureIllustration({tip}){
 if(tip.id==="rest-time-001")return <RestIllustration/>
 const Symbol=featureIcons[tip.category]||FileText
 return <svg className="rights-feature-art" viewBox="0 0 208 180" fill="none" aria-hidden="true">
  <rect x="30" y="16" width="148" height="148" rx="18" stroke="currentColor" strokeOpacity=".22"/>
  <circle cx="104" cy="90" r="53" stroke="currentColor" strokeOpacity=".35" strokeDasharray="3 6"/>
  <Symbol x="64" y="50" width="80" height="80" stroke="#B8E2C9" strokeWidth="1.15"/>
 </svg>
}
// Shared publication surface. Build-time static render and the signed-in app
// use the same content, hierarchy, controls, feature and editorial styles.
function RightsPagination({page,total,publicLinks,onChange}){
 if(total<=1)return null
 const control=(target,label,content,disabled=false)=>publicLinks&&!disabled?<a key={label} href={rightsPagePath(target)} aria-label={label} aria-current={target===page?"page":undefined}>{content}</a>:<button key={label} type="button" aria-label={label} aria-current={!disabled&&target===page?"page":undefined} disabled={disabled} onClick={()=>onChange(target)}>{content}</button>
 return <nav className="rights-pagination" aria-label="아티클 페이지">{control(page-1,"이전 페이지",<ChevronLeft size={18}/>,page===1)}{rightsPageNumbers(page,total).map(n=>control(n,`${n} 페이지`,n))}{control(page+1,"다음 페이지",<ChevronRight size={18}/>,page===total)}</nav>
}
export function RightsIndex({navigate,publicLinks=false,featuredId,initialPage=1,guest=false,onStart}){
 const [query,setQuery]=useState(""),[category,setCategory]=useState("전체"),[caseOnly,setCaseOnly]=useState(false)
 const categories=["전체","근로계약","임금·수당","근무시간·휴게","사회보험·세금","퇴직·휴가"]
 const [page,setPage]=useState(initialPage)
 const searchRef=useRef(null), countRef=useRef(null)
 const resetPage=()=>setPage(1)
 const changePage=n=>{setPage(n);countRef.current?.scrollIntoView?.({block:"start"});countRef.current?.focus({preventScroll:true})}
 const results=useMemo(()=>searchRightsArticles(query).filter(t=>(category==="전체"||t.category===category)&&(!caseOnly||t.case)),[query,category,caseOnly])
 const totalPages=Math.max(1,Math.ceil(results.length/RIGHTS_PAGE_SIZE))
 const currentPage=Math.min(Math.max(1,page),totalPages)
 const slice=rightsPageSlice(results,currentPage)
 const showFeature=!query.trim()&&slice.length>0
 const [publicFeaturedId,setPublicFeaturedId]=useState(featuredId)
 useEffect(()=>{if(publicLinks)setPublicFeaturedId(dailyFeaturedArticle(rightsPageSlice(rightsTips,1))?.id)},[publicLinks])
 const daily=showFeature?(category==="전체"&&currentPage===1&&!caseOnly&&publicFeaturedId?slice.find(t=>t.id===publicFeaturedId)||dailyFeaturedArticle(slice):dailyFeaturedArticle(slice)):null
 const ordered=showFeature?slice.filter(t=>t.id!==daily?.id):slice
 const unfiltered=category==="전체"&&!caseOnly&&!query.trim()
 const renderStory=(t,featured=false)=>{
  return <EditorialRouteLink key={t.id} publicLinks={publicLinks} navigate={navigate} route={"rights/"+t.id} data-article-id={t.id} data-testid="rights-story" className={featured?"editorial-story editorial-feature":"editorial-story"}>
       <div className="editorial-index-copy">
        <small><span className="editorial-category">{t.category}</span>{t.category!==t.topic&&<span aria-hidden="true"> / </span>}<span className="editorial-topic" hidden={t.category===t.topic}>{t.topic}</span>{t.case&&<span className="editorial-case-type"> · {t.case.type||(t.case.reference.startsWith("대법원")?"판례":"공식 사례")}</span>}</small>
        <strong>{t.headline}</strong><p>{featured?t.detail.split(/(?<=\.)\s/)[0]:t.detail}</p>
        {featured&&<span className="editorial-read">가이드 읽기 <ArrowRight size={18}/></span>}
       </div>
       {featured?<FeatureIllustration tip={t}/>:<ArrowUpRight size={19} className="editorial-story-arrow" aria-hidden="true"/>}
      </EditorialRouteLink>
 }
 return <section className="v03-route-page rights-article-page editorial-v2"><div className="editorial-masthead">
    <div className="editorial-masthead-line"><span>시급이요 / 권리 가이드</span></div>
    <h1 className="editorial-display">일하는 나의 권리<span className="editorial-period">.</span></h1>
    <p className="editorial-deck">계약할 때부터, 마지막 임금을 받을 때까지.</p>
   </div><div className="rights-search">
    <label className="sr-only" htmlFor="rights-query">아티클 검색</label>
    <div className="rights-search-field"><Search size={19} aria-hidden="true"/><input ref={searchRef} id="rights-query" type="search" value={query} onChange={e=>{setQuery(e.target.value);resetPage()}} placeholder="예: 4대보험, 계약서, 쉬는 시간" autoComplete="off" enterKeyHint="search" maxLength={150}/>{query&&<button type="button" aria-label="검색어 지우기" onClick={()=>{setQuery("");resetPage();searchRef.current?.focus()}}><X size={17}/></button>}</div>
    <div className="rights-category-filter" aria-label="권리 가이드 주제">{categories.map(c=><button type="button" key={c} aria-pressed={c===category} onClick={()=>{setCategory(c);resetPage()}}>{c}</button>)}</div>
    <div className="rights-case-filter"><label><input type="checkbox" checked={caseOnly} onChange={e=>{setCaseOnly(e.target.checked);resetPage()}}/> 실제 사례 포함 글만 보기</label></div>
    <p ref={countRef} tabIndex={-1} className="rights-search-count" role="status" aria-live="polite" aria-atomic="true"><span>{query.trim()?"검색 결과":category==="전체"?"전체 아티클":category} {results.length}개</span>{results.length>0&&<span>{(currentPage-1)*RIGHTS_PAGE_SIZE+1}–{Math.min(currentPage*RIGHTS_PAGE_SIZE,results.length)} · {currentPage}/{totalPages} 페이지</span>}</p>
   </div>
   {showFeature&&daily&&<section className="editorial-headline" aria-labelledby="rights-headline-heading"><h2 id="rights-headline-heading">{category==="전체"?"전체 헤드라인":category+" 헤드라인"}</h2><div className="editorial-shelf editorial-shelf-featured">{renderStory(daily,true)}</div></section>}
   {(publicLinks||guest)&&<AcquisitionCta profile={indexProfile} placement="guide-index" onStart={onStart} currentPath="/rights/"/>}
   {results.length>0&&<h2 className="editorial-list-heading">{query.trim()?"검색 결과":"아티클"}</h2>}
   <div className="rights-article-index editorial-shelf" data-testid="rights-article-list">{ordered.map(t=>renderStory(t))}
   {!results.length&&<div className="rights-search-empty"><strong>일치하는 글이 없습니다.</strong><p>다른 단어나 더 짧은 검색어로 찾아보세요. 아직 작성되지 않은 주제도 있습니다.</p><button type="button" onClick={()=>{setQuery("");setCategory("전체");setCaseOnly(false);resetPage();searchRef.current?.focus()}}>전체 아티클 보기</button></div>}</div><RightsPagination page={currentPage} total={totalPages} publicLinks={publicLinks&&unfiltered} onChange={changePage}/></section>
}

function MinimumWageComparison(){
 const rows=Object.entries(MINIMUM_WAGE),latest=MINIMUM_WAGE[2027]
 return <section className="editorial-chapter editorial-wage-comparison"><div><h2>2017년부터 2027년까지, 최저임금의 변화</h2><p>명목 시간급은 지난 10년간 65.4% 올랐어요. 아래 막대는 0원부터 2027년 10,700원까지 같은 기준으로 표시했어요.</p><ul className="editorial-wage-history" aria-label="연도별 명목 최저임금 시간급">{rows.map(([year,wage])=><li key={year}><span>{year}년</span><span className="wage-history-track" aria-hidden="true"><span style={{width:(100*wage/latest)+"%"}}/></span><strong>{wage.toLocaleString("ko-KR")}원</strong></li>)}</ul><p>2018년 16.4%, 2019년 10.9% 인상 이후 인상폭은 작아졌고, 2027년은 3.7% 인상됐어요. 물가를 반영하지 않은 금액이므로 구매력이 같은 비율로 늘었다는 뜻은 아닙니다.</p><h2>같은 시간 일하면 얼마가 달라질까요?</h2><div className="editorial-table-scroll"><table><caption>시간급과 단순 환산 금액(세전)</caption><thead><tr><th>적용 연도</th><th>시간급</th><th>8시간 기준</th><th>209시간 기준</th></tr></thead><tbody>{[2026,2027].map(y=><tr key={y}><th scope="row">{y}년</th><td>{MINIMUM_WAGE[y].toLocaleString("ko-KR")}원</td><td>{(MINIMUM_WAGE[y]*8).toLocaleString("ko-KR")}원</td><td>{(MINIMUM_WAGE[y]*209).toLocaleString("ko-KR")}원</td></tr>)}</tbody></table></div><p>시간급 기준 4시간 근무는 1,520원, 8시간 근무는 3,040원 차이입니다. 209시간 기준 월 환산액은 주 40시간 근로와 유급 주휴를 전제로 한 고시 금액이며, 실제 임금은 근로시간과 공제에 따라 달라집니다.</p><a className="editorial-tool-link" href="/hourly-pay/">내 근무시간으로 시급 계산하기 <ArrowUpRight size={15}/></a></div></section>
}
export function RightsArticle({tip,navigate,publicLinks=false,discussion=null,guest=false,onStart}){
 const index=rightsTips.findIndex(t=>t.id===tip.id)
 const related=rightsTips.filter(x=>x.id!==tip.id&&x.category===tip.category).sort((a,b)=>Number(b.topic===tip.topic)-Number(a.topic===tip.topic)||a.id.localeCompare(b.id)).slice(0,4)
 return <section className="v03-route-page rights-article-page editorial-v2 rights-reading-page"><nav className="rights-breadcrumb" aria-label="권리 가이드 이동"><EditorialRouteLink publicLinks={publicLinks} navigate={navigate} route="rights"><ChevronLeft size={16}/>권리 가이드</EditorialRouteLink></nav><article key={tip.id}><div className="editorial-article-masthead"><p className="rights-editorial-note">{tip.category} / {tip.topic}</p>
   <h1>{tip.headline}</h1><p className="editorial-lead">{tip.detail}</p><div className="editorial-byline"><span>시급이요 권리 가이드</span></div></div>
   {tip.id==="minimum-wage"&&<MinimumWageComparison/>}
   <section className="editorial-chapter"><span aria-hidden="true" className="editorial-chapter-no">01</span><div><h2>어떤 경우에 적용되나요?</h2><p>{tip.condition}</p></div></section>
   <section className="editorial-chapter"><span aria-hidden="true" className="editorial-chapter-no">02</span><div><h2>이렇게 확인하세요</h2><p>{tip.action}</p></div></section>
   {tip.case&&<><h2>실제 사례{tip.case.type?" · "+tip.case.type:""}</h2><div className="rights-case"><h3>{tip.case.title}</h3><small>{tip.case.date} · {tip.case.reference}</small>{tip.case.background&&<p><strong>사건 배경</strong> {tip.case.background}</p>}{tip.case.issue&&<p><strong>쟁점</strong> {tip.case.issue}</p>}<p>{tip.case.type&&<strong>{tip.case.type==="판례"?"법원의 판단":"감독 결과"} </strong>}{tip.case.summary}</p>{tip.case.limit&&<p><strong>판단의 범위</strong> {tip.case.limit}</p>}<a href={tip.case.url} target="_blank" rel="noopener noreferrer">사례 원문 <ArrowUpRight size={15}/></a></div></>}
   <h2 className="editorial-source-heading">공식 출처</h2><div className="rights-article-sources">{tip.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.label}<ArrowUpRight size={15}/></a>)}</div>
   <small>적용 조건과 실제 권리 여부는 개인 상황에 따라 달라집니다.</small>
   {(publicLinks||guest)&&<AcquisitionCta profile={articleProfile(tip)} placement="guide-article" currentPath={"/rights/"+tip.id+"/"} onStart={onStart}/>}
   <h2 className="editorial-source-heading">관련 권리 가이드</h2><div className="rights-article-sources editorial-related">{related.map(t=><EditorialRouteLink key={t.id} publicLinks={publicLinks} navigate={navigate} route={"rights/"+t.id}>{t.topic} · {t.shortTitle}<ArrowUpRight size={15}/></EditorialRouteLink>)}</div>
   {discussion}
   <nav className="rights-article-next"><EditorialRouteLink publicLinks={publicLinks} navigate={navigate} route={"rights/"+rightsTips[nextTip(index,-1)].id}><ChevronLeft size={16}/>이전 아티클</EditorialRouteLink><EditorialRouteLink publicLinks={publicLinks} navigate={navigate} route={"rights/"+rightsTips[nextTip(index)].id}>다음 아티클<ChevronRight size={16}/></EditorialRouteLink></nav>
  </article></section>
}

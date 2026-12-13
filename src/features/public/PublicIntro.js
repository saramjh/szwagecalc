import {DEMO_ENABLED,RIGHTS_PUBLIC_ENABLED,COMMUNITY_ENABLED,ACQUISITION_PREVIEW} from "../../app/runtime"
import React from "react"
import {IncubatorBrand} from "../../components/DesignShell"
import {WorkspaceHeader} from "../../components/WorkspaceFrame"
import AnimatedLedgerDemo from "./AnimatedLedgerDemo"
import {readCalculatorDraft} from "../calculator/calculatorDraft"
import {useWorkspaceRoute} from "../../app/useWorkspaceRoute"
import RightsNote from "../rights/RightsNote"
import PublicRightsFrame from "../rights/PublicRightsFrame"
import RightsArticlePage from "../rights/RightsArticlePage"
import {ArrowRight,MessagesSquare} from "lucide-react"
import {beginGuestAuth,observeCalculatorEntry} from './acquisitionMeasurement'
import {advancedTools} from '../calculator/advancedTools'
import AcquisitionCta from '../rights/AcquisitionCta'
import {communityProfile} from '../rights/acquisitionProfiles'
import {rightsTips} from "../rights/rightsTips"

function GoogleSsoButton({onClick,compact=false}){
 return <button type="button" className={compact?"google-sso-button google-sso-button--icon-only":"google-sso-button google-sso-button--primary"} aria-label={compact?(ACQUISITION_PREVIEW?"가상 로그인":"Google 로그인"):undefined} title={compact?(ACQUISITION_PREVIEW?"가상 로그인":"Google 로그인"):undefined} onClick={onClick}>
  <img src="/assets/google/google-g-icon.png" width={compact?28:40} height={compact?28:40} alt="" aria-hidden="true"/>
  {!compact&&<span>{ACQUISITION_PREVIEW?"가상 로그인으로 확인하기":"Google 계정으로 계속하기"}</span>}
 </button>
}
export default function PublicIntro({onLogin,authFailed}){
 const draft=readCalculatorDraft()
 const {route,navigate}=useWorkspaceRoute()
 const reading=RIGHTS_PUBLIC_ENABLED&&/^rights(?:\/[a-z0-9-]+)?$/.test(route)
 const communityGate=COMMUNITY_ENABLED&&route==="community"
 const start=()=>{beginGuestAuth(communityGate?"community":reading?(route==="rights"?"guide-index":"guide-article"):"home",reading?"/"+route+"/":"/");onLogin()}
 const home=()=>{navigate("calendar");window.scrollTo({top:0,behavior:"auto"})}
 const header=<header className="ledger-public-header"><div className="ledger-site-frame public-top"><IncubatorBrand onClick={home}/><GoogleSsoButton onClick={start} compact/></div></header>
 const workspaceHeader=<WorkspaceHeader onHome={home}><GoogleSsoButton onClick={start} compact/></WorkspaceHeader>
 if(reading)return <>{workspaceHeader}<PublicRightsFrame><RightsArticlePage route={route} navigate={navigate} readOnly onLogin={start}/></PublicRightsFrame></>
 if(communityGate)return <>{workspaceHeader}<PublicRightsFrame activeSection="community"><section className="v03-route-page rights-article-page editorial-v2 public-community-gate"><div className="editorial-masthead"><div className="editorial-masthead-line"><span>시급이요 / 커뮤니티</span>{ACQUISITION_PREVIEW&&<span>가상 데이터 프리뷰</span>}</div><h1 className="editorial-display">근로자 커뮤니티<span className="editorial-period">.</span></h1><p className="editorial-deck">근무기록을 바탕으로 궁금한 권리와 임금을 확인하세요. 질문과 답변은 로그인 후 이용할 수 있습니다.</p></div><AcquisitionCta profile={communityProfile} placement="community" action={<GoogleSsoButton onClick={start}/>}/></section></PublicRightsFrame></>
 return <>{header}<main className="sigub-public ledger-site-frame">
  <section className="public-hero">
   <div className="public-pitch">{ACQUISITION_PREVIEW&&<p className="v02-preview-label">개발 프리뷰 · 가상 로그인만 제공</p>}<p className="public-eyebrow">무료 근무장부 · 시급 계산</p><h1>일한 시간은,<br/>내가 기록합니다<span className="public-title-period">.</span></h1><p>월급이 생각보다 적은데 지난달에 얼마나 일했는지 기억나지 않나요? 출퇴근과 시급을 직접 기록해 월급날 내 기록과 비교하세요.</p>
    {draft&&<div className="public-import-preview"><strong>계산한 근무를 이어서 기록하기</strong><span>{draft.start} – {draft.end} · {draft.amount.toLocaleString("ko-KR")}원</span><p>로그인 후 날짜와 직업을 확인하고 기록을 저장하세요.</p></div>}
    <div className="public-actions" data-acquisition-panel="home"><GoogleSsoButton onClick={start}/><a className="sigub-secondary" href="/hourly-pay/" onClick={observeCalculatorEntry}>시급 계산기</a></div><small className="public-start-note">오늘 일한 시간부터 무료로 남기세요.</small>
    {authFailed&&<p role="alert">로그인 상태를 확인하지 못했습니다. 다시 로그인하거나 페이지를 새로고침해 주세요.</p>}

    {DEMO_ENABLED&&<small>가상 근무기록으로 사용 방법을 확인하세요.</small>}
    {RIGHTS_PUBLIC_ENABLED&&<section className="public-discovery" aria-labelledby="public-rights-heading">
     <div className="public-discovery-heading"><h2 id="public-rights-heading">일하는 나의 권리</h2><a href="/rights/" className="public-discovery-link" onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate("rights")}}}>전체 {rightsTips.length}개 가이드 <ArrowRight size={16} aria-hidden="true"/></a></div>
     <RightsNote variant="vertical" onOpenArticle={id=>navigate("rights/"+id)}/>
     {COMMUNITY_ENABLED&&<a className="public-community-entry" href="#/community"><MessagesSquare size={18} aria-hidden="true"/><span>커뮤니티</span><small>로그인 후 이용</small><ArrowRight size={16} aria-hidden="true"/></a>}
    </section>}
   </div>
   {DEMO_ENABLED&&<div className="public-demo-stage"><AnimatedLedgerDemo/></div>}
   <dl className="public-benefits"><div><dt>급여를 확인할 근거</dt><dd>근무시간과 적용 시급을 기록해 급여명세서와 대조합니다.</dd></div><div><dt>공제 내역을 이해하기</dt><dd>기록 임금과 실제 입금액을 구분해 세금·보험료를 확인할 자료를 남깁니다.</dd></div>{!RIGHTS_PUBLIC_ENABLED&&<div><dt>일하는 나의 권리</dt><dd>근로계약서, 휴게시간, 사회보험의 기본부터 알아봅니다.</dd></div>}</dl>
     <nav className="public-seo-links" aria-label="무료 계산 도구와 권리 가이드"><h2>일하는 나를 위한 도구</h2><div><a href="/hourly-pay/">시급·알바비 계산기</a><a href="/work-time/">근무시간 계산기</a><a href="/weekly-holiday-pay/">주휴수당 계산기</a>{advancedTools.map(([k,n])=><a key={k} href={"/"+k+"/"}>{n}</a>)}<a href="/rights/minimum-wage/">2026·2027년 최저임금</a><a href="/rights/">근로 권리 가이드</a></div></nav>
  </section>
 </main></>
}

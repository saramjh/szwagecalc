import {COMMUNITY_ENABLED,RIGHTS_ENABLED,BADGES_ENABLED} from "../../app/runtime"
import React,{useLayoutEffect,useRef} from "react"
import {WorkspaceFrame} from "../../components/WorkspaceFrame"
import RightsNote from "../rights/RightsNote"
import {formatDurationMinutes} from "../../utils/formatDuration"
import dayjs from "../../utils/dayjsUtils"
import {CalendarDays,ReceiptText,ChartNoAxesCombined,ChevronLeft,ChevronRight,BookOpen,MessagesSquare,Award} from "lucide-react"
export default function CalendarWorkspace({date,summary,records,calendar,weekly,onPrev,onNext,onToday,onReport,onAnalytics,route="calendar",navigate,pageContent,importPanel,achievementEntry,contextualAction,communityUnread,badgeUnread=0}){
 const month=dayjs(date).format("YYYY-MM")
 const rows=records.filter(r=>r.date?.startsWith(month))
 const grid=useRef(null), workspace=useRef(null)
 const weeks=calendar.length/7
 const hasImport=Boolean(importPanel)
 useLayoutEffect(()=>{
  if(route!=="calendar")return
  const g=grid.current,root=workspace.current
  if(!g||!root)return
  let frame=0
  const fit=()=>{
   cancelAnimationFrame(frame)
   frame=requestAnimationFrame(()=>{
    if(window.innerWidth>700)return
    const nav=root.querySelector(".v02-sidebar")
    const legend=root.querySelector(".v02-legend")
    const top=g.getBoundingClientRect().top+window.scrollY
    const bottom=nav.getBoundingClientRect().top
    const reserve=legend.getBoundingClientRect().height+parseFloat(getComputedStyle(legend).marginTop||0)+4
    const gaps=parseFloat(getComputedStyle(g).rowGap||0)*(weeks-1)
    g.style.setProperty("--fit-row",Math.max(44,Math.min(84,Math.floor((bottom-top-reserve-gaps)/weeks)))+"px")
   })
  }
  const obs=typeof ResizeObserver!=="undefined"?new ResizeObserver(fit):null
  for(const el of root.querySelectorAll(".v02-summary,.rights-note,.v02-month-controls,.v02-weekdays,.v02-legend,.v02-sidebar"))obs?.observe(el)
  window.addEventListener("resize",fit);document.fonts?.ready?.then(fit);fit()
  return()=>{cancelAnimationFrame(frame);obs?.disconnect();window.removeEventListener("resize",fit)}
 },[month,weeks,route,hasImport])
 const buttons=[
  {title:"캘린더",Icon:CalendarDays,action:()=>navigate("calendar"),active:route==="calendar"},
  {title:"월급 확인",Icon:ReceiptText,action:onReport,active:route==="payroll",tour:"monthly-report"},
  {title:"통계 분석",Icon:ChartNoAxesCombined,action:onAnalytics,active:route==="analytics"}
 ]
 if(BADGES_ENABLED)buttons.push({title:"나의 뱃지",shortTitle:"뱃지",Icon:Award,action:()=>navigate("badges"),active:route==="badges",unread:badgeUnread,badge:true})
 if(RIGHTS_ENABLED)buttons.push({title:"권리 가이드",shortTitle:"권리",Icon:BookOpen,action:()=>navigate("rights"),active:route.startsWith("rights"),secondary:true})
 if(COMMUNITY_ENABLED)buttons.push({title:"커뮤니티",unread:communityUnread,Icon:MessagesSquare,action:()=>navigate("community"),active:route.startsWith("community"),secondary:true})
 const sidebar=<nav style={{"--workspace-nav-count":buttons.length}} className="v02-nav" aria-label="주 메뉴">{buttons.map(({title,shortTitle,Icon,action,active,tour,secondary,unread,badge})=><button key={title} data-tour={tour} data-secondary={secondary?"true":undefined} aria-label={unread>0?title+(badge?" 새 뱃지 ":" 미확인 반응 ")+unread+"개":shortTitle?title:undefined} aria-current={active?"page":undefined} onClick={action}>{(title==="커뮤니티"||badge)?<span className="workspace-nav-icon"><Icon/>{unread>0&&<span className={badge?"community-unread-badge workspace-badge-unread":"community-unread-badge"} aria-hidden="true">{unread>99?"99+":unread}</span>}</span>:<Icon/>}{shortTitle?<><span className="ledger-nav-wide">{title}</span><span className="ledger-nav-short">{shortTitle}</span></>:title}</button>)}</nav>
 return <WorkspaceFrame ref={workspace} sidebar={sidebar}>
   {importPanel}
   {route==="calendar"&&<>
    <div className="v02-summary"><div className="v02-total"><span>이달 기록 임금</span><strong>{(summary.totalIncome||0).toLocaleString("ko-KR")}<small>원</small></strong></div><dl className="v02-month-meta"><div><dt>근무기록</dt><dd>{rows.length}건</dd></div><div><dt>출퇴근 시간</dt><dd>{formatDurationMinutes(Math.round((summary.totalHours||0)*60))}</dd></div><div><dt>다음 급여일</dt><dd>{summary.nextPaydayText||"—"}</dd></div></dl></div>
    {RIGHTS_ENABLED && <RightsNote compact onOpenArticle={id=>navigate("rights/"+id)}/>}
    <section className="v02-calendar" aria-label="월간 근무 캘린더">
     <div className="v02-month-controls"><h1>{dayjs(date).format("YYYY년 M월")}</h1><div><button onClick={onPrev} aria-label="이전 달"><ChevronLeft/></button><button onClick={onToday}>오늘</button><button onClick={onNext} aria-label="다음 달"><ChevronRight/></button></div></div>
     <div className="v02-weekdays">{["일","월","화","수","목","금","토"].map(d=><span key={d}>{d}</span>)}</div>
     <div className="calendar-grid v02-grid" key={month} ref={grid} data-weeks={weeks}>{calendar}</div>
     <div className="v02-legend"><div className="calendar-status-keys"><span><i className="v02-today-key"/>오늘</span><span><i className="v02-pay-key"/>급여일</span></div><span className="v02-heat-key"><span>임금 낮음</span><span className="calendar-heat-scale" aria-hidden="true"><i/><i/><i/><i/><i/></span><span>높음</span></span></div>
    </section>
    <section className="v03-weekly" aria-label="주간 근무 및 주휴수당">{weekly}</section>
    {achievementEntry}
    {contextualAction&&<aside className="ledger-context-hint"><span>{contextualAction.label}</span><button type="button" className="ledger-control" onClick={contextualAction.onClick}>{contextualAction.action}<ChevronRight size={16}/></button></aside>}
   </>}
   <div className="v03-route-content" hidden={route==="calendar"}>{pageContent}</div>
 </WorkspaceFrame>
}

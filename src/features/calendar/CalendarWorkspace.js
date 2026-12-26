import {COMMUNITY_ENABLED,RIGHTS_ENABLED,BADGES_ENABLED} from "../../app/runtime"
import React from "react"
import CalendarMonthGrid from "./CalendarMonthGrid"
import {WorkspaceFrame,WorkspaceNav} from "../../components/WorkspaceFrame"
import RightsNote from "../rights/RightsNote"
import {formatDurationMinutes} from "../../utils/formatDuration"
import dayjs from "../../utils/dayjsUtils"
import {publicHolidayCoverage} from "./krPublicHolidays"
import {CalendarDays,ReceiptText,ChartNoAxesCombined,ChevronRight,BookOpen,MessagesSquare,Award,Calculator} from "lucide-react"
export default function CalendarWorkspace({novicePanel,firstEmpty=false,showFirstAction=false,onBeginFirst,pendingTimes=[],date,summary,records,calendar,weekly,onPrev,onNext,onToday,onReport,onAnalytics,route="calendar",navigate,pageContent,importPanel,importFeedback,onImportRefresh,achievementEntry,contextualAction,communityUnread,badgeUnread=0}){
 const month=dayjs(date).format("YYYY-MM")
 const rows=records.filter(r=>r.date?.startsWith(month))
 const summaryUnavailable=importFeedback==="pending"||importFeedback==="failed"
 const buttons=[
  {title:"캘린더",Icon:CalendarDays,action:()=>navigate("calendar"),active:route==="calendar"},
  {title:"월급 확인",shortTitle:"월급",Icon:ReceiptText,action:onReport,active:route==="payroll",tour:"monthly-report"},
  {title:"통계 분석",shortTitle:"통계",Icon:ChartNoAxesCombined,action:onAnalytics,active:route==="analytics"}
 ]
 if(BADGES_ENABLED)buttons.push({title:"나의 뱃지",shortTitle:"뱃지",Icon:Award,action:()=>navigate("badges"),active:route==="badges",unread:badgeUnread,badge:true,mobileProfile:true})
 buttons.push({title:"계산 도구",shortTitle:"계산",Icon:Calculator,action:()=>navigate("tools"),active:route==="tools"||route.startsWith("tools/"),secondary:true,mobileProfile:true})
 if(RIGHTS_ENABLED)buttons.push({title:"권리 가이드",shortTitle:"권리",Icon:BookOpen,action:()=>navigate("rights"),active:route.startsWith("rights"),secondary:true})
 if(COMMUNITY_ENABLED)buttons.push({title:"커뮤니티",unread:communityUnread,Icon:MessagesSquare,action:()=>navigate("community"),active:route.startsWith("community"),secondary:true})
 const sidebar=<WorkspaceNav items={buttons}/>
 return <WorkspaceFrame sidebar={sidebar}>
   {importPanel}
   {novicePanel}
   {route==="calendar"&&<>
    <div className="v02-summary"><div className="v02-total"><span>{pendingTimes.length?"이달 계산된 기록 임금":"이달 기록 임금"}</span>{importFeedback&&<span role="status" className="shift-hint">{importFeedback==="ready"?"근무기록 저장 완료":importFeedback==="failed"?"저장 완료 · 합계를 불러오지 못했습니다":"근무기록 저장 완료 · 합계 갱신 중"}</span>}{importFeedback==="failed"&&<button type="button" className="ledger-control" onClick={onImportRefresh}>합계 다시 불러오기</button>}<strong>{summaryUnavailable?"—":firstEmpty?"첫 기록 전":pendingTimes.length&&!rows.length?"급여 미계산":(summary.totalIncome||0).toLocaleString("ko-KR")}{!summaryUnavailable&&!firstEmpty&&(!pendingTimes.length||rows.length>0)&&<small>원</small>}</strong>{pendingTimes.length>0&&rows.length>0&&<span className="shift-hint">미계산 {pendingTimes.length}건 합계 제외</span>}</div><dl className="v02-month-meta"><div><dt>근무기록</dt><dd>{summaryUnavailable?"—":rows.length+pendingTimes.length+"건"}</dd></div><div><dt>출퇴근 시간</dt><dd>{summaryUnavailable?"—":formatDurationMinutes(Math.round((summary.totalHours||0)*60)+pendingTimes.reduce((a,r)=>a+r.minutes,0))}</dd></div><div><dt>다음 급여일</dt><dd>{summary.nextPaydayText||"—"}</dd></div></dl></div>
    {showFirstAction&&<div className="novice-conditions-link"><p className="shift-hint">시급을 몰라도 일한 시간부터 남길 수 있어요. 아직 일하지 않았다면 나중에 기록하세요.</p><button type="button" className="ledger-control" onClick={onBeginFirst}>첫 근무기록 남기기</button></div>}
    {RIGHTS_ENABLED && <RightsNote compact onOpenArticle={id=>navigate("rights/"+id)}/>}
    <section className="v02-calendar" aria-label="월간 근무 캘린더">
     <CalendarMonthGrid month={month} date={date} calendar={calendar} onPrev={onPrev} onNext={onNext} onToday={onToday}/>
     <div className="v02-legend"><div className="calendar-status-keys"><span><i className="v02-today-key"/>오늘</span><span><i className="v02-pay-key"/>급여일</span>{publicHolidayCoverage(month.slice(0,4))?<span className="calendar-public-holiday-key">공휴일</span>:<span title="공식 자료 미확인 연도">공휴일 미확인</span>}</div><span className="v02-heat-key"><span>임금 낮음</span><span className="calendar-heat-scale" aria-hidden="true"><i/><i/><i/><i/><i/></span><span>높음</span></span></div>
    </section>
    <section className="v03-weekly" aria-label="주간 근무 및 주휴수당">{weekly}</section>
    {achievementEntry}
    {contextualAction&&<aside className="ledger-context-hint"><span>{contextualAction.label}</span><button type="button" className="ledger-control" onClick={contextualAction.onClick}>{contextualAction.action}<ChevronRight size={16}/></button></aside>}
   </>}
   <div className="v03-route-content" hidden={route==="calendar"}>{pageContent}</div>
 </WorkspaceFrame>
}

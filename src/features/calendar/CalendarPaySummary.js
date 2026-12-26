import React from "react"
import {ChevronRight} from "lucide-react"

// Reuse the month amount's existing slot. A saved time is not zero pay.
// The same review action is part of the real wizard handoff, never a second modal.
export default function CalendarPaySummary({pendingTimes=[],paidCount=0,totalIncome=0,firstEmpty=false,importFeedback,summaryUnavailable=false,onPendingReview,onImportRefresh}){
 const pendingCount=pendingTimes.length,hasPending=pendingCount>0
 const pendingOnly=hasPending&&!paidCount
 const first=pendingTimes.slice().sort((a,b)=>a.date.localeCompare(b.date))[0]
 const canReview=hasPending&&Boolean(onPendingReview)&&!summaryUnavailable
 const lead=canReview&&<button type="button" className="ledger-week-inline-lead calendar-pay-review" data-context-fairy="calendar-pay-review" data-fairy-pending-review aria-label={"급여 확인 "+pendingCount+"건. 시간은 저장되었고 급여 합계에는 아직 포함하지 않았어요."} onClick={()=>onPendingReview(first.date,first.job_id)}>급여 확인 {pendingCount}건<ChevronRight size={16} aria-hidden="true"/></button>
 return <div className="v02-total">
  <span>{hasPending&&paidCount?"이달 계산된 기록 임금":"이달 기록 임금"}</span>
  {importFeedback&&<span role="status" className="shift-hint">{importFeedback==="ready"?"근무기록 저장 완료":importFeedback==="failed"?"저장 완료 · 합계를 불러오지 못했습니다":"근무기록 저장 완료 · 합계 갱신 중"}</span>}
  {importFeedback==="failed"&&<button type="button" className="ledger-control" onClick={onImportRefresh}>합계 다시 불러오기</button>}
  {pendingOnly&&!firstEmpty&&!summaryUnavailable?lead||<strong>시간만 저장됨</strong>:<strong>{summaryUnavailable?"—":firstEmpty?"첫 기록 전":(totalIncome||0).toLocaleString("ko-KR")}{!summaryUnavailable&&!firstEmpty&&<small>원</small>}</strong>}
  {hasPending&&paidCount>0&&(!summaryUnavailable)&&<>{lead||<span className="shift-hint">시간만 저장된 {pendingCount}건은 급여 합계에서 제외했어요.</span>}</>}
 </div>
}

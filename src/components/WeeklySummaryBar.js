import {pendingWeeklyProgress} from "../features/reports/pendingWeekImpact"
import {JobIdentity} from "./JobIdentity"
import React, { useState } from "react"
import dayjs from "../utils/dayjsUtils"
// 🚀 트리셰이킹 최적화: 필요한 아이콘만 import  
import { DollarSign, ChevronDown, ChevronUp, ChevronRight, AlertTriangle, CheckCircle, RotateCcw, Pause } from "lucide-react"
import { getWeeklyRecords, getCurrentWeekProgress, calculateWeeklyAllowance, formatWeekRange } from "../utils/weeklyAllowance"


const WeeklySummaryBar = ({ selectedDate, workRecords, jobs, pendingTimes=[], confirmedWeeklyFor, onReview }) => {
  const [isExpanded, setIsExpanded] = useState(false)
  
  // 주휴수당이 활성화된 시급제 직업들만 필터링
  const enabledJobs = jobs
  
  if (enabledJobs.length === 0) {
    return null
  }

  // 현재 선택된 달의 주들을 계산
  const currentMonth = dayjs(selectedDate)
  const startOfMonth = currentMonth.startOf('month')
  const endOfMonth = currentMonth.endOf('month')
  
  // 해당 월의 모든 주 찾기
  const weeks = []
  let current = startOfMonth.startOf('isoWeek')
  
  while (current.isBefore(endOfMonth) || current.isSame(endOfMonth, 'week')) {
    const weekStart = current
    const weekEnd = current.endOf('isoWeek')
    
    // 해당 주가 현재 월과 겹치는지 확인
    if (weekStart.isSameOrBefore(endOfMonth) && weekEnd.isSameOrAfter(startOfMonth)) {
      weeks.push({
        start: weekStart,
        end: weekEnd,
        label: formatWeekRange(weekStart, currentMonth), // Pass currentMonth for correct attribution
        isCurrentWeek: dayjs().isBetween(weekStart, weekEnd, 'day', '[]')
      })
    }
    current = current.add(1, 'week')
  }

  // 🎯 Etos 디자인: 토스 스타일 요약 데이터 계산
  const summary = weeks.reduce((acc, week) => {
    // Only include allowance if the week's end date falls within the current month
    if (week.end.month() !== currentMonth.month()) {
      return acc; // Skip if week ends in a different month
    }

    const weeklyRecords = getWeeklyRecords(workRecords, week.start)
    let weekTotal = 0
    let weekEligible = false
    let weekProgress = false
    let weekUnexcused = false
    let hasPending=false
    let weekNeedsReview=false
    
    enabledJobs.forEach(job => {
      const result = pendingWeeklyProgress(calculateWeeklyAllowance(weeklyRecords, job, confirmedWeeklyFor),pendingTimes,job.id,week.start.format("YYYY-MM-DD"),week.end.format("YYYY-MM-DD"),job,confirmedWeeklyFor)
      if(result.status==="unknown"){hasPending=true;const kind=(job.is_deleted&&result.reviewKind==="weekly")?"record":result.reviewKind||"record";const date=result.reviewDates?.[0]||week.start.format("YYYY-MM-DD");const key=job.id+":"+kind;if(!acc.actions.has(key))acc.actions.set(key,{job,kind,date,reason:result.reason})}
      if (result.totalWorkHours > 0) weekProgress = true
      if (result.hasUnexcusedAbsence) weekUnexcused = true
      if (result.needsAttendanceReview) weekNeedsReview = true
      if (result.eligible) {
        weekEligible = true
        weekTotal += result.allowanceAmount
      }
    })
    
    if(hasPending)acc.pendingWeeks++
    if(weekNeedsReview)acc.reviewWeeks++
    if(weekProgress||weekUnexcused||weekNeedsReview||hasPending){
      acc.totalWeeks++
      if (weekEligible) acc.eligibleWeeks++
      if (weekUnexcused) acc.unexcusedWeeks++
      acc.totalAmount += weekTotal
    }
    
    return acc
  }, { totalAmount: 0, eligibleWeeks: 0, totalWeeks: 0, unexcusedWeeks: 0, reviewWeeks:0,pendingWeeks:0,actions:new Map() })

  // 이번 주 진행률 계산
  const currentWeekData = dayjs().isSame(currentMonth,"month")?enabledJobs.map(job => ({
    job, progress:pendingWeeklyProgress(getCurrentWeekProgress(workRecords,job,new Date(),confirmedWeeklyFor),pendingTimes,job.id,undefined,undefined,job,confirmedWeeklyFor)
  })).filter(({progress}) =>
    (progress.totalWorkHours > 0 || progress.hasUnexcusedAbsence || progress.needsAttendanceReview || progress.status==="unknown")):[]

  currentWeekData.forEach(({job,progress})=>{
    if(progress.status!=="unknown")return
    const kind=(job.is_deleted&&progress.reviewKind==="weekly")?"record":progress.reviewKind||"record",key=job.id+":"+kind
    if(!summary.actions.has(key))summary.actions.set(key,{job,kind,date:progress.reviewDates?.[0]||progress.weekStart,reason:progress.reason})
  })
  const reviewActions=[...summary.actions.values()]
  const actionLabel={weekly:"주휴수당 설정 확인",payroll:"미계산 근무의 급여 확인",attendance:"근무와 결근 기록 확인",record:"당시 근무기록 확인"}
  const actionFor=(job,result,fallbackDate)=>{
    const kind=(job.is_deleted&&result.reviewKind==="weekly")?"record":result.reviewKind||"record"
    return {job,kind,date:result.reviewDates?.[0]||fallbackDate}
  }
  const review=(item)=>onReview?.({jobId:item.job.id,kind:item.kind,date:item.date})
  const hasHeldAmount=summary.pendingWeeks>0&&summary.totalAmount===0
  // Replace the withheld amount itself when there is a single known next step.
  // Multiple jobs keep their existing status rows as the actionable surfaces.
  const single=onReview&&hasHeldAmount&&reviewActions.length===1?reviewActions[0]:null
  const currentKeys=new Set(currentWeekData.filter(({progress})=>progress.status==="unknown").map(({job,progress})=>{const a=actionFor(job,progress,progress.weekStart);return job.id+":"+a.kind}))
  const olderActions=reviewActions.some(a=>!currentKeys.has(a.job.id+":"+a.kind))
  const inlineReview=(job,result,fallbackDate)=>{const a=actionFor(job,result,fallbackDate)
    return <button type="button" key={job.id} className="ledger-weekly-status-action" data-context-fairy={"weekly-"+job.id+"-"+a.kind+"-"+a.date} aria-label={job.job_name+" "+actionLabel[a.kind]} onClick={()=>review(a)}><JobIdentity job={job}/><span>{actionLabel[a.kind]}</span><ChevronRight size={15} aria-hidden="true"/></button>
  }
  if(!summary.totalWeeks&&!currentWeekData.length)return null
  return (
    <div className="ledger-allowance-summary bg-white dark:bg-gray-800 rounded-xl shadow overflow-hidden">
      <div className="p-4 text-left">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2 min-w-0">
            <DollarSign className="w-5 h-5 text-mint-green flex-shrink-0" />
            <h2 className="text-base font-semibold text-dark-navy dark:text-white">{currentMonth.format('M월')} 주휴수당 추정</h2>
          </div>
          <button type="button" className="ledger-weekly-detail-toggle flex items-center gap-1" aria-expanded={isExpanded} onClick={()=>setIsExpanded(v=>!v)}>
            <span className="text-xs text-gray-500 dark:text-gray-400">{isExpanded?"닫기":"상세보기"}</span>
            {isExpanded?<ChevronUp size={16}/>:<ChevronDown size={16}/>}
          </button>
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {single?<button type="button" className="ledger-weekly-amount-action" data-context-fairy={"weekly-"+single.job.id+"-"+single.kind+"-"+single.date} aria-label={single.job.job_name+" "+actionLabel[single.kind]} onClick={()=>review(single)}>{actionLabel[single.kind]}<ChevronRight size={18} aria-hidden="true"/></button>:
             onReview&&hasHeldAmount&&olderActions?<button type="button" className="ledger-weekly-amount-action" data-context-fairy="weekly-details" aria-expanded={isExpanded} onClick={()=>setIsExpanded(true)}>확인할 항목 {reviewActions.length}개<ChevronRight size={18} aria-hidden="true"/></button>:
             <span className={"text-lg font-bold "+(hasHeldAmount?"text-orange-600 dark:text-orange-400":"text-green-600 dark:text-green-400")}>{!summary.totalWeeks?"이달 추정 기록 없음":hasHeldAmount?(onReview?"조건 확인 후 추정":"추정 보류"):summary.totalAmount.toLocaleString()+"원"}</span>}
            {summary.totalWeeks>0&&(!onReview||!hasHeldAmount)&&<span className="text-sm text-gray-600 dark:text-gray-400">({summary.eligibleWeeks}주 추정)</span>}
          </div>
          {summary.pendingWeeks>0&&(onReview&&!hasHeldAmount&&olderActions?<button type="button" className="ledger-weekly-amount-action ledger-weekly-held-hint" data-context-fairy="weekly-held-details" aria-expanded={reviewActions.length>1?isExpanded:undefined} onClick={()=>reviewActions.length===1?review(reviewActions[0]):setIsExpanded(true)}>{reviewActions.length===1?reviewActions[0].job.job_name+" "+actionLabel[reviewActions[0].kind]+" (합계 미포함)":summary.pendingWeeks+"주 추정에 필요한 조건 확인 (합계 미포함)"}<ChevronRight size={15} aria-hidden="true"/></button>:<p className="shift-hint">{single?single.job.job_name+" / 금액 미포함":"미확인 "+summary.pendingWeeks+"주, 합계 미포함"}</p>)}
          {summary.reviewWeeks>0&&<p className="text-xs text-orange-600" role="status">기록 충돌이 있는 직업의 주휴 추정액은 합계에서 보류했어요.</p>}
          {currentWeekData.length>0&&<p className="shift-hint">이번 주 ({dayjs().startOf("isoWeek").format("M/D")} - {dayjs().endOf("isoWeek").format("M/D")}){!dayjs().endOf("isoWeek").isSame(currentMonth,"month")?" / "+dayjs().endOf("isoWeek").format("M월")+" 귀속":""}</p>}
          {currentWeekData.map(({job,progress})=>{
            if(progress.status==="unknown"&&onReview&&(!single||single.job.id!==job.id||single.kind!==actionFor(job,progress,progress.weekStart).kind))return inlineReview(job,progress,progress.weekStart)
            return <div key={job.id} className="ledger-weekly-status-row text-xs"><JobIdentity job={job}/>
              {progress.needsAttendanceReview?<span>근무와 결근 기록 확인 필요</span>:progress.status==="unknown"?<span>{progress.pendingTime?"급여 미계산 근무 있음":"당시 조건 미확인"}{progress.legacyReferenceAmount>0&&" / 현재 설정 참고 "+progress.legacyReferenceAmount.toLocaleString()+"원"}</span>:progress.hasUnexcusedAbsence?<span>이번 주 기록상 제외</span>:<span>이번 주 {progress.progressPercent}% ({progress.totalWorkHours.toFixed(1)}h/{progress.minimumHours}h) <span className="ledger-weekly-progress-result">{progress.eligible?progress.allowanceAmount.toLocaleString()+"원":progress.hoursNeeded!=null?progress.hoursNeeded.toFixed(1)+"시간 남음":""}</span></span>}
            </div>
          })}
        </div>
      </div>
      
      {/* 🎯 토스 스타일 확장 영역 (접기/펼치기) */}
      <div hidden={!isExpanded} className={`transition-all duration-300 ease-in-out overflow-hidden ${
        isExpanded ? 'min-h-fit opacity-100' : 'max-h-0 opacity-0'
      }`}>
        <div className="px-4 pb-4 border-t border-gray-100 dark:border-gray-700">
          <div className="space-y-3 mt-3">
            {weeks.map((week, index) => {
              // Only render this week's details if its allowance is attributed to the current month
              if (week.end.month() !== currentMonth.month() || (week.isCurrentWeek&&currentWeekData.length)) {
                return null;
              }

              const weeklyRecords = getWeeklyRecords(workRecords, week.start)
              
              // 각 직업별 주휴수당 계산
              let totalAllowance = 0
              let hasEligible = false
              let hasUnexcusedAbsence = false
              let needsAttendanceReview = false
              let hasProgress = false
              let pending=false
              
              const jobResults = enabledJobs.map(job => {
                const result = pendingWeeklyProgress(calculateWeeklyAllowance(weeklyRecords, job, confirmedWeeklyFor),pendingTimes,job.id,week.start.format("YYYY-MM-DD"),week.end.format("YYYY-MM-DD"),job,confirmedWeeklyFor)
                
                if(result.status==="unknown")pending=true
                if (result.totalWorkHours > 0) hasProgress = true
                if (result.hasUnexcusedAbsence) hasUnexcusedAbsence = true
                if (result.needsAttendanceReview) needsAttendanceReview = true
                if (result.eligible) {
                  hasEligible = true
                  totalAllowance += result.allowanceAmount
                }
                
                return { job, result }
              }).filter(({ result }) => result.totalWorkHours > 0 || result.needsAttendanceReview || result.hasUnexcusedAbsence || result.status==="unknown")

              // 아무 진행도 없으면 간단히 표시
              if (!hasProgress && !needsAttendanceReview && !hasUnexcusedAbsence && !pending) {
                return (
                  <div key={index} className="flex items-center justify-between py-2 text-gray-400 dark:text-gray-600">
                    <span className="text-sm">{week.label}</span>
                    <span className="text-xs flex items-center gap-1">
                      <Pause className="w-3 h-3" />
                      {pending?"추정 보류":"대기 중"}
                    </span>
                  </div>
                )
              }

              return (
                <div key={index} className={`rounded-lg border p-3 ${
                  week.isCurrentWeek 
                    ? 'border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/20' 
                    : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-800 dark:text-gray-200">
                        {week.label}
                      </span>
                      {week.isCurrentWeek && (
                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full dark:bg-blue-900/30 dark:text-blue-400">
                          이번 주
                        </span>
                      )}
                    </div>
                    
                    <div className="text-right">
                      {needsAttendanceReview ? (
                        <span className="text-orange-600">일부 기록 확인 필요</span>
                      ) : hasUnexcusedAbsence && !hasEligible ? (
                        <div className="flex items-center gap-1">
                          <span className="text-xs">                          <AlertTriangle className="w-3 h-3 text-red-600 dark:text-red-400" /></span>
                          <span className="text-sm font-semibold text-red-600 dark:text-red-400">
                            기록상 제외
                          </span>
                        </div>
                      ) : pending&&!hasEligible ? ( <span className="text-orange-600">추정 보류</span> ) : hasEligible ? (
                        <div className="flex items-center gap-1">
                          <span className="text-xs">                          <CheckCircle className="w-3 h-3 text-green-600 dark:text-green-400" /></span>
                          <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                            +{totalAllowance.toLocaleString()}원
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="text-xs">                          <RotateCcw className="w-3 h-3 text-orange-600 dark:text-orange-400" /></span>
                          <span className="text-sm text-orange-600 dark:text-orange-400 font-medium">
                            진행 중
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* 직업별 상세 정보 */}
                  {jobResults.length > 0 && (
                    <div className="space-y-1">
                      {jobResults.map(({ job, result }) => result.status==="unknown"&&onReview?inlineReview(job,result,week.start.format("YYYY-MM-DD")): (
                        <div key={job.id} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <JobIdentity job={job}/>
                            <span className="text-gray-500 dark:text-gray-500">
                              {result.totalWorkHours.toFixed(1)}h
                            </span>
                          </div>
                          
                          <div className="text-right">
                            {result.needsAttendanceReview ? (
                              <span className="text-orange-600">근무와 결근 기록 확인 필요</span>
                            ) : result.status==="unknown" ? (
                              <span className="text-orange-600">{result.pendingTime?"급여 미계산 근무 있음":"당시 조건 미확인"}{result.legacyReferenceAmount>0&&" / 현재 설정 참고 "+result.legacyReferenceAmount.toLocaleString()+"원"}</span>
                            ) : result.hasUnexcusedAbsence ? (
                              <span className="text-red-500">기록상 제외</span>
                            ) : result.eligible ? (
                              <span className="text-green-600 dark:text-green-400 font-medium">
                                +{result.allowanceAmount.toLocaleString()}원
                              </span>
                            ) : (
                              <span className="text-orange-500">
                                {Math.max(0, (result.minimumHours??result.totalWorkHours) - result.totalWorkHours).toFixed(1)}h 부족
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default WeeklySummaryBar

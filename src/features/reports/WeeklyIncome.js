import {JobIdentity} from "../../components/JobIdentity"
import {resolveJobColor} from "../../constants/JobColors"
import React,{useState} from "react"
import dayjs from "../../utils/dayjsUtils"
import {storedWage} from "../../utils/payroll"
import {formatDurationMinutes} from "../../utils/formatDuration"
import PeriodControl from "../../components/PeriodControl"

export function monthWeeks(date){
 const month=dayjs(date)
 const first=month.startOf("month").startOf("week")
 const last=month.endOf("month").startOf("week")
 const weeks=[]
 for(let d=first;!d.isAfter(last,"day");d=d.add(1,"week"))weeks.push(d)
 return weeks
}
export function weeklyIncomeData(records,start){
 return Array.from({length:7},(_,i)=>{
  const date=start.add(i,"day"),key=date.format("YYYY-MM-DD")
  const entries=records.filter(r=>r.date===key).map(r=>({...r,amount:storedWage(r)}))
  return {date,key,entries,total:entries.reduce((sum,r)=>sum+r.amount,0)}
 })
}
export default function WeeklyIncome({month,records,jobs,pendingTimes=[],pendingFollowup,pendingReviewCount=0,pendingReviewLabel,onPendingReview}){
 const monthKey=dayjs(month).format("YYYY-MM")
 const weeks=monthWeeks(month)
 const today=dayjs(),currentWeek=today.startOf("week")
 const defaultIndex=dayjs(month).isSame(today,"month")?Math.max(0,weeks.findIndex(w=>w.isSame(currentWeek,"day"))):0
 const [selection,setSelection]=useState({month:monthKey,index:defaultIndex,day:null})
 const index=selection.month===monthKey?Math.min(selection.index,weeks.length-1):defaultIndex
 const start=weeks[index],end=start.add(6,"day")
 const days=weeklyIncomeData(records,start).map(d=>({...d,pending:pendingTimes.filter(r=>r.date===d.key)}))
 const pendingCount=days.reduce((a,d)=>a+d.pending.length,0),hasRecorded=days.some(d=>d.entries.length)
 const total=days.reduce((sum,d)=>sum+d.total,0),max=Math.max(1,...days.map(d=>d.total))
 const pendingOnly=Boolean(pendingCount&&!hasRecorded)
 const pendingWeek=days.flatMap(d=>d.pending)
 const pendingMinutes=pendingWeek.reduce((sum,r)=>sum+r.minutes,0)
 const reviewDate=pendingWeek[0]?.date||pendingFollowup?.date
 const showConditionAction=Boolean(onPendingReview&&(pendingFollowup||pendingReviewCount||pendingCount))
 const reviewLabel=pendingFollowup?(pendingFollowup.hasRate?"알게 된 조건으로 급여 확인":"알게 된 근로조건 입력"):(pendingCount?"알게 된 근로조건 입력":pendingReviewLabel||"근로조건 확인")
 const openReview=(record)=>onPendingReview?.(record?.date||reviewDate,record?.job_id||pendingFollowup?.jobId)
 const inlineLead=(label)=> <button type="button" className="ledger-week-inline-lead ledger-week-compact-lead" data-context-fairy="weekly-pay-review" data-fairy-pending-review onClick={()=>openReview(pendingWeek[0])}>{label}<span aria-hidden="true"> &gt;</span></button>
 const selected=selection.month===monthKey?days.find(d=>d.key===selection.day):null
 const jobMap=new Map(jobs.map(j=>[j.id,j]))
 const change=i=>setSelection({month:monthKey,index:i,day:null})
 return <section className="ledger-section ledger-weekly-income" aria-labelledby="weekly-income-title">
  <div className="ledger-section-heading"><h2 id="weekly-income-title">주간 기록 임금</h2><strong data-week-total={hasRecorded?total:undefined} aria-label={pendingCount&&hasRecorded?"계산된 임금 "+total.toLocaleString("ko-KR")+"원":undefined}>{pendingCount&&!hasRecorded?"시간만 저장됨":hasRecorded?total.toLocaleString("ko-KR")+"원":"기록 없음"}</strong></div>
  {pendingCount>0&&hasRecorded&&(showConditionAction?inlineLead("급여 확인 "+pendingCount+"건 (합계 제외)"): <p className="shift-hint" role="status">시간만 저장된 {pendingCount}건은 급여 합계에서 제외했어요.</p>)}
  <PeriodControl unit="주" label={start.format("M/D")+" - "+end.format("M/D")} onPrev={()=>change(index-1)} onNext={()=>change(index+1)} prevDisabled={index===0} nextDisabled={index===weeks.length-1} onToday={dayjs(month).isSame(today,"month")?()=>change(defaultIndex):undefined} todayLabel="이번 주"/>
  {pendingOnly?<div className="ledger-week-pending" role="status"><p>시간만 남긴 근무 {pendingCount}건, {formatDurationMinutes(pendingMinutes)}.</p><ul aria-label="시간만 저장된 근무">{pendingWeek.map((r,i)=><li key={r.id}>{onPendingReview?<button type="button" className="ledger-week-inline-lead ledger-week-pending-row" data-context-fairy={"weekly-pay-"+r.id} data-fairy-pending-review={i===0?true:undefined} onClick={()=>openReview(r)}><span>{jobMap.get(r.job_id)?.job_name||"근무"} {dayjs(r.date).format("M월 D일")} {r.start.slice(0,5)} - {r.end.slice(0,5)}</span><span>급여 확인 <span aria-hidden="true">&gt;</span></span></button>:<><span>{jobMap.get(r.job_id)?.job_name} {dayjs(r.date).format("M월 D일")} {r.start.slice(0,5)} - {r.end.slice(0,5)}</span><span>시간만 저장됨</span></>}</li>)}</ul></div>:!hasRecorded?(showConditionAction?inlineLead(reviewLabel):<p className="shift-hint">이 주에는 계산된 근무기록이 없어요.</p>):<div className="ledger-week-chart" aria-label="일별 기록 임금">
   {days.map(d=><button type="button" key={d.key} className="ledger-week-day" aria-label={d.date.format("M월 D일")+(d.pending.length&&!d.entries.length?" 시간만 저장됨":(d.pending.length?" 계산된 기록 임금 ":" 기록 임금 ")+d.total.toLocaleString()+"원")+(d.pending.length?" 급여 확인할 기록 "+d.pending.length+"건":"")} aria-pressed={selected?.key===d.key} onClick={()=>setSelection({month:monthKey,index,day:selected?.key===d.key?null:d.key})}>
    <span className="ledger-week-track"><span className="ledger-week-stack" style={{height:(Math.max(0,d.total)/max*100)+"%"}}>{d.entries.filter(r=>r.amount>0).map((r,i)=><span key={r.id||i} style={{flexGrow:r.amount,backgroundColor:resolveJobColor(jobMap.get(r.job_id)?.color||r.jobs?.color)}}/>)}</span></span>
    <span className="ledger-week-date">{d.date.format("D일")}</span><span className="ledger-week-weekday">{["일","월","화","수","목","금","토"][d.date.day()]}</span>
   </button>)}
  </div>}
  {hasRecorded&&selected&&<div className="ledger-week-detail"><div className="ledger-section-heading"><h3>{selected.date.format("M월 D일")}</h3><strong>{selected.pending.length&&!selected.entries.length?"시간만 저장됨":selected.total.toLocaleString()+"원"}</strong></div>{selected.entries.length?selected.entries.map((r,i)=><div className="ledger-value-row" key={r.id||i}><JobIdentity job={jobMap.get(r.job_id)||r.jobs||{job_name:"직업 미지정"}}/><span>{r.amount.toLocaleString()}원</span></div>):selected.pending.length?null:<p>근무기록 없음</p>}{selected.pending.map(r=>onPendingReview?<button type="button" className="ledger-value-row ledger-week-inline-lead" data-context-fairy={"weekly-pay-"+r.id} key={r.id} onClick={()=>openReview(r)}><span>{jobMap.get(r.job_id)?.job_name} {r.start.slice(0,5)} - {r.end.slice(0,5)}</span><span>급여 확인 &gt;</span></button>:<div className="ledger-value-row" key={r.id}><span>{jobMap.get(r.job_id)?.job_name} {r.start.slice(0,5)} - {r.end.slice(0,5)}</span><span>시간만 저장됨</span></div>)}</div>}

 </section>
}

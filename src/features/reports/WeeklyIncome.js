import {JobIdentity} from "../../components/JobIdentity"
import {resolveJobColor} from "../../constants/JobColors"
import React,{useState} from "react"
import dayjs from "../../utils/dayjsUtils"
import {storedWage} from "../../utils/payroll"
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
export default function WeeklyIncome({month,records,jobs}){
 const monthKey=dayjs(month).format("YYYY-MM")
 const weeks=monthWeeks(month)
 const today=dayjs(),currentWeek=today.startOf("week")
 const defaultIndex=dayjs(month).isSame(today,"month")?Math.max(0,weeks.findIndex(w=>w.isSame(currentWeek,"day"))):0
 const [selection,setSelection]=useState({month:monthKey,index:defaultIndex,day:null})
 const index=selection.month===monthKey?Math.min(selection.index,weeks.length-1):defaultIndex
 const start=weeks[index],end=start.add(6,"day")
 const days=weeklyIncomeData(records,start)
 const total=days.reduce((sum,d)=>sum+d.total,0),max=Math.max(1,...days.map(d=>d.total))
 const selected=selection.month===monthKey?days.find(d=>d.key===selection.day):null
 const jobMap=new Map(jobs.map(j=>[j.id,j]))
 const change=i=>setSelection({month:monthKey,index:i,day:null})
 return <section className="ledger-section ledger-weekly-income" aria-labelledby="weekly-income-title">
  <div className="ledger-section-heading"><h2 id="weekly-income-title">주간 기록 임금</h2><strong data-week-total={total}>{total.toLocaleString("ko-KR")}원</strong></div>
  <PeriodControl unit="주" label={start.format("M월 D일")+" – "+end.format("M월 D일")} onPrev={()=>change(index-1)} onNext={()=>change(index+1)} prevDisabled={index===0} nextDisabled={index===weeks.length-1} onToday={dayjs(month).isSame(today,"month")?()=>change(defaultIndex):undefined} todayLabel="이번 주"/>
  <div className="ledger-week-chart" aria-label="일별 기록 임금">
   {days.map(d=><button type="button" key={d.key} className="ledger-week-day" aria-label={d.date.format("M월 D일")+" 기록 임금 "+d.total.toLocaleString()+"원"} aria-pressed={selected?.key===d.key} onClick={()=>setSelection({month:monthKey,index,day:selected?.key===d.key?null:d.key})}>
    <span className="ledger-week-track"><span className="ledger-week-stack" style={{height:(Math.max(0,d.total)/max*100)+"%"}}>{d.entries.filter(r=>r.amount>0).map((r,i)=><span key={r.id||i} style={{flexGrow:r.amount,backgroundColor:resolveJobColor(jobMap.get(r.job_id)?.color||r.jobs?.color)}}/>)}</span></span>
    <span className="ledger-week-date">{d.date.format("D일")}</span><span className="ledger-week-weekday">{["일","월","화","수","목","금","토"][d.date.day()]}</span>
   </button>)}
  </div>
  {selected&&<div className="ledger-week-detail"><div className="ledger-section-heading"><h3>{selected.date.format("M월 D일")}</h3><strong>{selected.total.toLocaleString()}원</strong></div>{selected.entries.length?selected.entries.map((r,i)=><div className="ledger-value-row" key={r.id||i}><JobIdentity job={jobMap.get(r.job_id)||r.jobs||{job_name:"직업 미지정"}}/><span>{r.amount.toLocaleString()}원</span></div>):<p>근무기록 없음</p>}</div>}
 </section>
}

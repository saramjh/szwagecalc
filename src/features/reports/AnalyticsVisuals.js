import {JobIdentity} from "../../components/JobIdentity"
import React,{useState,useEffect,useRef} from "react"
import {formatWon,koreaToday,isAnalyticsAbsence} from "../../utils/statistics"
import {getShiftDurationMinutes} from "../../utils/time"
import {formatDurationMinutes} from "../../utils/formatDuration"
import LedgerInsights from "./LedgerInsightsPanel"
import {resolveJobColor} from "../../constants/JobColors"
const duration=h=>formatDurationMinutes(h*60)
const money=n=>formatWon(n)
function scaleMax(values){const max=Math.max(0,...values.filter(Number.isFinite));if(!max)return 1;const unit=10**Math.floor(Math.log10(max));return Math.ceil(max/unit)*unit}
const jobColor=j=>resolveJobColor(j.jobColor)
const tickMoney=n=>n>=100000000?+(n/100000000).toFixed(1)+"억":n>=10000?+(n/10000).toFixed(1)+"만":Math.round(n).toLocaleString()
function Columns({title,subtitle,rows,format=money,tick=tickMoney,actions,defaultSelection="latest"}){
 const [picked,setPicked]=useState(null)
 const plot=useRef(null)
 const preferred=defaultSelection==="largest"?rows.reduce((best,row)=>Number.isFinite(row.value)&&(!best||row.value>best.value)?row:best,null):rows.at(-1)
 const selected=rows.find(r=>r.key===picked)||preferred||rows.at(-1)
 const max=scaleMax(rows.map(r=>r.value))
 useEffect(()=>{const el=plot.current;if(el&&rows.length>7)el.scrollLeft=el.scrollWidth},[rows.length])
 return <figure className="ledger-analytic-section visual-chart"><figcaption className="chart-caption"><div className="chart-caption-title"><h3>{title}</h3>{actions}</div><p>{subtitle}</p></figcaption>
  <div className="chart-reading" aria-live="polite"><span>{selected?.label||"—"}</span><strong>{selected?.value==null?"—":format(selected.value)}</strong><small>{selected?.detail||"\u00a0"}</small></div>
  <div className="chart-field"><div className="chart-axis" aria-hidden="true">{[max,max/2,0].map((n,i)=><span key={i}>{tick(n)}</span>)}</div><div className={"chart-scroll"+(rows.length>7?" chart-scroll-dense":"")} ref={plot}><div className="chart-plot" style={{minWidth:rows.length>7?rows.length*36:undefined}}><div className="chart-rules" aria-hidden="true"><i/><i/><i/></div><div className="chart-columns" style={{gridTemplateColumns:"repeat("+Math.max(1,rows.length)+",minmax(0,1fr))"}}>{rows.map(r=><button key={r.key} type="button" className="chart-column" aria-pressed={r.key===selected?.key} aria-label={r.label+" "+(r.value==null?"기록 없음":format(r.value))} onClick={()=>setPicked(r.key)}><span className="chart-column-track"><i style={{"--bar-ratio":Math.max(0,Math.min(1,(r.value||0)/max))}}/></span><span className="chart-column-label">{r.short||r.label}</span></button>)}</div></div></div></div>
  <details className="chart-data"><summary>수치 보기</summary><dl className="chart-data-bars">{rows.map(r=><div key={r.key} className="chart-data-row"><dt>{r.label}</dt><dd>{r.value==null?"—":format(r.value)}</dd><dd className="chart-data-track" aria-hidden="true"><span className={r.value==null?"chart-data-missing":""} style={{width:Math.max(0,Math.min(100,(r.value||0)/max*100))+"%"}}/></dd></div>)}</dl></details>
 </figure>
}
function MetricStrip({items}){return <dl className="ledger-analytic-section visual-metrics">{items.map(([label,value,description])=><div key={label}><dt title={description}>{label}</dt><dd>{value}</dd></div>)}</dl>}
function Jobs({jobs,total,complete}){
 return <section className="ledger-analytic-section visual-jobs"><h3>직업별 기록 임금</h3><p>수입 비중과 출퇴근 간격을 함께 비교합니다.</p>{jobs.length===0?<p>직업 기록이 없습니다.</p>:<>
 {complete&&total>0&&jobs.every(j=>j.totalIncome>=0)&&<div className="job-distribution" role="img" aria-label={jobs.map(j=>j.jobName+" "+(j.totalIncome/total*100).toFixed(1)+"%").join(", ")}>{jobs.map(j=><span key={j.jobId} style={{width:j.totalIncome/total*100+"%",background:jobColor(j)}}/>)}</div>}
 <div className="job-chart-rows">{jobs.map(j=><div key={j.jobId} className="job-chart-row"><div><JobIdentity job={{job_name:j.jobName,color:j.jobColor}} variant="plain"/><span>{complete&&total>0?(j.totalIncome/total*100).toFixed(0)+"%":""}</span><b>{money(j.totalIncome)}</b></div><div className="job-chart-meta"><small>{duration(j.totalHours)} · {j.workDays}일 · {j.records}건</small><small>체류시간당 {money(j.avgHourlyRate)}</small></div></div>)}</div>
 </>}</section>
}
function Weekdays({weekdays}){const [mode,setMode]=useState("total");return <Columns key={mode} title="요일별 기록 임금" subtitle={mode==="total"?"선택 기간의 요일별 합계":"완전한 임금 기록이 있는 날의 평균"} actions={<div className="chart-mode" role="group" aria-label="요일별 임금 집계 방식"><button type="button" aria-pressed={mode==="total"} onClick={()=>setMode("total")}>총 임금</button><button type="button" aria-pressed={mode==="average"} onClick={()=>setMode("average")}>일평균</button></div>} defaultSelection="largest" rows={weekdays.map(d=>({key:d.day,label:d.dayName+"요일",short:d.dayName,value:mode==="total"?d.income:d.avgIncome,detail:d.count+" 기록일"}))}/>}
function durationBuckets(records){const buckets=[{key:0,label:"2시간 미만",short:"<2h",value:0},{key:1,label:"2~4시간 미만",short:"2–4h",value:0},{key:2,label:"4~6시간 미만",short:"4–6h",value:0},{key:3,label:"6~8시간 미만",short:"6–8h",value:0},{key:4,label:"8~10시간 미만",short:"8–10h",value:0},{key:5,label:"10시간 이상",short:"10h+",value:0}];const seen=new Set();for(const r of records){if(r.id!=null&&seen.has(r.id))continue;if(r.id!=null)seen.add(r.id);const m=getShiftDurationMinutes(r.start_time,r.end_time);if(m>0)buckets[Math.min(5,Math.floor(m/120))].value++}return buckets}
export default function AnalyticsVisuals({tab,stats,records,onSelect,onCalendar,pendingCount=0}){
 const {overallStats:o,monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis:i,productivityAnalysis:p,bounds}=stats
 const monthly=monthlyTrends.map(m=>({key:m.month,label:m.month,short:monthlyTrends.length>12?m.month.slice(2,4)+"."+m.month.slice(5):m.month.slice(5).replace(/^0/,"")+"월",value:m.income,detail:duration(m.hours)+" · "+m.records+"건"+(m.month===koreaToday().slice(0,7)?" · 이번 달":"")}))
 const scoped=records.filter(r=>!isAnalyticsAbsence(r)&&!r.income_only&&r.date>=bounds.start&&r.date<=bounds.end)
 if(!o.totalRecords)return <section className="ledger-analytic-section visual-empty"><h3>{pendingCount?"급여가 계산된 기록은 아직 없어요.":"아직 분석할 기록이 없습니다."}</h3><p>{pendingCount?"시간만 저장한 기록은 위에서 볼 수 있어요.":"캘린더에서 날짜를 눌러 근무를 기록하세요."}</p><button className="sigub-secondary" onClick={onCalendar}>캘린더로 이동</button></section>
 if(tab==="insights")return <LedgerInsights stats={stats} records={records} onSelect={onSelect} onCalendar={onCalendar}/>
 return <div className={"analytics-visuals analytics-view-"+tab}>
 {tab==="overview"?<><div className="analytics-hero"><div><span>기간 내 기록 임금</span><strong>{money(o.totalIncome)}</strong></div><MetricStrip items={[["출퇴근 간격",duration(o.totalHours)],["기록일",o.uniqueWorkDays+"일"],["근무기록",o.totalRecords+"건"]]}/></div><div className="visual-split"><Columns title="월별 기록 임금" subtitle="월별 합계 · 막대를 눌러 상세 확인" rows={monthly}/><Jobs jobs={jobAnalytics} total={o.totalIncome} complete={!o.missingWages&&!o.conflictingAbsences}/></div><MetricStrip items={[["기록일 평균",money(o.avgDailyIncome)],["기록일 중앙값",money(o.medianDailyIncome)],["체류시간당 임금",money(o.avgHourlyRate)]]}/></>:tab==="income"?<><MetricStrip items={[["전월 동기간 대비",i.changePercent==null?"비교 기준 없음":(i.changePercent>0?"+":"")+i.changePercent.toFixed(1)+"%","조회 기간 종료월과 전월의 동일 일수 비교"],["기록일 평균",money(o.avgDailyIncome)],["기록일 중앙값",money(o.medianDailyIncome)]]}/><div className="visual-split visual-chart-pair"><Columns title="월별 기록 임금" subtitle="선택 기간의 합계" rows={monthly}/><Weekdays weekdays={weekdayAnalysis}/></div><Jobs jobs={jobAnalytics} total={o.totalIncome} complete={!o.missingWages&&!o.conflictingAbsences}/></>:<><MetricStrip items={[["보통 출퇴근 간격",p.totalSessions?duration(p.medianSessionLength):"—"],["최장 연속 기록일",p.maxStreak+"일"],["시간 확인된 기록",p.totalSessions+"건"]]}/><div className="visual-split visual-chart-pair"><Columns defaultSelection="largest" title="출퇴근 간격 분포" subtitle="휴게시간을 포함한 단일 기록 간격 · 건수" rows={durationBuckets(scoped)} format={n=>n+"건"} tick={n=>Number.isInteger(n)?n+"건":""}/><Columns defaultSelection="largest" title="요일별 출퇴근 간격" subtitle="각 요일의 기록 간격 합계" rows={weekdayAnalysis.map(d=>({key:d.day,label:d.dayName+"요일",short:d.dayName,value:d.hours,detail:d.count+" 기록일"}))} format={duration} tick={n=>Math.round(n)+"h"}/></div><p className="visual-note">근무량이나 생산성을 평가하는 점수가 아닙니다. 휴게시간 및 실제 휴식 여부는 별도 확인이 필요합니다.</p></>}
 </div>
}

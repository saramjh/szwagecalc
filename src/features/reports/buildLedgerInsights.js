import dayjs from "dayjs"
import {getShiftDurationMinutes} from "../../utils/time"
import {formatWon,isAnalyticsAbsence} from "../../utils/statistics"
import {formatDurationMinutes} from "../../utils/formatDuration"
const hours=n=>formatDurationMinutes(Math.round(n*60))
export function buildLedgerInsights(stats,records){
 const {bounds,overallStats:o,jobAnalytics:jobs,weekdayAnalysis:weekdays,incomeAnalysis:income,productivityAnalysis:p}=stats
 if(!o.totalRecords)return []
 const result=[],add=(id,title,value,detail,tab)=>result.push({id,title,value,detail,tab})
 const seen=new Set()
 const rows=records.filter(r=>{if(!r||typeof r.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||dayjs(r.date).format("YYYY-MM-DD")!==r.date||r.date<bounds.start||r.date>bounds.end||seen.has(r.id))return false;if(r.id!=null)seen.add(r.id);return !isAnalyticsAbsence(r)&&!r.income_only})
 if(income.changePercent!=null)add("month","종료월·전월 같은 일수 비교",(income.changePercent>0?"+":"")+income.changePercent.toFixed(1)+"%", "각 월 1~"+income.comparableDays+"일 기록 임금 비교 · "+formatWon(income.current)+" / "+formatWon(income.previous),"income")
 if(o.missingWages===0&&!o.conflictingAbsences&&o.totalIncome>0&&jobs.length>1){
  const j=jobs[0],share=j.totalIncome/o.totalIncome*100
  add("concentration","가장 큰 수입원",share.toFixed(0)+"%",j.jobName+" · "+formatWon(j.totalIncome)+" / 전체 기록 임금","income")
 }
 if(o.completeDays>=3&&o.medianDailyIncome!=null)add("daily","하루 기록 임금의 중앙값",formatWon(o.medianDailyIncome),"완전한 임금 기록 "+o.completeDays+"일 · 평균 "+formatWon(o.avgDailyIncome),"overview")
 const eligible=weekdays.filter(d=>d.count>=3&&d.avgIncome!=null).sort((a,b)=>b.avgIncome-a.avgIncome)
 if(o.missingWages===0&&!o.conflictingAbsences&&eligible.length>=2){const d=eligible[0];add("weekday","기록상 평균 임금이 높은 요일",d.dayName+"요일 · "+formatWon(d.avgIncome),d.count+"일의 기록 기준 · 각 3일 이상 기록된 요일끼리 비교","income")}
 if(p.totalSessions>=3&&p.medianSessionLength!=null)add("session","보통 한 번의 출퇴근 간격",hours(p.medianSessionLength),p.totalSessions+"건 중앙값 · 휴게시간 포함 간격","productivity")
 const byDay=new Map(),durations=[]
 let overnight=0
 for(const r of rows){
  if(!byDay.has(r.date))byDay.set(r.date,new Set())
  if(r.job_id)byDay.get(r.date).add(r.job_id)
  const m=getShiftDurationMinutes(r.start_time,r.end_time)
  if(m!=null&&m>0){durations.push({date:r.date,m});if(r.end_time.slice(0,5)<r.start_time.slice(0,5))overnight++}
 }
 const multi=[...byDay.values()].filter(s=>s.size>=2).length
 if(multi)add("multi","하루에 여러 직업을 기록한 날",multi+"일","전체 "+o.uniqueWorkDays+" 기록일 중 두 직업 이상 근무기록","overview")
 if(overnight)add("overnight","자정을 넘긴 근무",overnight+"건","출근일 기준 기록 · 수당 적용 여부는 별도 확인","productivity")
 if(durations.length){const longest=durations.reduce((a,b)=>b.m>a.m?b:a);add("longest","가장 긴 출퇴근 간격",formatDurationMinutes(longest.m),longest.date+" · 단일 기록, 휴게시간 포함","productivity")}
 if(p.maxStreak>1)add("streak","최장 연속 기록일",p.maxStreak+"일","기록된 날짜 기준 · 권장 근무 일정이나 휴식 여부를 뜻하지 않음","productivity")
 if(o.missingWages||o.missingDurations)add("quality","확인이 필요한 기록",(o.missingWages+o.missingDurations)+"개 항목","임금 누락 "+o.missingWages+"건 · 시간 누락 "+o.missingDurations+"건 (같은 기록이 중복될 수 있음)","overview")
 if(!result.length)add("sample","현재 기록",o.totalRecords+"건",o.uniqueWorkDays+"일의 기록 · 비교에 충분한 자료가 쌓이면 추가 분석을 표시합니다.","overview")
 return result
}

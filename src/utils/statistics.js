import {extraBeyondMeal} from "../features/payroll/additionalPayments"
import dayjs from "dayjs"
import { getShiftDurationMinutes, koreaToday } from "./time"
const PERIOD_MONTHS = {"3months":3,"6months":6,"1year":12}

export {koreaToday} from "./time"
export function customPeriodError(start,end,today=koreaToday()){
 const valid=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&dayjs(v).isValid()&&dayjs(v).format("YYYY-MM-DD")===v
 if(!valid(start)||!valid(end))return "시작일과 종료일을 입력해 주세요."
 if(start>end)return "종료일은 시작일 이후여야 합니다."
 if(end>today)return "오늘 이후 날짜는 조회할 수 없습니다."
 if(dayjs(end).diff(dayjs(start),"month")>=120)return "한 번에 최대 10년까지 조회할 수 있습니다."
 return ""
}
export function periodBounds(period, today=koreaToday()) {
  if(period&&typeof period==="object"){
   const error=customPeriodError(period.start,period.end,today)
   if(error)throw new RangeError(error)
   return {start:period.start,end:period.end}
  }
  return {start:dayjs(today).subtract((PERIOD_MONTHS[period]||3)-1,"month").startOf("month").format("YYYY-MM-DD"),end:today}
}
export function median(values) {
  const v=values.filter(Number.isFinite).slice().sort((a,b)=>a-b)
  const m=Math.floor(v.length/2)
  return !v.length?null:v.length%2?v[m]:(v[m-1]+v[m])/2
}
export function formatWon(v) {
  return v==null||!Number.isFinite(v)?"—":Math.round(v).toLocaleString("ko-KR")+"원"
}
function amount(v) {return v==null||v===""||!Number.isFinite(Number(v))?null:Number(v)}
// An explicit absence row is not a timed shift. Keep conflicted rows visible
// as review counts, without choosing a meaning for the stored amounts/times.
export function isAnalyticsAbsence(record){return record?.is_unexcused_absence===true}
function isConflictingAbsence(record){
 return record.start_time!=null||record.end_time!=null||record.income_only===true||
   (amount(record.daily_wage)??0)!==0||(amount(record.meal_allowance)??0)!==0||
   record.calculation_snapshot!=null||extraBeyondMeal(record)!==0
}
function group(){return {income:0,hours:0,validWages:0,wageForHours:0,wageHours:0,days:new Set(),workDays:new Set(),records:0}}
function add(g,r){
  g.records++;g.days.add(r.date);if(!r.income_only)g.workDays.add(r.date)
  if(r.income!=null){g.income+=r.income;g.validWages++}
  if(r.hours!=null)g.hours+=r.hours
  if(r.hours!=null&&r.baseWage!=null){g.wageForHours+=r.baseWage;g.wageHours+=r.hours}
}
function weighted(g){return g.wageHours>0?g.wageForHours/g.wageHours:null}
function completeDaily(groups){return groups.filter(g=>g.validWages===g.records).map(g=>g.income)}
function mean(v){return v.length?v.reduce((a,b)=>a+b,0)/v.length:null}

export function analyzeRecords(records,period,today=koreaToday()){
  const bounds=periodBounds(period,today), months=new Map(), jobs=new Map(), daily=new Map()
  const weekdays=Array.from({length:7},(_,i)=>({...group(),day:i,dayName:["일","월","화","수","목","금","토"][i]}))
  const starts=Array.from({length:24},(_,hour)=>({...group(),hour}))
  for(let m=dayjs(bounds.start).startOf("month");!m.isAfter(dayjs(bounds.end),"month");m=m.add(1,"month"))months.set(m.format("YYYY-MM"),group())
  const all=group(), durations=[], seen=new Set(), normalized=[]
  let missingWages=0,missingDurations=0,absences=0,conflictingAbsences=0
  for(const r of records||[]){
    if(!r||typeof r.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||dayjs(r.date).format("YYYY-MM-DD")!==r.date||r.date<bounds.start||r.date>bounds.end)continue
    if(r.id!=null&&seen.has(r.id))continue
    if(r.id!=null)seen.add(r.id)
    if(isAnalyticsAbsence(r)){
      if(isConflictingAbsence(r))conflictingAbsences++;else absences++
      continue
    }
    const income=amount(r.daily_wage), meal=amount(r.meal_allowance)
    const minutes=getShiftDurationMinutes(r.start_time,r.end_time)
    const hours=!r.income_only&&minutes!=null&&minutes>0?minutes/60:null
    const baseWage=income!=null&&meal!=null&&income>=meal?income-meal-extraBeyondMeal(r):null
    if(income==null)missingWages++
    if(hours==null&&!r.income_only)missingDurations++
    const row={...r,income,hours,baseWage}
    normalized.push(row);add(all,row);add(months.get(r.date.slice(0,7)),row)
    const id=r.job_id||"unassigned"
    if(!jobs.has(id))jobs.set(id,{...group(),jobId:id,jobName:r.jobs?.job_name||"직업 미설정",jobColor:r.jobs?.color||null})
    add(jobs.get(id),row)
    if(!daily.has(r.date))daily.set(r.date,group())
    add(daily.get(r.date),row);add(weekdays[dayjs(r.date).day()],row)
    if(hours!=null){durations.push(hours);add(starts[Number(r.start_time.slice(0,2))],row)}
  }
  const dailyTotals=completeDaily([...daily.values()])
  const monthlyTrends=[...months.entries()].map(([month,g])=>({month,income:g.income,hours:g.hours,workDays:g.workDays.size,records:g.records}))
  const jobAnalytics=[...jobs.values()].map(g=>({jobId:g.jobId,jobName:g.jobName,jobColor:g.jobColor,totalIncome:g.income,totalHours:g.hours,workDays:g.workDays.size,records:g.records,avgHourlyRate:weighted(g)})).sort((a,b)=>b.totalIncome-a.totalIncome)
  const weekdayAnalysis=weekdays.map(g=>{
    const values=completeDaily([...g.days].map(d=>daily.get(d)))
    return {day:g.day,dayName:g.dayName,income:g.income,hours:g.hours,count:g.days.size,avgIncome:mean(values),avgHours:g.workDays.size?g.hours/g.workDays.size:null,medianIncome:median(values)}
  })
  const end=dayjs(bounds.end),prev=end.subtract(1,"month"), comparableDays=Math.min(end.date(),prev.daysInMonth())
  const sumWindow=(a,b)=>normalized.filter(r=>r.date>=a&&r.date<=b).reduce((s,r)=>s+(r.income??0),0)
  const priorStart=prev.startOf("month").format("YYYY-MM-DD")
  const current=sumWindow(end.startOf("month").format("YYYY-MM-DD"),end.date(comparableDays).format("YYYY-MM-DD"))
  const previous=sumWindow(priorStart,prev.date(comparableDays).format("YYYY-MM-DD"))
  const comparable=priorStart>=bounds.start&&missingWages===0&&conflictingAbsences===0&&previous>0
  const change=current-previous,changePercent=comparable?change/previous*100:null
  const incomeAnalysis={current,previous,comparableDays,change:comparable?change:null,changePercent,trend:changePercent==null?"unknown":changePercent>5?"up":changePercent< -5?"down":"stable"}
  const best=starts.filter(g=>g.wageHours>0&&g.records>=3).sort((a,b)=>weighted(b)-weighted(a))[0]
  const bestHour=best?{hour:best.hour,income:best.wageForHours,totalHours:best.wageHours,sessions:best.records}:null
  const sortedDates=[...new Set(normalized.filter(r=>!r.income_only).map(r=>r.date))].sort()
  let maxStreak=0,streak=0,last=null
  for(const d of sortedDates){streak=last&&dayjs(d).diff(dayjs(last),"day")===1?streak+1:1;maxStreak=Math.max(maxStreak,streak);last=d}
  return {bounds,overallStats:{totalIncome:all.income,totalHours:all.hours,totalRecords:all.records,uniqueWorkDays:sortedDates.length,avgDailyIncome:mean(dailyTotals),medianDailyIncome:median(dailyTotals),avgHourlyRate:weighted(all),missingWages,missingDurations,absences,conflictingAbsences,completeDays:dailyTotals.length},monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis,productivityAnalysis:{avgSessionLength:mean(durations)??0,medianSessionLength:median(durations),bestHour,maxStreak,totalSessions:durations.length,consistency:sortedDates.length?maxStreak/sortedDates.length*100:0}}
}

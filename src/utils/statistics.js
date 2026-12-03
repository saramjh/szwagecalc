import dayjs from "dayjs"
import { getShiftDurationMinutes } from "./time"
const PERIOD_MONTHS = {"3months":3,"6months":6,"1year":12}

export function koreaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now)
  return ["year","month","day"].map(type=>parts.find(p=>p.type===type).value).join("-")
}
export function periodBounds(period, today=koreaToday()) {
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
function group(){return {income:0,hours:0,validWages:0,wageForHours:0,wageHours:0,days:new Set(),records:0}}
function add(g,r){
  g.records++;g.days.add(r.date)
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
  for(let m=dayjs(bounds.start);!m.isAfter(dayjs(today),"month");m=m.add(1,"month"))months.set(m.format("YYYY-MM"),group())
  const all=group(), durations=[], seen=new Set(), normalized=[]
  let missingWages=0,missingDurations=0
  for(const r of records||[]){
    if(!r||typeof r.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||dayjs(r.date).format("YYYY-MM-DD")!==r.date||r.date<bounds.start||r.date>today)continue
    if(r.id!=null&&seen.has(r.id))continue
    if(r.id!=null)seen.add(r.id)
    const income=amount(r.daily_wage), meal=amount(r.meal_allowance)
    const minutes=getShiftDurationMinutes(r.start_time,r.end_time)
    const hours=minutes!=null&&minutes>0?minutes/60:null
    const baseWage=income!=null&&meal!=null&&income>=meal?income-meal:null
    if(income==null)missingWages++
    if(hours==null)missingDurations++
    const row={...r,income,hours,baseWage}
    normalized.push(row);add(all,row);add(months.get(r.date.slice(0,7)),row)
    const id=r.job_id||"unassigned"
    if(!jobs.has(id))jobs.set(id,{...group(),jobId:id,jobName:r.jobs?.job_name||"직업 미설정"})
    add(jobs.get(id),row)
    if(!daily.has(r.date))daily.set(r.date,group())
    add(daily.get(r.date),row);add(weekdays[dayjs(r.date).day()],row)
    if(hours!=null){durations.push(hours);add(starts[Number(r.start_time.slice(0,2))],row)}
  }
  const dailyTotals=completeDaily([...daily.values()])
  const monthlyTrends=[...months.entries()].map(([month,g])=>({month,income:g.income,hours:g.hours,workDays:g.days.size,records:g.records}))
  const jobAnalytics=[...jobs.values()].map(g=>({jobId:g.jobId,jobName:g.jobName,totalIncome:g.income,totalHours:g.hours,workDays:g.days.size,records:g.records,avgHourlyRate:weighted(g)})).sort((a,b)=>b.totalIncome-a.totalIncome)
  const weekdayAnalysis=weekdays.map(g=>{
    const values=completeDaily([...g.days].map(d=>daily.get(d)))
    return {day:g.day,dayName:g.dayName,income:g.income,hours:g.hours,count:g.days.size,avgIncome:mean(values),avgHours:g.days.size?g.hours/g.days.size:null,medianIncome:median(values)}
  })
  const end=dayjs(today),prev=end.subtract(1,"month"), comparableDays=Math.min(end.date(),prev.daysInMonth())
  const sumWindow=(a,b)=>normalized.filter(r=>r.date>=a&&r.date<=b).reduce((s,r)=>s+(r.income??0),0)
  const priorStart=prev.startOf("month").format("YYYY-MM-DD")
  const current=sumWindow(end.startOf("month").format("YYYY-MM-DD"),end.date(comparableDays).format("YYYY-MM-DD"))
  const previous=sumWindow(priorStart,prev.date(comparableDays).format("YYYY-MM-DD"))
  const comparable=priorStart>=bounds.start&&missingWages===0&&previous>0
  const change=current-previous,changePercent=comparable?change/previous*100:null
  const incomeAnalysis={current,previous,comparableDays,change:comparable?change:null,changePercent,trend:changePercent==null?"unknown":changePercent>5?"up":changePercent< -5?"down":"stable"}
  const best=starts.filter(g=>g.wageHours>0&&g.records>=3).sort((a,b)=>weighted(b)-weighted(a))[0]
  const bestHour=best?{hour:best.hour,income:best.wageForHours,totalHours:best.wageHours,sessions:best.records}:null
  const sortedDates=[...daily.keys()].sort()
  let maxStreak=0,streak=0,last=null
  for(const d of sortedDates){streak=last&&dayjs(d).diff(dayjs(last),"day")===1?streak+1:1;maxStreak=Math.max(maxStreak,streak);last=d}
  return {bounds,overallStats:{totalIncome:all.income,totalHours:all.hours,totalRecords:all.records,uniqueWorkDays:daily.size,avgDailyIncome:mean(dailyTotals),medianDailyIncome:median(dailyTotals),avgHourlyRate:weighted(all),missingWages,missingDurations,completeDays:dailyTotals.length},monthlyTrends,jobAnalytics,weekdayAnalysis,incomeAnalysis,productivityAnalysis:{avgSessionLength:mean(durations)??0,medianSessionLength:median(durations),bestHour,maxStreak,totalSessions:durations.length,consistency:sortedDates.length?maxStreak/sortedDates.length*100:0}}
}
export async function fetchAnalyticsRecords(client,userId,bounds){
  if(!userId)throw new Error("Authentication required")
  const result=[],pageSize=500
  let expectedCount=null
  for(let offset=0;;offset+=pageSize){
    const {data,error,count}=await client.from("work_records").select("id,date,job_id,wage_type,daily_wage,meal_allowance,start_time,end_time,jobs(job_name)",{count:"exact"})
      .eq("user_id",userId).gte("date",bounds.start).lte("date",bounds.end).order("date",{ascending:true}).order("id",{ascending:true}).range(offset,offset+pageSize-1)
    if(error)throw error
    if(!Array.isArray(data))throw new Error("Unexpected records response")
    if(count!=null){if(expectedCount!==null&&expectedCount!==count)throw new Error("Record count changed during pagination; retry");expectedCount=count}
    result.push(...data)
    if(data.length<pageSize)break
  }
  if((expectedCount!==null&&expectedCount!==result.length)||new Set(result.map(r=>r.id)).size!==result.length)throw new Error("Records changed during pagination; retry")
  return result
}

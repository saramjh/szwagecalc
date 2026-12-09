import {minuteOfDay} from './premiumEngine'
import {premiumBreakdown} from './premiumSnapshot'
import {selectPremiumPolicy,defaultsForRecord} from './jobPremiumPolicy'
import {readRecordPages} from '../records/readRecordPages'
const shiftDate=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
export function workWeekStart(date,day){return shiftDate(date,-((new Date(date+'T00:00:00Z').getUTCDay()-day+7)%7))}
export async function queryPriorWorkRecords(client,userId,jobId,date,weekStart){
 if(!userId||!jobId)throw Error('Missing account or job')
 const first=shiftDate(workWeekStart(date,weekStart),-1)
 return readRecordPages(()=>client.from('work_records').select('id,user_id,job_id,date,start_time,end_time,wage_type,is_unexcused_absence,income_only,additional_payments,calculation_snapshot,daily_wage,meal_allowance',{count:'exact'}).eq('user_id',userId).eq('job_id',jobId).gte('date',first).lte('date',date).order('date',{ascending:true}).order('id',{ascending:true}))
}
// Only simple, complete, non-overlapping histories. No inferred break times,
// overnight attribution, or legal holiday classification. Explicit review required.
export function suggestPriorWorkContext({rows,history,date,start,end,editingId,jobId,holidayFact}){
 const policy=selectPremiumPolicy(history,date),defaults=defaultsForRecord(policy,date)
 if(!defaults||!Array.isArray(rows)||minuteOfDay(start)===null||minuteOfDay(end)===null||end===start)return null
 if(end<start&&(workWeekStart(shiftDate(date,1),policy.weekStart)!==workWeekStart(date,policy.weekStart)||defaultsForRecord(policy,shiftDate(date,1))?.holiday!==defaults.holiday))return null
 if(policy.employment==='part-time'&&policy.schedule==='variable'&&rows.some(r=>r.job_id===jobId&&r.id!==editingId&&!r.income_only&&!r.is_unexcused_absence))return null
 const actualHoliday=holidayFact==="yes"?true:holidayFact==="no"?false:defaults.holiday
 if(holidayFact==="unknown")return null
 const first=workWeekStart(date,policy.weekStart)
 if(policy.effectiveDate>first&&rows.some(r=>r.date>=first&&r.date<policy.effectiveDate&&!r.income_only))return null
 let priorDayMinutes=0,priorWeekOrdinaryMinutes=0,priorHolidayMinutes=0
 const byDay=new Map()
 for(const r of rows){
  if(r.job_id!==jobId||r.id===editingId||r.is_unexcused_absence||r.income_only)continue
  const a=minuteOfDay(r.start_time?.slice(0,5)),b=minuteOfDay(r.end_time?.slice(0,5))
  if(a===null||b===null||b<=a)return null
  if(r.date<first)continue
  if(end>start&&r.date===date&&a>=minuteOfDay(end))continue
  if(r.date===date&&b>minuteOfDay(start))return null
  const p=premiumBreakdown(r)
  if((p?.inputs.policyRevision??0)!==(policy.policyRevision??0))return null
  // A legacy record can only suggest its exact clock span when the stored
  // snapshot's rest is zero; the user still confirms actual work.
  const s=r.calculation_snapshot
  const minutes=p?.workMinutes??(s?.version===1&&s.basis_date===r.date&&s.clock_minutes===b-a&&s.estimated_break_minutes===0?b-a:null)
  if(minutes===null||minutes<=0||minutes>b-a)return null
  const expectedHoliday=r.date===date?actualHoliday:defaultsForRecord(policy,r.date)?.holiday
  // A stored holiday override is a fact, not interchangeable with the regular schedule.
  if(p&&p.inputs.holiday!==expectedHoliday)return null
  if(!p&&r.date===date&&actualHoliday!==defaults.holiday)return null
  if((expectedHoliday&&r.date!==date)||(p?.inputs.policyEffectiveDate&&p.inputs.policyEffectiveDate!==policy.effectiveDate))return null
  const list=byDay.get(r.date)||[];list.push({a,b,minutes});byDay.set(r.date,list)
 }
 for(const [day,list] of [...byDay].sort((a,b)=>a[0].localeCompare(b[0]))){
  list.sort((x,y)=>x.a-y.a);if(list.some((r,i)=>i&&r.a<list[i-1].b))return null
  const d=defaultsForRecord(policy,day);if(!d||d.dailyLimitMinutes<=0)return null
  const total=list.reduce((n,r)=>n+r.minutes,0)
  if(day===date?actualHoliday:d.holiday){if(day===date)priorHolidayMinutes=total;else return null}
  else priorWeekOrdinaryMinutes=Math.min(2400,priorWeekOrdinaryMinutes+Math.min(total,d.dailyLimitMinutes))
  if(day===date)priorDayMinutes=total
 }
 return {priorDayMinutes,priorWeekOrdinaryMinutes,priorHolidayMinutes}
}

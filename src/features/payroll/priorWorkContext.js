import {minuteOfDay} from './premiumEngine'
import {premiumBreakdown} from './premiumSnapshot'
import {selectPremiumPolicy,defaultsForRecord} from './jobPremiumPolicy'
import {readRecordPages} from '../records/readRecordPages'
const shiftDate=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
const dateValid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d
const epoch=d=>Date.parse(d+'T00:00:00Z')/60000
export function workWeekStart(date,day){return shiftDate(date,-((new Date(date+'T00:00:00Z').getUTCDay()-day+7)%7))}
export async function queryPriorWorkRecords(client,userId,jobId,date,weekStart){
 if(!userId||!jobId||!dateValid(date)||!Number.isInteger(weekStart)||weekStart<0||weekStart>6)throw Error('Missing account, job or date')
 const first=shiftDate(workWeekStart(date,weekStart),-1),last=shiftDate(date,1)
 return readRecordPages(()=>client.from('work_records').select('id,user_id,job_id,date,start_time,end_time,wage_type,is_unexcused_absence,income_only,additional_payments,calculation_snapshot,daily_wage,meal_allowance',{count:'exact'}).eq('user_id',userId).eq('job_id',jobId).gte('date',first).lte('date',last).order('date',{ascending:true}).order('id',{ascending:true}))
}
const clock=v=>typeof v==='string'&&/^\d{2}:\d{2}(?::00(?:\.0+)?)?$/.test(v)?minuteOfDay(v.slice(0,5)):null
function interval(date,start,end){
 const a=clock(start),b=clock(end)
 if(!dateValid(date)||a===null||b===null||a===b)return null
 return {from:epoch(date)+a,to:epoch(date)+b+(b<a?1440:0),span:(b-a+1440)%1440,cross:b<a&&b>0}
}
const samePolicy=(a,b)=>!!a&&!!b&&a.effectiveDate===b.effectiveDate&&(a.policyRevision??0)===(b.policyRevision??0)
const pending=reason=>({prior:null,reason})
const overlaps=(a,b)=>a.from<b.to&&b.from<a.to
function consistentOvernight(history,policy,date,actualHoliday){
 const next=shiftDate(date,1),d=defaultsForRecord(policy,date),following=selectPremiumPolicy(history,next),f=defaultsForRecord(following,next)
 return samePolicy(policy,following)&&!!d&&!!f&&workWeekStart(next,policy.weekStart)===workWeekStart(date,policy.weekStart)&&d.holiday===actualHoliday&&f.holiday===actualHoliday&&(policy.employment!=='part-time'||(policy.schedule!=='variable'&&d.dailyLimitMinutes===f.dailyLimitMinutes))&&(!policy.guidance||policy.guidance.holidayKnown)
}
// Retain the existing continuous-shift calculation convention only where the
// entire shift has one known context. Never infer allocation across a changed
// week, policy, holiday or distinct shifts touching a carried-over workday.
export function inspectPriorWorkContext({rows,history,date,start,end,editingId,jobId,holidayFact,agreedMinutes}){
 if(!dateValid(date)||!jobId||!Array.isArray(rows))return pending('prior')
 const policy=selectPremiumPolicy(history,date),defaults=defaultsForRecord(policy,date),target=interval(date,start,end)
 if(!defaults||!target)return pending('prior')
 const actualHoliday=holidayFact==='yes'?true:holidayFact==='no'?false:defaults.holiday
 const first=workWeekStart(date,policy.weekStart),firstMinute=epoch(first),lookback=shiftDate(first,-1),last=shiftDate(date,1)
 const variable=policy.employment==='part-time'&&policy.schedule==='variable'
 const earlier=[]
 // Check physical overlap independently of entitlement or period allocation.
 for(const r of rows){
  if(r.job_id!==jobId||r.id===editingId||r.is_unexcused_absence||r.income_only)continue
  if(!dateValid(r.date))return pending('prior')
  if(r.date<lookback||r.date>last)continue
  if(epoch(r.date)>=target.to)continue
  const span=interval(r.date,r.start_time,r.end_time)
  if(!span)return pending('prior')
  if(overlaps(span,target))return pending('overlap')
  if(span.from>=target.to||span.to<=firstMinute)continue
  if(span.to>target.from)return pending('overlap')
  earlier.push({r,span})
 }
 if(holidayFact==='unknown')return pending('holiday')
 if(target.cross&&!consistentOvernight(history,policy,date,actualHoliday))return pending('boundary')
 const groups=new Map()
 earlier.sort((x,y)=>x.span.from-y.span.from)
 for(let i=0;i<earlier.length;i++){
  const {r,span}=earlier[i]
  if(i&&span.from<earlier[i-1].span.to)return pending('overlap-history')
  if(r.date<first||!samePolicy(selectPremiumPolicy(history,r.date),policy))return pending('boundary')
  const d=defaultsForRecord(policy,r.date),p=premiumBreakdown(r),s=r.calculation_snapshot
  if(!d)return pending('prior')
  const expectedHoliday=r.date===date?actualHoliday:d.holiday
  // v2 evidence must match policy lineage, including same-day corrections.
  if(p&&(!samePolicy({effectiveDate:p.inputs.policyEffectiveDate,policyRevision:p.inputs.policyRevision},policy)||p.inputs.holiday!==expectedHoliday||(!expectedHoliday&&!variable&&p.inputs.dailyLimitMinutes!==d.dailyLimitMinutes)))return pending('prior')
  if(!p&&(variable||expectedHoliday||(policy.guidance&&!policy.guidance.holidayKnown)||(r.date===date&&actualHoliday!==defaults.holiday)||(policy.policyRevision??0)!==0))return pending('prior')
  if(span.cross){
   const next=shiftDate(r.date,1)
   // A completed overnight can count once in a simple earlier workday;
   // a distinct shift on its spillover date needs manual allocation.
   if(!p||next>=date||!consistentOvernight(history,policy,r.date,expectedHoliday)||earlier.some(x=>x.r.date===next))return pending('boundary')
  }
  const minutes=p?.workMinutes??(s?.version===1&&s.basis_date===r.date&&s.clock_minutes===span.span&&s.estimated_break_minutes===0?span.span:null)
  if(minutes===null||minutes<=0||minutes>span.span)return pending('prior')
  const limit=expectedHoliday?480:variable?p?.inputs.dailyLimitMinutes:d.dailyLimitMinutes
  if(!Number.isSafeInteger(limit)||limit<0||limit>480)return pending('schedule')
  if(variable&&r.date===date&&!expectedHoliday&&(agreedMinutes===''||agreedMinutes==null||Number(agreedMinutes)!==limit))return pending('schedule')
  const group=groups.get(r.date)
  if(group&&(group.holiday!==expectedHoliday||group.limit!==limit))return pending('prior')
  groups.set(r.date,{holiday:expectedHoliday,limit,minutes:(group?.minutes||0)+minutes})
 }
 let priorDayMinutes=0,priorWeekOrdinaryMinutes=0,priorHolidayMinutes=0
 for(const [day,g] of groups){
  if(!g.holiday)priorWeekOrdinaryMinutes=Math.min(2400,priorWeekOrdinaryMinutes+Math.min(g.minutes,g.limit))
  if(day===date){priorDayMinutes=g.minutes;if(g.holiday)priorHolidayMinutes=g.minutes}
 }
 return {prior:{priorDayMinutes,priorWeekOrdinaryMinutes,priorHolidayMinutes},reason:null}
}
export function suggestPriorWorkContext(input){return inspectPriorWorkContext(input).prior}
// Review previously saved, policy-linked calculations without mutating them.
// Older snapshots without policy linkage remain historical, not recertified.
export function savedContextReview(record,policy,inspection){
 const p=premiumBreakdown(record),i=p?.inputs
 if(!i?.policyEffectiveDate||!inspection)return null
 if(!samePolicy({effectiveDate:i.policyEffectiveDate,policyRevision:i.policyRevision},policy)||!inspection.prior)return 'unverified'
 const n=inspection.prior
 return (i.holiday?i.priorHolidayMinutes!==n.priorHolidayMinutes:i.priorDayMinutes!==n.priorDayMinutes||i.priorWeekOrdinaryMinutes!==n.priorWeekOrdinaryMinutes)?'changed':null
}
export function reviewSavedContexts(records,allRows,jobs){
 const grouped=new Map(),jobMap=new Map(jobs.map(j=>[j.id,j])),reviews=new Map()
 for(const row of allRows){const list=grouped.get(row.job_id)||[];list.push(row);grouped.set(row.job_id,list)}
 for(const r of records){
  const i=r.calculation_snapshot?.premium?.inputs
  if(!i?.policyEffectiveDate)continue
  const history=jobMap.get(r.job_id)?.premium_policy_history,policy=selectPremiumPolicy(history,r.date)
  const inspection=inspectPriorWorkContext({rows:grouped.get(r.job_id)||[],history,date:r.date,start:r.start_time,end:r.end_time,editingId:r.id,jobId:r.job_id,holidayFact:i.holiday?'yes':'no',agreedMinutes:i.dailyLimitMinutes})
  const review=savedContextReview(r,policy,inspection)
  if(review)reviews.set(r.id,review)
 }
 return reviews
}

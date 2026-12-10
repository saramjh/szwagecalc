import {missingJobFacts} from './jobGuidance'
import {estimatePremium,detectPremiumPossibility} from './premiumEngine'
import {validPremiumPolicy,defaultsForRecord} from './jobPremiumPolicy'
// Job coverage is the authority, not a per-record preference. Unknown facts stay pending.
export function automaticPremium({policy,date,start,end,rate,breakMinutes,paidBreak,breaks,holidayFact,prior,priorReason,agreedMinutes}){
 const possible=detectPremiumPossibility(start,end,breakMinutes)
 if(!validPremiumPolicy(policy)||policy.coverage==='unknown'||!policy.confirmed)return {status:'pending',reason:'policy',possible}
 if(policy.coverage==='not-covered')return {status:'not-applicable'}
 const missing=missingJobFacts(policy,holidayFact);if(missing)return {status:'pending',reason:missing,possible}
 const d=defaultsForRecord(policy,date)
 if(!d)return {status:'pending',reason:'policy',possible}
 if(holidayFact==='unknown')return {status:'pending',reason:'holiday',possible}
 const holiday=holidayFact===''||holidayFact==null?d.holiday:holidayFact==='yes'
 // Variable part-time schedule requires the agreed time for that day.
 const limit=policy.employment==='part-time'&&policy.schedule==='variable'?agreedMinutes===''||agreedMinutes==null?null:Number(agreedMinutes):d.dailyLimitMinutes
 if(!holiday&&limit===null)return {status:'pending',reason:'schedule',possible}
 if(!prior)return {status:'pending',reason:priorReason||'prior',possible}
 const inputs={start,end,rate:Number(rate),breakMinutes:Number(breakMinutes),paidBreak,breaks,night:true,overtime:!holiday,holiday,confirmed:true,priorDayMinutes:prior.priorDayMinutes,priorWeekOrdinaryMinutes:prior.priorWeekOrdinaryMinutes,priorHolidayMinutes:holiday?prior.priorDayMinutes:0,dailyLimitMinutes:limit,policyEffectiveDate:d.effectiveDate,policyRevision:d.policyRevision,weekStart:d.weekStart,...(d.rates?{rates:d.rates}:{})}
 const result=estimatePremium(inputs)
 return result.status==='estimate'?{...result,inputs}:{status:'pending',reason:result.reason,possible}
}

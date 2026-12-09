// Conditional estimate, not a legal eligibility determination or saved wage.
// Sources: Labor Standards Act art. 56; Fixed-term/Part-time Workers Act art. 6.
export const PREMIUM_RULESET=Object.freeze({id:'kr-premium-2026-12-09-review',nightStart:1320,nightEnd:360,dayLimit:480,weekLimit:2400,holidayLimit:480,half:0.5,full:1,source:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1025590209',partTimeSource:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1010787011'})
export function minuteOfDay(value){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value||'');return m?Number(m[1])*60+Number(m[2]):null}
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max
const fail=(reason)=>({status:'needs-input',reason,total:null})
export function estimatePremium({start,end,rate,breakMinutes,breakStart,paidBreak=false,night=false,overtime=false,holiday=false,confirmed=false,priorDayMinutes,priorWeekOrdinaryMinutes,dailyLimitMinutes,priorHolidayMinutes}={}){
 const a=minuteOfDay(start),b=minuteOfDay(end),span=a===null||b===null?0:(b-a+1440)%1440
 if(!span||!integer(rate,1,100000000)||!integer(breakMinutes,0,span-1))return fail('shift')
 if((night||overtime||holiday)&&!confirmed)return fail('eligibility')
 let offset=0
 if(breakMinutes&&(night||overtime||holiday)){const bs=minuteOfDay(breakStart);if(bs===null)return fail('break-time');offset=(bs-a+1440)%1440;if(offset+breakMinutes>span)return fail('break-outside')}
 if(overtime&&!holiday&&(!integer(priorDayMinutes,0,1439)||!integer(priorWeekOrdinaryMinutes,0,10080)||!integer(dailyLimitMinutes,1,480)))return fail('overtime-context')
 if(holiday&&!integer(priorHolidayMinutes,0,1439))return fail('holiday-context')
 let work=0,nightMinutes=0,overtimeMinutes=0,holidayHalfMinutes=0,holidayFullMinutes=0,weekOrdinary=priorWeekOrdinaryMinutes||0
 for(let i=0;i<span;i++){
  if(i>=offset&&i<offset+breakMinutes)continue
  const t=(a+i)%1440
  if(night&&(t>=1320||t<360))nightMinutes++
  if(holiday){if(priorHolidayMinutes+work>=480)holidayFullMinutes++;else holidayHalfMinutes++}
  else if(overtime){if(priorDayMinutes+work>=dailyLimitMinutes||weekOrdinary>=2400)overtimeMinutes++;else weekOrdinary++}
  work++
 }
 const payableMinutes=paidBreak?span:span-breakMinutes
 const base=Math.round(rate*payableMinutes/60),nightPay=Math.round(rate*nightMinutes/120),overtimePay=Math.round(rate*overtimeMinutes/120),holidayPay=Math.round(rate*(holidayHalfMinutes/2+holidayFullMinutes)/60)
 return {status:'estimate',ruleset:PREMIUM_RULESET.id,span,workMinutes:span-breakMinutes,payableMinutes,nightMinutes,overtimeMinutes,holidayHalfMinutes,holidayFullMinutes,base,nightPay,overtimePay,holidayPay,total:base+nightPay+overtimePay+holidayPay,rounding:'component_nearest_won_estimate'}
}

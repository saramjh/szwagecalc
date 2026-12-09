// Conditional estimate, not a legal eligibility determination or saved wage.
// Sources: Labor Standards Act art. 56; Fixed-term/Part-time Workers Act art. 6.
export const PREMIUM_RULESET=Object.freeze({id:'kr-premium-2026-12-09-review',nightStart:1320,nightEnd:360,dayLimit:480,weekLimit:2400,holidayLimit:480,half:0.5,full:1,source:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1025590209',partTimeSource:'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1010787011'})
export function minuteOfDay(value){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value||'');return m?Number(m[1])*60+Number(m[2]):null}
// Detect clock-time candidates only, never determine legal entitlement.
export function detectPremiumPossibility(start,end,breakMinutes=0){
 const a=minuteOfDay(start),b=minuteOfDay(end),span=a===null||b===null?0:(b-a+1440)%1440
 let nightClockMinutes=0
 for(let i=0;i<span;i++){const t=(a+i)%1440;if(t>=1320||t<360)nightClockMinutes++}
 return {nightClockMinutes,longShift:span-Number(breakMinutes)>480}
}
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max
export const standardPremiumRates=Object.freeze({night:50,overtime:50,holidayHalf:50,holidayFull:100})
export function validPremiumRates(rates){
 if(!rates||!['statutory-plus','contract'].includes(rates.mode))return false
 return Object.keys(standardPremiumRates).every(k=>integer(rates[k],rates.mode==='statutory-plus'?standardPremiumRates[k]:0,300))&&rates.holidayFull>=rates.holidayHalf
}
const fail=(reason)=>({status:'needs-input',reason,total:null})
export function estimatePremium({start,end,rate,breakMinutes,breakStart,breaks,paidBreak=false,night=false,overtime=false,holiday=false,confirmed=false,priorDayMinutes,priorWeekOrdinaryMinutes,dailyLimitMinutes,priorHolidayMinutes,rates}={}){
 const a=minuteOfDay(start),b=minuteOfDay(end),span=a===null||b===null?0:(b-a+1440)%1440
 if(!span||!integer(rate,1,100000000)||!integer(breakMinutes,0,span-1))return fail('shift')
 if((night||overtime||holiday)&&!confirmed)return fail('eligibility')
 if(rates!==undefined&&!validPremiumRates(rates))return fail('rates')
 const appliedRates=rates||standardPremiumRates
 const active=night||overtime||holiday
 let intervals=[]
 if(breakMinutes&&active){
  const rows=breaks??[{start:breakStart,minutes:breakMinutes}]
  if(!Array.isArray(rows)||!rows.length||rows.length>24)return fail('break-time')
  for(const row of rows){const bs=minuteOfDay(row?.start);if(bs===null||!integer(row.minutes,1,span-1))return fail('break-time');const offset=(bs-a+1440)%1440;if(offset+row.minutes>span)return fail('break-outside');intervals.push({from:offset,to:offset+row.minutes})}
  intervals.sort((x,y)=>x.from-y.from)
  if(intervals.some((x,i)=>i&&x.from<intervals[i-1].to))return fail('break-overlap')
  if(intervals.reduce((n,x)=>n+x.to-x.from,0)!==breakMinutes)return fail('break-total')
 }else if(breakMinutes)intervals=[{from:0,to:breakMinutes}]
 if(overtime&&!holiday&&(!integer(priorDayMinutes,0,1439)||!integer(priorWeekOrdinaryMinutes,0,10080)||!integer(dailyLimitMinutes,0,480)))return fail('overtime-context')
 if(holiday&&!integer(priorHolidayMinutes,0,1439))return fail('holiday-context')
 let work=0,nightMinutes=0,overtimeMinutes=0,holidayHalfMinutes=0,holidayFullMinutes=0,weekOrdinary=priorWeekOrdinaryMinutes||0
 const segments=[]
 for(let i=0;i<span;i++){
  const rest=intervals.some(x=>i>=x.from&&i<x.to),t=(a+i)%1440
  let flags=rest?'break':'work'
  if(!rest){
   if(night&&(t>=1320||t<360)){nightMinutes++;flags+=' night'}
   if(holiday){if(priorHolidayMinutes+work>=480){holidayFullMinutes++;flags+=' holiday-full'}else{holidayHalfMinutes++;flags+=' holiday-half'}}
   else if(overtime){if(priorDayMinutes+work>=dailyLimitMinutes||weekOrdinary>=2400){overtimeMinutes++;flags+=' overtime'}else weekOrdinary++}
   work++
  }
  const last=segments[segments.length-1];if(last?.flags===flags)last.to=i+1;else segments.push({from:i,to:i+1,flags})
 }
 const payableMinutes=paidBreak?span:span-breakMinutes
 const base=Math.round(rate*payableMinutes/60),nightPay=Math.round(rate*nightMinutes*appliedRates.night/6000),overtimePay=Math.round(rate*overtimeMinutes*appliedRates.overtime/6000),holidayPay=Math.round(rate*(holidayHalfMinutes*appliedRates.holidayHalf+holidayFullMinutes*appliedRates.holidayFull)/6000)
 return {status:'estimate',ruleset:PREMIUM_RULESET.id,span,segments,workMinutes:span-breakMinutes,payableMinutes,nightMinutes,overtimeMinutes,holidayHalfMinutes,holidayFullMinutes,base,nightPay,overtimePay,holidayPay,total:base+nightPay+overtimePay+holidayPay,rounding:'component_nearest_won_estimate'}
}

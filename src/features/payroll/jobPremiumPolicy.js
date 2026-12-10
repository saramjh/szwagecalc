import {validRecurringPayments} from './additionalPayments'
import {validGuidance} from "./jobGuidance"
import {validPremiumRates} from "./premiumEngine"
// Explicit effective-dated user preferences; never infer legal coverage.
const dateOk=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&!isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d
const integer=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi
export const emptyPremiumPolicy=(date)=>({effectiveDate:date,coverage:'unknown',employment:'standard',weekStart:1,dayMinutes:[0,0,0,0,0,0,0],holidayDays:[],schedule:'variable',fixedMinutes:480,mealDefault:0,night:false,overtime:false,holiday:false,confirmed:false})
export function validPremiumPolicy(p){
 return !!p&&validRecurringPayments(p.recurringPayments,p.mealDefault||0)&&(p.policyRevision===undefined||integer(p.policyRevision,0,1000000))&&(p.guidance===undefined||validGuidance(p.guidance))&&(!p.schedule||['fixed','weekday','variable'].includes(p.schedule))&&(p.fixedMinutes===undefined||integer(p.fixedMinutes,0,480))&&(p.fixedDays===undefined||(Array.isArray(p.fixedDays)&&p.fixedDays.every(v=>integer(v,0,6))&&new Set(p.fixedDays).size===p.fixedDays.length&&(!p.confirmed||p.schedule!=='fixed'||p.fixedDays.length>0)))&&(p.mealDefault===undefined||integer(p.mealDefault,0,1000000000))&&dateOk(p.effectiveDate)&&['unknown','covered','contract','not-covered'].includes(p.coverage)&&['standard','part-time'].includes(p.employment)&&integer(p.weekStart,0,6)&&Array.isArray(p.dayMinutes)&&p.dayMinutes.length===7&&p.dayMinutes.every(v=>integer(v,0,480))&&Array.isArray(p.holidayDays)&&p.holidayDays.every(v=>integer(v,0,6))&&new Set(p.holidayDays).size===p.holidayDays.length&&['night','overtime','holiday','confirmed'].every(k=>typeof p[k]==='boolean')&&(!(p.night||p.overtime||p.holiday)||(['covered','contract'].includes(p.coverage)&&p.confirmed))&&(p.rates===undefined?p.coverage!=='contract'||!p.confirmed:validPremiumRates(p.rates)&&(p.coverage==='covered'?p.rates.mode==='statutory-plus':p.coverage==='contract'&&p.rates.mode==='contract'))
}
const revision=p=>p.policyRevision??0
const compare=(a,b)=>a.effectiveDate.localeCompare(b.effectiveDate)||revision(a)-revision(b)
function orderedHistory(history){
 if(!Array.isArray(history)||!history.every(validPremiumPolicy))return null
 const ordered=[...history].sort(compare)
 if(ordered.some((p,i)=>revision(p)!==(i&&ordered[i-1].effectiveDate===p.effectiveDate?revision(ordered[i-1])+1:0)))return null
 return ordered
}
export function selectPremiumPolicy(history,date){
 const ordered=orderedHistory(history)
 if(!ordered||!dateOk(date))return null
 return ordered.filter(p=>p.effectiveDate<=date).at(-1)||null
}
export function appendPremiumPolicy(history,p){
 const ordered=orderedHistory(history)
 if(!ordered||!validPremiumPolicy(p))return null
 const latest=ordered.at(-1)
 if(latest&&p.effectiveDate<latest.effectiveDate)return null
 if(p.schedule==="weekday"&&!p.dayMinutes.some(v=>v>0))return null
 if(p.schedule==="fixed"&&(!p.fixedDays?.length||!p.fixedMinutes))return null
 const {policyRevision:discarded,...draft}=p
 const next=latest?.effectiveDate===p.effectiveDate?{...draft,policyRevision:revision(latest)+1}:draft
 if(!validPremiumPolicy(next))return null
 return [...ordered,next]
}
export function defaultsForRecord(policy,date){
 if(!validPremiumPolicy(policy)||!policy.confirmed||!['covered','contract'].includes(policy.coverage)||!dateOk(date))return null
 const day=new Date(date+'T00:00:00Z').getUTCDay(),holiday=policy.holidayDays.includes(day)
 return {night:true,overtime:!holiday,holiday,dailyLimitMinutes:policy.employment==='part-time'?(policy.schedule==='fixed'?(Array.isArray(policy.fixedDays)&&!policy.fixedDays.includes(day)?0:policy.fixedMinutes??480):policy.dayMinutes[day]):480,effectiveDate:policy.effectiveDate,policyRevision:revision(policy),weekStart:policy.weekStart,rates:policy.rates}
}

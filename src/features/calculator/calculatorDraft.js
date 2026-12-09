import {estimatePremium} from "../payroll/premiumEngine"
import {validClock} from "../../utils/clockDraft"
export const CALCULATOR_DRAFT_KEY="sigub-calculator-draft-v1"
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3))
export function validateCalculatorDraft(d,now=Date.now()){
 if(!d||![1,2].includes(d.version)||!Number.isFinite(d.createdAt)||d.createdAt>now+1000||now-d.createdAt>30*60*1000)return null
 if(!validClock(d.start)||!validClock(d.end)||!Number.isInteger(d.rate)||d.rate<1||d.rate>100000000||!Number.isInteger(d.breakMinutes))return null
 const span=(minutes(d.end)-minutes(d.start)+1440)%1440
 if(span===0||d.breakMinutes<0||d.breakMinutes>=span)return null
 if(d.version===2){
  const source=d.premiumInputs
  if(!source||source.start!==d.start||source.end!==d.end||source.rate!==d.rate||source.breakMinutes!==d.breakMinutes||source.paidBreak!==false||!source.confirmed||!(source.night||source.overtime||source.holiday))return null
  const keys=['start','end','rate','breakMinutes','paidBreak','night','overtime','holiday','confirmed','breaks','breakStart','priorDayMinutes','priorWeekOrdinaryMinutes','dailyLimitMinutes','priorHolidayMinutes','rates']
  const inputs=Object.fromEntries(keys.filter(k=>source[k]!==undefined).map(k=>[k,source[k]]))
  const result=estimatePremium(inputs)
  if(result.status!=='estimate'||d.amount!==result.total)return null
  return {version:2,createdAt:d.createdAt,start:d.start,end:d.end,rate:d.rate,breakMinutes:d.breakMinutes,amount:d.amount,premiumInputs:inputs}
 }
 const amount=Math.round(d.rate*(span-d.breakMinutes)/60)
 if(d.amount!==amount)return null
 return {version:1,createdAt:d.createdAt,start:d.start,end:d.end,rate:d.rate,breakMinutes:d.breakMinutes,amount}
}
export function readCalculatorDraft(){
 if(document.documentElement.dataset.demo==="true"){if(new URLSearchParams(window.location.search).get("from")!=="payroll-tool")return null;try{const d=validateCalculatorDraft(JSON.parse(sessionStorage.getItem("sigub-preview-premium-draft")));sessionStorage.removeItem("sigub-preview-premium-draft");return d}catch{return null}}
 try{return validateCalculatorDraft(JSON.parse(sessionStorage.getItem(CALCULATOR_DRAFT_KEY)))}catch{return null}
}
export function clearCalculatorDraft(){if(document.documentElement.dataset.demo==="true")return;try{sessionStorage.removeItem(CALCULATOR_DRAFT_KEY)}catch{}}

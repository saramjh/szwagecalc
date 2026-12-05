import {validClock} from "../../utils/clockDraft"
export const CALCULATOR_DRAFT_KEY="sigub-calculator-draft-v1"
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3))
export function validateCalculatorDraft(d,now=Date.now()){
 if(!d||d.version!==1||!Number.isFinite(d.createdAt)||d.createdAt>now+1000||now-d.createdAt>30*60*1000)return null
 if(!validClock(d.start)||!validClock(d.end)||!Number.isInteger(d.rate)||d.rate<1||d.rate>100000000||!Number.isInteger(d.breakMinutes))return null
 const span=(minutes(d.end)-minutes(d.start)+1440)%1440
 if(span===0||d.breakMinutes<0||d.breakMinutes>=span)return null
 const amount=Math.round(d.rate*(span-d.breakMinutes)/60)
 if(d.amount!==amount)return null
 return {version:1,createdAt:d.createdAt,start:d.start,end:d.end,rate:d.rate,breakMinutes:d.breakMinutes,amount}
}
export function readCalculatorDraft(){
 if(document.documentElement.dataset.demo==="true")return null
 try{return validateCalculatorDraft(JSON.parse(sessionStorage.getItem(CALCULATOR_DRAFT_KEY)))}catch{return null}
}
export function clearCalculatorDraft(){if(document.documentElement.dataset.demo==="true")return;try{sessionStorage.removeItem(CALCULATOR_DRAFT_KEY)}catch{}}
